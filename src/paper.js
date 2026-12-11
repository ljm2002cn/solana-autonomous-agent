/**
 * paper.js — deterministic paper-trading execution layer.
 *
 * Simulates balances in memory and appends every action to ledger.jsonl.
 * Same interface shape as the live layer (--live), so the policy code is
 * identical in both modes.
 */
import fs from "node:fs";
import { log } from "./logger.js";

export class PaperExecutor {
  constructor({ startSol = 10, ledgerPath }) {
    this.agentSol = startSol;
    this.vaultSol = 0;
    this.entries = [];
    this.ledgerPath = ledgerPath;
    if (ledgerPath && fs.existsSync(ledgerPath)) fs.unlinkSync(ledgerPath);
  }

  balances() {
    return { agentSol: this.agentSol, vaultSol: this.vaultSol };
  }

  async deploy(amountSol, venue) {
    this.agentSol -= amountSol;
    this.vaultSol += amountSol;
    this._record("DEPLOY", amountSol, venue, "ok");
    return { ok: true };
  }

  async recall(amountSol, venue) {
    // paper yield accrual: vault earns venue.apy per cycle while deployed
    const earned = this.vaultSol * (venue.apy / 100 / 365);
    this.vaultSol += earned;
    const out = Math.min(amountSol, this.vaultSol);
    this.vaultSol -= out;
    this.agentSol += out;
    this._record("RECALL", out, venue, `earned ${earned.toFixed(5)} SOL paper-yield`);
    return { ok: true, earned };
  }

  _record(kind, amountSol, venue, note) {
    const entry = {
      ts: new Date().toISOString(),
      mode: "paper",
      kind,
      amountSol,
      venue: venue ? `${venue.project}/${venue.symbol}` : null,
      apy: venue?.apy,
      agentSol: this.agentSol,
      vaultSol: this.vaultSol,
      note,
    };
    this.entries.push(entry);
    if (this.ledgerPath) fs.appendFileSync(this.ledgerPath, JSON.stringify(entry) + "\n");
    log.info(`paper ${kind} ${amountSol.toFixed(3)} SOL ${venue ? `→ ${venue.project}/${venue.symbol} @${venue.apy?.toFixed(2)}%` : ""} — ${note}`);
  }
}
