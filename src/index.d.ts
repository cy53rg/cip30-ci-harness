export interface Cip30ScenarioFaults {
  refuseEnable?: boolean;
  declineSign?: boolean;
  disconnectAfterEnable?: boolean;
  accountChanged?: boolean;
  partialWitnessOnly?: boolean;
  refuseSubmit?: boolean;
}

export interface Cip30ScenarioConfig {
  walletKey?: string;
  walletName?: string;
  networkId?: 0 | 1;
  balanceCbor?: string;
  usedAddresses?: string[];
  unusedAddresses?: string[];
  changeAddress?: string;
  rewardAddresses?: string[];
  utxos?: string[];
  collateral?: string[];
  faults?: Cip30ScenarioFaults;
}

export declare function buildDeterministicWitnessSetCbor(
  txHex: string,
  options?: { partialOnly?: boolean }
): string;

export declare function hasRequiredVkeyWitness(witnessSetCborHex: string): boolean;

export declare function createCip30WalletController(scenario: Cip30ScenarioConfig): {
  walletKey: string;
  provider: Record<string, unknown>;
  getSubmittedTxs(): Array<{ txHash: string; signedTxHex: string }>;
  getCallLog(): string[];
  triggerDisconnect(): void;
  clearFault(faultName: keyof Cip30ScenarioFaults): void;
};

export declare function installWindowCardano(
  targetWindow: Record<string, unknown>,
  scenario: Cip30ScenarioConfig
): ReturnType<typeof createCip30WalletController>;

export declare function runExampleDappPayment(
  targetWindow: Record<string, unknown>,
  options?: {
    walletKey?: string;
    expectedNetworkId?: 0 | 1;
    requireCollateral?: boolean;
    partialSign?: boolean;
    unsignedTxHex?: string;
  }
): Promise<{
  ok: boolean;
  state: string;
  submitted: boolean;
  txHash?: string;
  witnessSetCbor?: string;
  errorCode?: number;
  recovery: string | null;
}>;

export declare function injectCip30Wallet(
  contextOrPage: { addInitScript: (fn: unknown, arg?: unknown) => Promise<void> },
  scenario: Cip30ScenarioConfig
): Promise<void>;
