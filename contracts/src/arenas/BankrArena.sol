// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {StockQuoteArena} from "./StockQuoteArena.sol";
import {IBankrLaunchFactory, IBankrLaunchSettings, IBankrLaunchpadRegistry} from "../interfaces/IBankr.sol";

/// @title BankrArena
/// @notice Launches a war's winning meme through Bankr's launch suite (BankrLaunchFactory, Uniswap v4 + the Bankr
///         hook) on an open launchpad, and spends the winners' USDC on the dev buy in the same transaction. The coin is
///         quoted in the war's stock when Bankr lists it (CHAINLINK-priced, allowed by the pad) and a USDC -> stock route
///         is set, else in USDC. The meme creator is the coin's only fee recipient; the coins go to WarRoom.
/// @dev Open pads (signer 0) need no Bankr signature: pad 20 is open today. Bellwar's own pad is one
///      `registry.register(address(0), [treasury], [shareWad], uri)` away (0.01 ETH bond), then `setLaunchpad(id, ...)`.
contract BankrArena is StockQuoteArena {
    using SafeERC20 for IERC20;

    uint8 internal constant SIGNED = 2; // a quote priced by Bankr's own attestation: not usable here
    uint8 internal constant FDV_KNOB = 18; // the pad's start FDV window, in whole USD
    int24 internal constant TICK_SPACING = 200;
    int24 internal constant TICKS_PER_DOUBLING = 7000; // 1.0001^7000 = 2.01, a multiple of the spacing
    uint24 internal constant STEADY_FEE_PIPS = 10_000; // 1% swap fee, Bankr's default steady rate
    uint16 public constant MAX_PAD_SHARE_BPS = 2000; // pad 20 takes 20% of the creator side
    bytes4 internal constant VANITY_TAKEN = 0xfba9a156; // IBankrLaunchpadRegistry.VanityTaken()

    IBankrLaunchFactory public immutable factory;
    IBankrLaunchSettings public immutable settings;
    IBankrLaunchpadRegistry public immutable registry;

    uint64 public launchpadId;
    /// @notice The most the pad's payees may take of each coin's creator side; the launch reverts if the pad asks more.
    uint16 public maxOperatorShareBps;
    /// @notice The coin starts at an FDV of at least `usdcAmount * fdvMultiple`, so the dev buy takes about
    ///         1/fdvMultiple of supply: under Bankr's 2% dev-buy and wallet cap.
    uint32 public fdvMultiple = 100;
    /// @notice Lowest start FDV in whole USD (the pad's window floor applies too).
    uint64 public minStartFdvUsd = 10_000;
    uint256 public nonce;

    event LaunchpadSet(uint64 id, uint16 maxOperatorShareBps);
    event StartPriceSet(uint32 fdvMultiple, uint64 minStartFdvUsd);

    constructor(
        IBankrLaunchFactory factory_,
        IERC20 usdc_,
        address router_,
        address owner_,
        uint64 launchpadId_,
        uint16 maxOperatorShareBps_
    ) StockQuoteArena(usdc_, router_, owner_) {
        if (address(factory_) == address(0)) revert BadParam();
        factory = factory_;
        settings = IBankrLaunchSettings(factory_.settings());
        registry = IBankrLaunchpadRegistry(factory_.launchpadRegistry());
        _setLaunchpad(launchpadId_, maxOperatorShareBps_);
    }

    function arenaName() external pure returns (string memory) {
        return "Bankr";
    }

    // ---------------------------------------------------------------- launch

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        if (msg.sender != router) revert OnlyRouter();
        _checkOpen();

        // Quote in the stock only when Bankr can price it without its own signature; never swap first otherwise.
        address quote = quoteFor(p.pairedStock, usdcAmount);
        if (quote != address(usdc) && !_quotable(quote)) quote = address(usdc);
        if (quote == address(usdc) && !_quotable(quote)) revert ArenaNotReady("usdc not quotable");
        uint256 amount = usdcAmount;
        if (quote != address(usdc)) (, amount) = _toQuote(p.pairedStock, usdcAmount);

        IBankrLaunchFactory.LaunchParams memory lp = _params(p, quote, amount, _startTick(quote, usdcAmount));
        IERC20(quote).forceApprove(address(factory), amount);
        coin = _launch(lp);
        IERC20(quote).forceApprove(address(factory), 0);

        coinsBought = _sendCoins(coin, recipient); // a brand-new token: all of it came from the dev buy
        _sweep(quote, recipient);
        if (quote != address(usdc)) _sweep(address(usdc), recipient);
        emit Launched(coin, p.pairedStock, p.creator, quote, usdcAmount, coinsBought);
    }

    // ---------------------------------------------------------------- views

    /// @notice The start tick for a launch of `usdcAmount` quoted in `quote`: the pad's FDV floor plus one doubling per
    ///         7000 ticks up to the target FDV, rounded inward to the spacing and kept inside the pad's window.
    function startTick(address quote, uint256 usdcAmount) external view returns (int24) {
        return _startTick(quote, usdcAmount);
    }

    // ---------------------------------------------------------------- admin

    /// @notice Pick the (open) launchpad. `maxShareBps` must cover what its payees take, or every launch reverts.
    function setLaunchpad(uint64 id, uint16 maxShareBps) external onlyOwner {
        _setLaunchpad(id, maxShareBps);
    }

    function setStartPrice(uint32 multiple, uint64 minFdvUsd) external onlyOwner {
        if (multiple < 50) revert BadParam(); // below 50x the dev buy can pass Bankr's 2% cap
        fdvMultiple = multiple;
        minStartFdvUsd = minFdvUsd;
        emit StartPriceSet(multiple, minFdvUsd);
    }

    // ---------------------------------------------------------------- internal

    function _setLaunchpad(uint64 id, uint16 maxShareBps) internal {
        // Pad 0 is Bankr's and always signed. The cap keeps the owner from routing the creator's fees to its own pad.
        if (id == 0 || maxShareBps > MAX_PAD_SHARE_BPS) revert BadParam();
        launchpadId = id;
        maxOperatorShareBps = maxShareBps;
        emit LaunchpadSet(id, maxShareBps);
    }

    /// @dev Conditions Bankr or the pad operator can lift later: WarRoom waits (then refunds after its grace).
    function _checkOpen() internal view {
        if (factory.paused()) revert ArenaNotReady("bankr paused");
        if (factory.launchGated()) revert ArenaNotReady("bankr launches gated");
        IBankrLaunchpadRegistry.Launchpad memory pad = registry.getLaunchpad(launchpadId);
        if (pad.paused) revert ArenaNotReady("pad paused");
        if (pad.signer != address(0)) revert ArenaNotReady("pad needs a signature");
    }

    function _quotable(address quote) internal view returns (bool) {
        IBankrLaunchSettings.QuoteTerms memory t = settings.quoteTerms(quote);
        return t.allowed && t.mode != 0 && t.mode != SIGNED && settings.isQuoteAllowed(launchpadId, quote);
    }

    function _startTick(address quote, uint256 usdcAmount) internal view returns (int24 tick) {
        int24 lowest;
        int24 highest;
        IBankrLaunchFactory.PriceAttestation memory none;
        try settings.startTickBounds(launchpadId, quote, 0, none) returns (int24 lo, int24 hi) {
            (lowest, highest) = (lo, hi);
        } catch {
            revert ArenaNotReady("no quote price"); // a stale Chainlink feed
        }
        uint256 floorUsd = settings.knobOf(launchpadId, FDV_KNOB).min;
        uint256 target = Math.max(usdcAmount * fdvMultiple / 1e6, minStartFdvUsd);
        uint256 doublings = target > floorUsd ? Math.log2(Math.ceilDiv(target, floorUsd), Math.Rounding.Ceil) : 0;
        // forge-lint: disable-next-line(unsafe-typecast) at most 256 doublings
        tick = _roundUp(lowest) + int24(int256(doublings)) * TICKS_PER_DOUBLING;
        int24 top = highest - _mod(highest);
        if (tick > top) tick = top;
    }

    /// @dev The salt is the meme plus a counter, so two identical memes never collide. About 1 salt in 4096 gives a
    ///      token ending in `…ba3`, Bankr pad 0's suffix, which other pads may not launch: retry with the next salt
    ///      (cheaper than predicting the address, which costs a second `resolve` on every launch).
    function _launch(IBankrLaunchFactory.LaunchParams memory lp) internal returns (address) {
        while (true) {
            lp.salt = keccak256(abi.encode(lp.name, lp.symbol, lp.metadataUri, ++nonce));
            try factory.launch(lp) returns (IBankrLaunchFactory.LaunchResult memory r) {
                return r.token;
            } catch (bytes memory reason) {
                if (bytes4(reason) != VANITY_TAKEN) {
                    assembly ("memory-safe") {
                        revert(add(reason, 32), mload(reason))
                    }
                }
            }
        }
    }

    function _params(LaunchParams calldata p, address quote, uint256 amount, int24 tick)
        internal
        view
        returns (IBankrLaunchFactory.LaunchParams memory lp)
    {
        IBankrLaunchFactory.FeeRecipient[] memory fr = new IBankrLaunchFactory.FeeRecipient[](1);
        fr[0] = IBankrLaunchFactory.FeeRecipient(p.creator, 10_000);
        // A flat 1% fee from the first block: no anti-snipe decay for the backers' own dev buy to pay.
        IBankrLaunchFactory.FeeSchedule memory fee = IBankrLaunchFactory.FeeSchedule(STEADY_FEE_PIPS, STEADY_FEE_PIPS, 0);
        lp.name = p.name;
        lp.symbol = p.symbol;
        lp.metadataUri = p.uri;
        lp.quote = quote;
        lp.expectedStartTick = tick;
        lp.deadline = block.timestamp;
        lp.econ.buy = fee;
        lp.econ.sell = fee;
        lp.feeRecipients = fr;
        lp.allowOpenCodeFeeRecipients = true; // creators are often smart wallets
        lp.vestingRecipient = p.creator; // nothing vests; the default (this contract) has code and is refused
        lp.allowCodeVestingRecipient = true;
        lp.devBuyAmountIn = amount;
        // 1: the pool is created in this call, so nobody trades before the buy. The stock leg is TWAP-guarded.
        lp.devBuyMinOut = 1;
        lp.launchpadId = launchpadId;
        lp.maxOperatorShareBps = maxOperatorShareBps;
    }

    function _roundUp(int24 t) internal pure returns (int24) {
        int24 m = _mod(t);
        return m == 0 ? t : t - m + TICK_SPACING;
    }

    /// @dev Non-negative remainder.
    function _mod(int24 t) internal pure returns (int24 m) {
        m = t % TICK_SPACING;
        if (m < 0) m += TICK_SPACING;
    }
}
