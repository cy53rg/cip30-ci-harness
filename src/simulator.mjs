import { createHash } from "node:crypto";

export const CIP30_API_ERROR = {
  InvalidRequest: -1,
  InternalError: -2,
  Refused: -3,
  AccountChange: -4,
};

export const CIP30_TX_SIGN_ERROR = {
  ProofGeneration: 1,
  UserDeclined: 2,
};

export const CIP30_TX_SEND_ERROR = {
  Refused: 1,
  Failure: 2,
};

function makeCip30Error(code, info) {
  const err = new Error(info);
  err.code = code;
  err.info = info;
  return err;
}

/**
 * Deterministically encode a minimal RFC 8949 CBOR witness set map:
 *   { 0: [ [vkey(32 bytes), sig(64 bytes)] ] }
 * When partialOnly is true, encodes an empty vkey witness array { 0: [] }
 * so callers can verify missing-witness rejection cleanly.
 */
export function buildDeterministicWitnessSetCbor(txHex, options = {}) {
  const partialOnly = Boolean(options.partialOnly);
  if (partialOnly) {
    // a1 (map 1) 00 (key 0) 80 (empty array)
    return "a10080";
  }
  const digest = createHash("sha256").update(String(txHex)).digest();
  const vkey = createHash("sha256").update(Buffer.concat([Buffer.from("vkey:"), digest])).digest();
  const sig1 = createHash("sha256").update(Buffer.concat([Buffer.from("sig1:"), digest])).digest();
  const sig2 = createHash("sha256").update(Buffer.concat([Buffer.from("sig2:"), digest])).digest();
  const sig = Buffer.concat([sig1, sig2]); // 64 bytes
  // CBOR: a1 (map 1) 00 (key 0) 81 (array 1) 82 (array 2) 58 20 <32-byte vkey> 58 40 <64-byte sig>
  const prefix = Buffer.from([0xa1, 0x00, 0x81, 0x82, 0x58, 0x20]);
  const mid = Buffer.from([0x58, 0x40]);
  return Buffer.concat([prefix, vkey, mid, sig]).toString("hex");
}

export function hasRequiredVkeyWitness(witnessSetCborHex) {
  if (typeof witnessSetCborHex !== "string") return false;
  const clean = witnessSetCborHex.toLowerCase().trim();
  // Valid non-empty vkey witness map starts with a10081825820 (map{0: [[bytes(32), bytes(64)]]})
  return clean.startsWith("a10081825820") && clean.length >= 204;
}

export function createCip30WalletController(scenario) {
  const walletKey = scenario.walletKey ?? "cip30sim";
  const walletName = scenario.walletName ?? "CIP-30 Simulator";
  const faults = { ...(scenario.faults ?? {}) };
  let enabled = false;
  let disconnected = false;
  let accountChangedPending = Boolean(faults.accountChanged);
  const submittedTxs = [];
  const callLog = [];

  const ensureActive = (methodName) => {
    callLog.push(methodName);
    if (!enabled || disconnected) {
      throw makeCip30Error(CIP30_API_ERROR.Refused, "Wallet is not connected.");
    }
    if (accountChangedPending) {
      accountChangedPending = false;
      throw makeCip30Error(
        CIP30_API_ERROR.AccountChange,
        "Active wallet account changed. Re-call enable() to recover."
      );
    }
  };

  const api = {
    async getNetworkId() {
      ensureActive("getNetworkId");
      return scenario.networkId ?? 0;
    },
    async getBalance() {
      ensureActive("getBalance");
      return scenario.balanceCbor ?? "1a00989680"; // 10,000,000 lovelace
    },
    async getUtxos() {
      ensureActive("getUtxos");
      return [...(scenario.utxos ?? [])];
    },
    async getCollateral() {
      ensureActive("getCollateral");
      return [...(scenario.collateral ?? [])];
    },
    async getUsedAddresses() {
      ensureActive("getUsedAddresses");
      return [...(scenario.usedAddresses ?? [])];
    },
    async getUnusedAddresses() {
      ensureActive("getUnusedAddresses");
      return [...(scenario.unusedAddresses ?? [])];
    },
    async getChangeAddress() {
      ensureActive("getChangeAddress");
      return scenario.changeAddress ?? (scenario.usedAddresses?.[0] ?? "");
    },
    async getRewardAddresses() {
      ensureActive("getRewardAddresses");
      return [...(scenario.rewardAddresses ?? [])];
    },
    async signTx(txHex, partialSign = false) {
      ensureActive("signTx");
      if (faults.declineSign) {
        throw makeCip30Error(CIP30_TX_SIGN_ERROR.UserDeclined, "User declined to sign transaction.");
      }
      if (faults.partialWitnessOnly) {
        if (!partialSign) {
          throw makeCip30Error(
            CIP30_TX_SIGN_ERROR.ProofGeneration,
            "Required key witness missing and partialSign is false."
          );
        }
        return buildDeterministicWitnessSetCbor(txHex, { partialOnly: true });
      }
      return buildDeterministicWitnessSetCbor(txHex, { partialOnly: false });
    },
    async submitTx(signedTxHex) {
      ensureActive("submitTx");
      if (faults.refuseSubmit) {
        throw makeCip30Error(CIP30_TX_SEND_ERROR.Refused, "Simulated mempool rejected transaction.");
      }
      const txHash = createHash("sha256").update(String(signedTxHex)).digest("hex");
      submittedTxs.push({ txHash, signedTxHex });
      return txHash;
    },
  };

  const provider = {
    name: walletName,
    icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCI+PGNpcmNsZSBjeD0iMTIiIGN5PSIxMiIgcjPSIxMCIgZmlsbD0iIzAwMzNhZCIvPjwvc3ZnPg==",
    apiVersion: "0.1.0",
    async enable() {
      callLog.push("enable");
      if (faults.refuseEnable) {
        throw makeCip30Error(CIP30_API_ERROR.Refused, "User refused wallet connection.");
      }
      enabled = true;
      disconnected = Boolean(faults.disconnectAfterEnable);
      return api;
    },
    async isEnabled() {
      callLog.push("isEnabled");
      return enabled && !disconnected;
    },
  };

  return {
    walletKey,
    provider,
    getSubmittedTxs: () => [...submittedTxs],
    getCallLog: () => [...callLog],
    triggerDisconnect: () => {
      disconnected = true;
    },
    clearFault: (faultName) => {
      faults[faultName] = false;
      if (faultName === "disconnectAfterEnable") disconnected = false;
    },
  };
}

export function installWindowCardano(targetWindow, scenario) {
  const controller = createCip30WalletController(scenario);
  if (!targetWindow.cardano) {
    targetWindow.cardano = {};
  }
  targetWindow.cardano[controller.walletKey] = controller.provider;
  return controller;
}

/**
 * Reference dApp payment flow exercising discovery, enable, network, collateral,
 * signing, witness verification, and simulated submission with explicit recovery states.
 */
export async function runExampleDappPayment(targetWindow, options = {}) {
  const walletKey = options.walletKey ?? "cip30sim";
  const expectedNetworkId = options.expectedNetworkId ?? 0;
  const requireCollateral = Boolean(options.requireCollateral);
  const partialSign = Boolean(options.partialSign);
  const unsignedTxHex = options.unsignedTxHex ?? "84a40081825820" + "11".repeat(32) + "00018182581d60" + "22".repeat(28) + "1a001e8480";

  const provider = targetWindow.cardano?.[walletKey];
  if (!provider) {
    return { ok: false, state: "WALLET_NOT_FOUND", submitted: false, recovery: "Install or inject a CIP-30 wallet provider." };
  }

  let api;
  try {
    api = await provider.enable();
  } catch (err) {
    return {
      ok: false,
      state: "CONNECTION_REFUSED",
      submitted: false,
      errorCode: err.code,
      recovery: "Click Connect Wallet again and approve access.",
    };
  }

  try {
    const networkId = await api.getNetworkId();
    if (networkId !== expectedNetworkId) {
      return {
        ok: false,
        state: "WRONG_NETWORK",
        submitted: false,
        networkId,
        recovery: `Switch wallet to networkId ${expectedNetworkId} (Preprod) before retrying.`,
      };
    }

    const utxos = await api.getUtxos();
    if (!utxos || utxos.length === 0) {
      return { ok: false, state: "NO_UTXOS", submitted: false, recovery: "Fund wallet with test ADA." };
    }

    if (requireCollateral) {
      const collateral = await api.getCollateral();
      if (!collateral || collateral.length === 0) {
        return {
          ok: false,
          state: "INSUFFICIENT_COLLATERAL",
          submitted: false,
          recovery: "Set a 5 ADA collateral UTxO in wallet settings before retrying.",
        };
      }
    }

    let witnessSetCbor;
    try {
      witnessSetCbor = await api.signTx(unsignedTxHex, partialSign);
    } catch (err) {
      const isDeclined = err.code === CIP30_TX_SIGN_ERROR.UserDeclined;
      return {
        ok: false,
        state: isDeclined ? "SIGNING_CANCELLED" : "SIGNING_FAILED",
        submitted: false,
        errorCode: err.code,
        recovery: isDeclined
          ? "Transaction was not submitted. Click Pay again when ready to sign."
          : "Verify signing keys and retry.",
      };
    }

    if (!hasRequiredVkeyWitness(witnessSetCbor)) {
      return {
        ok: false,
        state: "MISSING_REQUIRED_WITNESS",
        submitted: false,
        witnessSetCbor,
        recovery: "Partial witness set is incomplete. Collect all required signers before submitting.",
      };
    }

    const signedTxHex = `${unsignedTxHex}${witnessSetCbor}`;
    const txHash = await api.submitTx(signedTxHex);
    return {
      ok: true,
      state: "SUBMITTED",
      submitted: true,
      txHash,
      witnessSetCbor,
      recovery: null,
    };
  } catch (err) {
    if (err.code === CIP30_API_ERROR.AccountChange) {
      return {
        ok: false,
        state: "ACCOUNT_CHANGED",
        submitted: false,
        errorCode: err.code,
        recovery: "Re-enable wallet to refresh active account and UTxOs.",
      };
    }
    return {
      ok: false,
      state: "WALLET_DISCONNECTED",
      submitted: false,
      errorCode: err.code,
      recovery: "Reconnect wallet session and retry payment.",
    };
  }
}
