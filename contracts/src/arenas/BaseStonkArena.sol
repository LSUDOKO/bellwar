// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {StockQuoteArena} from "./StockQuoteArena.sol";
import {IBaseStonkLauncher, IBaseStonkRegistry} from "../interfaces/IBaseStonk.sol";

/// @title BaseStonkArena
/// @notice The Dividend Arena: launches a war's winning meme on BaseStonk (AdvancedLauncherV7, Uniswap v4 hook) paired
///         with the war's tokenized stock, and spends the winners' USDC on the first buy in the same transaction.
///         Part of every trade's tax goes to a HolderRewards tracker that pays the coin's holders in the stock: the
///         pair itself when the coin trades against the stock, or a renounced one-stock basket when it falls back to
///         USDC. The meme creator gets the rest of the tax as the launch's payee; the coins go to WarRoom.
/// @dev BaseStonk sends a launch's first buy to `LaunchParams.creator`, so the adapter launches as the creator and
///      forwards the coins. An unvested first buy may not exceed 10% of supply (the launcher reverts), so the opening
///      market cap scales with the war: `capMultiple` times the USDC spent, which buys about 1/capMultiple of the
///      coin. Above the launcher's 250k USD cap only the part that fits is swapped and spent; the rest of the USDC
///      goes back to WarRoom. The token must sort below the pair: the launcher deploys it with CREATE2 from its own embedded
///      creation code, which this contract reads with EXTCODECOPY to try salts on chain.
contract BaseStonkArena is StockQuoteArena {
    using SafeERC20 for IERC20;

    uint256 public constant SUPPLY = 1_000_000_000e18;
    uint256 public constant MAX_MARKET_CAP_USD = 250_000; // AdvancedLauncherV7.MAX_MARKET_CAP_USD
    uint256 internal constant MAX_SALT_TRIES = 64;

    struct Settings {
        uint16 buyTaxBps; // <= 1_000 (BaseStonk's cap)
        uint16 sellTaxBps; // <= 1_000
        uint16 burnBps; // share of the tax burnt
        uint16 liquidityBps; // share of the tax added to the pool
        uint16 rewardsBps; // share of the rest holders get in the stock (0 = no tracker, saves ~5.3M gas)
        uint16 capMultiple; // opening market cap = capMultiple x USDC spent; >= 10 keeps the buy under 10%
        uint32 minMarketCapUsd; // floor for small wars, whole USD
    }

    IBaseStonkLauncher public immutable launcher;
    IBaseStonkRegistry public immutable registry;
    address public immutable poolManager;
    /// @notice Where AdvancedLaunchTokenV7's creation code sits inside the launcher's runtime code.
    uint256 public immutable tokenCodeOffset;
    uint256 public immutable tokenCodeLength;

    Settings public settings = Settings({
        buyTaxBps: 300,
        sellTaxBps: 300,
        burnBps: 0,
        liquidityBps: 0,
        rewardsBps: 5_000,
        capMultiple: 15,
        minMarketCapUsd: 2_500
    });

    event SettingsSet(Settings s);

    error NoPriceFeed(address pair);
    error WrongToken(address expected, address actual);

    constructor(
        IBaseStonkLauncher launcher_,
        IERC20 usdc_,
        address router_,
        address owner_,
        uint256 tokenCodeOffset_,
        uint256 tokenCodeLength_
    ) StockQuoteArena(usdc_, router_, owner_) {
        if (address(launcher_) == address(0) || tokenCodeLength_ == 0) revert BadParam();
        launcher = launcher_;
        registry = IBaseStonkRegistry(launcher_.registry());
        poolManager = launcher_.poolManager();
        tokenCodeOffset = tokenCodeOffset_;
        tokenCodeLength = tokenCodeLength_;
    }

    function arenaName() external pure returns (string memory) {
        return "BaseStonk";
    }

    function setSettings(Settings calldata s) external onlyOwner {
        if (
            s.buyTaxBps > 1_000 || s.sellTaxBps > 1_000 || uint256(s.burnBps) + s.liquidityBps >= 10_000
                || s.rewardsBps > 10_000 || s.capMultiple < 10 || s.minMarketCapUsd < 100
                || s.minMarketCapUsd > MAX_MARKET_CAP_USD
        ) revert BadParam();
        settings = s;
        emit SettingsSet(s);
    }

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        (uint256 capUsd, uint256 spend) = sizeLaunch(usdcAmount);
        address quote = quoteFor(p.pairedStock, spend);
        _checkFeed(quote);
        uint256 buy;
        (quote, buy) = _toQuote(p.pairedStock, spend); // reverts unless called by the router
        Settings memory s = settings;

        IBaseStonkLauncher.LaunchParams memory lp;
        lp.name = p.name;
        lp.symbol = p.symbol;
        lp.supply = SUPPLY;
        lp.metadataUri = p.uri;
        lp.creator = address(this); // the launcher sends the first buy here; forwarded to `recipient` below
        lp.pairToken = quote;
        lp.marketCapUsd = capUsd;
        lp.buyTaxBps = s.buyTaxBps;
        lp.sellTaxBps = s.sellTaxBps;
        lp.burnBps = s.burnBps;
        lp.liquidityBps = s.liquidityBps;
        lp.buyPair = buy;
        lp.rewardsBps = s.rewardsBps;
        if (quote != p.pairedStock) {
            // USDC-paired fallback: holders are still paid in the stock, through a basket nobody can change.
            lp.basket.tokens = new address[](1);
            lp.basket.tokens[0] = p.pairedStock;
            lp.basket.weights = new uint16[](1);
            lp.basket.weights[0] = 10_000;
        }
        lp.basket.renounceBasket = true; // this contract could never manage it
        address predicted;
        (lp.salt, predicted) = pickSalt(p, quote);

        IBaseStonkLauncher.Payee[] memory payees = new IBaseStonkLauncher.Payee[](1);
        payees[0] = IBaseStonkLauncher.Payee(
            p.creator == address(0) ? recipient : p.creator, uint16(10_000 - s.burnBps - s.liquidityBps)
        );

        IERC20(quote).forceApprove(address(launcher), buy);
        (coin,) = launcher.launch(lp, payees);
        IERC20(quote).forceApprove(address(launcher), 0);
        if (coin != predicted) revert WrongToken(predicted, coin);

        coinsBought = _sendCoins(coin, recipient); // a brand-new token: all of it came from this buy
        _sweep(quote, recipient); // anything the buy left
        _sweep(address(usdc), recipient); // the part over the 10% cap (see sizeLaunch)
        emit Launched(coin, p.pairedStock, p.creator, quote, usdcAmount, coinsBought);
    }

    /// @notice Opening market cap (whole USD) and how much of `usdcAmount` to spend on the first buy. Above
    ///         250_000 / capMultiple USDC only that much is spent (the 10% cap); the rest goes back to `recipient`.
    function sizeLaunch(uint256 usdcAmount) public view returns (uint256 capUsd, uint256 spend) {
        Settings memory s = settings;
        capUsd = usdcAmount * s.capMultiple / 1e6;
        spend = usdcAmount;
        if (capUsd < s.minMarketCapUsd) {
            capUsd = s.minMarketCapUsd;
        } else if (capUsd > MAX_MARKET_CAP_USD) {
            spend = usdcAmount * MAX_MARKET_CAP_USD / capUsd;
            capUsd = MAX_MARKET_CAP_USD;
        }
    }

    /// @notice The first salt that gives meme `p` (paired with `quote`) an unused address below `quote`.
    function pickSalt(LaunchParams calldata p, address quote) public view returns (bytes32 salt, address token) {
        bytes32 hash = tokenInitCodeHash(p);
        for (uint256 i; i < MAX_SALT_TRIES; ++i) {
            salt = bytes32(i);
            token = predictToken(hash, salt);
            if (token < quote && token.code.length == 0) return (salt, token);
        }
        revert ArenaNotReady("no salt sorts below pair");
    }

    /// @notice AdvancedLauncherV7's CREATE2 address for a token launched by this contract.
    function predictToken(bytes32 hash, bytes32 salt) public view returns (address) {
        bytes32 scoped = keccak256(abi.encode(address(this), salt));
        return address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(launcher), scoped, hash)))));
    }

    /// @notice Init code hash of meme `p`'s token: the launcher's embedded creation code plus constructor args.
    function tokenInitCodeHash(LaunchParams calldata p) public view returns (bytes32) {
        bytes memory args = abi.encode(
            p.name, p.symbol, SUPPLY, address(this), p.uri, address(launcher), uint16(0), poolManager
        );
        bytes memory code = new bytes(tokenCodeLength);
        address l = address(launcher);
        uint256 off = tokenCodeOffset;
        uint256 len = tokenCodeLength;
        assembly ("memory-safe") {
            extcodecopy(l, add(code, 32), off, len)
        }
        return keccak256(bytes.concat(code, args));
    }

    /// @dev The launcher prices the opening from BaseStonk's oracle. A stale feed (stock market closed) can clear
    ///      later, so it only delays settlement; a pair BaseStonk doesn't price at all lets WarRoom refund.
    function _checkFeed(address pair) internal view {
        (address feed,) = registry.feeds(pair);
        if (feed == address(0)) revert NoPriceFeed(pair);
        try registry.usdPerPair(pair) returns (uint256) {}
        catch {
            revert ArenaNotReady("pair price stale");
        }
    }
}
