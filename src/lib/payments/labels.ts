/* Crypto payment statuses in plain words. Safe to import in browser code (no Node APIs). */

/** Words for the admin and the customer. */
export const cryptoStatusLabel: Record<string, string> = {
  created: "Payment page opened",
  waiting: "Waiting for payment",
  confirming: "Payment seen — confirming on the blockchain",
  confirmed: "Confirmed — being settled",
  sending: "Confirmed — being settled",
  partially_paid: "Paid only in part",
  redeposit: "Second payment received — we're checking the total",
  finished: "Paid",
  handled: "Checked by the team",
  failed: "Failed",
  expired: "Expired — not paid in time",
  refunded: "Refunded",
  mismatch: "Amount didn't match — we're checking it",
};

/** NOWPayments coin codes in readable form: "usdttrc20" → "USDT (TRC20)", "btc" → "BTC". */
export function coinLabel(code: string | null): string {
  const c = (code ?? "").toUpperCase();
  const stable = /^(USDT|USDC)(.+)$/.exec(c);
  return stable ? `${stable[1]} (${stable[2]})` : c;
}
