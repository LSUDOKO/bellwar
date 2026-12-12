// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IArena} from "../interfaces/IArena.sol";
import {IObservablePool} from "../interfaces/IClanker.sol";

interface ICLPool {
    function token0() external view returns (address);
    function swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes calldata)
        external
        returns (int256 amount0, int256 amount1);
}

/// @title StockQuoteArena
/// @notice Shared base for launchpads that take a tokenized stock as the quote asset. It turns the winners' USDC
///         into the war's stock on a USDC/stock Aerodrome Slipstream (or Uniswap v3) pool, so the adapter can make
///         the first buy in the stock. Stocks without a route, or launches over the route's cap, use USDC as the
///         quote instead. The pool must be near its recent average price, which blocks a sandwich in the settle tx.
abstract contract StockQuoteArena is IArena, Ownable2Step {
    using SafeERC20 for IERC20;

    uint160 internal constant MIN_SQRT_RATIO = 4295128739;
    uint160 internal constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822820067858342;

    struct Route {
        address pool; // USDC/stock pool; zero = pair with USDC
        uint64 maxUsdc; // above this, pair with USDC instead (0 = no cap)
    }

    IERC20 public immutable usdc;
    /// @notice Only the LaunchRouter may launch, since it is the one that funds `usdcAmount`.
    address public immutable router;

    uint32 public twapWindow = 600;
    int24 public maxTickDeviation = 200; // about 2%
    mapping(address stock => Route) public routes;
    address private _swapPool; // the pool allowed to call back during a swap

    event RouteSet(address indexed stock, Route route);
    event PriceGuardSet(uint32 twapWindow, int24 maxTickDeviation);
    event Launched(
        address indexed coin, address indexed pairedStock, address indexed creator, address quote, uint256 usdc, uint256 coins
    );

    error OnlyRouter();
    error BadParam();
    error BadCallback();

    constructor(IERC20 usdc_, address router_, address owner_) Ownable(owner_) {
        if (address(usdc_) == address(0) || router_ == address(0)) revert BadParam();
        usdc = usdc_;
        router = router_;
    }

    function setRoute(address stock, Route calldata r) external onlyOwner {
        if (r.pool != address(0)) {
            address t0 = ICLPool(r.pool).token0();
            if (t0 != address(usdc) && t0 != stock) revert BadParam();
        }
        routes[stock] = r;
        emit RouteSet(stock, r);
    }

    function setPriceGuard(uint32 window, int24 maxDeviation) external onlyOwner {
        if (window == 0 || maxDeviation <= 0) revert BadParam();
        twapWindow = window;
        maxTickDeviation = maxDeviation;
        emit PriceGuardSet(window, maxDeviation);
    }

    /// @notice What a launch of `stock` for `usdcAmount` would quote in: the stock, or USDC.
    function quoteFor(address stock, uint256 usdcAmount) public view returns (address) {
        Route memory r = routes[stock];
        return r.pool == address(0) || (r.maxUsdc != 0 && usdcAmount > r.maxUsdc) ? address(usdc) : stock;
    }

    /// @dev Turns `usdcAmount` into the quote asset this launch uses. Returns the quote and how much of it we hold.
    function _toQuote(address stock, uint256 usdcAmount) internal returns (address quote, uint256 amount) {
        if (msg.sender != router) revert OnlyRouter();
        quote = quoteFor(stock, usdcAmount);
        if (quote == address(usdc)) return (quote, usdcAmount);

        address pool = routes[stock].pool;
        _checkPrice(pool);
        bool zeroForOne = ICLPool(pool).token0() == address(usdc);
        uint256 before = IERC20(stock).balanceOf(address(this));
        _swapPool = pool;
        // forge-lint: disable-next-line(unsafe-typecast) usdcAmount is a USDC amount, far below 2^255
        ICLPool(pool).swap(
            address(this), zeroForOne, int256(usdcAmount), zeroForOne ? MIN_SQRT_RATIO + 1 : MAX_SQRT_RATIO - 1, ""
        );
        _swapPool = address(0);
        amount = IERC20(stock).balanceOf(address(this)) - before;
    }

    /// @dev Aerodrome Slipstream and Uniswap v3 pools both call this name.
    function uniswapV3SwapCallback(int256 amount0, int256 amount1, bytes calldata) external {
        if (msg.sender != _swapPool || _swapPool == address(0)) revert BadCallback();
        // forge-lint: disable-next-line(unsafe-typecast) the positive leg is what we owe
        uint256 owed = uint256(amount0 > 0 ? amount0 : amount1);
        usdc.safeTransfer(msg.sender, owed);
    }

    /// @dev Blocks a launch while the stock pool's price is far from its recent average.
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

    /// @dev Sends what this contract holds of `coin` to `recipient` and returns the amount.
    function _sendCoins(address coin, address recipient) internal returns (uint256 amount) {
        amount = IERC20(coin).balanceOf(address(this));
        if (amount != 0) IERC20(coin).safeTransfer(recipient, amount);
    }

    /// @dev Sends quote a launchpad left unspent (a partial first buy) to `to` (the WarRoom), so backers' money
    ///      never stays in the adapter. In practice it is dust: every launchpad here opens a full-range pool.
    function _sweep(address token, address to) internal {
        uint256 left = IERC20(token).balanceOf(address(this));
        if (left != 0) IERC20(token).safeTransfer(to, left);
    }
}
