// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice The parts of Bankr's launch suite ("Bankr Hook" / Launch SDK, provider bankr_v4) on Base that Bellwar uses.
///         Factory 0x8cdE4Edb9A51909eef93F102f5Ce1b950769792E, settings 0xdaaee43D50D7b081C6b990eD362E2d4cFc56e1aa,
///         launchpad registry 0x893Bfef8dD523e9cf28f91498eE305Cbeb37ac80. Struct layouts are copied from the
///         verified sources on Sourcify (exact match); field order matters for the ABI.
interface IBankrLaunchFactory {
    struct FeeSchedule {
        uint24 startPips;
        uint24 steadyPips;
        uint32 decaySecs;
    }

    struct LaunchEconomics {
        FeeSchedule buy;
        FeeSchedule sell;
        uint16 referrerBps;
        uint16 holdersBps;
        uint16 autoLpBps;
        uint16 buybackBps;
        uint16 vestToHoldersBps;
        uint64 vestToHoldersCliff;
        uint64 vestToHoldersDuration;
    }

    struct FeeRecipient {
        address recipient;
        uint16 shareBps;
    }

    struct VestingAllocation {
        address recipient;
        uint256 amount;
        uint64 cliff;
        uint64 duration;
        bool push;
    }

    /// @dev Empty (0, 0, "") on an open pad.
    struct LaunchAuthorization {
        bytes32 nonce;
        uint256 deadline;
        bytes signature;
    }

    /// @dev SIGNED quotes only; empty for a CHAINLINK quote.
    struct PriceAttestation {
        uint256 priceUsdE18;
        uint64 observedAt;
        uint64 expiresAt;
        bytes signature;
    }

    struct LaunchExtension {
        uint8 id;
        bytes params;
        address payee;
        address ext;
        bytes32 codehash;
        uint24 maxBuyPips;
        uint24 maxSellPips;
        bool quoteOnly;
        uint32 sunsetSecs;
        uint24 quoteGas;
        uint24 afterGas;
    }

    struct LaunchParams {
        string name;
        string symbol;
        string metadataUri;
        address metadataAdmin; // 0 = fixed metadata
        bytes32 salt;
        address quote;
        uint256 totalSupply; // 0 = the pad's default
        int24 expectedStartTick; // quote per token, token as currency0; multiple of 200, inside startTickBounds
        uint256 deadline;
        uint256 curveId; // 0 runner_v1
        LaunchEconomics econ;
        FeeRecipient[] feeRecipients; // shares sum to 10,000; empty = the launcher
        bool allowOpenCodeFeeRecipients;
        address vestingRecipient; // 0 = the launcher
        uint16 vestBps;
        bool allowCodeVestingRecipient;
        VestingAllocation[] extraAllocations;
        address[] capExclusions;
        uint256 devBuyAmountIn; // ERC20 quote, pulled from the launcher by transferFrom
        uint256 devBuyMinOut;
        uint64 launchpadId;
        uint16 maxOperatorShareBps; // the most the pad's payees may take of the creator side
        bytes32 operatorPayeesHash; // 0 = any
        LaunchAuthorization authorization;
        PriceAttestation priceAttestation;
        LaunchExtension extension;
        uint64 startTime; // 0 = trading opens at launch
        bytes options; // "" = the pad's defaults
    }

    struct LaunchResult {
        address token;
        bytes32 poolId;
        address distributor;
        address vestingEscrow;
        uint256 devBuyOut;
    }

    function launch(LaunchParams calldata p) external payable returns (LaunchResult memory);
    function computeTokenAddress(address launcher, bytes32 salt, LaunchParams calldata p)
        external
        view
        returns (address);
    function paused() external view returns (bool);
    function launchGated() external view returns (bool);
    function settings() external view returns (address);
    function launchpadRegistry() external view returns (address);
    function ledger() external view returns (address);
}

interface IBankrLaunchSettings {
    /// @dev mode: 0 NONE, 1 CHAINLINK, 2 SIGNED (needs Bankr's PriceAttestation).
    struct QuoteTerms {
        bool allowed;
        uint8 mode;
        uint8 decimals;
        uint32 maxPriceAge;
        address feed;
        uint128 compoundFloor;
        uint128 compoundCap;
        uint128 quoteActivation;
        bool quotePaid;
    }

    struct Range {
        uint64 min;
        uint64 max;
        uint64 dflt;
    }

    function quoteTerms(address quote) external view returns (QuoteTerms memory);
    function isQuoteAllowed(uint64 id, address quote) external view returns (bool);
    function knobOf(uint64 id, uint8 knob) external view returns (Range memory);
    /// @dev The pad's start FDV window (knob 18, whole USD) as ticks for `quote`.
    function startTickBounds(
        uint64 id,
        address quote,
        uint256 totalSupply,
        IBankrLaunchFactory.PriceAttestation calldata a
    ) external view returns (int24 lowest, int24 highest);
}

interface IBankrLaunchpadRegistry {
    struct Vanity {
        uint24 suffix;
        uint8 nibbles;
    }

    struct Launchpad {
        address operator;
        address pendingOperator;
        address signer; // 0 = open pad
        bool paused;
        bool verified;
        Vanity vanity;
    }

    function getLaunchpad(uint64 id) external view returns (Launchpad memory);
    /// @notice Registers an open pad (signer 0) whose payees take `steadySharesWad` of every launch's creator side.
    ///         `msg.value` must equal `registrationBondWei()`.
    function register(
        address signer,
        address[] calldata payees,
        uint256[] calldata steadySharesWad,
        string calldata metadataUri
    ) external payable returns (uint64 id);
    function registrationBondWei() external view returns (uint256);
}
