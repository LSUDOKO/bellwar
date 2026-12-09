// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface ISeasonPoints {
    function award(address user, uint256 amount, bytes32 reason) external;
}
