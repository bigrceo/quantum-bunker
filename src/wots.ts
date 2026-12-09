// qHOST WOTS reference (TypeScript). Mirrors contracts/src/WOTS.sol,
// QVault.withdrawDigest and QIdentity.postDigest exactly. Only depends on viem.
import {
  keccak256,
  encodePacked,
  encodeAbiParameters,
  bytesToHex,
  hexToBytes,
  type Hex,
  type Address,
} from "viem";

export const CHAINS = 34;
export const CHAIN_BYTES = 24;
export const TREE_DEPTH = 5;
export const TREE_LEAVES = 32;

export type Secrets = Uint8Array[]; // 34 x 24 bytes
export type Signature = Uint8Array[]; // 34 x 24 bytes

/** One chain step: first 24 bytes of keccak256 over the raw 24-byte value. */
export function step(v: Uint8Array): Uint8Array {
  return keccak256(v, "bytes").slice(0, CHAIN_BYTES);
}

export function chain(v: Uint8Array, n: number): Uint8Array {
  let x = v;
  for (let k = 0; k < n; k++) x = step(x);
  return x;
}

/** sum over the 32 digest bytes of (255 - b), 16-bit, big-endian split. */
export function checksum(digest: Uint8Array): number {
  let cs = 0;
  for (let i = 0; i < 32; i++) cs += 255 - digest[i];
  return cs;
}

/** The 34 message bytes m_i for a digest. */
export function digits(digest: Uint8Array): number[] {
  if (digest.length !== 32) throw new Error("digest must be 32 bytes");
  const cs = checksum(digest);
  return [...digest, cs >> 8, cs & 0xff];
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** pkHash = keccak256(end_0 || ... || end_33), 816 bytes. */
export function hashEnds(ends: Uint8Array[]): Hex {
  return keccak256(concatBytes(ends));
}

export function publicKeyHash(secrets: Secrets): Hex {
  return hashEnds(secrets.map((s) => chain(s, 255)));
}

/**
 * Deterministic key derivation (same convention as test/Ref.sol):
 * secret_i = keccak256(seed(32) || uint32be(index) || uint8(i))[0..24]
 * Use a fresh random 32-byte seed per vault / identity and never reuse (seed, index).
 */
export function keygen(seed: Uint8Array, index: number): { secrets: Secrets; pkHash: Hex } {
  if (seed.length !== 32) throw new Error("seed must be 32 bytes");
  const secrets: Secrets = [];
  for (let i = 0; i < CHAINS; i++) {
    const h = keccak256(
      encodePacked(["bytes32", "uint32", "uint8"], [bytesToHex(seed) as Hex, index, i]),
      "bytes",
    );
    secrets.push(h.slice(0, CHAIN_BYTES));
  }
  return { secrets, pkHash: publicKeyHash(secrets) };
}

/** sig_i = step^{m_i}(secret_i). ONE signature per key, ever. */
export function sign(secrets: Secrets, digest: Uint8Array | Hex): Signature {
  const d = typeof digest === "string" ? hexToBytes(digest) : digest;
  const m = digits(d);
  return secrets.map((s, i) => chain(s, m[i]));
}

export function recoverPkHash(digest: Uint8Array | Hex, sig: Signature): Hex {
  const d = typeof digest === "string" ? hexToBytes(digest) : digest;
  const m = digits(d);
  return hashEnds(sig.map((s, i) => chain(s, 255 - m[i])));
}

export function verify(pkHash: Hex, digest: Uint8Array | Hex, sig: Signature): boolean {
  return recoverPkHash(digest, sig).toLowerCase() === pkHash.toLowerCase();
}

/** bytes24[34] as 0x-prefixed hex strings, ready for viem writeContract args. */
export function sigToHex(sig: Signature): Hex[] {
  return sig.map((s) => bytesToHex(s) as Hex);
}

// ---------------------------------------------------------------- identity tree

export interface IdentityTree {
  leaves: Hex[]; // 32 pkHashes
  root: Hex;
  proof(i: number): [Hex, Hex, Hex, Hex, Hex];
  key(i: number): { secrets: Secrets; pkHash: Hex };
}

/**
 * 32 leaves: leaf i = keygen(seed, i). Node = keccak256(pkHash), parent =
 * keccak256(left || right), index-based ordering (bit k of i picks the side).
 */
export function identityTree(seed: Uint8Array): IdentityTree {
  const leaves: Hex[] = [];
  const levels: Hex[][] = [[]];
  for (let i = 0; i < TREE_LEAVES; i++) {
    const { pkHash } = keygen(seed, i);
    leaves.push(pkHash);
    levels[0].push(keccak256(encodePacked(["bytes32"], [pkHash])));
  }
  for (let l = 0; l < TREE_DEPTH; l++) {
    const cur = levels[l];
    const next: Hex[] = [];
    for (let i = 0; i < cur.length; i += 2) {
      next.push(keccak256(encodePacked(["bytes32", "bytes32"], [cur[i], cur[i + 1]])));
    }
    levels.push(next);
  }
  return {
    leaves,
    root: levels[TREE_DEPTH][0],
    proof(i: number) {
      const p: Hex[] = [];
      let idx = i;
      for (let l = 0; l < TREE_DEPTH; l++) {
        p.push(levels[l][idx ^ 1]);
        idx >>= 1;
      }
      return p as [Hex, Hex, Hex, Hex, Hex];
    },
    key: (i: number) => keygen(seed, i),
  };
}

// ---------------------------------------------------------------- digests

export const ROBINHOOD_CHAIN_ID = 4663n;

/** keccak256(abi.encode(chainId, vault, vaultId, token, recipient, amount, nextVaultId)) */
export function withdrawDigest(p: {
  chainId?: bigint;
  vault: Address;
  vaultId: Hex;
  token: Address; // zero address for ETH
  recipient: Address;
  amount: bigint;
  nextVaultId: Hex;
}): Hex {
  return keccak256(
    encodeAbiParameters(
      [
        { type: "uint256" },
        { type: "address" },
        { type: "bytes32" },
        { type: "address" },
        { type: "address" },
        { type: "uint256" },
        { type: "bytes32" },
      ],
      [p.chainId ?? ROBINHOOD_CHAIN_ID, p.vault, p.vaultId, p.token, p.recipient, p.amount, p.nextVaultId],
    ),
  );
}

/** keccak256(abi.encode(chainId, identity, token, leafIndex, contentHash)) */
export function postDigest(p: {
  chainId?: bigint;
  identity: Address;
  token: Address;
  leafIndex: number;
  contentHash: Hex;
}): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "address" }, { type: "address" }, { type: "uint8" }, { type: "bytes32" }],
      [p.chainId ?? ROBINHOOD_CHAIN_ID, p.identity, p.token, p.leafIndex, p.contentHash],
    ),
  );
}
