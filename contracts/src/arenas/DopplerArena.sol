// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {StockQuoteArena} from "./StockQuoteArena.sol";
import {IDopplerAirlock, IDopplerBundler, IDopplerHookInitializer as DHI} from "../interfaces/IDoppler.sol";

/// @title DopplerArena
/// @notice Launches a war's winning meme on Doppler (Whetstone) the way Feel.cash does: a DERC20 with a 1B supply
///         on a Uniswap v4 multicurve pool run by Feel's Rehype hook, NoOp governance and migrator, Feel recorded
///         as the Airlock integrator. Doppler's Bundler creates the coin and makes the first buy with all the
///         winners' USDC (or the war's stock, when a route is set) in one call, and sends the coins to WarRoom.
/// @dev Not an official Feel.cash launch: Feel lists and settles fees only for launches made through its API.
///      Rehype's fees after Doppler's share go to `buybackDst`, which here is the meme creator instead of Feel's
///      collector. The pool shape depends on the quote's price and decimals, so the owner sets it per quote:
///      `pool` = abi.encode(int24 tickSpacing, int24 farTick, Curve[] curves) and `rehype` = the Rehype hook's
///      InitData (whose second word is the numeraire, third the buyback destination). Module addresses are
///      owner-set too, so the same contract runs on Base Sepolia's Doppler stack.
contract DopplerArena is StockQuoteArena, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 internal constant SUPPLY = 1e27; // 1B coins, all on the curve
    uint96 internal constant WAD = 1e18;

    struct Modules {
        IDopplerBundler bundler;
        address tokenFactory;
        address governanceFactory;
        address poolInitializer;
        address liquidityMigrator;
        address hook; // Rehype
        address integrator; // Feel.cash
    }

    struct Template {
        bytes pool;
        bytes rehype;
    }

    Modules public modules;
    mapping(address quote => Template) internal _templates;

    event ModulesSet(Modules modules);
    event TemplateSet(address indexed quote, bytes pool, bytes rehype);

    constructor(IERC20 usdc_, address router_, address owner_) StockQuoteArena(usdc_, router_, owner_) {}

    function arenaName() external pure returns (string memory) {
        return "Feel.cash (Doppler)";
    }

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        nonReentrant
        returns (address coin, uint256 coinsBought)
    {
        Modules memory m = modules;
        if (address(m.bundler) == address(0)) revert ArenaNotReady("doppler modules not set");
        if (_templates[quoteFor(p.pairedStock, usdcAmount)].rehype.length == 0) {
            revert ArenaNotReady("no doppler curve for quote");
        }
        (address quote, uint256 amount) = _toQuote(p.pairedStock, usdcAmount);
        if (amount > type(uint128).max) revert BadParam();

        IERC20(quote).forceApprove(address(m.bundler), amount);
        uint128 out;
        (coin,,,, out) = m.bundler.bundle(
            // forge-lint: disable-next-line(unsafe-typecast) checked against uint128 max above
            _createParams(m, p, quote), IDopplerBundler.VestingParams(false, 0, 0), uint128(amount), recipient
        );
        IERC20(quote).forceApprove(address(m.bundler), 0);
        coinsBought = out;
        // The Bundler reverts unless all of `amount` was spent, so nothing is left to sweep.
        emit Launched(coin, p.pairedStock, p.creator, quote, usdcAmount, coinsBought);
    }

    function _createParams(Modules memory m, LaunchParams calldata p, address quote)
        internal
        view
        returns (IDopplerAirlock.CreateParams memory)
    {
        Template storage t = _templates[quote];
        (int24 tickSpacing, int24 farTick, DHI.Curve[] memory curves) =
            abi.decode(t.pool, (int24, int24, DHI.Curve[]));
        address airlock = m.bundler.airlock();

        // Rehype pays its fees after Doppler's share to `buybackDst`: the meme creator.
        bytes memory rehype = t.rehype;
        address feeTo = p.creator == address(0) ? owner() : p.creator;
        assembly ("memory-safe") {
            mstore(add(rehype, 0x60), feeTo)
        }
        // The pool is locked for Doppler's protocol owner, which must hold the beneficiary shares. With a hook the
        // LP fee is 0, so this list earns nothing; Rehype collects the trading fee.
        DHI.BeneficiaryData[] memory owners = new DHI.BeneficiaryData[](1);
        owners[0] = DHI.BeneficiaryData(IDopplerAirlock(airlock).owner(), WAD);
        bytes memory poolData =
            abi.encode(DHI.InitData(0, tickSpacing, farTick, curves, owners, m.hook, rehype, ""));

        // DopplerERC20V1Factory: name, symbol, vesting schedules, beneficiaries, schedule ids, amounts, tokenURI,
        // maxBalanceLimit, balanceLimitEnd, controller, excludedFromBalanceLimit. No vesting, no limits.
        uint256[] memory none;
        bytes memory tokenData =
            abi.encode(p.name, p.symbol, none, none, none, none, p.uri, uint256(0), uint48(0), address(0), none);

        return IDopplerAirlock.CreateParams({
            initialSupply: SUPPLY,
            numTokensToSell: SUPPLY,
            numeraire: quote,
            tokenFactory: m.tokenFactory,
            tokenFactoryData: tokenData,
            governanceFactory: m.governanceFactory,
            governanceFactoryData: "",
            poolInitializer: m.poolInitializer,
            poolInitializerData: poolData,
            liquidityMigrator: m.liquidityMigrator,
            liquidityMigratorData: "",
            integrator: m.integrator,
            // The token is a clone at a salt-only address, so a predictable salt would let anyone take it first and
            // block the launch for good. The previous blockhash makes a block-stuffing grief at most a retry.
            salt: keccak256(abi.encode(address(this), blockhash(block.number - 1), p.name, p.symbol, p.creator))
        });
    }

    // ---------------------------------------------------------------- admin

    function setModules(Modules calldata m) external onlyOwner {
        if (address(m.bundler) == address(0) || m.hook == address(0)) revert BadParam();
        modules = m;
        emit ModulesSet(m);
    }

    /// @notice Set the pool shape for coins quoted in `quote`. Empty `rehype` removes it.
    function setTemplate(address quote, bytes calldata pool, bytes calldata rehype) external onlyOwner {
        if (rehype.length != 0) {
            abi.decode(pool, (int24, int24, DHI.Curve[])); // reverts if malformed
            // forge-lint: disable-next-line(unsafe-typecast) word 1 of Rehype's InitData is the numeraire
            if (rehype.length < 0x60 || address(uint160(uint256(bytes32(rehype[0x20:0x40])))) != quote) {
                revert BadParam();
            }
        }
        _templates[quote] = Template({pool: pool, rehype: rehype});
        emit TemplateSet(quote, pool, rehype);
    }

    function templateOf(address quote) external view returns (bytes memory pool, bytes memory rehype) {
        Template storage t = _templates[quote];
        return (t.pool, t.rehype);
    }
}
