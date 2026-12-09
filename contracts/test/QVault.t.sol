// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {WOTS} from "../src/WOTS.sol";
import {QVault} from "../src/QVault.sol";
import {Ref} from "./Ref.sol";
import {MockERC20} from "./MockERC20.sol";

contract QVaultTest is Test {
    bytes32 constant SEED = keccak256("qompute-vault-seed");
    QVault vault;
    MockERC20 tok;
    address alice = address(0xA11CE);

    bytes24[34] sk0; bytes32 v0;
    bytes24[34] sk1; bytes32 v1;
    bytes24[34] sk2; bytes32 v2;

    function setUp() public {
        vault = new QVault();
        tok = new MockERC20();
        (sk0, v0) = Ref.keygen(SEED, 0);
        (sk1, v1) = Ref.keygen(SEED, 1);
        (sk2, v2) = Ref.keygen(SEED, 2);
        vm.deal(address(this), 100 ether);
    }

    function _sig(bytes24[34] storage sk, bytes32 d) internal pure returns (bytes24[34] memory) {
        return Ref.sign(sk, d);
    }

    function test_DepositWithdrawEth() public {
        vault.deposit{value: 10 ether}(v0);
        assertEq(vault.balance(v0, address(0)), 10 ether);
        bytes32 d = vault.withdrawDigest(v0, address(0), alice, 3 ether, v1);
        vault.withdraw(v0, address(0), alice, 3 ether, v1, _sig(sk0, d));
        assertEq(alice.balance, 3 ether);
        assertEq(vault.balance(v0, address(0)), 0);
        assertEq(vault.balance(v1, address(0)), 7 ether);
        assertTrue(vault.spent(v0));
        assertEq(vault.successor(v0), v1);
        // deposit to spent vault reverts
        vm.expectRevert(QVault.VaultSpent.selector);
        vault.deposit{value: 1}(v0);
    }

    function test_WrongDigestFails() public {
        vault.deposit{value: 1 ether}(v0);
        bytes32 d = vault.withdrawDigest(v0, address(0), alice, 1 ether, v1);
        bytes24[34] memory sig = _sig(sk0, d);
        // different amount than signed
        vm.expectRevert(QVault.BadSignature.selector);
        vault.withdraw(v0, address(0), alice, 0.5 ether, v1, sig);
        // different recipient
        vm.expectRevert(QVault.BadSignature.selector);
        vault.withdraw(v0, address(0), address(0xBEEF), 1 ether, v1, sig);
        // different successor
        vm.expectRevert(QVault.BadSignature.selector);
        vault.withdraw(v0, address(0), alice, 1 ether, v2, sig);
    }

    function test_ReuseFails() public {
        vault.deposit{value: 2 ether}(v0);
        bytes32 d = vault.withdrawDigest(v0, address(0), alice, 1 ether, v1);
        bytes24[34] memory sig = _sig(sk0, d);
        vault.withdraw(v0, address(0), alice, 1 ether, v1, sig);
        vm.expectRevert(QVault.VaultSpent.selector);
        vault.withdraw(v0, address(0), alice, 1 ether, v1, sig);
        // cannot roll into a spent vault either
        bytes32 d1 = vault.withdrawDigest(v1, address(0), alice, 0, v0);
        vm.expectRevert(QVault.BadSuccessor.selector);
        vault.withdraw(v1, address(0), alice, 0, v0, _sig(sk1, d1));
    }

    function test_ChecksumForgeryFails() public {
        vault.deposit{value: 2 ether}(v0);
        bytes32 d = vault.withdrawDigest(v0, address(0), alice, 1 ether, v1);
        bytes24[34] memory sig = _sig(sk0, d);
        // Attacker wants a different (recipient) digest d2; for every byte that
        // increased he advances the chain, for the rest keeps it. Must fail.
        bytes32 d2 = vault.withdrawDigest(v0, address(0), address(0xBAD), 1 ether, v1);
        bytes24[34] memory forged;
        for (uint256 i; i < 34; ++i) {
            uint256 a = WOTS.digit(d, i);
            uint256 b = WOTS.digit(d2, i);
            forged[i] = b >= a ? WOTS.chain(sig[i], b - a) : sig[i];
        }
        vm.expectRevert(QVault.BadSignature.selector);
        vault.withdraw(v0, address(0), address(0xBAD), 1 ether, v1, forged);
    }

    function test_InsufficientFails() public {
        vault.deposit{value: 1 ether}(v0);
        bytes32 d = vault.withdrawDigest(v0, address(0), alice, 2 ether, v1);
        vm.expectRevert(QVault.InsufficientBalance.selector);
        vault.withdraw(v0, address(0), alice, 2 ether, v1, _sig(sk0, d));
    }

    function test_Erc20PathAndSweep() public {
        tok.mint(address(this), 1000e18);
        tok.approve(address(vault), 1000e18);
        vault.depositToken(v0, address(tok), 1000e18);
        vault.deposit{value: 5 ether}(v0);
        assertEq(vault.balance(v0, address(tok)), 1000e18);

        // withdraw ETH only: token balance stays behind, then sweep
        bytes32 d = vault.withdrawDigest(v0, address(0), alice, 1 ether, v1);
        vault.withdraw(v0, address(0), alice, 1 ether, v1, _sig(sk0, d));
        assertEq(vault.balance(v1, address(0)), 4 ether);
        assertEq(vault.balance(v0, address(tok)), 1000e18);

        vm.prank(address(0xCAFE)); // anyone
        vault.sweep(v0, address(tok));
        assertEq(vault.balance(v0, address(tok)), 0);
        assertEq(vault.balance(v1, address(tok)), 1000e18);
        vm.expectRevert(QVault.ZeroAmount.selector);
        vault.sweep(v0, address(tok));
        vm.expectRevert(QVault.VaultNotSpent.selector);
        vault.sweep(v1, address(tok));

        // token withdraw from v1 -> alice, rest + ETH roll to v2
        bytes32 d1 = vault.withdrawDigest(v1, address(tok), alice, 400e18, v2);
        vault.withdraw(v1, address(tok), alice, 400e18, v2, _sig(sk1, d1));
        assertEq(tok.balanceOf(alice), 400e18);
        assertEq(vault.balance(v2, address(tok)), 600e18);
        assertEq(vault.balance(v2, address(0)), 4 ether);
    }

    function test_DepositRejections() public {
        vm.expectRevert(QVault.ZeroVault.selector);
        vault.deposit{value: 1}(bytes32(0));
        vm.expectRevert(QVault.ZeroAmount.selector);
        vault.deposit{value: 0}(v0);
        vm.expectRevert(QVault.NativeToken.selector);
        vault.depositToken(v0, address(0), 1);
    }
}
