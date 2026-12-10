// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {BaseTest} from "./Base.t.sol";
import {WarRoom} from "../src/WarRoom.sol";

/// @dev Random sequences of wars, backing, time, settlement and claims.
contract Handler is Test {
    WarRoom room;
    IERC20 usdc;
    address stock;
    address agent;
    address[3] actors;

    constructor(WarRoom room_, IERC20 usdc_, address stock_, address agent_, address[3] memory actors_) {
        room = room_;
        usdc = usdc_;
        stock = stock_;
        agent = agent_;
        actors = actors_;
    }

    function open() external {
        if (room.warCount() >= 6) return;
        WarRoom.MemeInput[] memory c = new WarRoom.MemeInput[](3);
        for (uint256 i; i < 3; i++) {
            c[i] = WarRoom.MemeInput("Meme", "MEME", "uri", address(uint160(0xC0 + i)));
        }
        vm.prank(agent);
        room.createWar(stock, "bell", 1 hours, 0, c);
    }

    function back(uint256 a, uint256 war, uint256 meme, uint256 amount) external {
        uint256 n = room.warCount();
        if (n == 0) return;
        war = bound(war, 0, n - 1);
        if (block.timestamp >= room.getWar(war).closesAt) return;
        address u = actors[a % 3];
        uint256 bal = usdc.balanceOf(u);
        if (bal < 1e6) return;
        vm.prank(u);
        room.back(war, bound(meme, 0, 2), bound(amount, 1e6, bal));
    }

    function warp(uint256 s) external {
        vm.warp(block.timestamp + bound(s, 1, 90 minutes));
    }

    function settle(uint256 war) external {
        uint256 n = room.warCount();
        if (n == 0) return;
        WarRoom.War memory w = room.getWar(war = bound(war, 0, n - 1));
        if (w.settled || block.timestamp < w.closesAt) return;
        room.settle(war);
    }

    function claim(uint256 a, uint256 war) external {
        uint256 n = room.warCount();
        if (n == 0) return;
        war = bound(war, 0, n - 1);
        address u = actors[a % 3];
        if (!room.getWar(war).settled || room.claimed(war, u)) return;
        (uint256 coins, uint256 refund) = room.claimable(war, u);
        if (coins == 0 && refund == 0) return;
        vm.prank(u);
        room.claim(war);
    }
}

contract WarRoomInvariantTest is BaseTest {
    Handler handler;

    function setUp() public override {
        super.setUp();
        handler = new Handler(room, usdc, address(nvda), agent, [alice, bob, carol]);
        targetContract(address(handler));
    }

    /// @notice WarRoom always holds enough USDC for every refund it owes on settled wars.
    function invariant_solvent() public view {
        uint256 owed;
        address[3] memory users = [alice, bob, carol];
        for (uint256 w; w < room.warCount(); w++) {
            if (!room.getWar(w).settled) continue;
            for (uint256 i; i < 3; i++) {
                if (room.claimed(w, users[i])) continue;
                (, uint256 refund) = room.claimable(w, users[i]);
                owed += refund;
            }
        }
        assertGe(usdc.balanceOf(address(room)), owed);
    }

    /// @notice After every war settles and everyone claims, nothing is left behind.
    function afterInvariant() public {
        vm.warp(block.timestamp + 2 hours);
        address[3] memory users = [alice, bob, carol];
        for (uint256 w; w < room.warCount(); w++) {
            WarRoom.War memory war = room.getWar(w);
            if (!war.settled) room.settle(w);
            for (uint256 i; i < 3; i++) {
                (uint256 coins, uint256 refund) = room.claimable(w, users[i]);
                if (room.claimed(w, users[i]) || coins + refund == 0) continue;
                vm.prank(users[i]);
                room.claim(w);
            }
            war = room.getWar(w);
            if (war.launched) assertLe(IERC20(war.coin).balanceOf(address(room)), 3, "coin dust only");
        }
        assertEq(usdc.balanceOf(address(room)), 0, "all USDC paid out");
    }
}
