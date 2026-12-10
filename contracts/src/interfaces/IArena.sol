// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title IArena
/// @notice A launchpad adapter. Each partner launchpad (Clanker, o1, Sento, BaseStonk, Stonks Exchange...)
///         gets one adapter that launches a coin paired with a tokenized stock and makes a first buy.
interface IArena {
    /// @notice An adapter reverts with this when it can't launch yet but may later (missing salt, price moved).
    ///         WarRoom lets it revert `settle` instead of refunding, so nobody can force a refund with it.
    error ArenaNotReady(string why);

    struct LaunchParams {
        string name;
        string symbol;
        string uri; // metadata / image URI of the winning meme
        address pairedStock; // tokenized stock the coin trades against
        address creator; // meme creator, receives creator rewards where the launchpad supports it
    }

    /// @notice Launch `p` and spend `usdcAmount` (already transferred to the adapter) on a first buy.
    /// @return coin The launched coin.
    /// @return coinsBought Coins bought with `usdcAmount`, sent to `recipient`.
    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought);

    /// @notice Human-readable name of the launchpad behind this adapter.
    function arenaName() external view returns (string memory);
}
