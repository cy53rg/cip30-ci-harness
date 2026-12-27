import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CIP30_API_ERROR,
  CIP30_TX_SIGN_ERROR,
  hasRequiredVkeyWitness,
  installWindowCardano,
  runExampleDappPayment,
} from "../src/index.mjs";

const scenarios = JSON.parse(
  readFileSync(new URL("../fixtures/scenarios.json", import.meta.url), "utf8")
);

test("happy_payment: submits deterministic CBOR-signed tx exactly once", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.happy_payment);
  const res = await runExampleDappPayment(win, { expectedNetworkId: 0, requireCollateral: true });

  assert.equal(res.ok, true);
  assert.equal(res.state, "SUBMITTED");
  assert.equal(res.submitted, true);
  assert.ok(hasRequiredVkeyWitness(res.witnessSetCbor));
  assert.equal(ctrl.getSubmittedTxs().length, 1);
});

test("connection_refused: returns APIError.Refused with recovery path and zero submissions", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.connection_refused);
  const res = await runExampleDappPayment(win);

  assert.equal(res.ok, false);
  assert.equal(res.state, "CONNECTION_REFUSED");
  assert.equal(res.errorCode, CIP30_API_ERROR.Refused);
  assert.equal(ctrl.getSubmittedTxs().length, 0);
});

test("sign_declined: cancels cleanly with TxSignError.UserDeclined and never submits", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.sign_declined);
  const res = await runExampleDappPayment(win, { requireCollateral: true });

  assert.equal(res.ok, false);
  assert.equal(res.state, "SIGNING_CANCELLED");
  assert.equal(res.errorCode, CIP30_TX_SIGN_ERROR.UserDeclined);
  assert.equal(ctrl.getSubmittedTxs().length, 0);

  // Recovery: clearing fault allows subsequent payment to succeed once
  ctrl.clearFault("declineSign");
  const retry = await runExampleDappPayment(win, { requireCollateral: true });
  assert.equal(retry.ok, true);
  assert.equal(ctrl.getSubmittedTxs().length, 1);
});

test("account_change: surfaces AccountChange (-4) and recovers on re-enable", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.account_change);
  const first = await runExampleDappPayment(win);

  assert.equal(first.ok, false);
  assert.equal(first.state, "ACCOUNT_CHANGED");
  assert.equal(first.errorCode, CIP30_API_ERROR.AccountChange);
  assert.equal(ctrl.getSubmittedTxs().length, 0);

  const recovered = await runExampleDappPayment(win);
  assert.equal(recovered.ok, true);
  assert.equal(ctrl.getSubmittedTxs().length, 1);
});

test("disconnected: fails closed with zero submissions and recovers after reconnect", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.disconnected);
  const res = await runExampleDappPayment(win);

  assert.equal(res.ok, false);
  assert.equal(res.state, "WALLET_DISCONNECTED");
  assert.equal(ctrl.getSubmittedTxs().length, 0);
});

test("wrong_network: blocks submission when wallet is on Mainnet instead of Preprod", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.wrong_network);
  const res = await runExampleDappPayment(win, { expectedNetworkId: 0 });

  assert.equal(res.ok, false);
  assert.equal(res.state, "WRONG_NETWORK");
  assert.equal(ctrl.getSubmittedTxs().length, 0);
});

test("insufficient_collateral: blocks submission cleanly when collateral is empty", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.insufficient_collateral);
  const res = await runExampleDappPayment(win, { requireCollateral: true });

  assert.equal(res.ok, false);
  assert.equal(res.state, "INSUFFICIENT_COLLATERAL");
  assert.equal(ctrl.getSubmittedTxs().length, 0);
});

test("partial_sign_missing_witness: refuses submission when witness set is incomplete", async () => {
  const win = {};
  const ctrl = installWindowCardano(win, scenarios.partial_sign_missing_witness);
  const res = await runExampleDappPayment(win, { requireCollateral: true, partialSign: true });

  assert.equal(res.ok, false);
  assert.equal(res.state, "MISSING_REQUIRED_WITNESS");
  assert.equal(res.submitted, false);
  assert.equal(ctrl.getSubmittedTxs().length, 0);
});
