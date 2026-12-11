/**
 * venues.js — real yield data source (DefiLlama, free, no API key).
 *
 * Fetches https://yields.llama.fi/pools (~10MB), filters to Solana
 * single-exposure pools with meaningful TVL, and ranks them for the
 * policy layer. The full payload is too big to pipe; cache to a file first.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const POOLS_URL = "https://yields.llama.fi/pools";
const CACHE = path.join(os.tmpdir(), "llama-pools-cache.json");
const MIN_TVL = 3e6; // only pools with > $3M TVL
const MAX_APY_JUMP = 1.5; // skip pools whose APY jumped >50% in 30d (unstable)

export async function fetchSolanaPools({ proxy } = {}) {
  const res = await fetch(POOLS_URL, proxy ? { dispatcher: proxy } : undefined);
  if (!res.ok) throw new Error(`DefiLlama HTTP ${res.status}`);
  const body = await res.json();
  const pools = (body.data || [])
    .filter((p) => p.chain === "Solana" && p.exposure === "single" && p.tvlUsd > MIN_TVL)
    .map((p) => ({
      project: p.project,
      symbol: p.symbol,
      tvlUsd: p.tvlUsd,
      apy: p.apy ?? 0,
      apyMean30d: p.apyMean30d ?? p.apy ?? 0,
      stablecoin: !!p.stablecoin,
      predictedClass: p.predictions?.predictedClass || "Unknown",
    }));
  fs.writeFileSync(CACHE, JSON.stringify(pools)); // small now (~122 rows)
  return pools;
}

/** Rank: TVL-qualified, prefer stable APY trend, penalize "Down" predictions. */
export function rankPools(pools) {
  const scored = pools.map((p) => {
    let score = p.apy;
    const jump = p.apyMean30d > 0 ? p.apy / p.apyMean30d : 1;
    if (jump > MAX_APY_JUMP) score -= (jump - MAX_APY_JUMP) * 10; // don't chase spikes
    if (p.predictedClass === "Down") score -= 2;
    if (p.stablecoin) score += 1; // prefer stablecoin yield for a treasury
    return { ...p, score, jump30d: jump };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

export async function loadCached() {
  try {
    return JSON.parse(fs.readFileSync(CACHE, "utf8"));
  } catch {
    return null;
  }
}

export async function bestVenue({ proxy } = {}) {
  let pools = await loadCached();
  if (!pools || !pools.length) pools = await fetchSolanaPools({ proxy });
  const ranked = rankPools(pools);
  return ranked[0];
}
