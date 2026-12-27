/**
 * Playwright BrowserContext / Page integration helper.
 * Injects a configurable CIP-30 wallet provider on window.cardano before page scripts execute,
 * keeping every browser context isolated with zero browser extensions or live providers.
 */
export async function injectCip30Wallet(contextOrPage, scenario) {
  await contextOrPage.addInitScript((cfg) => {
    const faults = Object.assign({}, cfg.faults || {});
    let enabled = false;
    let disconnected = false;
    let accountChangedPending = Boolean(faults.accountChanged);
    const submitted = [];

    function cipErr(code, info) {
      const e = new Error(info);
      e.code = code;
      e.info = info;
      return e;
    }

    function ensureActive() {
      if (!enabled || disconnected) throw cipErr(-3, "Wallet is not connected.");
      if (accountChangedPending) {
        accountChangedPending = false;
        throw cipErr(-4, "Active account changed.");
      }
    }

    const api = {
      async getNetworkId() { ensureActive(); return cfg.networkId ?? 0; },
      async getBalance() { ensureActive(); return cfg.balanceCbor ?? "1a00989680"; },
      async getUtxos() { ensureActive(); return [...(cfg.utxos || [])]; },
      async getCollateral() { ensureActive(); return [...(cfg.collateral || [])]; },
      async getUsedAddresses() { ensureActive(); return [...(cfg.usedAddresses || [])]; },
      async getUnusedAddresses() { ensureActive(); return [...(cfg.unusedAddresses || [])]; },
      async getChangeAddress() { ensureActive(); return cfg.changeAddress || (cfg.usedAddresses && cfg.usedAddresses[0]) || ""; },
      async getRewardAddresses() { ensureActive(); return [...(cfg.rewardAddresses || [])]; },
      async signTx(_txHex, partialSign = false) {
        ensureActive();
        if (faults.declineSign) throw cipErr(2, "User declined to sign transaction.");
        if (faults.partialWitnessOnly) {
          if (!partialSign) throw cipErr(1, "Required witness missing.");
          return "a10080";
        }
        return "a10081825820" + "aa".repeat(32) + "5840" + "bb".repeat(64);
      },
      async submitTx(signedTxHex) {
        ensureActive();
        if (faults.refuseSubmit) throw cipErr(1, "Simulated mempool rejected transaction.");
        const txHash = "sim_" + String(submitted.length + 1) + "_" + signedTxHex.slice(0, 16);
        submitted.push(txHash);
        return txHash;
      },
    };

    const walletKey = cfg.walletKey || "cip30sim";
    window.cardano = window.cardano || {};
    window.cardano[walletKey] = {
      name: cfg.walletName || "CIP-30 Simulator",
      icon: "",
      apiVersion: "0.1.0",
      async enable() {
        if (faults.refuseEnable) throw cipErr(-3, "User refused wallet connection.");
        enabled = true;
        disconnected = Boolean(faults.disconnectAfterEnable);
        return api;
      },
      async isEnabled() { return enabled && !disconnected; },
    };
    window.__cip30SimSubmitted = submitted;
  }, scenario);
}
