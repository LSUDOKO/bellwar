// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IArena} from "../interfaces/IArena.sol";
import {IClankerFactory, IClankerHook, ISwapX, IObservablePool} from "../interfaces/IClanker.sol";

/// @title ClankerArena
/// @notice Launches a war's winning meme on Clanker v5 (Base mainnet), paired with the war's tokenized stock,
///         and spends the winners' USDC on the first buy in the same transaction: USDC -> stock on an existing
///         pool, then stock -> the new coin. The coins go to WarRoom for the backers.
/// @dev Clanker requires every token address to end in 0xcccc, so the salt is mined off chain (about 65k
///      tries) and registered here per meme before settlement. Anyone may register one: it is checked here.
contract ClankerArena is IArena, Ownable2Step {
    using SafeERC20 for IERC20;

    /// @notice Route marker: pair the coin with USDC instead of the stock (for stocks without a liquid pool).
    uint8 public constant USDC_QUOTE = 255;
    uint8 internal constant V3 = 1;
    uint8 internal constant V4 = 2;
    uint8 internal constant AERODROME = 4;
    uint32 internal constant FULL = 1e8; // Clanker's 100%
    uint32 public constant TAX_RATE = 3_000_000; // 3% buy and sell tax

    /// @notice The leg that turns USDC into the stock before the buy.
    struct Route {
        uint8 swapType; // 1 Uniswap v3, 4 Aerodrome Slipstream, or USDC_QUOTE. 0 = not set.
        address pool;
        uint24 fee; // Uniswap v3 only
        int24 tickSpacing; // Aerodrome only
        /// @dev Above this much USDC the coin is paired with USDC instead: a bigger buy would move the stock pool
        ///      too far (backers overpay) and cost more gas than WarRoom's floor allows. 0 = no cap.
        uint64 maxUsdc;
    }

    IClankerFactory public immutable factory;
    IERC20 public immutable usdc;
    /// @notice Only the LaunchRouter may launch, since it is the one that funds `usdcAmount`.
    address public immutable router;

    /// @notice Receives the integrator share of every coin's trading tax. Zero sends it all to the creator.
    address public integrator;
    uint32 public integratorShare = 30_000_000; // 30% of the tax left after Clanker's fee
    /// @notice The stock pool's price must be within `maxTickDeviation` ticks of its `twapWindow` average.
    uint32 public twapWindow = 600;
    int24 public maxTickDeviation = 200; // about 2%

    mapping(address stock => Route) public routes;
    mapping(bytes32 initCodeHash => bytes32 salt) public saltOf;

    event RouteSet(address indexed stock, Route route);
    event SaltRegistered(bytes32 indexed initCodeHash, bytes32 salt, address token);
    event IntegratorSet(address indexed integrator, uint32 share);
    event PriceGuardSet(uint32 twapWindow, int24 maxTickDeviation);
    event Launched(
        address indexed coin,
        address indexed pairedStock,
        address indexed creator,
        uint256 usdc,
        uint256 coins
    );

    error OnlyRouter();
    error BadRoute();
    error BadSalt();
    error BadParam();
    error WrongToken(address expected, address actual);

    constructor(IClankerFactory factory_, IERC20 usdc_, address router_, address owner_, address integrator_)
        Ownable(owner_)
    {
        if (address(factory_) == address(0) || address(usdc_) == address(0) || router_ == address(0)) {
            revert BadParam();
        }
        factory = factory_;
        usdc = usdc_;
        router = router_;
        integrator = integrator_;
    }

    function arenaName() external pure returns (string memory) {
        return "Clanker";
    }

    // ---------------------------------------------------------------- launch

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        if (msg.sender != router) revert OnlyRouter();
        Route memory r = routes[p.pairedStock];
        if (r.swapType == 0) revert ArenaNotReady("no route for stock");

        IClankerFactory.LaunchParams memory lp = clankerParams(p, 0);
        bytes32 hash = factory.launchTokenInitCodeHash(lp);
        bytes32 salt = saltOf[hash];
        if (salt == 0) revert ArenaNotReady("no salt for meme");
        delete saltOf[hash];
        lp.creatorSalt = salt;
        address predicted = predictToken(hash, salt);

        ISwapX.SwapDesc[] memory route;
        if (r.swapType == USDC_QUOTE || (r.maxUsdc != 0 && usdcAmount > r.maxUsdc)) {
            lp.quoteToken = address(usdc);
            route = new ISwapX.SwapDesc[](1);
        } else {
            _checkPrice(r.pool);
            route = new ISwapX.SwapDesc[](2);
            route[0] = ISwapX.SwapDesc(
                r.swapType, address(usdc), p.pairedStock, r.pool, r.fee, r.tickSpacing, address(0), ""
            );
        }
        route[route.length - 1] = ISwapX.SwapDesc(
            V4, lp.quoteToken, predicted, address(0), 0, factory.tickSpacing(), factory.hook(), ""
        );

        address buyAdapter = IClankerHook(factory.hook()).launchBuyAdapter();
        usdc.forceApprove(buyAdapter, usdcAmount);
        // minAmountOut = 1: the pool is created in this same call, so nobody trades before the buy. The external
        // USDC -> stock leg is protected by the TWAP check above.
        (coin,,) = factory.createLaunchAndBuy(
            lp, IClankerFactory.LaunchBuyParams(address(usdc), usdcAmount, 1, abi.encode(route))
        );
        usdc.forceApprove(buyAdapter, 0);
        if (coin != predicted) revert WrongToken(predicted, coin);

        coinsBought = IERC20(coin).balanceOf(address(this)); // a brand-new token: all of it came from this buy
        IERC20(coin).safeTransfer(recipient, coinsBought);
        emit Launched(coin, p.pairedStock, p.creator, usdcAmount, coinsBought);
    }

    // ---------------------------------------------------------------- salts

    /// @notice Register a salt that gives meme `p` a valid Clanker address. Mine it with `initCodeHash(p)`,
    ///         `factory.tokenDeployer()` and this contract's address (see `predictToken`).
    function registerSalt(LaunchParams calldata p, bytes32 salt) external {
        bytes32 hash = factory.launchTokenInitCodeHash(clankerParams(p, salt));
        address token = predictToken(hash, salt);
        if (salt == 0 || uint160(token) & 0xffff != 0xcccc || token.code.length != 0) revert BadSalt();
        if (factory.isLaunchSaltUsed(keccak256(abi.encode(address(this), salt)))) revert BadSalt();
        saltOf[hash] = salt;
        emit SaltRegistered(hash, salt, token);
    }

    function initCodeHash(LaunchParams calldata p) external view returns (bytes32) {
        return factory.launchTokenInitCodeHash(clankerParams(p, 0));
    }

    /// @notice Clanker's CREATE2 address for a launch from this contract.
    function predictToken(bytes32 hash, bytes32 salt) public view returns (address) {
        bytes32 scoped = keccak256(abi.encode(address(this), salt));
        return address(
            uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), factory.tokenDeployer(), scoped, hash))))
        );
    }

    /// @notice The Clanker launch for meme `p`. The token address depends only on name, symbol, URI and the
    ///         metadata settings, so the salt mined from it stays valid if routes or the integrator change.
    function clankerParams(LaunchParams calldata p, bytes32 salt)
        public
        view
        returns (IClankerFactory.LaunchParams memory lp)
    {
        uint32 toIntegrator = integrator == address(0) ? 0 : integratorShare;
        IClankerFactory.FeeSlot[] memory slots = new IClankerFactory.FeeSlot[](1);
        slots[0] = IClankerFactory.FeeSlot(p.creator, p.creator, 10_000, true);
        lp = IClankerFactory.LaunchParams({
            creator: p.creator,
            feeSlots: slots,
            tokenName: p.name,
            tokenSymbol: p.symbol,
            tokenContractURI: p.uri,
            creatorSalt: salt,
            quoteToken: p.pairedStock,
            expectedConfigVersion: factory.configVersion(),
            deadline: uint64(block.timestamp),
            metadataEditable: true,
            metadataKeys: new string[](0),
            metadataValues: new string[](0),
            taxConfiguration: IClankerFactory.TaxConfiguration({
                buyTaxRate: TAX_RATE,
                sellTaxRate: TAX_RATE,
                creatorAllocationShare: FULL - toIntegrator,
                burnAllocationShare: 0,
                dividendAllocationShare: 0,
                integratorAllocationShare: toIntegrator,
                minimumDividendHolding: 0
            }),
            creatorFeeRecipient: p.creator,
            integratorFeeRecipient: integrator,
            antiSnipeEnabled: true
        });
    }

    // ---------------------------------------------------------------- admin

    function setRoute(address stock, Route calldata r) external onlyOwner {
        bool ok = r.swapType == USDC_QUOTE || r.swapType == 0
            || (r.pool != address(0) && (r.swapType == V3 || r.swapType == AERODROME));
        if (!ok) revert BadRoute();
        routes[stock] = r;
        emit RouteSet(stock, r);
    }

    function setIntegrator(address integrator_, uint32 share) external onlyOwner {
        if (share > FULL) revert BadParam();
        integrator = integrator_;
        integratorShare = share;
        emit IntegratorSet(integrator_, share);
    }

    function setPriceGuard(uint32 window, int24 maxDeviation) external onlyOwner {
        if (window == 0 || maxDeviation <= 0) revert BadParam();
        twapWindow = window;
        maxTickDeviation = maxDeviation;
        emit PriceGuardSet(window, maxDeviation);
    }

    // ---------------------------------------------------------------- internal

    /// @dev Blocks a launch while the USDC/stock pool's price is far from its recent average, which is what a
    ///      caller pushing the price inside the settle transaction (a sandwich) would cause.
    function _checkPrice(address pool) internal view {
        uint32[] memory ago = new uint32[](2);
        ago[0] = twapWindow;
        int24 avg;
        try IObservablePool(pool).observe(ago) returns (int56[] memory cum, uint160[] memory) {
            // forge-lint: disable-next-line(unsafe-typecast) an average of int24 ticks fits in int24
            avg = int24((cum[1] - cum[0]) / int56(uint56(twapWindow)));
        } catch {
            revert ArenaNotReady("pool has no price history");
        }
        (bool ok, bytes memory data) = pool.staticcall(abi.encodeWithSignature("slot0()"));
        if (!ok || data.length < 64) revert ArenaNotReady("pool unreadable");
        (, int24 tick) = abi.decode(data, (uint160, int24));
        int24 diff = tick > avg ? tick - avg : avg - tick;
        if (diff > maxTickDeviation) revert ArenaNotReady("stock price moved");
    }
}
