# Quantum Canary

The post-quantum bunker for Hyperliquid bags, on Elysium (chain 99901).

- **Canary**: a wallet that holds HYPE and whose private key was destroyed. If its balance ever drops below the recorded baseline, someone derived an elliptic-curve key: `QBunker.canaryDead()` turns true.
- **Arm**: `QBunker.arm(vaultId, tokens)` records which ERC-20 tokens of your wallet go to which vault. Once the canary is dead, anyone can call `fire(user)`; the tokens can only land in the vault the user chose. `bunkerNow` does the same at any time, for yourself.
- **Vault**: `QVault` balances are keyed by the hash of a WOTS public key (hash-based, one-time). A withdrawal is authorised by a WOTS signature verified on chain, then the rest rolls to a fresh key.

No owner, no upgrade, no pause.

## Contracts on Elysium

| Contract | Address |
|---|---|
| QBunker | `0x1e66A6B2d4c6EA759895316f53bE68202C5e055E` |
| QVault | `0x8dA9Aba2029d2650b84d9523d6332AE0129A7Cc0` |
| Canary | `0x4811a2cBbf6EF7bC42A9B7BCd6Ee7dd4887f0715` |

Verified on https://elysium.kinetiq.xyz. Proof transactions (deposit, post-quantum withdrawal, rejected replay) are listed in `public/docs.html`.

## Layout

- `contracts/src` — `QBunker.sol`, `QVault.sol`, `WOTS.sol`
- `contracts/test` — Foundry tests (`forge install foundry-rs/forge-std`, then `forge test`)
- `src/app.ts`, `src/wots.ts` — the browser app: key generation, signing and all contract calls (`npm run build`)
- `public/` — the site

## Risks

Not audited. A lost vault key cannot be recovered by anyone. WOTS keys sign once: never reuse a backup made before a withdrawal.
