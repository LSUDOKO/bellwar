// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Address} from "@openzeppelin/contracts/utils/Address.sol";
import {IArena} from "../interfaces/IArena.sol";
import {ISwapX, IObservablePool} from "../interfaces/IClanker.sol";
import {IO1Factory, IB20Factory} from "../interfaces/IO1.sol";

/// @title O1Arena
/// @notice Launches a war's winning meme on o1 Exchange's Base Standard launchpad (Base mainnet) as a B20 token
///         paired with the war's tokenized stock, and spends the winners' USDC on the first buy in the same
///         transaction: USDC -> stock on an existing pool, then stock -> the new coin. The coins go to WarRoom,
///         and the meme creator becomes the coin's creator-fee recipient.
/// @dev o1 requires every token address to end in 0x01, so a salt is mined off chain (about 256 tries) and
///      registered here per meme before settlement. Anyone may register one: it is checked here. The factory
///      charges a flat native launch fee, paid from this contract's ETH (the owner keeps it funded).
contract O1Arena is IArena, Ownable2Step {
    using SafeERC20 for IERC20;

    /// @notice Route marker: pair the coin with USDC instead of the stock (for stocks without a liquid pool).
    uint8 public constant USDC_QUOTE = 255;
    uint8 internal constant V3 = 1;
    uint8 internal constant V4 = 2;
    uint8 internal constant AERODROME = 4;
    uint8 internal constant B20_ASSET = 0;
    uint8 internal constant SUFFIX = 0x01;
    IB20Factory public constant B20 = IB20Factory(0xB20f000000000000000000000000000000000000);

    /// @notice The leg that turns USDC into the stock before the buy.
    struct Route {
        uint8 swapType; // 1 Uniswap v3, 4 Aerodrome Slipstream, or USDC_QUOTE. 0 = not set.
        address pool;
        uint24 fee; // Uniswap v3 only
        int24 tickSpacing; // Aerodrome only
        /// @dev Above this much USDC the coin is paired with USDC instead: a bigger buy would move the stock pool
        ///      too far (backers overpay). 0 = no cap.
        uint64 maxUsdc;
    }

    IO1Factory public immutable factory;
    IERC20 public immutable usdc;
    /// @notice Only the LaunchRouter may launch, since it is the one that funds `usdcAmount`.
    address public immutable router;

    /// @notice The stock pool's price must be within `maxTickDeviation` ticks of its `twapWindow` average.
    uint32 public twapWindow = 600;
    int24 public maxTickDeviation = 200; // about 2%

    mapping(address stock => Route) public routes;
    mapping(bytes32 memeKey => bytes32 salt) public saltOf;

    event RouteSet(address indexed stock, Route route);
    event SaltRegistered(bytes32 indexed memeKey, bytes32 salt, address token);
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

    constructor(IO1Factory factory_, IERC20 usdc_, address router_, address owner_) Ownable(owner_) {
        if (address(factory_) == address(0) || address(usdc_) == address(0) || router_ == address(0)) {
            revert BadParam();
        }
        factory = factory_;
        usdc = usdc_;
        router = router_;
    }

    /// @notice Funds the factory's native launch fee.
    receive() external payable {}

    function arenaName() external pure returns (string memory) {
        return "o1 Exchange";
    }

    // ---------------------------------------------------------------- launch

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        if (msg.sender != router) revert OnlyRouter();
        Route memory r = routes[p.pairedStock];
        if (r.swapType == 0) revert ArenaNotReady("no route for stock");
        uint256 launchFee = factory.nativeLaunchFee();
        if (address(this).balance < launchFee) revert ArenaNotReady("needs ETH for o1 launch fee");

        bytes32 key = memeKey(p);
        bytes32 salt = saltOf[key];
        if (salt == 0) revert ArenaNotReady("no salt for meme");
        delete saltOf[key];
        // A valid salt works for any meme, so one may have been registered for two memes and used by the other.
        // Not ready (anyone can register a fresh one) rather than a hard revert that would refund the war.
        if (factory.isLaunchSaltUsed(scopedSalt(salt))) revert ArenaNotReady("salt used, register a new one");
        address predicted = predictToken(salt);

        IO1Factory.LaunchParams memory lp = IO1Factory.LaunchParams({
            tokenName: p.name,
            tokenSymbol: p.symbol,
            tokenContractURI: p.uri,
            creatorSalt: salt,
            quoteToken: p.pairedStock,
            // Read live: o1 bumps it on every quote listing, and a stale value would block settlement.
            expectedConfigVersion: factory.configVersion(),
            deadline: uint64(block.timestamp),
            metadataEditable: false,
            metadataKeys: new string[](0),
            metadataValues: new string[](0)
        });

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
        // The new pool: o1 pools have fee 0 (the hook charges fees) and the factory's tick spacing.
        route[route.length - 1] = ISwapX.SwapDesc(
            V4, lp.quoteToken, predicted, address(0), 0, factory.tickSpacing(), factory.hook(), ""
        );

        address buyAdapter = factory.launchBuyAdapter();
        usdc.forceApprove(buyAdapter, usdcAmount);
        // minAmountOut = 1: the pool is created in this same call, so nobody trades before the buy. The external
        // USDC -> stock leg is protected by the TWAP check above.
        (coin,,) = factory.createLaunchAndBuy{value: launchFee}(
            lp, IO1Factory.LaunchBuyParams(address(usdc), usdcAmount, 1, abi.encode(route))
        );
        usdc.forceApprove(buyAdapter, 0);
        if (coin != predicted) revert WrongToken(predicted, coin);

        // This contract is the coin's creator on o1. Route creator fees (claimable from o1's FeeEscrow) to the
        // meme creator, and offer them the creator position itself, which they take with
        // factory.acceptCreatorRightsTransfer(coin). o1 rejects a few system addresses as creator; then the fees
        // stay with this contract rather than failing the launch.
        if (p.creator != address(0)) {
            try factory.setCreatorFeeRecipient(coin, p.creator) {} catch {}
            try factory.proposeCreatorRightsTransfer(coin, p.creator) {} catch {}
        }

        coinsBought = IERC20(coin).balanceOf(address(this)); // a brand-new token: all of it came from this buy
        IERC20(coin).safeTransfer(recipient, coinsBought);
        emit Launched(coin, p.pairedStock, p.creator, usdcAmount, coinsBought);
    }

    // ---------------------------------------------------------------- salts

    /// @notice Register a salt that gives meme `p` a valid o1 address: `predictToken(salt)` must end in 0x01.
    function registerSalt(LaunchParams calldata p, bytes32 salt) external {
        address token = predictToken(salt);
        if (salt == 0 || uint160(token) & 0xff != SUFFIX || factory.isLaunchSaltUsed(scopedSalt(salt))) {
            revert BadSalt();
        }
        bytes32 key = memeKey(p);
        saltOf[key] = salt;
        emit SaltRegistered(key, salt, token);
    }

    /// @notice One salt per meme. The B20 address does not depend on the meme's fields or the quote, so the salt
    ///         stays valid if routes change.
    function memeKey(LaunchParams calldata p) public pure returns (bytes32) {
        return keccak256(abi.encode(p.name, p.symbol, p.uri, p.creator));
    }

    function scopedSalt(bytes32 salt) public view returns (bytes32) {
        return keccak256(abi.encode(address(this), salt));
    }

    /// @notice The B20 address o1 gives a launch from this contract with `salt`.
    function predictToken(bytes32 salt) public view returns (address) {
        return B20.getB20Address(B20_ASSET, address(factory), scopedSalt(salt));
    }

    // ---------------------------------------------------------------- admin

    function setRoute(address stock, Route calldata r) external onlyOwner {
        bool ok = r.swapType == USDC_QUOTE || r.swapType == 0
            || (r.pool != address(0) && (r.swapType == V3 || r.swapType == AERODROME));
        if (!ok) revert BadRoute();
        routes[stock] = r;
        emit RouteSet(stock, r);
    }

    function setPriceGuard(uint32 window, int24 maxDeviation) external onlyOwner {
        if (window == 0 || maxDeviation <= 0) revert BadParam();
        twapWindow = window;
        maxTickDeviation = maxDeviation;
        emit PriceGuardSet(window, maxDeviation);
    }

    /// @notice Take back ETH prefunded for launch fees.
    function withdrawETH(address payable to, uint256 amount) external onlyOwner {
        Address.sendValue(to, amount);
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
