// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice Minimal view of the Hydropump launcher by Hydrex (HydropumpLauncher, UUPS proxy on Base at
///         0x1a7460cfc2b44eb2ffb9879612e726bf6bf52745). Field order matches the verified source.
interface IHydropumpLauncher {
    struct LaunchParams {
        string name;
        string symbol;
        address quoteToken; // must be enabled in the launcher's PairDirectory
        address creatorRecipient; // receives the creator share of trading fees; 0 = msg.sender
        uint256 buyAmount; // quote pulled from msg.sender with transferFrom and spent on the first buy; 0 = none
        bytes32 feeUse; // 0 = pay the creator share out to creatorRecipient
    }

    /// @dev Payable: msg.value must be at least `launchFee()`, and any surplus is kept.
    function launch(LaunchParams calldata params)
        external
        payable
        returns (address token, address pool, uint256[] memory positionIds);

    function launchFee() external view returns (uint96);
    function isQuoteEnabled(address quoteToken) external view returns (bool);
    function locker() external view returns (address);
}

/// @notice Minimal view of the Hydropump locker, which holds every launch's LP and splits its fees.
interface IHydropumpLocker {
    function creatorRecipient(address token) external view returns (address);
}
