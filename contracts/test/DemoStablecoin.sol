// SPDX-License-Identifier: UNLICENSED
// Proprietary, all rights reserved. See LICENSE.
pragma solidity 0.8.39;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Worthless coin for tests and the demo. Anyone can create units and freeze wallets.
contract DemoStablecoin is ERC20("Demo Dollar", "dUSD") {
    mapping(address account => bool) public frozen;

    event Blacklisted(address indexed account);
    event UnBlacklisted(address indexed account);

    error AccountFrozen(address account);

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setFrozen(address account, bool value) external {
        frozen[account] = value;
        if (value) {
            emit Blacklisted(account);
        } else {
            emit UnBlacklisted(account);
        }
    }

    function _update(address from, address to, uint256 amount) internal override {
        if (frozen[from]) {
            revert AccountFrozen(from);
        }
        if (frozen[to]) {
            revert AccountFrozen(to);
        }
        super._update(from, to, amount);
    }
}
