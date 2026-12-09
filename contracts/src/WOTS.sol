// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title WOTS - Winternitz one-time signatures, w = 256, keccak256 only.
/// @notice Hash-based (post-quantum) one-time signature verification.
///
/// Parameters
/// ----------
///  * Message digest: 32 bytes.
///  * 34 hash chains: chains 0..31 cover the 32 digest bytes, chains 32..33
///    cover a 16-bit checksum C = sum_{i<32} (255 - digest[i]) encoded
///    big-endian (chain 32 = C >> 8, chain 33 = C & 0xff).
///  * Chain values are 24 bytes (192 bits).
///  * Chain step: next = bytes24(keccak256(prev)) where the hash input is
///    EXACTLY the 24 raw bytes of `prev` (abi.encodePacked(bytes24)), and the
///    output is truncated to its first (most significant) 24 bytes.
///  * Secret key: 34 random 24-byte values s_i.
///  * Public key: ends e_i = step^255(s_i).
///  * pkHash = keccak256(e_0 || e_1 || ... || e_33) (34 * 24 = 816 bytes, no padding).
///  * Signature of digest d: sig_i = step^{m_i}(s_i) where m_i is the i-th
///    message/checksum byte.
///  * Verification: advance sig_i by (255 - m_i) steps, hash the 34 ends and
///    compare with pkHash.
library WOTS {
    uint256 internal constant CHAINS = 34;
    uint256 internal constant CHAIN_BYTES = 24;
    uint256 internal constant PK_BYTES = 816; // 34 * 24

    /// @notice 16-bit checksum: sum over the 32 digest bytes of (255 - b). Max 8160.
    function checksum(bytes32 digest) internal pure returns (uint256 cs) {
        unchecked {
            for (uint256 i; i < 32; ++i) {
                cs += 255 - uint8(digest[i]);
            }
        }
    }

    /// @notice The i-th message byte m_i (0..33) for a digest.
    function digit(bytes32 digest, uint256 i) internal pure returns (uint256) {
        if (i < 32) return uint8(digest[i]);
        uint256 cs = checksum(digest);
        return i == 32 ? cs >> 8 : cs & 0xff;
    }

    /// @notice Advance a 24-byte chain value `n` times.
    function chain(bytes24 v, uint256 n) internal pure returns (bytes24 r) {
        assembly ("memory-safe") {
            let x := v
            for { let k := 0 } lt(k, n) { k := add(k, 1) } {
                mstore(0, x)
                x := keccak256(0, 24)
            }
            r := and(x, not(0xffffffffffffffff))
        }
    }

    /// @notice keccak256 over the 34 concatenated 24-byte chain ends.
    function hashEnds(bytes24[34] memory ends) internal pure returns (bytes32 h) {
        assembly ("memory-safe") {
            let buf := mload(0x40)
            for { let i := 0 } lt(i, 34) { i := add(i, 1) } {
                // bytes24 is left-aligned in its 32-byte word; mstore writes 32
                // bytes, the next iteration overwrites the 8 trailing bytes.
                mstore(add(buf, mul(i, 24)), mload(add(ends, mul(i, 32))))
            }
            h := keccak256(buf, 816)
            mstore(0x40, add(buf, 832))
        }
    }

    /// @notice pkHash from the 34 secret chain starts (each advanced 255 times).
    function publicKeyHash(bytes24[34] memory secrets) internal pure returns (bytes32) {
        bytes24[34] memory ends;
        unchecked {
            for (uint256 i; i < 34; ++i) ends[i] = chain(secrets[i], 255);
        }
        return hashEnds(ends);
    }

    /// @notice Recover the pkHash that `sig` would be valid for over `digest`.
    function recoverPkHash(bytes32 digest, bytes24[34] memory sig) internal pure returns (bytes32 pkHash) {
        uint256 cs = checksum(digest);
        assembly ("memory-safe") {
            let buf := mload(0x40)
            for { let i := 0 } lt(i, 34) { i := add(i, 1) } {
                let m
                switch lt(i, 32)
                case 1 { m := byte(i, digest) }
                default {
                    switch eq(i, 32)
                    case 1 { m := shr(8, cs) }
                    default { m := and(cs, 0xff) }
                }
                let x := mload(add(sig, mul(i, 32)))
                let steps := sub(255, m)
                for { let k := 0 } lt(k, steps) { k := add(k, 1) } {
                    mstore(0, x)
                    x := keccak256(0, 24)
                }
                // trailing 8 garbage bytes are overwritten by the next chain,
                // or fall outside the 816 hashed bytes for the last one.
                mstore(add(buf, mul(i, 24)), x)
            }
            pkHash := keccak256(buf, 816)
            mstore(0x40, add(buf, 832))
        }
    }

    /// @notice True iff `sig` is a valid WOTS signature of `digest` under `pkHash`.
    function verify(bytes32 pkHash, bytes32 digest, bytes24[34] memory sig) internal pure returns (bool) {
        return recoverPkHash(digest, sig) == pkHash;
    }
}
