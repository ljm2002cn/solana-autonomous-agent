import { Keypair } from "@solana/web3.js";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const KEYFILE = path.join(os.tmpdir(), "sola-demo-agent-key.json");

export async function loadOrCreateWallet() {
  if (fs.existsSync(KEYFILE)) {
    const secret = JSON.parse(fs.readFileSync(KEYFILE, "utf8"));
    return Keypair.fromSecretKey(Uint8Array.from(secret));
  }
  const kp = await Keypair.generate();
  fs.writeFileSync(KEYFILE, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

export const fmt = {
  sol(lamports) {
    const n = typeof lamports === "bigint" ? Number(lamports) : lamports;
    return `${(n / 1_000_000_000).toFixed(3)} SOL`;
  },
};
