/* Crypto payment statuses in plain words. Safe to import in browser code (no Node APIs). */

/** Words for the admin and the customer. */
export const cryptoStatusLabel: Record<string, string> = {
  created: "Payment page opened",
  waiting: "Waiting for payment",
  confirming: "Payment seen — confirming on the blockchain",
  confirmed: "Confirmed — being settled",
  sending: "Confirmed — being settled",
  partially_paid: "Paid only in part",
  finished: "Paid",
  failed: "Failed",
  expired: "Expired — not paid in time",
  refunded: "Refunded",
  mismatch: "Amount didn't match — we're checking it",
};
