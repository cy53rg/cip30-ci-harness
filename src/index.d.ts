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

export interface PqCapabilities {
  nodeVersion: string;
  opensslVersion: string;
  nativeMlKem768: boolean;
  nativeMlDsa65: boolean;
  nativeSlhDsa: boolean;
  wotsSha256: true;
}

export interface PqPayloadBudgetResult {
  bytes: number;
  fitsCookie: boolean;
  fitsHttpHeader: boolean;
  fitsCardanoTx: boolean;
  withinBudget: boolean;
}

export interface PqReadinessReport {
  address: string | null;
  chain: string;
  score: number;
  pqReadiness: "PASS" | "WARN" | "FAIL";
  findings: Array<{ severity: "warn" | "error"; code: string; message: string }>;
  recommendations: string[];
  milestones: Record<string, unknown>;
}

export declare function detectPqCapabilities(): PqCapabilities;
export declare function generateWotsKeyPair(seed?: Buffer): Record<string, unknown>;
export declare function signWots(message: Buffer | string, keyPair: Record<string, unknown>): Record<string, unknown>;
export declare function verifyWots(message: Buffer | string, sigObj: Record<string, unknown>): boolean;
export declare function generateHybridSigningKeys(): Record<string, unknown>;
export declare function signHybridWotsReceipt(payload: unknown, edPrivateKey: unknown, wotsKeyPair: Record<string, unknown>): Record<string, unknown>;
export declare function verifyHybridWotsReceipt(signed: Record<string, unknown>, edPublicKey: unknown, expectedWotsPublicKey?: string): boolean;
export declare function signHybridMlDsaReceipt(payload: unknown, edPrivateKey: unknown, mlDsaPrivateKey: unknown): Record<string, unknown>;
export declare function verifyHybridMlDsaReceipt(signed: Record<string, unknown>, edPublicKey: unknown, mlDsaPublicKey: unknown): boolean;
export declare function encryptHybridHndl(plaintext: Buffer | string, recipientX25519Pub: unknown, recipientMlKemPub: unknown): Record<string, unknown>;
export declare function decryptHybridHndl(envelope: Record<string, unknown>, recipientX25519Priv: unknown, recipientMlKemPriv: unknown): Buffer;
export declare function evaluatePqReadiness(input?: Record<string, unknown>): PqReadinessReport;
export declare function checkPqPayloadBudget(envelope: unknown, maxBytes?: number): PqPayloadBudgetResult;
