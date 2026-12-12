// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IArena} from "./interfaces/IArena.sol";
import {ISeasonPoints} from "./interfaces/ISeasonPoints.sol";
import {LaunchRouter} from "./LaunchRouter.sol";

/// @title WarRoom
/// @notice Timed meme wars around tokenized-stock market events.
///         1. The Bellringer agent (OPERATOR_ROLE) opens a war for a bell with 2-4 AI-drafted memes.
///         2. Anyone can enter one more meme (up to 4) by staking USDC behind it.
///         3. Users back memes with USDC until the war closes.
///         4. Anyone settles: the most-backed meme launches on the war's Arena, paid for with its backing.
///         5. Winner backers claim the launched coin pro rata; everyone else claims a full refund.
/// @dev No backer ever loses USDC to another backer: losing backing is always refunded.
contract WarRoom is AccessControl, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    uint256 public constant MIN_DURATION = 5 minutes;
    uint256 public constant MAX_DURATION = 7 days;
    uint8 public constant MAX_MEMES = 4;

    bytes32 private constant R_BACK = "back";
    bytes32 private constant R_SUBMIT = "submit";
    bytes32 private constant R_WIN = "win";
    bytes32 private constant R_CREATOR = "creator";
    bytes32 private constant R_SETTLE = "settle";

    IERC20 public immutable usdc;
    LaunchRouter public immutable router;
    ISeasonPoints public immutable points;

    uint256 public minBacking = 1e6; // 1 USDC
    uint256 public submitStake = 5e6; // 5 USDC, counted as backing for the submitted meme
    /// @notice Gas `settle` must have left before launching (see setLaunchGas).
    uint256 public constant NOT_READY_GRACE = 1 days;
    uint256 public constant MAX_LAUNCH_GAS = 15_000_000; // settle must still fit a 16.77M-gas transaction
    /// @notice Per-arena gas floor for settle, when an arena needs more than `launchGas`.
    mapping(uint256 arenaId => uint256) public arenaLaunchGas;
    /// @notice USDC an arena sent back after a launch, owed to the winning meme's backers.
    mapping(uint256 warId => uint256) public usdcReturned;
    uint256 public launchGas = 7_000_000; // worst Clanker launch measured: 4.6M (200k USDC into ANTc)

    struct MemeInput {
        string name;
        string symbol;
        string uri;
        address creator;
    }

    struct Meme {
        string name;
        string symbol;
        string uri;
        address creator;
        uint256 backed;
        uint256 backers;
    }

    struct War {
        address stock; // tokenized stock the war is about and the winning coin pairs with
        string bell; // the market event, e.g. "NVDA +6.2% after earnings"
        uint64 opensAt;
        uint64 closesAt;
        uint32 arenaId;
        uint8 memeCount;
        bool settled;
        bool launched;
        uint8 winner;
        uint256 totalBacked;
        uint256 backers;
        address coin;
        uint256 coinsBought;
    }

    War[] internal _wars;
    mapping(uint256 => mapping(uint256 => Meme)) internal _memes;
    mapping(uint256 => mapping(address => mapping(uint256 => uint256))) public backing;
    mapping(uint256 => mapping(address => uint256)) public userTotal;
    mapping(uint256 => mapping(address => bool)) public claimed;

    // Global stats, all readable onchain for the public stats page.
    uint256 public totalBacked;
    uint256 public totalLaunched;
    uint256 public uniqueBackers;
    mapping(address => bool) public isBacker;

    event WarCreated(
        uint256 indexed warId, address indexed stock, uint32 arenaId, uint64 closesAt, string bell
    );
    event MemeAdded(
        uint256 indexed warId,
        uint256 indexed memeIdx,
        address indexed creator,
        string name,
        string symbol,
        string uri
    );
    event Backed(uint256 indexed warId, uint256 indexed memeIdx, address indexed user, uint256 amount);
    event WarSettled(uint256 indexed warId, uint256 winner, bool launched, address coin, uint256 coinsBought);
    event LaunchFailed(uint256 indexed warId, bytes reason);
    event Claimed(uint256 indexed warId, address indexed user, uint256 coins, uint256 refund);
    event ParamsUpdated(uint256 minBacking, uint256 submitStake);
    event LaunchGasUpdated(uint256 launchGas);
    event ArenaLaunchGasUpdated(uint256 indexed arenaId, uint256 launchGas);

    error BadDuration();
    error BadMemeCount();
    error BadMeme();
    error UnknownWar();
    error UnknownMeme();
    error WarClosed();
    error WarOpen();
    error AlreadySettled();
    error NotSettled();
    error AlreadyClaimed();
    error NothingToClaim();
    error BelowMinimum();
    error ArenaUnavailable();
    error LowGas();
    error BadParam();

    constructor(IERC20 usdc_, LaunchRouter router_, ISeasonPoints points_, address admin) {
        usdc = usdc_;
        router = router_;
        points = points_;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ---------------------------------------------------------------- operator

    function createWar(
        address stock,
        string calldata bell,
        uint256 duration,
        uint32 arenaId,
        MemeInput[] calldata candidates
    ) external onlyRole(OPERATOR_ROLE) whenNotPaused returns (uint256 warId) {
        if (duration < MIN_DURATION || duration > MAX_DURATION) revert BadDuration();
        if (candidates.length < 2 || candidates.length > MAX_MEMES) revert BadMemeCount();
        if (!router.isActive(arenaId)) revert ArenaUnavailable();
        if (bytes(bell).length == 0 || bytes(bell).length > 200) revert BadMeme();

        warId = _wars.length;
        War storage w = _wars.push();
        w.stock = stock;
        w.bell = bell;
        w.opensAt = uint64(block.timestamp);
        w.closesAt = uint64(block.timestamp + duration);
        w.arenaId = arenaId;
        emit WarCreated(warId, stock, arenaId, w.closesAt, bell);

        for (uint256 i; i < candidates.length; i++) {
            _addMeme(
                warId, w, candidates[i].name, candidates[i].symbol, candidates[i].uri, candidates[i].creator
            );
        }
    }

    // ---------------------------------------------------------------- users

    /// @notice Enter your own meme into an open war. Your `submitStake` backs it.
    function submitMeme(uint256 warId, string calldata name, string calldata symbol, string calldata uri)
        external
        nonReentrant
        whenNotPaused
        returns (uint256 memeIdx)
    {
        War storage w = _openWar(warId);
        if (w.memeCount >= MAX_MEMES) revert BadMemeCount();
        memeIdx = _addMeme(warId, w, name, symbol, uri, msg.sender);
        _back(warId, w, memeIdx, submitStake);
        points.award(msg.sender, 25, R_SUBMIT);
    }

    /// @notice Back meme `memeIdx` of war `warId` with `amount` USDC (6 decimals).
    function back(uint256 warId, uint256 memeIdx, uint256 amount) external nonReentrant whenNotPaused {
        War storage w = _openWar(warId);
        if (memeIdx >= w.memeCount) revert UnknownMeme();
        if (amount < minBacking) revert BelowMinimum();
        _back(warId, w, memeIdx, amount);
        uint256 pts = 10 + amount / 1e6;
        points.award(msg.sender, pts > 110 ? 110 : pts, R_BACK);
    }

    /// @notice Settle a closed war. Permissionless; the caller earns a few points as a keeper reward.
    function settle(uint256 warId) external nonReentrant {
        if (warId >= _wars.length) revert UnknownWar();
        War storage w = _wars[warId];
        if (w.settled) revert AlreadySettled();
        if (block.timestamp < w.closesAt) revert WarOpen();
        w.settled = true;

        if (w.totalBacked > 0) {
            uint8 best;
            for (uint8 i = 1; i < w.memeCount; i++) {
                if (_memes[warId][i].backed > _memes[warId][best].backed) best = i;
            }
            w.winner = best;
            Meme storage m = _memes[warId][best];

            usdc.forceApprove(address(router), m.backed);
            // A launch can cost millions of gas. Without this floor a caller could pick a gas limit that starves
            // the launch but leaves enough for the refund path below, forcing a refund (63/64 rule).
            uint256 usdcBefore = usdc.balanceOf(address(this));
            uint256 floor = arenaLaunchGas[w.arenaId];
            if (gasleft() < (floor > launchGas ? floor : launchGas)) revert LowGas();
            try router.launch(
                w.arenaId,
                IArena.LaunchParams(m.name, m.symbol, m.uri, w.stock, m.creator),
                m.backed,
                address(this)
            ) returns (
                address coin, uint256 coinsBought
            ) {
                w.launched = true;
                w.coin = coin;
                w.coinsBought = coinsBought;
                // Some arenas cannot spend the whole pot (a capped first buy, a curve that sells out) and send the
                // rest back. It belongs to the winning meme's backers, pro rata, through claim.
                uint256 spent = usdcBefore - usdc.balanceOf(address(this));
                if (spent < m.backed) usdcReturned[warId] = m.backed - spent;
                usdc.forceApprove(address(router), 0);
                totalLaunched++;
                points.award(m.creator, 100, R_CREATOR);
            } catch (bytes memory reason) {
                // Temporarily blocked (no salt yet, price moved): revert so the war can settle later. After
                // NOT_READY_GRACE it refunds instead, so backers' USDC is never stuck behind a broken arena.
                // forge-lint: disable-next-line(unsafe-typecast) a short reason is zero-padded, never matches
                if (
                    bytes4(reason) == IArena.ArenaNotReady.selector
                        && block.timestamp < w.closesAt + NOT_READY_GRACE
                ) {
                    assembly ("memory-safe") {
                        revert(add(reason, 32), mload(reason))
                    }
                }
                // Launch failed: nothing was spent, every backer gets a full refund.
                usdc.forceApprove(address(router), 0);
                emit LaunchFailed(warId, reason);
            }
        }
        points.award(msg.sender, 5, R_SETTLE);
        emit WarSettled(warId, w.winner, w.launched, w.coin, w.coinsBought);
    }

    /// @notice Claim winning coins and/or refunds for a settled war.
    function claim(uint256 warId) external nonReentrant {
        if (warId >= _wars.length) revert UnknownWar();
        War storage w = _wars[warId];
        if (!w.settled) revert NotSettled();
        if (claimed[warId][msg.sender]) revert AlreadyClaimed();
        (uint256 coins, uint256 refund) = claimable(warId, msg.sender);
        if (coins == 0 && refund == 0) revert NothingToClaim();
        claimed[warId][msg.sender] = true;

        if (coins > 0) {
            IERC20(w.coin).safeTransfer(msg.sender, coins);
            points.award(msg.sender, 50, R_WIN);
        }
        if (refund > 0) usdc.safeTransfer(msg.sender, refund);
        emit Claimed(warId, msg.sender, coins, refund);
    }

    // ---------------------------------------------------------------- views

    function claimable(uint256 warId, address user) public view returns (uint256 coins, uint256 refund) {
        if (warId >= _wars.length) revert UnknownWar();
        War storage w = _wars[warId];
        if (!w.settled || claimed[warId][user]) return (0, 0);
        uint256 total = userTotal[warId][user];
        if (!w.launched) return (0, total);
        uint256 onWinner = backing[warId][user][w.winner];
        uint256 winnerBacked = _memes[warId][w.winner].backed;
        coins = winnerBacked == 0 ? 0 : w.coinsBought * onWinner / winnerBacked;
        refund = total - onWinner;
        if (winnerBacked != 0) refund += usdcReturned[warId] * onWinner / winnerBacked;
    }

    function warCount() external view returns (uint256) {
        return _wars.length;
    }

    function getWar(uint256 warId) external view returns (War memory) {
        if (warId >= _wars.length) revert UnknownWar();
        return _wars[warId];
    }

    function getMemes(uint256 warId) external view returns (Meme[] memory list) {
        if (warId >= _wars.length) revert UnknownWar();
        uint256 n = _wars[warId].memeCount;
        list = new Meme[](n);
        for (uint256 i; i < n; i++) {
            list[i] = _memes[warId][i];
        }
    }

    function getBacking(uint256 warId, address user) external view returns (uint256[] memory amounts) {
        if (warId >= _wars.length) revert UnknownWar();
        uint256 n = _wars[warId].memeCount;
        amounts = new uint256[](n);
        for (uint256 i; i < n; i++) {
            amounts[i] = backing[warId][user][i];
        }
    }

    function stats() external view returns (uint256 wars, uint256 backed, uint256 launched, uint256 backers) {
        return (_wars.length, totalBacked, totalLaunched, uniqueBackers);
    }

    // ---------------------------------------------------------------- admin

    function setParams(uint256 minBacking_, uint256 submitStake_) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (minBacking_ == 0 || submitStake_ < minBacking_) revert BelowMinimum();
        minBacking = minBacking_;
        submitStake = submitStake_;
        emit ParamsUpdated(minBacking_, submitStake_);
    }

    /// @notice A higher gas floor for one arena (Hydropump's launch alone costs about 12M). The global floor still
    ///         applies when this is lower.
    function setArenaLaunchGas(uint256 arenaId, uint256 gas_) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (gas_ > MAX_LAUNCH_GAS) revert BadParam();
        arenaLaunchGas[arenaId] = gas_;
        emit ArenaLaunchGasUpdated(arenaId, gas_);
    }

    /// @notice Minimum gas left before a launch. Set from the measured cost of the slowest arena plus a margin.
    function setLaunchGas(uint256 gas_) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (gas_ > MAX_LAUNCH_GAS) revert BadParam(); // more than a transaction may use blocks settle
        launchGas = gas_;
        emit LaunchGasUpdated(gas_);
    }

    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    // ---------------------------------------------------------------- internal

    function _openWar(uint256 warId) internal view returns (War storage w) {
        if (warId >= _wars.length) revert UnknownWar();
        w = _wars[warId];
        if (block.timestamp >= w.closesAt) revert WarClosed();
    }

    function _addMeme(
        uint256 warId,
        War storage w,
        string memory name,
        string memory symbol,
        string memory uri,
        address creator
    ) internal returns (uint256 idx) {
        uint256 nl = bytes(name).length;
        uint256 sl = bytes(symbol).length;
        if (nl == 0 || nl > 32 || sl == 0 || sl > 10 || bytes(uri).length > 256 || creator == address(0)) {
            revert BadMeme();
        }
        idx = w.memeCount++;
        Meme storage m = _memes[warId][idx];
        m.name = name;
        m.symbol = symbol;
        m.uri = uri;
        m.creator = creator;
        emit MemeAdded(warId, idx, creator, name, symbol, uri);
    }

    function _back(uint256 warId, War storage w, uint256 memeIdx, uint256 amount) internal {
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        Meme storage m = _memes[warId][memeIdx];
        if (backing[warId][msg.sender][memeIdx] == 0) m.backers++;
        if (userTotal[warId][msg.sender] == 0) w.backers++;
        if (!isBacker[msg.sender]) {
            isBacker[msg.sender] = true;
            uniqueBackers++;
        }
        backing[warId][msg.sender][memeIdx] += amount;
        userTotal[warId][msg.sender] += amount;
        m.backed += amount;
        w.totalBacked += amount;
        totalBacked += amount;
        emit Backed(warId, memeIdx, msg.sender, amount);
    }
}
