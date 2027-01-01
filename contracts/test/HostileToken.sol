// SPDX-License-Identifier: UNLICENSED
// Proprietary, all rights reserved. See LICENSE.
pragma solidity 0.8.39;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Misbehaving coin for tests: can deduct a fee, or call back during a transfer.
contract HostileToken is ERC20("Hostile", "BAD") {
    uint256 public fee;
    address public callTarget;
    bytes public callData;
    bool public callSucceeded;
    bytes public callResult;

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setFee(uint256 fee_) external {
        fee = fee_;
    }

    function setCallback(address target, bytes calldata data) external {
        callTarget = target;
        callData = data;
    }

    /// @dev Lets the coin itself act as a buyer, so that its callback passes the caller checks.
    function execute(address target, bytes calldata data) external {
        (bool ok, bytes memory result) = target.call(data);
        if (!ok) {
            assembly ("memory-safe") {
                revert(add(result, 32), mload(result))
            }
        }
    }

    function _update(address from, address to, uint256 amount) internal override {
        super._update(from, to, amount);
        if (fee != 0 && from != address(0) && to != address(0)) {
            super._update(to, address(0), fee);
        }
        if (callTarget != address(0)) {
            address target = callTarget;
            callTarget = address(0);
            (callSucceeded, callResult) = target.call(callData);
        }
    }
}
