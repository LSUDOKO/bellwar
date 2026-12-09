// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {SeasonPoints} from "../src/SeasonPoints.sol";

contract SeasonPointsTest is Test {
    SeasonPoints pts;
    address admin = makeAddr("admin");
    address awarder = makeAddr("awarder");
    address u = makeAddr("user");

    function setUp() public {
        vm.warp(1_765_000_000);
        pts = new SeasonPoints(admin, 1);
        bytes32 role = pts.AWARDER_ROLE();
        vm.prank(admin);
        pts.grantRole(role, awarder);
    }

    function test_streakGrowsDailyAndResets() public {
        vm.startPrank(awarder);
        pts.award(u, 10, "x"); // day 1: +5 bonus
        pts.award(u, 10, "x"); // same day: no bonus
        assertEq(pts.pointsOf(u), 25);
        vm.warp(block.timestamp + 1 days);
        pts.award(u, 0, "x"); // day 2: +10
        (, uint32 streak, uint32 best,) = pts.players(u);
        assertEq(streak, 2);
        assertEq(best, 2);
        vm.warp(block.timestamp + 3 days);
        pts.award(u, 0, "x"); // gap: reset to 1, +5
        (, streak, best,) = pts.players(u);
        assertEq(streak, 1);
        assertEq(best, 2);
        assertEq(pts.pointsOf(u), 40);
        vm.stopPrank();
    }

    function test_onlyAwarder() public {
        vm.expectRevert();
        pts.award(u, 10, "x");
    }

    function test_tiersAndPaging() public {
        vm.startPrank(awarder);
        pts.award(u, 495, "x");
        assertEq(pts.tierOf(u), 2);
        pts.award(makeAddr("v"), 1, "x");
        vm.stopPrank();
        (address[] memory users, uint256[] memory points,) = pts.page(0, 10);
        assertEq(users.length, 2);
        assertEq(points[0], 500);
        (users,,) = pts.page(5, 10);
        assertEq(users.length, 0);
    }
}
