// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IArena} from "./interfaces/IArena.sol";

/// @title LaunchRouter
/// @notice Registry of Arenas (launchpad adapters) and the single entry point WarRoom uses to launch winners.
contract LaunchRouter is AccessControl {
    using SafeERC20 for IERC20;

    bytes32 public constant LAUNCHER_ROLE = keccak256("LAUNCHER_ROLE");

    IERC20 public immutable usdc;

    struct ArenaInfo {
        IArena adapter;
        bool active;
    }

    ArenaInfo[] public arenas;

    event ArenaAdded(uint256 indexed arenaId, address adapter, string name);
    event ArenaStatus(uint256 indexed arenaId, bool active);
    event Routed(uint256 indexed arenaId, address indexed coin, uint256 usdcAmount, uint256 coinsBought);

    error UnknownArena(uint256 arenaId);
    error ArenaInactive(uint256 arenaId);

    constructor(IERC20 usdc_, address admin) {
        usdc = usdc_;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function addArena(IArena adapter) external onlyRole(DEFAULT_ADMIN_ROLE) returns (uint256 arenaId) {
        arenaId = arenas.length;
        arenas.push(ArenaInfo({adapter: adapter, active: true}));
        emit ArenaAdded(arenaId, address(adapter), adapter.arenaName());
    }

    function setArenaActive(uint256 arenaId, bool active) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (arenaId >= arenas.length) revert UnknownArena(arenaId);
        arenas[arenaId].active = active;
        emit ArenaStatus(arenaId, active);
    }

    function arenaCount() external view returns (uint256) {
        return arenas.length;
    }

    function isActive(uint256 arenaId) public view returns (bool) {
        return arenaId < arenas.length && arenas[arenaId].active;
    }

    /// @notice Pull `usdcAmount` from the caller and launch on `arenaId`; coins go to `recipient`.
    function launch(uint256 arenaId, IArena.LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        onlyRole(LAUNCHER_ROLE)
        returns (address coin, uint256 coinsBought)
    {
        if (arenaId >= arenas.length) revert UnknownArena(arenaId);
        ArenaInfo memory a = arenas[arenaId];
        if (!a.active) revert ArenaInactive(arenaId);

        usdc.safeTransferFrom(msg.sender, address(a.adapter), usdcAmount);
        (coin, coinsBought) = a.adapter.launch(p, usdcAmount, recipient);
        emit Routed(arenaId, coin, usdcAmount, coinsBought);
    }
}
