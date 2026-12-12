// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice The part of SENTO's Launchpad (Base mainnet proxy 0x0b23B93E451311C8E827d8F0e62DF4A19112d6e0) used by
///         SentoArena. The implementation is not verified; this ABI comes from SENTO's reference client and was
///         checked by simulation against the live proxy.
interface ISento {
    struct QuoteAlloc {
        address quote; // address(0) = ETH
        uint16 weightBps;
    }

    struct FirstBuy {
        uint256 amountIn;
        uint256 amountOutMin;
    }

    struct CreateParams {
        string name;
        string symbol;
        string tokenURI;
        bytes32 salt; // scoped by the launchpad as keccak256(abi.encode(msg.sender, salt))
        uint16 feeConfigId; // 1 Classic, 5 Staking, 6 Tax
        QuoteAlloc[] quotes;
        FirstBuy[] firstBuys; // must not be empty
        bytes[] priceProofs; // one per quote; empty bytes for ETH / USDC
        address[] creatorRecipients; // up to 5; empty for Staking
        uint16[] creatorBps; // sums to 10000
        uint16 buyTaxBps;
        uint16 sellTaxBps;
        uint16 holderRewardsBps;
        uint256 deadline;
    }

    /// @notice Creates the token and runs the first buy for msg.sender. A first buy larger than the bonding curve
    ///         fills the curve, graduates the token to Uniswap v4 in the same call and refunds the rest.
    function createToken(CreateParams calldata p) external payable returns (address token);

    /// @notice Buys on the bonding curve for `to`, pulling `amountIn` of the quote from msg.sender. Past the curve's
    ///         end it graduates the token and refunds the rest to msg.sender. Reverts TradingClosed once graduated.
    function buy(address token, address to, uint256 amountIn, uint256 amountOutMin, uint256 deadline)
        external
        payable
        returns (uint256 amountOut);
}
