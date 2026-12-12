// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice The parts of BaseStonk (basestonk.io) on Base mainnet Bellwar uses: AdvancedLauncherV7
///         0x4BC0E8c2caaB145612956652A5668864FfcC7AF7, AdvancedFeeHookV6 0x5c999109609f9f857F4D58240CcB12Bf219eE044,
///         PairOracleRegistry 0xd5a639149F9E0af9b00E9370110fc8847a71b867. Struct layouts are copied from the verified
///         sources on Sourcify; field order matters for the ABI.
interface IBaseStonkLauncher {
    /// @dev Matches LaunchRewardsV7.PayoutBasket. Holder rewards are paid in the pair, or converted into these.
    struct PayoutBasket {
        address[] tokens;
        uint16[] weights; // sum 10_000 when tokens is non-empty
        address[] issuers;
        uint16 vaultShareBps;
        bool renounceBasket; // true: nobody can change the basket later
    }

    struct LaunchParams {
        string name;
        string symbol;
        uint256 supply;
        string metadataUri;
        address creator; // receives the bought coins (and vesting, when vested)
        address pairToken;
        uint256 marketCapUsd; // opening market cap, whole USD, [100, 250_000]
        uint16 buyTaxBps; // <= 1_000
        uint16 sellTaxBps; // <= 1_000
        uint16 burnBps; // share of the tax burnt
        uint16 liquidityBps; // share of the tax added as liquidity
        uint256 buyPair; // first buy, raw pair units, pulled from msg.sender
        uint16 maxWalletBps; // 0 = no limit
        uint16 rewardsBps; // share of the payee budget sent to holder rewards
        uint64 vestCliff;
        uint64 vestDuration; // 0 = the buy goes straight to `creator`, capped at 10% of supply
        uint32 sniperWindow;
        uint16 sniperStartBps;
        PayoutBasket basket;
        bytes32 salt; // scoped: keccak256(abi.encode(msg.sender, salt))
    }

    /// @dev AdvancedFeeHookV6.Payee. burnBps + liquidityBps + sum(shareBps) must be exactly 10_000.
    struct Payee {
        address to;
        uint16 shareBps;
    }

    /// @dev Uniswap v4 PoolKey (Currency and IHooks are addresses in the ABI).
    struct PoolKey {
        address currency0;
        address currency1;
        uint24 fee;
        int24 tickSpacing;
        address hooks;
    }

    function launch(LaunchParams calldata p, Payee[] calldata payees)
        external
        returns (address token, PoolKey memory key);

    function poolManager() external view returns (address);
    function hook() external view returns (address);
    function registry() external view returns (address);
}

interface IBaseStonkRegistry {
    function feeds(address pair) external view returns (address feed, uint32 maxAgeSeconds);
    function usdPerPair(address pair) external view returns (uint256 usd1e18);
}

interface IBaseStonkToken {
    function rewardTracker() external view returns (address);
}
