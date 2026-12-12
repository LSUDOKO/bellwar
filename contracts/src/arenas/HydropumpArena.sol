// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Address} from "@openzeppelin/contracts/utils/Address.sol";
import {StockQuoteArena} from "./StockQuoteArena.sol";
import {IHydropumpLauncher} from "../interfaces/IHydropump.sol";

/// @title HydropumpArena
/// @notice Launches a war's winning meme on Hydropump by Hydrex (Base mainnet), paired with the war's tokenized
///         stock when Hydropump lists it as a quote (USDC otherwise), and spends all the winners' USDC on the
///         coin's first buy in the same transaction. The coins go to WarRoom for the backers. The meme creator is
///         the coin's creator recipient and collects 75% of its trading fees.
/// @dev Hydropump places the whole 10B supply single-sided in five bands on a new Algebra Integral pool, LP locked
///      in its locker. The first buy is pulled from this contract with `transferFrom` and swapped with no minimum
///      out; that is safe because the pool is created in this same call, so nobody can trade before it. The coin
///      taxes buys from its pool for 10 blocks, but only after this first buy.
///      Hydropump charges `launchFee()` in ETH per launch, paid from this contract's own ETH (the owner prefunds
///      it). Its coin's CREATE2 salt is (sender, timestamp), so this adapter launches at most once per block.
contract HydropumpArena is StockQuoteArena {
    using SafeERC20 for IERC20;

    IHydropumpLauncher public immutable launcher;

    constructor(IHydropumpLauncher launcher_, IERC20 usdc_, address router_, address owner_)
        StockQuoteArena(usdc_, router_, owner_)
    {
        if (address(launcher_) == address(0)) revert BadParam();
        launcher = launcher_;
    }

    function arenaName() external pure returns (string memory) {
        return "Hydropump";
    }

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        uint256 fee = launcher.launchFee();
        if (address(this).balance < fee) revert ArenaNotReady("needs ETH for Hydropump launch fee");

        // A stock Hydropump does not list pairs with USDC: routes[usdc] is never set, so `_toQuote` keeps USDC.
        address stock = launcher.isQuoteEnabled(p.pairedStock) ? p.pairedStock : address(usdc);
        (address quote, uint256 amount) = _toQuote(stock, usdcAmount);
        if (!launcher.isQuoteEnabled(quote)) revert ArenaNotReady("hydropump quote disabled");

        IERC20(quote).forceApprove(address(launcher), amount);
        (coin,,) = launcher.launch{value: fee}(
            IHydropumpLauncher.LaunchParams({
                name: p.name,
                symbol: p.symbol,
                quoteToken: quote,
                creatorRecipient: p.creator, // 0 would make this adapter the fee recipient
                buyAmount: amount,
                feeUse: bytes32(0) // default: pay the creator share out
            })
        );
        IERC20(quote).forceApprove(address(launcher), 0);

        coinsBought = _sendCoins(coin, recipient); // a brand-new token: all of it came from this buy
        _sweep(quote, recipient);
        emit Launched(coin, p.pairedStock, p.creator, quote, usdcAmount, coinsBought);
    }

    /// @notice Takes back ETH prefunded for launch fees.
    function withdrawEth(address payable to, uint256 amount) external onlyOwner {
        Address.sendValue(to, amount);
    }

    /// @dev The owner prefunds launch fees here.
    receive() external payable {}
}
