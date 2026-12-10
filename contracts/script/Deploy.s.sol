// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {MockStockToken} from "../src/mocks/MockStockToken.sol";
import {MockArena} from "../src/arenas/MockArena.sol";
import {ClankerArena} from "../src/arenas/ClankerArena.sol";
import {IClankerFactory} from "../src/interfaces/IClanker.sol";
import {LaunchRouter} from "../src/LaunchRouter.sol";
import {SeasonPoints} from "../src/SeasonPoints.sol";
import {WarRoom} from "../src/WarRoom.sol";

/// @notice Deploys the full Bellwar stack.
///         Testnet (no USDC_ADDRESS set): also deploys MockUSDC, five mock tokenized stocks and MockArena.
///         Mainnet (USDC_ADDRESS set): deploys ClankerArena with routes for the stocks below.
///         Env: OPERATOR (agent wallet, defaults to deployer), USDC_ADDRESS (mainnet USDC),
///         TREASURY (gets 30% of each coin's trading tax; unset gives it all to the meme creator).
contract Deploy is Script {
    function run() external {
        address deployer = msg.sender;
        address operator = vm.envOr("OPERATOR", deployer);
        address usdcAddr = vm.envOr("USDC_ADDRESS", address(0));

        vm.startBroadcast();
        IERC20 usdc;
        if (usdcAddr == address(0)) {
            usdc = IERC20(address(new MockUSDC()));
            _deployStocks();
        } else {
            usdc = IERC20(usdcAddr);
        }

        LaunchRouter router = new LaunchRouter(usdc, deployer);
        SeasonPoints pts = new SeasonPoints(deployer, 1);
        WarRoom room = new WarRoom(usdc, router, pts, deployer);

        router.grantRole(router.LAUNCHER_ROLE(), address(room));
        pts.grantRole(pts.AWARDER_ROLE(), address(room));
        room.grantRole(room.OPERATOR_ROLE(), operator);

        if (usdcAddr == address(0)) {
            MockArena arena = new MockArena(usdc, address(router), "Bellwar Test Arena");
            router.addArena(arena);
            console2.log("MockArena", address(arena));
        } else {
            ClankerArena arena = new ClankerArena(
                IClankerFactory(0x572e88D3cD7f23E4241EB6ceDD96667271bF09A0),
                usdc,
                address(router),
                deployer,
                vm.envOr("TREASURY", address(0))
            );
            router.addArena(arena);
            _routes(arena);
            console2.log("ClankerArena", address(arena));
        }
        vm.stopBroadcast();

        console2.log("USDC", address(usdc));
        console2.log("LaunchRouter", address(router));
        console2.log("SeasonPoints", address(pts));
        console2.log("WarRoom", address(room));
        console2.log("Operator", operator);
    }

    /// @dev Stock-paired where a deep USDC pool exists (Aerodrome Slipstream, tick spacing 10, checked Dec 2026), up
    ///      to a cap of about a tenth of the pool's USDC; bigger launches and COINc (no pool) pair with USDC.
    function _routes(ClankerArena arena) internal {
        address[4] memory stocks = [
            0xb20000000000000000000016e38FD364d271Ba28, // ANTc
            0xb20000000000000000000078ee7ce2fE4908108C, // NVDAc
            0xb200000000000000000000C2e324d24d7eEcd1fb, // AAPLc
            0xb2000000000000000000001e800a7f5189430cD0 // TSLAc
        ];
        address[4] memory pools = [
            0x599C4225FE90214795a0be228D20d7680f8CED15,
            0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC,
            0xF5FCB9CDAFcE67d50AfEf298F88E709d2B946BA6,
            0x7A33000372f3F028f074182CCb9d16cBEEfBF920
        ];
        uint64[4] memory caps = [uint64(50_000e6), 50_000e6, 15_000e6, 15_000e6];
        for (uint256 i; i < 4; i++) {
            arena.setRoute(stocks[i], ClankerArena.Route(4, pools[i], 0, 10, caps[i]));
        }
        arena.setRoute(
            0xb200000000000000000000c85a31389D71F3ecfb,
            ClankerArena.Route(arena.USDC_QUOTE(), address(0), 0, 0, 0)
        ); // COINc
    }

    function _deployStocks() internal {
        string[5] memory names =
            ["NVIDIA (test)", "Tesla (test)", "Apple (test)", "Coinbase (test)", "Anthropic (test)"];
        string[5] memory symbols = ["NVDAc", "TSLAc", "AAPLc", "COINc", "ANTc"];
        int256[5] memory navs = [int256(180e8), 420e8, 230e8, 310e8, 95e8];
        for (uint256 i; i < 5; i++) {
            MockStockToken t = new MockStockToken(names[i], symbols[i], navs[i]);
            console2.log(symbols[i], address(t));
        }
    }
}
