/**
 * live.js — real devnet execution (optional, --live).
 *
 * Same actions as PaperExecutor but each DEPLOY/RECALL is a real
 * SystemProgram.transfer on devnet. Requires the agent wallet to hold
 * devnet SOL (faucet currently needs GitHub login — see README).
 */
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { loadOrCreateWallet } from "./wallet.js";
import { log } from "./logger.js";

export class LiveExecutor {
  constructor({ rpcUrl }) {
    this.connection = new Connection(rpcUrl, "confirmed");
    this.vault = null;
    this.deployedSol = 0;
  }

  async init() {
    this.agent = await loadOrCreateWallet();
    this.vault = await Keypair.generate();
    log.info(`live agent wallet: ${this.agent.publicKey.toBase58()}`);
    log.info(`live vault (stand-in): ${this.vault.publicKey.toBase58()}`);
    const bal = Number(await this.connection.getBalance(this.agent.publicKey));
    log.info(`live start balance: ${(bal / LAMPORTS_PER_SOL).toFixed(3)} SOL`);
    return this;
  }

  balances() {
    return { agentSol: null, vaultSol: null }; // read on demand in live mode
  }

  async deploy(amountSol, venue) {
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: this.agent.publicKey,
        toPubkey: this.vault.publicKey,
        lamports: Math.floor(amountSol * LAMPORTS_PER_SOL),
      })
    );
    const sig = await sendAndConfirmTransaction(this.connection, tx, [this.agent]);
    this.deployedSol += amountSol;
    log.tx(`DEPLOY→${venue.symbol}`, sig);
    return { ok: true, sig };
  }

  async recall(amountSol, venue) {
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: this.vault.publicKey,
        toPubkey: this.agent.publicKey,
        lamports: Math.floor(Math.min(amountSol, this.deployedSol) * LAMPORTS_PER_SOL),
      })
    );
    const sig = await sendAndConfirmTransaction(this.connection, tx, [this.vault]);
    this.deployedSol -= amountSol;
    log.tx(`RECALL←${venue.symbol}`, sig);
    return { ok: true, sig };
  }
}
