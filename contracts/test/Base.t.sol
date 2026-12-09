// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {MockStockToken} from "../src/mocks/MockStockToken.sol";
import {MockArena} from "../src/arenas/MockArena.sol";
import {LaunchRouter} from "../src/LaunchRouter.sol";
import {SeasonPoints} from "../src/SeasonPoints.sol";
import {WarRoom} from "../src/WarRoom.sol";

abstract contract BaseTest is Test {
    MockUSDC usdc;
    MockStockToken nvda;
    LaunchRouter router;
    MockArena arena;
    SeasonPoints pts;
    WarRoom room;

    address admin = makeAddr("admin");
    address agent = makeAddr("agent");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");
    address creatorA = makeAddr("creatorA");
    address creatorB = makeAddr("creatorB");

    function setUp() public virtual {
        vm.warp(1_765_000_000);
        usdc = new MockUSDC();
        nvda = new MockStockToken("NVIDIA xStock (test)", "NVDAc", 180e8);
        router = new LaunchRouter(usdc, admin);
        arena = new MockArena(usdc, address(router), "Mock Arena");
        pts = new SeasonPoints(admin, 1);
        room = new WarRoom(usdc, router, pts, admin);

        vm.startPrank(admin);
        router.addArena(arena);
        router.grantRole(router.LAUNCHER_ROLE(), address(room));
        pts.grantRole(pts.AWARDER_ROLE(), address(room));
        room.grantRole(room.OPERATOR_ROLE(), agent);
        vm.stopPrank();

        address[3] memory users = [alice, bob, carol];
        for (uint256 i; i < 3; i++) {
            vm.prank(users[i]);
            usdc.faucet();
            vm.prank(users[i]);
            usdc.approve(address(room), type(uint256).max);
        }
    }

    function _candidates() internal view returns (WarRoom.MemeInput[] memory c) {
        c = new WarRoom.MemeInput[](2);
        c[0] = WarRoom.MemeInput("AI Factory", "FACTORY", "ipfs://a", creatorA);
        c[1] = WarRoom.MemeInput("Leather Jacket", "JACKET", "ipfs://b", creatorB);
    }

    function _openWar() internal returns (uint256 id) {
        vm.prank(agent);
        id = room.createWar(address(nvda), "NVDA +6.2% after earnings", 1 hours, 0, _candidates());
    }

    function _back(address u, uint256 war, uint256 meme, uint256 amt) internal {
        vm.prank(u);
        room.back(war, meme, amt);
    }
}
