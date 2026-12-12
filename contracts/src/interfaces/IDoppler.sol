// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice The parts of Doppler (Whetstone) that DopplerArena calls. Layouts copied from the Sourcify-verified
///         Airlock, Bundler and DopplerHookInitializer on Base (8453) and Base Sepolia (84532).
interface IDopplerAirlock {
    struct CreateParams {
        uint256 initialSupply;
        uint256 numTokensToSell;
        address numeraire;
        address tokenFactory;
        bytes tokenFactoryData;
        address governanceFactory;
        bytes governanceFactoryData;
        address poolInitializer;
        bytes poolInitializerData;
        address liquidityMigrator;
        bytes liquidityMigratorData;
        address integrator;
        bytes32 salt;
    }

    function owner() external view returns (address);
}

interface IDopplerBundler {
    struct VestingParams {
        bool permissionlessClaim;
        uint64 vestingDuration;
        uint64 cliffDuration;
    }

    struct PoolKey {
        address currency0;
        address currency1;
        uint24 fee;
        int24 tickSpacing;
        address hooks;
    }

    function airlock() external view returns (address);

    /// @notice Airlock.create plus an exact-input buy of the new asset, paid from msg.sender (ERC20: approve first).
    function bundle(
        IDopplerAirlock.CreateParams calldata createData,
        VestingParams calldata vestingData,
        uint128 exactAmountIn,
        address recipient
    )
        external
        payable
        returns (address asset, PoolKey memory poolKey, address governance, address timelock, uint128 amountOut);
}

/// @notice DopplerHookInitializer's `poolInitializerData`.
interface IDopplerHookInitializer {
    struct Curve {
        int24 tickLower;
        int24 tickUpper;
        uint16 numPositions;
        uint256 shares;
    }

    struct BeneficiaryData {
        address beneficiary;
        uint96 shares;
    }

    struct InitData {
        uint24 fee;
        int24 tickSpacing;
        int24 farTick;
        Curve[] curves;
        BeneficiaryData[] beneficiaries;
        address dopplerHook;
        bytes onInitializationDopplerHookCalldata;
        bytes graduationDopplerHookCalldata;
    }
}
