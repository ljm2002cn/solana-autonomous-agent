#!/usr/bin/env node
/**
 * Solana Autonomous Capital Agent — demo entry
 *
 * A minimal autonomous treasury agent that:
 *   1. loads REAL yield data from DefiLlama (free, no key)
 *   2. picks the best venue: TVL-qualified, stable APY trend, stablecoin-biased
 *   3. runs a policy loop with an ops buffer, deploying in fixed tickets
 *      and recalling when the buffer is breached — every decision logged
 *      with its reason (auditable by design)
 *   4. executes PAPER by default (deterministic, ledger.jsonl);
 *      `--live` switches to real devnet transfers (optional)
 *
 * Run:  npm start                    (paper, 3 cycles)
 *       CYCLES=5 npm start
 *       npm run live                 (real devnet txs; needs devnet SOL)
 */
import { ProxyAgent, setGlobalDispatcher } from "undici";
import { fetchSolanaPools, bestVenue } from "./venues.js";
import { decide } from "./policy.js";
import { PaperExecutor } from "./paper.js";
import { LiveExecutor } from "./live.js";
import { log } from "./logger.js";

const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
if (PROXY) setGlobalDispatcher(new ProxyAgent(PROXY));

const RPC_URL = process.env.RPC_URL || "https://solana-devnet.api.onfinality.io/public";
const CYCLES = Number(process.env.CYCLES || 3);
const BUFFER_SOL = Number(process.env.BUFFER_SOL || 2); // ops buffer
const TICKET_SOL = Number(process.env.TICKET_SOL || 3); // per-deploy size
const START_SOL = Number(process.env.START_SOL || 10); // paper starting capital
const LIVE = process.argv.includes("--live");

async function main() {
  log.info(`mode=${LIVE ? "LIVE (devnet)" : "paper"} cycles=${CYCLES} buffer=${BUFFER_SOL} SOL ticket=${TICKET_SOL} SOL rpc=${RPC_URL}`);

  // 1. real venue data
  log.info("fetching Solana yield venues from DefiLlama…");
  const pools = await fetchSolanaPools();
  log.info(`qualified venues: ${pools.length} (chain=Solana, single exposure, TVL>$3M)`);
  const venue = await bestVenue({});
  log.info(`selected venue: ${venue.project}/${venue.symbol} — APY ${venue.apy?.toFixed(2)}%, TVL $${Math.round(venue.tvlUsd / 1e6)}M`);
  log.reason(`score-based pick: apy ${venue.apy?.toFixed(2)} vs 30d-mean ${venue.apyMean30d?.toFixed(2)} (jump ${venue.jump30d?.toFixed(2)}x), prediction=${venue.predictedClass}, stablecoin=${venue.stablecoin}`);

  // 2. executor
  const exec = LIVE
    ? await new LiveExecutor({ rpcUrl: RPC_URL }).init()
    : new PaperExecutor({ startSol: START_SOL, ledgerPath: "ledger.jsonl" });

  // 3. policy loop
  for (let i = 1; i <= CYCLES; i++) {
    const { agentSol } = exec.balances();
    const deployed = exec.deployedSol ?? exec.vaultSol ?? 0;
    const free = agentSol ?? 0;
    const action = decide({ freeSol: free, deployedSol: deployed, bufferSol: BUFFER_SOL, ticketSol: TICKET_SOL });
    log.cycle(i, `free=${free.toFixed(3)} SOL deployed=${deployed.toFixed(3)} SOL → ${action.kind}`);
    log.reason(action.reason);

    if (action.kind === "DEPLOY") await exec.deploy(action.amountSol, venue);
    else if (action.kind === "RECALL") await exec.recall(action.amountSol, venue);
    else log.info("HOLD — nothing to do this cycle");

    await new Promise((r) => setTimeout(r, 400));
  }

  // 4. summary
  const b = exec.balances();
  log.summary({
    mode: LIVE ? "live-devnet" : "paper",
    venue: `${venue.project}/${venue.symbol}`,
    agent: b.agentSol != null ? `${b.agentSol.toFixed(3)} SOL` : "(on-chain)",
    vault: b.vaultSol != null ? `${b.vaultSol.toFixed(3)} SOL` : "(on-chain)",
    deployed: `${(exec.deployedSol ?? exec.vaultSol ?? 0).toFixed(3)} SOL`,
  });
  if (!LIVE) console.log("paper ledger written to ledger.jsonl");
}

main().catch((e) => {
  console.error("[fatal]", e);
  process.exit(1);
});
