// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {QVault} from "../src/QVault.sol";
import {QBunker} from "../src/QBunker.sol";
import {MockERC20} from "./MockERC20.sol";

contract RevertingToken is MockERC20 {
    function transferFrom(address, address, uint256) external pure override returns (bool) { revert("nope"); }
}

contract QBunkerTest is Test {
    QVault vault;
    QBunker bunker;
    MockERC20 a;
    MockERC20 b;
    RevertingToken bad;
    address canary = address(0xCA9A);
    address user = address(0x5E7);
    bytes32 vid = keccak256("vault");

    function setUp() public {
        vm.deal(canary, 1 ether);
        vault = new QVault();
        bunker = new QBunker(canary, payable(address(vault)));
        a = new MockERC20(); b = new MockERC20(); bad = new RevertingToken();
        a.mint(user, 100e18); b.mint(user, 50e18); bad.mint(user, 1e18);
        vm.startPrank(user);
        a.approve(address(bunker), type(uint256).max);
        b.approve(address(bunker), 20e18); // partial allowance
        bad.approve(address(bunker), type(uint256).max);
        vm.stopPrank();
    }

    function _tokens() internal view returns (address[] memory t) {
        t = new address[](3);
        t[0] = address(a); t[1] = address(bad); t[2] = address(b);
    }

    function test_ArmDisarm() public {
        vm.prank(user);
        bunker.arm(vid, _tokens());
        (bytes32 v, address[] memory t, uint64 at) = bunker.escapeOf(user);
        assertEq(v, vid); assertEq(t.length, 3); assertGt(at, 0);
        assertEq(bunker.armedCount(), 1);
        vm.prank(user);
        bunker.arm(vid, new address[](0)); // overwrite, count unchanged
        assertEq(bunker.armedCount(), 1);
        vm.prank(user);
        bunker.disarm();
        (v, t, at) = bunker.escapeOf(user);
        assertEq(v, bytes32(0)); assertEq(t.length, 0); assertEq(at, 0);
        assertEq(bunker.armedCount(), 0);
        vm.prank(user);
        vm.expectRevert(QBunker.NotArmed.selector);
        bunker.disarm();
    }

    function test_CanaryAliveFireReverts() public {
        vm.prank(user);
        bunker.arm(vid, _tokens());
        assertFalse(bunker.canaryDead());
        vm.expectRevert(QBunker.CanaryAlive.selector);
        bunker.fire(user);
        // canary receiving more ETH does not kill it; baseline can be raised
        vm.deal(canary, 2 ether);
        assertFalse(bunker.canaryDead());
        bunker.refreshBaseline();
        assertEq(bunker.baseline(), 2 ether);
    }

    function test_CanaryDeadFireEvacuates() public {
        vm.prank(user);
        bunker.arm(vid, _tokens());
        // the canary key got derived: ETH leaves
        vm.prank(canary);
        payable(address(0xdead)).transfer(0.1 ether);
        assertTrue(bunker.canaryDead());
        vm.expectRevert(QBunker.BaselineLower.selector);
        bunker.refreshBaseline();

        vm.prank(address(0xBEEF)); // anyone
        bunker.fire(user);
        assertEq(vault.balance(vid, address(a)), 100e18);
        assertEq(vault.balance(vid, address(b)), 20e18); // partial allowance
        assertEq(vault.balance(vid, address(bad)), 0); // failing token skipped
        assertEq(a.balanceOf(user), 0);
        assertEq(b.balanceOf(user), 30e18);
        assertEq(bad.balanceOf(user), 1e18);

        // fireMany with the same user again is a no-op (nothing left to pull)
        address[] memory us = new address[](1); us[0] = user;
        bunker.fireMany(us);
        assertEq(vault.balance(vid, address(a)), 100e18);
    }

    function test_FireNotArmedReverts() public {
        vm.prank(canary);
        payable(address(0xdead)).transfer(1 ether);
        vm.expectRevert(QBunker.NotArmed.selector);
        bunker.fire(user);
    }

    function test_BunkerNow() public {
        assertFalse(bunker.canaryDead());
        vm.prank(user);
        bunker.bunkerNow(vid, _tokens());
        assertEq(vault.balance(vid, address(a)), 100e18);
        assertEq(vault.balance(vid, address(b)), 20e18);
        assertEq(a.balanceOf(address(bunker)), 0);
    }
}
