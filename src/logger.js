const t = () => new Date().toISOString().slice(11, 19);

export const log = {
  info: (m) => console.log(`[${t()}] ℹ️  ${m}`),
  warn: (m) => console.log(`[${t()}] ⚠️  ${m}`),
  reason: (m) => console.log(`         └─ reason: ${m}`),
  cycle: (n, m) => console.log(`[${t()}] ▶ cycle ${n}: ${m}`),
  tx: (kind, sig) => console.log(`         └─ tx[${kind}] ${sig}`),
  summary: (s) => {
    console.log("──────── summary ────────");
    for (const [k, v] of Object.entries(s)) console.log(`  ${k.padEnd(10)} ${v}`);
  },
};
