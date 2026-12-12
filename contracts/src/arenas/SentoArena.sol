// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IArena} from "../interfaces/IArena.sol";
import {ISento} from "../interfaces/ISento.sol";

/// @title SentoArena
/// @notice Launches a war's winning meme on SENTO (sento.fun) with USDC as the quote asset and spends the winners'
///         USDC on the first buy in the same transaction. The coins go to WarRoom for the backers.
/// @dev Until a SENTO coin graduates, its holders can only send it back to the launchpad (TransferRestricted), and
///      createToken's first buy goes to msg.sender. So the coin is created with an empty first buy and bought with
///      launchpad.buy(to = recipient) in the same call: the coins land on WarRoom directly. The bonding curve sells
///      800M of 1B coins (about 5,050 USDC with the 1% fee); a bigger buy fills it, graduates the coin to Uniswap v4
///      and refunds the unspent USDC here, which is swept to `recipient`. Stock quotes need a SENTO-signed price
///      proof, so the coin is paired with USDC.
contract SentoArena is IArena, Ownable2Step {
    using SafeERC20 for IERC20;

    uint16 public constant CLASSIC = 1;
    uint16 public constant STAKING = 5;
    uint16 public constant TAX = 6;

    ISento public immutable launchpad;
    IERC20 public immutable usdc;
    /// @notice Only the LaunchRouter may launch, since it is the one that funds `usdcAmount`.
    address public immutable router;

    uint16 public feeConfigId = CLASSIC;
    uint16 public buyTaxBps; // Tax only: 100..500 in steps of 100
    uint16 public sellTaxBps;
    uint16 public holderRewardsBps; // Tax only: holders' share of the creator tax, 0..10000
    /// @notice Launch counter, used as the salt: SENTO scopes salts to this contract, so it never collides.
    uint256 public launches;

    event FeeConfigSet(uint16 feeConfigId, uint16 buyTaxBps, uint16 sellTaxBps, uint16 holderRewardsBps);
    event Launched(address indexed coin, address indexed creator, uint256 usdc, uint256 coins, uint256 usdcReturned);

    error OnlyRouter();
    error BadParam();
    error NoCoins();
    error NotGraduated(uint256 coinsBought);

    /// @notice Coins sold on a Sento bonding curve (80% of 1B). Buying all of them graduates the coin to Uniswap v4
    ///         (about 5,050 USDC on mainnet, December 2026).
    uint256 public constant CURVE_SUPPLY = 800_000_000e18;

    constructor(ISento launchpad_, IERC20 usdc_, address router_, address owner_) Ownable(owner_) {
        if (address(launchpad_) == address(0) || address(usdc_) == address(0) || router_ == address(0)) {
            revert BadParam();
        }
        launchpad = launchpad_;
        usdc = usdc_;
        router = router_;
    }

    function arenaName() external pure returns (string memory) {
        return "Sento";
    }

    function launch(LaunchParams calldata p, uint256 usdcAmount, address recipient)
        external
        returns (address coin, uint256 coinsBought)
    {
        if (msg.sender != router) revert OnlyRouter();
        uint16 fc = feeConfigId;

        ISento.QuoteAlloc[] memory quotes = new ISento.QuoteAlloc[](1);
        quotes[0] = ISento.QuoteAlloc(address(usdc), 10_000);
        ISento.FirstBuy[] memory buys = new ISento.FirstBuy[](1); // must be non-empty; amountIn 0 skips it
        address[] memory to = new address[](fc == STAKING ? 0 : 1);
        uint16[] memory bps = new uint16[](to.length);
        if (to.length == 1) (to[0], bps[0]) = (p.creator, 10_000);

        coin = launchpad.createToken(
            ISento.CreateParams({
                name: p.name,
                symbol: p.symbol,
                tokenURI: p.uri,
                salt: bytes32(++launches),
                feeConfigId: fc,
                quotes: quotes,
                firstBuys: buys,
                priceProofs: new bytes[](1),
                creatorRecipients: to,
                creatorBps: bps,
                buyTaxBps: buyTaxBps,
                sellTaxBps: sellTaxBps,
                holderRewardsBps: holderRewardsBps,
                deadline: block.timestamp
            })
        );
        if (coin.code.length == 0) revert NoCoins();

        // amountOutMin = 1: the curve was created in this same call, so nobody trades before the buy.
        usdc.forceApprove(address(launchpad), usdcAmount);
        launchpad.buy(coin, recipient, usdcAmount, 1, block.timestamp);
        usdc.forceApprove(address(launchpad), 0);
        coinsBought = IERC20(coin).balanceOf(recipient); // a brand-new token: all of it came from this buy
        // Sento coins can only move to the launchpad until the curve sells out (graduates). A war too small to
        // graduate the coin would leave the backers' coins stuck in WarRoom, so it fails and everyone is refunded.
        if (coinsBought < CURVE_SUPPLY) revert NotGraduated(coinsBought);
        uint256 left = usdc.balanceOf(address(this)); // refund when the first buy graduated the coin
        if (left != 0) usdc.safeTransfer(recipient, left);
        emit Launched(coin, p.creator, usdcAmount, coinsBought, left);
    }

    /// @notice Classic (1) and Staking (5) take no taxes; Tax (6) takes 1-5% each way.
    function setFeeConfig(uint16 id, uint16 buyTax, uint16 sellTax, uint16 holderRewards) external onlyOwner {
        bool ok = id == TAX
            ? _taxOk(buyTax) && _taxOk(sellTax) && holderRewards <= 10_000
            : (id == CLASSIC || id == STAKING) && buyTax == 0 && sellTax == 0 && holderRewards == 0;
        if (!ok) revert BadParam();
        (feeConfigId, buyTaxBps, sellTaxBps, holderRewardsBps) = (id, buyTax, sellTax, holderRewards);
        emit FeeConfigSet(id, buyTax, sellTax, holderRewards);
    }

    function _taxOk(uint16 t) internal pure returns (bool) {
        return t >= 100 && t <= 500 && t % 100 == 0;
    }
}
