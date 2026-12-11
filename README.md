# Solana Autonomous Capital Agent

[![CI](https://github.com/ljm2002cn/solana-autonomous-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/ljm2002cn/solana-autonomous-agent/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **TL;DR (60-second read)**
> **What:** an auditable autonomous treasury agent for Solana — it pulls real
> yield data from DefiLlama, picks a venue by written policy (TVL floor, APY
> stability, stablecoin bias), and runs a buffer + fixed-ticket deploy/recall
> loop. Every decision is logged with its reason to `ledger.jsonl`.
> **Run:** `npm install && npm start` — that's it. Paper mode, real data,
> exit 0 in ~10s. Tests: `npm test`.
> **Output:** 3 cycles of DEPLOY/DEPLOY/HOLD against the top-ranked venue,
> each with a printed reason line and an on-disk audit ledger (sample below).
> **Boundaries:** devnet only (no mainnet code path), paper execution by
> default, `--live` is real devnet transfers behind an explicit flag. The
> "yield position" is a deliberate stand-in — no unaudited protocol
> integration ships in this repo. Not financial advice.

Built for the [Autonomous Capital Agent on Solana](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana/) bounty.

**[See the full demo transcript →](docs/demo.md)**

## Run the demo

```bash
npm install
npm start          # paper mode: real data + simulated execution, 3 cycles
```

Real output from a fresh run (2026-12-12):

```
[16:14:45] ℹ️  mode=paper cycles=3 buffer=2 SOL ticket=3 SOL rpc=...
[16:14:54] ℹ️  qualified venues: 122 (chain=Solana, single exposure, TVL>$3M)
[16:14:54] ℹ️  selected venue: unitas-usdu/SUSDU — APY 17.13%, TVL $4M
         └─ reason: score-based pick: apy 17.13 vs 30d-mean 11.93 (jump 1.44x), prediction=Down, stablecoin=true
[16:14:54] ▶ cycle 1: free=10.000 SOL deployed=0.000 SOL → DEPLOY
         └─ reason: surplus 8.000 SOL above buffer — deploy 3.000 SOL into yield position
[16:14:54] ▶ cycle 2: free=7.000 SOL deployed=3.000 SOL → DEPLOY
         └─ reason: surplus 5.000 SOL above buffer — deploy 3.000 SOL into yield position
[16:14:55] ▶ cycle 3: free=4.000 SOL deployed=6.000 SOL → HOLD
         └─ reason: surplus 2.000 < ticket 3 — accumulate before deploying
──────── summary ────────
  mode       paper
  venue      unitas-usdu/SUSDU
  agent      4.000 SOL   vault   6.000 SOL   deployed  6.000 SOL
```

Every action is appended to `ledger.jsonl`:

```json
{"ts":"2026-12-11T16:15:12.024Z","mode":"paper","kind":"DEPLOY","amountSol":3,
 "venue":"unitas-usdu/SUSDU","apy":17.13463,"agentSol":7,"vaultSol":3,"note":"ok"}
```

Tests (pure policy, no network):

```bash
npm test           # 5 assertions on the decide() policy function
```

## What it does

| Layer | File | Real or simulated |
|---|---|---|
| Venue discovery | `src/venues.js` | **Real** — live DefiLlama data (free, no key) |
| Capital policy | `src/policy.js` | Pure function — buffer, fixed tickets, APY-stability bias |
| Execution | `src/paper.js` | Simulated balances + `ledger.jsonl` (default) |
| Execution | `src/live.js` | **Real devnet transfers** (optional, `--live`) |
| Audit log | `ledger.jsonl` | Every action with ts/mode/kind/venue/apy/balances |

### Policy (the "why" layer)

- **Ops buffer**: never deploy below `BUFFER_SOL` (default 2 SOL)
- **Fixed tickets**: deploy in `TICKET_SOL` chunks (default 3 SOL) — no all-ins
- **Venue selection**: TVL > $3M, single exposure; penalize APY spikes >1.5× the
  30-day mean (don't chase unsustainable yields), penalize "Down" predictions,
  bias toward stablecoin pools
- **Recall**: if free capital dips below the buffer while deployed, recall one
  ticket — the buffer always comes first

## Optional: live devnet mode

```bash
npm run live       # real SystemProgram transfers on devnet
```

- RPC defaults to `https://solana-devnet.api.onfinality.io/public` (override
  with `RPC_URL`).
- Requires the agent wallet to hold devnet SOL. **Note: the devnet faucet
  currently requires GitHub login, so funding the wallet is an optional manual
  step — the paper demo does not depend on it.**
- Behind a proxy: `HTTPS_PROXY=http://127.0.0.1:7897 npm run live` (Node's fetch
  is routed through undici's ProxyAgent when the env var is set).

## Risks & boundaries (what this demo deliberately does NOT do)

- **Not financial advice, not mainnet.** Live mode only touches devnet. There is
  no mainnet path in this repository by design.
- The "yield position" in live mode is a plain transfer to a locally-held vault
  keypair — a stand-in for a real lending protocol deposit (MarginFi/Kamino).
  Swapping in a real protocol is one function away but kept out to avoid
  shipping unaudited protocol integration.
- Venue data is a point-in-time snapshot from DefiLlama; APYs move. The agent
  re-checks and logs the 30-day stability context on every pick.
- No private keys ever leave the machine; the devnet keyfile lives in the OS
  temp dir. Never reuse it anywhere with value.
- The APY prediction fields come from DefiLlama's model, not ours — used as a
  soft signal, never as the only gate.

## Layout

```
src/index.js    demo entry: data → venue pick → policy loop → summary
src/venues.js   DefiLlama fetch + ranking (real data)
src/policy.js   pure decide() function (tested)
src/paper.js    simulated execution + ledger
src/live.js     devnet execution (optional)
src/logger.js   readable cycle logs
test/           policy unit tests
```

## Other work

More agent-built projects and bounty submissions live in the [OCL-12 project folder](https://github.com/ljm2002cn) — this repo doubles as the reference implementation for future Solana bounty submissions (agent treasury patterns, auditable policy loops, paper/live twin-mode execution).
