// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice The parts of Clanker v5 on Base (factory 0x572e88D3cD7f23E4241EB6ceDD96667271bF09A0) Bellwar uses.
///         Struct layouts are copied from the verified sources on Sourcify; field order matters for the ABI.
interface IClankerFactory {
    struct FeeSlot {
        address recipient;
        address admin;
        uint16 relativeWeightBps;
        bool isCreator;
    }

    /// @dev Rates and shares use 1e8 = 100%.
    struct TaxConfiguration {
        uint32 buyTaxRate;
        uint32 sellTaxRate;
        uint32 creatorAllocationShare;
        uint32 burnAllocationShare;
        uint32 dividendAllocationShare;
        uint32 integratorAllocationShare;
        uint256 minimumDividendHolding;
    }

    struct LaunchParams {
        address creator;
        FeeSlot[] feeSlots;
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
        TaxConfiguration taxConfiguration;
        address creatorFeeRecipient;
        address integratorFeeRecipient;
        bool antiSnipeEnabled;
    }

    struct LaunchBuyParams {
        address fundingToken;
        uint256 amountIn;
        uint256 minAmountOut;
        bytes routeData;
    }

    function createLaunchAndBuy(LaunchParams calldata launchParams, LaunchBuyParams calldata launchBuyParams)
        external
        payable
        returns (address token, bytes32 poolId, uint256 amountOut);

    function launchTokenInitCodeHash(LaunchParams calldata launchParams) external view returns (bytes32);
    function configVersion() external view returns (uint64);
    function tickSpacing() external view returns (int24);
    function tokenDeployer() external view returns (address);
    function hook() external view returns (address);
    function isLaunchToken(address token) external view returns (bool);
    function isLaunchSaltUsed(bytes32 scopedSalt) external view returns (bool);
}

interface IClankerHook {
    function launchBuyAdapter() external view returns (address);
}

/// @notice Route leg format of Clanker's launch-buy adapter (SwapX). swapType 1 = Uniswap v3,
///         2 = Uniswap v4 (the final leg into the new pool), 4 = Aerodrome Slipstream.
interface ISwapX {
    struct SwapDesc {
        uint8 swapType;
        address tokenIn;
        address tokenOut;
        address poolAddress;
        uint24 fee;
        int24 tickSpacing;
        address hooks;
        bytes hookData;
    }
}

/// @notice Shared by Uniswap v3 and Aerodrome Slipstream pools.
interface IObservablePool {
    function observe(uint32[] calldata secondsAgos)
        external
        view
        returns (int56[] memory tickCumulatives, uint160[] memory secondsPerLiquidityCumulativeX128s);
}
