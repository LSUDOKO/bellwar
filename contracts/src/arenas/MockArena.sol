// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IArena} from "../interfaces/IArena.sol";
import {MemeCoin} from "../MemeCoin.sol";

/// @title MockArena
/// @notice Base Sepolia launchpad stand-in. Deploys a 1B-supply MemeCoin, gives the meme creator 1%,
///         and fills the first buy from a linear launch curve so early (larger) wars get fewer coins per USDC.
/// @dev Real partner launchpads only exist on mainnet; their adapters implement the same IArena interface.
contract MockArena is IArena {
    using SafeERC20 for IERC20;

    uint256 public constant SUPPLY = 1_000_000_000e18;
    uint256 public constant CREATOR_BPS = 100; // 1%
    /// @notice Coins per 1 USDC (6 decimals) at the start of the curve.
    uint256 public constant START_RATE = 1_000_000e18 / 1e6;
    /// @notice First buys are capped at 40% of supply.
    uint256 public constant MAX_FIRST_BUY_BPS = 4_000;

    IERC20 public immutable usdc;
    /// @notice Only the LaunchRouter may launch, since it is the one that funds `usdcAmount`.
    address public immutable router;
    string private _name;

    address[] public launched;
    mapping(address coin => uint256 usdcRaised) public raised;

    event Launched(
        address indexed coin,
        address indexed pairedStock,
        address indexed creator,
        uint256 usdc,
        uint256 coins
    );

    error OnlyRouter();

    constructor(IERC20 usdc_, address router_, string memory name_) {
        usdc = usdc_;
        router = router_;
        _name = name_;
    }

    function arenaName() external view returns (string memory) {
        return _name;
    }

    function launchedCount() external view returns (uint256) {
        return launched.length;
    }

    function quote(uint256 usdcAmount) public pure returns (uint256 coins) {
        coins = usdcAmount * START_RATE;
        uint256 cap = SUPPLY * MAX_FIRST_BUY_BPS / 10_000;
        // Diminishing returns: coins = x * c / (x + c) keeps buys below the cap.
        coins = coins * cap / (coins + cap);
    }

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        if (msg.sender != router) revert OnlyRouter();
        MemeCoin c = new MemeCoin(p.name, p.symbol, p.uri, p.pairedStock, p.creator, SUPPLY, address(this));
        coin = address(c);
        launched.push(coin);
        raised[coin] = usdcAmount;

        IERC20(coin).safeTransfer(p.creator, SUPPLY * CREATOR_BPS / 10_000);
        coinsBought = quote(usdcAmount);
        if (coinsBought > 0) IERC20(coin).safeTransfer(recipient, coinsBought);

        emit Launched(coin, p.pairedStock, p.creator, usdcAmount, coinsBought);
    }
}
