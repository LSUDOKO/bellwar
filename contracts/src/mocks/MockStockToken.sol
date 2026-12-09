// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title MockStockToken
/// @notice Testnet stand-in for a Coinbase B20 tokenized stock (e.g. NVDAc).
/// @dev Mirrors the B20 pieces Bellwar reads: 8 decimals, a non-rebasing raw balance and an
///      ERC-8056 style UI multiplier for share-equivalent display (`balanceOfUI`).
contract MockStockToken is ERC20, Ownable {
    uint256 public uiMultiplier = 1e18;
    /// @notice Reference price in USD with 8 decimals, standing in for the Chainlink NAV feed.
    int256 public navPrice;
    uint256 public navUpdatedAt;

    event UIMultiplierUpdated(uint256 oldMultiplier, uint256 newMultiplier);
    event NavUpdated(int256 price, uint256 updatedAt);

    constructor(string memory name_, string memory symbol_, int256 initialNav)
        ERC20(name_, symbol_)
        Ownable(msg.sender)
    {
        navPrice = initialNav;
        navUpdatedAt = block.timestamp;
    }

    function decimals() public pure override returns (uint8) {
        return 8;
    }

    function balanceOfUI(address account) external view returns (uint256) {
        return balanceOf(account) * uiMultiplier / 1e18;
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function updateUIMultiplier(uint256 newMultiplier) external onlyOwner {
        emit UIMultiplierUpdated(uiMultiplier, newMultiplier);
        uiMultiplier = newMultiplier;
    }

    function setNav(int256 price) external onlyOwner {
        navPrice = price;
        navUpdatedAt = block.timestamp;
        emit NavUpdated(price, block.timestamp);
    }

    /// @notice Chainlink AggregatorV3-compatible read of the reference price.
    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (1, navPrice, navUpdatedAt, navUpdatedAt, 1);
    }
}
