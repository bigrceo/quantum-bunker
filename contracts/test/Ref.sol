// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {WOTS} from "../src/WOTS.sol";

/// Reference implementation used by the tests and to generate TS vectors.
/// Key derivation (deterministic, test-only convention mirrored in ts/wots.ts):
///   secret_i = bytes24(keccak256(abi.encodePacked(seed, uint32(index), uint8(i))))
library Ref {
    function keygen(bytes32 seed, uint32 index) internal pure returns (bytes24[34] memory secrets, bytes32 pkHash) {
        for (uint256 i; i < 34; ++i) {
            secrets[i] = bytes24(keccak256(abi.encodePacked(seed, index, uint8(i))));
        }
        pkHash = WOTS.publicKeyHash(secrets);
    }

    function sign(bytes24[34] memory secrets, bytes32 digest) internal pure returns (bytes24[34] memory sig) {
        for (uint256 i; i < 34; ++i) {
            sig[i] = WOTS.chain(secrets[i], WOTS.digit(digest, i));
        }
    }

    struct Tree {
        bytes32[32] leaves; // pkHashes
        bytes32[63] nodes; // nodes[level offset + i]; level 0 = 32 leaf hashes
        bytes32 root;
    }

    /// Leaves i = keygen(seed, i). Returns leaf pkHashes and the Merkle tree.
    function identityTree(bytes32 seed) internal pure returns (Tree memory t) {
        for (uint32 i; i < 32; ++i) {
            (, t.leaves[i]) = keygen(seed, i);
            t.nodes[i] = keccak256(abi.encodePacked(t.leaves[i]));
        }
        uint256 off = 0; // start of current level
        uint256 n = 32;
        uint256 w = 32; // write cursor
        while (n > 1) {
            for (uint256 i; i < n; i += 2) {
                t.nodes[w++] = keccak256(abi.encodePacked(t.nodes[off + i], t.nodes[off + i + 1]));
            }
            off += n;
            n /= 2;
        }
        t.root = t.nodes[62];
    }

    function proof(Tree memory t, uint256 leafIndex) internal pure returns (bytes32[5] memory p) {
        uint256 off = 0;
        uint256 n = 32;
        uint256 idx = leafIndex;
        for (uint256 k; k < 5; ++k) {
            p[k] = t.nodes[off + (idx ^ 1)];
            off += n;
            n /= 2;
            idx >>= 1;
        }
    }
}
