// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {StockQuoteArena} from "./StockQuoteArena.sol";
import {IStonksLauncher} from "../interfaces/IStonks.sol";

/// @title StonksArena
/// @notice The FOMO arena: launches a war's winning meme on Stonks Exchange (Base mainnet), priced against the
///         war's tokenized stock, and spends all the winners' USDC on the coin's first buy in the same
///         transaction. The war's backers are the coin's first buyers: the coins go to WarRoom, which pays them
///         out pro rata to what each backer put in. Nobody can buy before them, since the pool is created in
///         that same call. The meme creator is the coin's fee owner and collects its creator fees.
/// @dev Stonks Exchange places the whole supply single-sided and full range on a new Aerodrome Slipstream pool,
///      LP locked forever in its fee locker. The dev buy is pulled from this contract with `transferFrom`; the
///      coins, coin dust, unspent quote and any ETH come back here and are forwarded to the recipient.
contract StonksArena is StockQuoteArena, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 internal constant DEFAULT_SUPPLY = 1e27;

    IStonksLauncher public immutable launcher;
    /// @notice The launch tier (tick spacing): 80 = 1% fee, 500 = 2%, 150 = 3%.
    int24 public tickSpacing;
    /// @notice The platform share of the tier when it was set. A launch waits if Stonks raises it.
    uint16 public maxPlatformBps;

    event TierSet(int24 tickSpacing, uint16 platformBps);

    constructor(IStonksLauncher launcher_, IERC20 usdc_, address router_, address owner_, int24 tickSpacing_)
        StockQuoteArena(usdc_, router_, owner_)
    {
        if (address(launcher_) == address(0)) revert BadParam();
        launcher = launcher_;
        _setTier(tickSpacing_);
    }

    function arenaName() external pure returns (string memory) {
        return "Stonks Exchange";
    }

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        nonReentrant
        returns (address coin, uint256 coinsBought)
    {
        (, uint16 bps, bool enabled) = launcher.tiers(tickSpacing);
        if (!enabled || bps > maxPlatformBps) revert ArenaNotReady("stonks tier changed");
        if (launcher.launchFeeWei() != 0) revert ArenaNotReady("stonks launch fee");

        (address quote, uint256 amount) = _toQuote(p.pairedStock, usdcAmount);
        uint256 supply = launcher.enforcedSupply();
        IStonksLauncher.LaunchParams memory lp = IStonksLauncher.LaunchParams({
            name: p.name,
            symbol: p.symbol,
            totalSupply: supply == 0 ? DEFAULT_SUPPLY : supply,
            quote: quote,
            tickSpacing: tickSpacing,
            devBuyQuote: amount,
            // The pool opens in this same call, so nobody trades before the buy. The USDC -> stock leg is
            // protected by the TWAP check in `_toQuote`.
            minDevBuyTokens: 1,
            userSalt: bytes32(0), // a public salt would let anyone pre-create the pool and block the launch
            maxLaunchFeeWei: 0,
            maxPlatformBps: maxPlatformBps,
            feeOwner: p.creator,
            quoteOnly: false
        });

        IERC20(quote).forceApprove(address(launcher), amount);
        (coin,) = launcher.launchWithMeta(lp, IStonksLauncher.Meta(p.uri, "", p.uri, "", "", ""));
        IERC20(quote).forceApprove(address(launcher), 0);

        coinsBought = _sendCoins(coin, recipient); // a brand-new token: all of it came from this buy
        _sweep(quote, recipient);
        emit Launched(coin, p.pairedStock, p.creator, quote, usdcAmount, coinsBought);
    }

    function setTier(int24 tickSpacing_) external onlyOwner {
        _setTier(tickSpacing_);
    }

    function _setTier(int24 tickSpacing_) internal {
        (, uint16 bps, bool enabled) = launcher.tiers(tickSpacing_);
        if (!enabled) revert BadParam();
        tickSpacing = tickSpacing_;
        maxPlatformBps = bps;
        emit TierSet(tickSpacing_, bps);
    }

    /// @dev The launcher refunds unused ETH to the caller. None is ever sent; this keeps such a refund from reverting.
    receive() external payable {}
}
