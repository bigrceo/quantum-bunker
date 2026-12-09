// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {WOTS} from "./WOTS.sol";

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title QVault - hash-locked vaults for ETH and ERC-20 (tokenized stocks) on Robinhood Chain.
/// @notice A vault has no owner address and no private key. It is identified by
/// `vaultId = pkHash` of a fresh WOTS one-time key. Spending a vault requires a
/// WOTS signature; because a WOTS key must only sign once, every withdraw
/// consumes the vault and rolls its remaining balances into `nextVaultId`
/// (a fresh key). Deposits to a spent vault REVERT (funds are never forwarded
/// silently; the depositor must use the current successor).
contract QVault {
    /// token == address(0) means native ETH.
    mapping(bytes32 vaultId => mapping(address token => uint256)) public balance;
    /// A vault that has signed once. It can never sign again.
    mapping(bytes32 vaultId => bool) public spent;
    /// Where leftover balances of a spent vault go (set at withdraw time).
    mapping(bytes32 vaultId => bytes32) public successor;

    uint256 private _entered = 1;

    event Deposit(bytes32 indexed vaultId, address indexed token, address indexed from, uint256 amount);
    event Withdraw(bytes32 indexed vaultId, address indexed token, address indexed recipient, uint256 amount, bytes32 nextVaultId);
    event Rolled(bytes32 indexed fromVaultId, bytes32 indexed toVaultId, address indexed token, uint256 amount);

    error ZeroVault();
    error ZeroAmount();
    error VaultSpent();
    error VaultNotSpent();
    error BadSuccessor();
    error BadSignature();
    error InsufficientBalance();
    error TransferFailed();
    error Reentrancy();
    error NativeToken();

    modifier nonReentrant() {
        if (_entered != 1) revert Reentrancy();
        _entered = 2;
        _;
        _entered = 1;
    }

    // ------------------------------------------------------------------ deposits

    function deposit(bytes32 vaultId) external payable {
        if (vaultId == bytes32(0)) revert ZeroVault();
        if (spent[vaultId]) revert VaultSpent();
        if (msg.value == 0) revert ZeroAmount();
        balance[vaultId][address(0)] += msg.value;
        emit Deposit(vaultId, address(0), msg.sender, msg.value);
    }

    /// @dev Standard ERC-20 only (bool-returning transferFrom, no fee-on-transfer).
    function depositToken(bytes32 vaultId, address token, uint256 amount) external {
        if (vaultId == bytes32(0)) revert ZeroVault();
        if (token == address(0)) revert NativeToken();
        if (spent[vaultId]) revert VaultSpent();
        if (amount == 0) revert ZeroAmount();
        if (!IERC20(token).transferFrom(msg.sender, address(this), amount)) revert TransferFailed();
        balance[vaultId][token] += amount;
        emit Deposit(vaultId, token, msg.sender, amount);
    }

    // ------------------------------------------------------------------ digest

    /// @notice The exact 32-byte message a WOTS key signs to withdraw.
    function withdrawDigest(bytes32 vaultId, address token, address recipient, uint256 amount, bytes32 nextVaultId)
        public
        view
        returns (bytes32)
    {
        return keccak256(abi.encode(block.chainid, address(this), vaultId, token, recipient, amount, nextVaultId));
    }

    // ------------------------------------------------------------------ withdraw

    /// @notice Spend `vaultId`: pay `amount` of `token` to `recipient`, then roll
    /// the rest of `token` and all ETH of the vault into `nextVaultId`.
    /// Other ERC-20 balances left in the vault are moved later by `sweep`.
    /// `amount` may be 0 (pure key rotation).
    function withdraw(
        bytes32 vaultId,
        address token,
        address recipient,
        uint256 amount,
        bytes32 nextVaultId,
        bytes24[34] calldata sig
    ) external nonReentrant {
        if (spent[vaultId]) revert VaultSpent();
        if (nextVaultId == bytes32(0) || nextVaultId == vaultId || spent[nextVaultId]) revert BadSuccessor();

        bytes32 digest = withdrawDigest(vaultId, token, recipient, amount, nextVaultId);
        if (!WOTS.verify(vaultId, digest, sig)) revert BadSignature();

        spent[vaultId] = true;
        successor[vaultId] = nextVaultId;

        uint256 bal = balance[vaultId][token];
        if (bal < amount) revert InsufficientBalance();
        balance[vaultId][token] = 0;
        uint256 rest = bal - amount;
        if (rest != 0) {
            balance[nextVaultId][token] += rest;
            emit Rolled(vaultId, nextVaultId, token, rest);
        }
        if (token != address(0)) {
            uint256 eth = balance[vaultId][address(0)];
            if (eth != 0) {
                balance[vaultId][address(0)] = 0;
                balance[nextVaultId][address(0)] += eth;
                emit Rolled(vaultId, nextVaultId, address(0), eth);
            }
        }

        emit Withdraw(vaultId, token, recipient, amount, nextVaultId);
        if (amount != 0) _pay(token, recipient, amount);
    }

    /// @notice Move a leftover `token` balance of a spent vault to its successor.
    /// Permissionless: the successor is fixed on chain, nobody can redirect it.
    /// If the successor is itself spent, call again with the successor.
    function sweep(bytes32 spentVaultId, address token) external nonReentrant {
        if (!spent[spentVaultId]) revert VaultNotSpent();
        uint256 bal = balance[spentVaultId][token];
        if (bal == 0) revert ZeroAmount();
        bytes32 next = successor[spentVaultId];
        balance[spentVaultId][token] = 0;
        balance[next][token] += bal;
        emit Rolled(spentVaultId, next, token, bal);
    }

    function _pay(address token, address to, uint256 amount) internal {
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            if (!IERC20(token).transfer(to, amount)) revert TransferFailed();
        }
    }
}
