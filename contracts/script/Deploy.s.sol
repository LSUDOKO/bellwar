// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {MockStockToken} from "../src/mocks/MockStockToken.sol";
import {MockArena} from "../src/arenas/MockArena.sol";
import {LaunchRouter} from "../src/LaunchRouter.sol";
import {SeasonPoints} from "../src/SeasonPoints.sol";
import {WarRoom} from "../src/WarRoom.sol";

/// @notice Deploys the full Bellwar stack.
///         Testnet (no USDC_ADDRESS set): also deploys MockUSDC, five mock tokenized stocks and MockArena.
///         Env: OPERATOR (agent wallet, defaults to deployer), USDC_ADDRESS (mainnet USDC).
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
        }
        vm.stopBroadcast();

        console2.log("USDC", address(usdc));
        console2.log("LaunchRouter", address(router));
        console2.log("SeasonPoints", address(pts));
        console2.log("WarRoom", address(room));
        console2.log("Operator", operator);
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
