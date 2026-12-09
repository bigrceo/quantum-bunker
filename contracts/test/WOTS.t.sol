// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {WOTS} from "../src/WOTS.sol";
import {Ref} from "./Ref.sol";

contract WOTSTest is Test {
    bytes32 constant SEED = keccak256("qompute-wots-test-seed");

    function test_SignVerify() public pure {
        (bytes24[34] memory sk, bytes32 pk) = Ref.keygen(SEED, 0);
        bytes32 d = keccak256("hello");
        bytes24[34] memory sig = Ref.sign(sk, d);
        assertTrue(WOTS.verify(pk, d, sig));
        assertEq(WOTS.recoverPkHash(d, sig), pk);
    }

    function test_WrongDigestFails() public pure {
        (bytes24[34] memory sk, bytes32 pk) = Ref.keygen(SEED, 1);
        bytes24[34] memory sig = Ref.sign(sk, keccak256("a"));
        assertFalse(WOTS.verify(pk, keccak256("b"), sig));
    }

    function test_ChecksumForgeryFails() public pure {
        // Bump a message byte and advance the matching chain: the checksum
        // chains would have to go backwards, which is impossible.
        (bytes24[34] memory sk, bytes32 pk) = Ref.keygen(SEED, 2);
        bytes32 d = keccak256("forge me");
        bytes24[34] memory sig = Ref.sign(sk, d);
        uint256 j = 5;
        uint8 b = uint8(d[j]);
        vm.assume(b < 255);
        bytes32 d2 = d | (bytes32(bytes1(0x01)) >> (8 * j)); // guarantee a change only if bit clear
        if (d2 == d) d2 = d ^ (bytes32(bytes1(0x01)) >> (8 * j));
        uint8 b2 = uint8(d2[j]);
        bytes24[34] memory forged = sig;
        if (b2 > b) forged[j] = WOTS.chain(sig[j], b2 - b);
        else return; // byte decreased: forger cannot go backwards on chain j either
        assertFalse(WOTS.verify(pk, d2, forged));
    }

    function testFuzz_SignVerify(bytes32 seed, uint32 index, bytes32 d) public pure {
        (bytes24[34] memory sk, bytes32 pk) = Ref.keygen(seed, index);
        assertTrue(WOTS.verify(pk, d, Ref.sign(sk, d)));
    }

    function test_Edges() public pure {
        (bytes24[34] memory sk, bytes32 pk) = Ref.keygen(SEED, 3);
        assertTrue(WOTS.verify(pk, bytes32(0), Ref.sign(sk, bytes32(0))));
        assertTrue(WOTS.verify(pk, bytes32(type(uint256).max), Ref.sign(sk, bytes32(type(uint256).max))));
    }
}
