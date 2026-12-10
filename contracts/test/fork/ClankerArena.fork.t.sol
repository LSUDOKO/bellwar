// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IArena} from "../../src/interfaces/IArena.sol";
import {IClankerFactory, IClankerHook} from "../../src/interfaces/IClanker.sol";
import {ClankerArena} from "../../src/arenas/ClankerArena.sol";
import {LaunchRouter} from "../../src/LaunchRouter.sol";
import {SeasonPoints} from "../../src/SeasonPoints.sol";
import {WarRoom} from "../../src/WarRoom.sol";

/// @notice Runs a whole war against the live Clanker v5 contracts on a Base mainnet fork.
///         Skipped unless BASE_RPC_URL is set (CI has no RPC). Uses USDC-paired launches; see the note below.
contract ClankerArenaForkTest is Test {
    IClankerFactory constant FACTORY = IClankerFactory(0x572e88D3cD7f23E4241EB6ceDD96667271bF09A0);
    IERC20 constant USDC = IERC20(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913);
    address constant ANTC = 0xb20000000000000000000016e38FD364d271Ba28;
    address constant ANTC_POOL = 0x599C4225FE90214795a0be228D20d7680f8CED15; // Aerodrome Slipstream, tick spacing 10
    address constant NVDAC = 0xb20000000000000000000078ee7ce2fE4908108C;

    LaunchRouter router;
    SeasonPoints pts;
    WarRoom room;
    ClankerArena arena;

    address admin = makeAddr("admin");
    address agent = makeAddr("agent");
    address treasury = makeAddr("treasury");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address creatorA = makeAddr("creatorA");
    address creatorB = makeAddr("creatorB");

    function setUp() public {
        string memory rpc = vm.envOr("BASE_RPC_URL", string(""));
        if (bytes(rpc).length == 0) vm.skip(true);
        vm.createSelectFork(rpc);

        router = new LaunchRouter(USDC, admin);
        pts = new SeasonPoints(admin, 1);
        room = new WarRoom(USDC, router, pts, admin);
        arena = new ClankerArena(FACTORY, USDC, address(router), admin, treasury);

        vm.startPrank(admin);
        router.addArena(arena);
        router.grantRole(router.LAUNCHER_ROLE(), address(room));
        pts.grantRole(pts.AWARDER_ROLE(), address(room));
        room.grantRole(room.OPERATOR_ROLE(), agent);
        arena.setRoute(ANTC, ClankerArena.Route(4, ANTC_POOL, 0, 10, 0));
        arena.setRoute(NVDAC, ClankerArena.Route(arena.USDC_QUOTE(), address(0), 0, 0, 0));
        vm.stopPrank();

        address[2] memory users = [alice, bob];
        for (uint256 i; i < 2; i++) {
            deal(address(USDC), users[i], 1_000e6);
            vm.prank(users[i]);
            USDC.approve(address(room), type(uint256).max);
        }
    }

    function _war(address stock) internal returns (uint256 id) {
        WarRoom.MemeInput[] memory c = new WarRoom.MemeInput[](2);
        c[0] = WarRoom.MemeInput(
            "Constitutional Pump", "CONSTPUMP", "ANT up and it asked permission first", creatorA
        );
        c[1] = WarRoom.MemeInput("Context Window Shopping", "CTXWIN", "fits in 200k tokens", creatorB);
        vm.prank(agent);
        id = room.createWar(stock, "ANT +6.2%", 1 hours, 0, c);
        vm.prank(alice);
        room.back(id, 0, 300e6);
        vm.prank(bob);
        room.back(id, 0, 100e6);
        vm.prank(bob);
        room.back(id, 1, 50e6);
    }

    function _winner(uint256 id) internal view returns (IArena.LaunchParams memory p) {
        WarRoom.Meme[] memory m = room.getMemes(id);
        p = IArena.LaunchParams(m[0].name, m[0].symbol, m[0].uri, room.getWar(id).stock, m[0].creator);
    }

    /// @dev What the agent does off chain: try salts until the token address ends in 0xcccc.
    function _mineSalt(IArena.LaunchParams memory p) internal view returns (bytes32 salt) {
        bytes32 hash = arena.initCodeHash(p);
        address deployer = FACTORY.tokenDeployer();
        for (uint256 i = 1;; i++) {
            salt = bytes32(i);
            bytes32 scoped = keccak256(abi.encode(address(arena), salt));
            address t =
                address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), deployer, scoped, hash)))));
            if (uint160(t) & 0xffff == 0xcccc) return salt;
        }
    }

    function _settleAndCheck(uint256 id) internal returns (address coin) {
        vm.warp(block.timestamp + 1 hours);
        uint256 g = gasleft();
        room.settle(id);
        emit log_named_uint("settle gas", g - gasleft());

        WarRoom.War memory w = room.getWar(id);
        assertTrue(w.launched, "launched");
        coin = w.coin;
        assertEq(uint160(coin) & 0xffff, 0xcccc, "clanker address");
        assertTrue(FACTORY.isLaunchToken(coin), "clanker token");
        assertGt(w.coinsBought, 0, "bought");
        assertEq(IERC20(coin).balanceOf(address(room)), w.coinsBought, "coins held by WarRoom");

        // Nothing left behind and no allowance outstanding.
        address buyAdapter = IClankerHook(FACTORY.hook()).launchBuyAdapter();
        assertEq(USDC.balanceOf(address(arena)), 0, "arena usdc");
        assertEq(IERC20(coin).balanceOf(address(arena)), 0, "arena coins");
        assertEq(USDC.allowance(address(arena), buyAdapter), 0, "adapter allowance");
        assertEq(USDC.allowance(address(room), address(router)), 0, "router allowance");
        assertEq(USDC.balanceOf(address(room)), 50e6, "only the loser's backing stays for refunds");

        // Backers claim pro rata: alice backed 300 of the winner's 400, bob 100 (plus a 50 refund).
        uint256 bobBefore = USDC.balanceOf(bob);
        vm.prank(alice);
        room.claim(id);
        vm.prank(bob);
        room.claim(id);
        assertEq(IERC20(coin).balanceOf(alice), w.coinsBought * 300 / 400);
        assertEq(IERC20(coin).balanceOf(bob), w.coinsBought * 100 / 400);
        assertEq(USDC.balanceOf(bob) - bobBefore, 50e6);
    }

    // Stock-paired launches can't run here: Base's tokenized stocks are system contracts (code 0xef) that only a
    // real Base node executes. agent/scripts/simulate-clanker.ts proves them with eth_simulateV1 on mainnet state.

    function test_fork_launchPairedWithUsdc() public {
        uint256 id = _war(NVDAC);
        IArena.LaunchParams memory p = _winner(id);
        arena.registerSalt(p, _mineSalt(p));
        _settleAndCheck(id);
    }

    function test_fork_settleWaitsForSalt() public {
        uint256 id = _war(ANTC);
        vm.warp(block.timestamp + 1 hours);
        vm.expectRevert(abi.encodeWithSelector(IArena.ArenaNotReady.selector, "no salt for meme"));
        room.settle(id);
        assertFalse(room.getWar(id).settled);
    }

    function test_fork_settleWaitsWhilePriceIsPushed() public {
        uint256 id = _war(ANTC);
        IArena.LaunchParams memory p = _winner(id);
        arena.registerSalt(p, _mineSalt(p));
        vm.warp(block.timestamp + 1 hours);
        // Someone pushed the pool 5% away from its 10-minute average inside the settle transaction.
        (bool ok, bytes memory data) = ANTC_POOL.staticcall(abi.encodeWithSignature("slot0()"));
        assertTrue(ok);
        (uint160 sqrtP, int24 tick) = abi.decode(data, (uint160, int24));
        bytes memory pushed = abi.encode(sqrtP, tick + 500, uint16(0), uint16(0), uint16(0), true);
        vm.mockCall(ANTC_POOL, abi.encodeWithSignature("slot0()"), pushed);
        vm.expectRevert(abi.encodeWithSelector(IArena.ArenaNotReady.selector, "stock price moved"));
        room.settle(id);
    }

    function test_fork_badSaltRejected() public {
        uint256 id = _war(ANTC);
        IArena.LaunchParams memory p = _winner(id);
        bytes32 good = _mineSalt(p);
        vm.expectRevert(ClankerArena.BadSalt.selector);
        arena.registerSalt(p, bytes32(uint256(good) + 1));
    }

    function test_fork_gasFloorIsEnoughToLaunch() public {
        uint256 id = _war(NVDAC);
        IArena.LaunchParams memory p = _winner(id);
        arena.registerSalt(p, _mineSalt(p));
        vm.warp(block.timestamp + 1 hours);
        room.settle{gas: room.launchGas() + 300_000}(id); // just above the floor
        assertTrue(room.getWar(id).launched, "the floor leaves the launch enough gas");
    }

    function test_fork_overCapPairsWithUsdc() public {
        vm.prank(admin);
        arena.setRoute(ANTC, ClankerArena.Route(4, ANTC_POOL, 0, 10, 100e6)); // war below backs 400 USDC
        uint256 id = _war(ANTC);
        IArena.LaunchParams memory p = _winner(id);
        arena.registerSalt(p, _mineSalt(p));
        // Succeeding here proves the stock leg was skipped: a fork can't execute Base's stock contracts.
        _settleAndCheck(id);
    }

    function test_fork_lowGasCannotForceRefund() public {
        uint256 id = _war(ANTC);
        IArena.LaunchParams memory p = _winner(id);
        arena.registerSalt(p, _mineSalt(p));
        vm.warp(block.timestamp + 1 hours);
        vm.expectRevert(WarRoom.LowGas.selector);
        room.settle{gas: 2_000_000}(id);
    }
}
