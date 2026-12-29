# cip30-ci-harness

Reusable CIP-30 Cardano wallet simulator, Playwright `addInitScript` bridge, declarative scenario fixtures, and example dApp for deterministic headless CI testing. Built by **MeshFrontLab** for the Cardano DevX Bounty Program (`alwaystrueio/devx-bounties#26`).

## Supported CIP-30 Subset

- Discovery & Connection: `window.cardano.<walletKey>.enable()`, `isEnabled()`, `apiVersion`, `name`, `icon`
- Network & Accounts: `getNetworkId()`, `getUsedAddresses()`, `getUnusedAddresses()`, `getChangeAddress()`, `getRewardAddresses()`
- Assets & Inputs: `getBalance()`, `getUtxos()`, `getCollateral()`
- Signing & Simulated Submission: `signTx(tx, partialSign)`, `submitTx(tx)` with deterministic RFC 8949 CBOR witness sets and exact-once submission tracking

## Scenarios Covered (Declarative Fixtures in `fixtures/scenarios.json`)

1. `happy_payment`: Deterministic UTxO payment with full CBOR witness set reaching `submitTx` exactly once.
2. `connection_refused`: User declines `enable()` (`APIError.Refused = -3`).
3. `sign_declined`: User cancels `signTx()` (`TxSignError.UserDeclined = 2`); verifies zero `submitTx` calls.
4. `account_change`: Wallet switches active account mid-session (`APIError.AccountChange = -4`) with clean re-enable recovery.
5. `disconnected`: Wallet disconnects after `enable()`; verifies fail-closed rejection and reconnect path.
6. `wrong_network`: Wallet connected to Mainnet (`1`) when dApp requires Preprod (`0`); blocks submission.
7. `insufficient_collateral`: `getCollateral()` returns empty/insufficient ADA; blocks Plutus-style payment cleanly.
8. `partial_sign_missing_witness`: `signTx(tx, true)` returns partial witness set missing required signer; app refuses submission.

## Adding a Scenario Without Modifying Simulator Code

Add a new entry to `fixtures/scenarios.json` specifying `networkId`, `usedAddresses`, `utxos`, `collateral`, and optional `faults` (`refuseEnable`, `declineSign`, `disconnectAfterEnable`, `accountChanged`, `partialWitnessOnly`), then pass that fixture into `createCip30WalletController(scenario)` or `injectCip30Wallet(page, scenario)`.

## One-Command Local Replay

```bash
npm run test:ci-twice
```

## License

MIT

## Post-Quantum Security & Cryptographic Agility (NIST FIPS 203/204)

This repository ships MeshFrontLab's zero-dependency Post-Quantum security module (`src/pq-security.mjs`) and a machine-readable CycloneDX 1.6 Cryptographic Bill of Materials ([cbom.json](cbom.json)):

- **HNDL Defense (NIST FIPS 203):** Native Node.js 24+ hybrid `X25519+ML-KEM-768` + `HKDF-SHA-256` + `AES-256-GCM` envelope encryption with AAD-bound suite headers and algorithm-downgrade rejection.
- **Hybrid Agile Attestations (NIST FIPS 204 + Hash-Based Fallback):** Dual-signed `Ed25519+ML-DSA-65` and zero-dependency `Ed25519+WOTS+-SHA256` envelopes with 32-byte `SHA3-256` `pqCommitment` anchors and payload-size budget guards.
- **Quantum-Readiness & CI Verification:** Deterministic `PASS / WARN / FAIL` scoring (Cardano CIP-30 wallet signing witness quantum-readiness auditing, hybrid Ed25519+ML-DSA-65 / WOTS+-SHA256 test-artifact co-signing, and X25519+ML-KEM-768 HNDL encryption) backed by automated round-trip, 1-bit tamper, downgrade, payload-budget, and `cbom.json` validation tests.
