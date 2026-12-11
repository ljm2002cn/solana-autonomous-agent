/**
 * Capital policy — pure function, trivially testable.
 *
 * Rules:
 *  - keep BUFFER_SOL liquid at all times (ops buffer)
 *  - above buffer: deploy in fixed-size tickets up to a soft cap of 60% of free
 *  - if free falls below buffer and we hold deployed capital: recall one ticket
 *  - otherwise: hold
 */
export function decide({ freeSol, deployedSol, bufferSol, ticketSol }) {
  if (freeSol < bufferSol) {
    if (deployedSol > 0) {
      const amount = Math.min(ticketSol, deployedSol);
      return {
        kind: "RECALL",
        amountSol: amount,
        reason: `free ${freeSol.toFixed(3)} < buffer ${bufferSol} — recall ${amount.toFixed(3)} SOL from position to restore ops buffer`,
      };
    }
    return { kind: "HOLD", reason: "below buffer and no deployed capital — nothing safe to do" };
  }
  const surplus = freeSol - bufferSol;
  if (surplus >= ticketSol) {
    // soft cap: never deploy more than 60% of current free in one cycle
    const amount = Math.min(ticketSol, surplus * 0.6);
    return {
      kind: "DEPLOY",
      amountSol: amount,
      reason: `surplus ${surplus.toFixed(3)} SOL above buffer — deploy ${amount.toFixed(3)} SOL into yield position`,
    };
  }
  return { kind: "HOLD", reason: `surplus ${surplus.toFixed(3)} < ticket ${ticketSol} — accumulate before deploying` };
}
