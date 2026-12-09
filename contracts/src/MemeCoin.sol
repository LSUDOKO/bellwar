// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title MemeCoin
/// @notice Fixed-supply coin launched by the testnet Arena for a winning meme.
contract MemeCoin is ERC20 {
    string public uri;
    address public immutable pairedStock;
    address public immutable creator;

    constructor(
        string memory name_,
        string memory symbol_,
        string memory uri_,
        address pairedStock_,
        address creator_,
        uint256 supply,
        address mintTo
    ) ERC20(name_, symbol_) {
        uri = uri_;
        pairedStock = pairedStock_;
        creator = creator_;
        _mint(mintTo, supply);
    }
}
