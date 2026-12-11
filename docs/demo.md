# Demo — what judges see

Run `npm install && npm start`. Real output from a fresh run (2026-12-12, exit 0):

```
[16:14:45] ℹ️  mode=paper cycles=3 buffer=2 SOL ticket=3 SOL rpc=https://solana-devnet.api.onfinality.io/public
[16:14:45] ℹ️  fetching Solana yield venues from DefiLlama…
[16:14:54] ℹ️  qualified venues: 122 (chain=Solana, single exposure, TVL>$3M)
[16:14:54] ℹ️  selected venue: unitas-usdu/SUSDU — APY 17.13%, TVL $4M
         └─ reason: score-based pick: apy 17.13 vs 30d-mean 11.93 (jump 1.44x), prediction=Down, stablecoin=true
[16:14:54] ▶ cycle 1: free=10.000 SOL deployed=0.000 SOL → DEPLOY
         └─ reason: surplus 8.000 SOL above buffer — deploy 3.000 SOL into yield position
[16:14:54] ℹ️  paper DEPLOY 3.000 SOL → unitas-usdu/SUSDU @17.13% — ok
[16:14:54] ▶ cycle 2: free=7.000 SOL deployed=3.000 SOL → DEPLOY
         └─ reason: surplus 5.000 SOL above buffer — deploy 3.000 SOL into yield position
[16:14:54] ℹ️  paper DEPLOY 3.000 SOL → unitas-usdu/SUSDU @17.13% — ok
[16:14:55] ▶ cycle 3: free=4.000 SOL deployed=6.000 SOL → HOLD
         └─ reason: surplus 2.000 < ticket 3 — accumulate before deploying
[16:14:55] ℹ️  HOLD — nothing to do this cycle
──────── summary ────────
  mode       paper
  venue      unitas-usdu/SUSDU
  agent      4.000 SOL
  vault      6.000 SOL
  deployed   6.000 SOL
paper ledger written to ledger.jsonl
```

And the audit trail it leaves behind (`ledger.jsonl`, one line per action):

```
{"ts":"2026-12-11T16:15:12.024Z","mode":"paper","kind":"DEPLOY","amountSol":3,
 "venue":"unitas-usdu/SUSDU","apy":17.13463,"agentSol":7,"vaultSol":3,"note":"ok"}
{"ts":"2026-12-11T16:15:12.426Z","mode":"paper","kind":"DEPLOY","amountSol":3,
 "venue":"unitas-usdu/SUSDU","apy":17.13463,"agentSol":4,"vaultSol":6,"note":"ok"}
```

Tests:

```
✔ deploys surplus above buffer in tickets
✔ recalls when below buffer and capital deployed
✔ holds when below buffer with nothing deployed
✔ holds when surplus smaller than ticket
✔ never deploys more than ticket size
ℹ tests 5  pass 5  fail 0
```
