// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice Minimal view of the Stonks Exchange launcher (StonksExchangeLauncherV2, UUPS proxy on Base
///         at 0xD58a240995405941cdbA41cd35d7920F2B212B4a). Field order matches the verified source.
interface IStonksLauncher {
    struct LaunchParams {
        string name;
        string symbol;
        uint256 totalSupply; // must equal enforcedSupply() when that is non-zero
        address quote; // must be enabled in quoteRegistry()
        int24 tickSpacing; // the tier
        uint256 devBuyQuote; // quote pulled from msg.sender with transferFrom and spent on the first buy
        uint256 minDevBuyTokens;
        bytes32 userSalt; // 0 = derived from a nonce and the previous blockhash
        uint256 maxLaunchFeeWei;
        uint16 maxPlatformBps;
        address feeOwner; // receives and controls the creator fee share; 0 = msg.sender
        bool quoteOnly;
    }

    struct Meta {
        string image;
        string banner;
        string description;
        string website;
        string twitter;
        string telegram;
    }

    function launchWithMeta(LaunchParams calldata p, Meta calldata meta)
        external
        payable
        returns (address token, uint256 tokenId);

    function tiers(int24 tickSpacing) external view returns (uint24 expectedFeePips, uint16 platformBps, bool enabled);
    function enforcedSupply() external view returns (uint256);
    function launchFeeWei() external view returns (uint256);
    function quoteRegistry() external view returns (IStonksQuoteRegistry);
}

interface IStonksQuoteRegistry {
    function isEnabled(address quote) external view returns (bool);
}
