// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice The parts of o1 Exchange's "Base Standard" launchpad (RWAB20LaunchpadFactory
///         0x1176122eb77AD6a2339322Cda7C4D7ea9BfA63dC on Base) Bellwar uses. Struct layouts are copied from the
///         verified sources on Sourcify (LaunchpadFactoryCore.sol); field order matters for the ABI.
interface IO1Factory {
    struct LaunchParams {
        string tokenName;
        string tokenSymbol;
        string tokenContractURI;
        bytes32 creatorSalt;
        address quoteToken;
        uint64 expectedConfigVersion;
        uint64 deadline;
        bool metadataEditable;
        string[] metadataKeys;
        string[] metadataValues;
    }

    struct LaunchBuyParams {
        address fundingToken;
        uint256 amountIn;
        uint256 minAmountOut;
        bytes routeData;
    }

    /// @dev msg.value must equal `nativeLaunchFee()` exactly when `fundingToken` is an ERC-20. The launch-buy
    ///      adapter pulls `amountIn` of it from msg.sender and sends the bought coins back to msg.sender.
    function createLaunchAndBuy(LaunchParams calldata launchParams, LaunchBuyParams calldata launchBuyParams)
        external
        payable
        returns (address token, bytes32 poolId, uint256 amountOut);

    /// @notice Only the current creator (msg.sender at launch) may call these.
    function setCreatorFeeRecipient(address token, address newCreatorFeeRecipient) external;
    function proposeCreatorRightsTransfer(address token, address newCreator) external;

    function configVersion() external view returns (uint64);
    function tickSpacing() external view returns (int24);
    function hook() external view returns (address);
    function launchBuyAdapter() external view returns (address);
    function nativeLaunchFee() external view returns (uint256);
    function isLaunchSaltUsed(bytes32 scopedSalt) external view returns (bool);
}

/// @notice Base's B20 token factory precompile (0xB20f000000000000000000000000000000000000).
///         o1 tokens are B20 ASSET tokens created by the launch factory, so their address depends only on the
///         scoped salt keccak256(abi.encode(launcher, creatorSalt)).
interface IB20Factory {
    /// @dev variant 0 = ASSET.
    function getB20Address(uint8 variant, address factory, bytes32 salt) external view returns (address);
}
