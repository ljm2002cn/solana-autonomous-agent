import { test } from "node:test";
import assert from "node:assert";
import { decide } from "../src/policy.js";

const base = { bufferSol: 0.5, ticketSol: 1 };

test("deploys surplus above buffer in tickets", () => {
  const a = decide({ ...base, freeSol: 3.0, deployedSol: 0 });
  assert.equal(a.kind, "DEPLOY");
  assert.ok(a.amountSol > 0 && a.amountSol <= 1);
});

test("recalls when below buffer and capital deployed", () => {
  const a = decide({ ...base, freeSol: 0.2, deployedSol: 2 });
  assert.equal(a.kind, "RECALL");
  assert.equal(a.amountSol, 1);
});

test("holds when below buffer with nothing deployed", () => {
  const a = decide({ ...base, freeSol: 0.1, deployedSol: 0 });
  assert.equal(a.kind, "HOLD");
});

test("holds when surplus smaller than ticket", () => {
  const a = decide({ ...base, freeSol: 1.2, deployedSol: 0 });
  assert.equal(a.kind, "HOLD");
});

test("never deploys more than ticket size", () => {
  const a = decide({ ...base, freeSol: 50, deployedSol: 0 });
  assert.equal(a.amountSol, 1);
});
