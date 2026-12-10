// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ISeasonPoints} from "./interfaces/ISeasonPoints.sol";

/// @title SeasonPoints
/// @notice Soulbound (non-transferable) season points with daily streaks and badge tiers.
/// @dev Points only move through `award`, called by WarRoom. There is no transfer function by design.
contract SeasonPoints is ISeasonPoints, AccessControl {
    bytes32 public constant AWARDER_ROLE = keccak256("AWARDER_ROLE");

    uint256 public immutable season;

    struct Player {
        uint128 points;
        uint32 streak; // consecutive UTC days with activity
        uint32 bestStreak;
        uint64 lastDay; // UTC day index of last activity
    }

    mapping(address => Player) public players;
    address[] public roster;
    uint256 public totalPoints;

    event Awarded(
        address indexed user, uint256 amount, bytes32 indexed reason, uint256 total, uint256 streak
    );

    constructor(address admin, uint256 season_) {
        season = season_;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    /// @notice Award points. The first activity of each UTC day extends the streak and adds a streak bonus
    ///         of 5 points per streak day, capped at 50.
    function award(address user, uint256 amount, bytes32 reason) external onlyRole(AWARDER_ROLE) {
        Player storage pl = players[user];
        if (pl.lastDay == 0 && pl.points == 0) roster.push(user);

        uint64 today = uint64(block.timestamp / 1 days);
        if (pl.lastDay != today) {
            pl.streak = pl.lastDay + 1 == today ? pl.streak + 1 : 1;
            if (pl.streak > pl.bestStreak) pl.bestStreak = pl.streak;
            pl.lastDay = today;
            uint256 bonus = uint256(pl.streak) * 5;
            amount += bonus > 50 ? 50 : bonus;
        }
        pl.points += uint128(amount);
        totalPoints += amount;
        emit Awarded(user, amount, reason, pl.points, pl.streak);
    }

    function pointsOf(address user) external view returns (uint256) {
        return players[user].points;
    }

    function rosterLength() external view returns (uint256) {
        return roster.length;
    }

    /// @notice Badge tier: 0 none, 1 Bell Hop (100+), 2 Ringer (500+), 3 War Chief (2000+), 4 Bellwarlord (10000+).
    function tierOf(address user) public view returns (uint8) {
        uint256 p = players[user].points;
        if (p >= 10_000) return 4;
        if (p >= 2_000) return 3;
        if (p >= 500) return 2;
        if (p >= 100) return 1;
        return 0;
    }

    /// @notice Paged read of the roster with points, for leaderboards.
    function page(uint256 offset, uint256 limit)
        external
        view
        returns (address[] memory users, uint256[] memory points, uint256[] memory streaks)
    {
        uint256 n = roster.length;
        if (offset >= n) return (users, points, streaks);
        uint256 end = offset + limit > n ? n : offset + limit;
        users = new address[](end - offset);
        points = new uint256[](end - offset);
        streaks = new uint256[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            address u = roster[i];
            users[i - offset] = u;
            points[i - offset] = players[u].points;
            streaks[i - offset] = players[u].streak;
        }
    }
}
