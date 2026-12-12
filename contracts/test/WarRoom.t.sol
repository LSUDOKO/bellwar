// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {BaseTest} from "./Base.t.sol";
import {WarRoom} from "../src/WarRoom.sol";
import {MockArena} from "../src/arenas/MockArena.sol";
import {IArena} from "../src/interfaces/IArena.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// Spends half of the pot and sends the rest back, like a capped first buy.
contract HalfSpendArena is IArena {
    IERC20 immutable usdc;
    MockArena public inner;

    constructor(IERC20 usdc_) {
        usdc = usdc_;
        inner = new MockArena(usdc_, address(this), "Inner");
    }

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        usdc.transfer(address(inner), usdcAmount / 2);
        (coin, coinsBought) = inner.launch(p, usdcAmount / 2, recipient);
        usdc.transfer(recipient, usdcAmount - usdcAmount / 2);
    }

    function arenaName() external pure returns (string memory) {
        return "Half";
    }
}
import {IArena} from "../src/interfaces/IArena.sol";

contract WarRoomTest is BaseTest {
    function test_createWar_storesWarAndMemes() public {
        uint256 id = _openWar();
        WarRoom.War memory w = room.getWar(id);
        assertEq(w.stock, address(nvda));
        assertEq(w.memeCount, 2);
        assertEq(w.closesAt, block.timestamp + 1 hours);
        WarRoom.Meme[] memory m = room.getMemes(id);
        assertEq(m[1].symbol, "JACKET");
        assertEq(m[0].creator, creatorA);
    }

    function test_createWar_onlyOperator() public {
        WarRoom.MemeInput[] memory c = _candidates();
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, alice, room.OPERATOR_ROLE()
            )
        );
        vm.prank(alice);
        room.createWar(address(nvda), "bell", 1 hours, 0, c);
    }

    function test_createWar_validatesInputs() public {
        WarRoom.MemeInput[] memory c = _candidates();
        vm.startPrank(agent);
        vm.expectRevert(WarRoom.BadDuration.selector);
        room.createWar(address(nvda), "bell", 1 minutes, 0, c);
        vm.expectRevert(WarRoom.ArenaUnavailable.selector);
        room.createWar(address(nvda), "bell", 1 hours, 7, c);
        WarRoom.MemeInput[] memory one = new WarRoom.MemeInput[](1);
        one[0] = c[0];
        vm.expectRevert(WarRoom.BadMemeCount.selector);
        room.createWar(address(nvda), "bell", 1 hours, 0, one);
        c[0].symbol = "WAYTOOLONGSYMBOL";
        vm.expectRevert(WarRoom.BadMeme.selector);
        room.createWar(address(nvda), "bell", 1 hours, 0, c);
        vm.stopPrank();
    }

    function test_back_updatesTalliesAndStats() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        _back(alice, id, 0, 5e6);
        _back(bob, id, 1, 7e6);
        WarRoom.Meme[] memory m = room.getMemes(id);
        assertEq(m[0].backed, 15e6);
        assertEq(m[0].backers, 1);
        assertEq(room.getWar(id).backers, 2);
        (uint256 wars, uint256 backed,, uint256 backers) = room.stats();
        assertEq(wars, 1);
        assertEq(backed, 22e6);
        assertEq(backers, 2);
        assertEq(usdc.balanceOf(address(room)), 22e6);
    }

    function test_back_revertsBelowMinimumAndAfterClose() public {
        uint256 id = _openWar();
        vm.expectRevert(WarRoom.BelowMinimum.selector);
        _back(alice, id, 0, 0.5e6);
        vm.expectRevert(WarRoom.UnknownMeme.selector);
        _back(alice, id, 3, 1e6);
        vm.warp(block.timestamp + 1 hours);
        vm.expectRevert(WarRoom.WarClosed.selector);
        _back(alice, id, 0, 1e6);
    }

    function test_submitMeme_addsCommunityMemeBackedByStake() public {
        uint256 id = _openWar();
        vm.prank(carol);
        uint256 idx = room.submitMeme(id, "Jensen Wave", "WAVE", "ipfs://c");
        assertEq(idx, 2);
        WarRoom.Meme[] memory m = room.getMemes(id);
        assertEq(m[2].creator, carol);
        assertEq(m[2].backed, room.submitStake());
        vm.prank(alice);
        room.submitMeme(id, "Fourth", "FOUR", "ipfs://d");
        vm.expectRevert(WarRoom.BadMemeCount.selector);
        vm.prank(bob);
        room.submitMeme(id, "Fifth", "FIVE", "ipfs://e");
    }

    function test_settle_launchesWinnerAndPaysClaims() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 30e6);
        _back(bob, id, 0, 10e6);
        _back(bob, id, 1, 20e6);
        _back(carol, id, 1, 5e6);

        vm.expectRevert(WarRoom.WarOpen.selector);
        room.settle(id);

        vm.warp(block.timestamp + 1 hours);
        room.settle(id);
        WarRoom.War memory w = room.getWar(id);
        assertTrue(w.settled && w.launched);
        assertEq(w.winner, 0);
        assertEq(MockArena(address(arena)).raised(w.coin), 40e6);
        assertEq(IERC20(w.coin).balanceOf(creatorA), 10_000_000e18, "creator 1%");

        (uint256 aCoins, uint256 aRefund) = room.claimable(id, alice);
        (uint256 bCoins, uint256 bRefund) = room.claimable(id, bob);
        (uint256 cCoins, uint256 cRefund) = room.claimable(id, carol);
        assertEq(aCoins, w.coinsBought * 3 / 4);
        assertEq(bCoins, w.coinsBought / 4);
        assertEq(aRefund, 0);
        assertEq(bRefund, 20e6);
        assertEq((cCoins), 0);
        assertEq(cRefund, 5e6);

        uint256 bobBefore = usdc.balanceOf(bob);
        vm.prank(bob);
        room.claim(id);
        assertEq(usdc.balanceOf(bob) - bobBefore, 20e6);
        assertEq(IERC20(w.coin).balanceOf(bob), bCoins);

        vm.prank(alice);
        room.claim(id);
        vm.prank(carol);
        room.claim(id);
        assertLe(usdc.balanceOf(address(room)), 0, "all USDC refunded or spent");
        assertLe(IERC20(w.coin).balanceOf(address(room)), 2, "only rounding dust left");

        vm.expectRevert(WarRoom.AlreadyClaimed.selector);
        vm.prank(bob);
        room.claim(id);
    }

    function test_settle_noBackingSettlesWithoutLaunch() public {
        uint256 id = _openWar();
        vm.warp(block.timestamp + 1 hours);
        room.settle(id);
        WarRoom.War memory w = room.getWar(id);
        assertTrue(w.settled);
        assertFalse(w.launched);
        vm.expectRevert(WarRoom.AlreadySettled.selector);
        room.settle(id);
        vm.expectRevert(WarRoom.NothingToClaim.selector);
        vm.prank(alice);
        room.claim(id);
    }

    function test_settle_tieGoesToEarlierMeme() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        _back(bob, id, 1, 10e6);
        vm.warp(block.timestamp + 1 hours);
        room.settle(id);
        assertEq(room.getWar(id).winner, 0);
    }

    function test_settle_launchFailureRefundsEveryone() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        _back(bob, id, 1, 4e6);
        vm.prank(admin);
        router.setArenaActive(0, false);
        vm.warp(block.timestamp + 1 hours);
        room.settle(id);
        WarRoom.War memory w = room.getWar(id);
        assertTrue(w.settled);
        assertFalse(w.launched);
        (uint256 coins, uint256 refund) = room.claimable(id, alice);
        assertEq(coins, 0);
        assertEq(refund, 10e6);
        vm.prank(alice);
        room.claim(id);
        vm.prank(bob);
        room.claim(id);
        assertEq(usdc.balanceOf(address(room)), 0);
    }

    function test_claim_beforeSettleReverts() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        vm.expectRevert(WarRoom.NotSettled.selector);
        vm.prank(alice);
        room.claim(id);
    }

    function test_pause_blocksBackingButNotClaims() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        vm.prank(admin);
        room.pause();
        vm.expectRevert(Pausable.EnforcedPause.selector);
        _back(bob, id, 0, 10e6);
        vm.warp(block.timestamp + 1 hours);
        room.settle(id);
        vm.prank(alice);
        room.claim(id);
    }

    function test_points_awardedForActions() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 20e6);
        // 10 base + 20 per USDC + 5 streak bonus
        assertEq(pts.pointsOf(alice), 35);
        vm.warp(block.timestamp + 1 hours);
        vm.prank(carol);
        room.settle(id);
        assertGt(pts.pointsOf(creatorA), 0);
        assertGt(pts.pointsOf(carol), 0);
        vm.prank(alice);
        room.claim(id);
        assertEq(pts.pointsOf(alice), 85);
    }

    function test_arena_onlyRouterCanLaunch() public {
        vm.expectRevert(MockArena.OnlyRouter.selector);
        arena.launch(IArena.LaunchParams("x", "X", "", address(nvda), alice), 1e6, alice);
    }

    function testFuzz_conservation(uint96 a, uint96 b, uint96 c) public {
        uint256 amtA = bound(a, 1e6, 500e6);
        uint256 amtB = bound(b, 1e6, 500e6);
        uint256 amtC = bound(c, 1e6, 500e6);
        uint256 id = _openWar();
        _back(alice, id, 0, amtA);
        _back(bob, id, 1, amtB);
        _back(carol, id, 0, amtC);
        vm.warp(block.timestamp + 1 hours);
        room.settle(id);
        vm.prank(alice);
        room.claim(id);
        vm.prank(bob);
        room.claim(id);
        vm.prank(carol);
        room.claim(id);
        assertEq(usdc.balanceOf(address(room)), 0, "no USDC stuck");
        WarRoom.War memory w = room.getWar(id);
        assertLe(IERC20(w.coin).balanceOf(address(room)), 2, "coins fully distributed");
    }

    function test_settle_waitsWhileArenaNotReady() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        vm.warp(block.timestamp + 1 hours);
        bytes memory notReady = abi.encodeWithSelector(IArena.ArenaNotReady.selector, "no salt for meme");
        vm.mockCallRevert(address(arena), abi.encodeWithSelector(IArena.launch.selector), notReady);
        vm.expectRevert(notReady);
        room.settle(id);
        assertFalse(room.getWar(id).settled, "no refund forced");
        vm.clearMockedCalls();
        room.settle(id);
        assertTrue(room.getWar(id).launched);
    }

    function test_settle_lowGasCannotForceRefund() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        vm.warp(block.timestamp + 1 hours);
        vm.expectRevert(WarRoom.LowGas.selector);
        room.settle{gas: 1_000_000}(id);
        assertFalse(room.getWar(id).settled);
    }

    function test_settle_arenaGasFloorApplies() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        vm.warp(block.timestamp + 1 hours);
        vm.prank(admin);
        room.setArenaLaunchGas(0, 12_000_000);
        vm.expectRevert(WarRoom.LowGas.selector);
        room.settle{gas: 9_000_000}(id); // enough for the global floor, not for this arena's
        room.settle{gas: 14_000_000}(id);
        assertTrue(room.getWar(id).settled);
    }

    function test_setArenaLaunchGas_bounds() public {
        vm.prank(alice);
        vm.expectRevert();
        room.setArenaLaunchGas(0, 1);
        vm.prank(admin);
        vm.expectRevert(WarRoom.BadParam.selector);
        room.setArenaLaunchGas(0, 15_000_001);
    }

    function test_claim_returnsUnspentUsdcToWinners() public {
        HalfSpendArena half = new HalfSpendArena(usdc);
        vm.prank(admin);
        router.addArena(half);
        vm.prank(agent);
        uint256 id = room.createWar(address(nvda), "half", 1 hours, 1, _candidates());
        _back(alice, id, 0, 30e6);
        _back(bob, id, 0, 10e6);
        _back(carol, id, 1, 5e6);
        vm.warp(block.timestamp + 1 hours);
        room.settle(id);
        assertEq(room.usdcReturned(id), 20e6);
        (, uint256 aliceRefund) = room.claimable(id, alice);
        (, uint256 bobRefund) = room.claimable(id, bob);
        (, uint256 carolRefund) = room.claimable(id, carol);
        assertEq(aliceRefund, 15e6);
        assertEq(bobRefund, 5e6);
        assertEq(carolRefund, 5e6);
        uint256 before = usdc.balanceOf(alice);
        vm.prank(alice);
        room.claim(id);
        assertEq(usdc.balanceOf(alice) - before, 15e6);
    }

    function test_setLaunchGas_onlyAdmin() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, alice, bytes32(0)
            )
        );
        vm.prank(alice);
        room.setLaunchGas(1);
        vm.prank(admin);
        room.setLaunchGas(6_000_000);
        assertEq(room.launchGas(), 6_000_000);
    }

    function test_settle_refundsWhenArenaStaysNotReady() public {
        uint256 id = _openWar();
        _back(alice, id, 0, 10e6);
        vm.mockCallRevert(
            address(arena),
            abi.encodeWithSelector(IArena.launch.selector),
            abi.encodeWithSelector(IArena.ArenaNotReady.selector, "pool unreadable")
        );
        vm.warp(block.timestamp + 1 hours + room.NOT_READY_GRACE());
        room.settle(id);
        assertTrue(room.getWar(id).settled);
        assertFalse(room.getWar(id).launched);
        (, uint256 refund) = room.claimable(id, alice);
        assertEq(refund, 10e6, "backers are refunded, not stuck");
    }

    function test_setLaunchGas_capped() public {
        uint256 cap = room.MAX_LAUNCH_GAS();
        vm.prank(admin);
        vm.expectRevert(WarRoom.BadParam.selector);
        room.setLaunchGas(cap + 1);
    }
}
