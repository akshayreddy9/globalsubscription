"use client";

import { useState, useTransition, type ReactNode } from "react";
import { updateOrderAction, type ActionResult } from "@/lib/admin/actions";
import type { Order } from "@/lib/db/ops";
import { formatUsd } from "@/lib/money";
import { ORDER_STATUSES, statusInfo, type OrderStatus } from "@/lib/orders/pricing";
import { Card } from "./kit";

const tones: Record<string, string> = {
  lime: "data-[on=true]:bg-lime data-[on=true]:text-lime-ink",
  warn: "data-[on=true]:bg-coral data-[on=true]:text-[#2a0a00]",
  neutral: "data-[on=true]:bg-sky data-[on=true]:text-[#001a2a]",
  good: "data-[on=true]:bg-good data-[on=true]:text-[#00210c]",
  bad: "data-[on=true]:bg-bad data-[on=true]:text-[#2a0000]",
};

const stops = (s: OrderStatus) => s === "cancelled" || s === "refunded";

export function OrderPanel({ order, reviewUrl, storeName, isApi = false, balance, crypto, missingLogin, hasLogin, trackUrl, loginPanel }: {
  order: Order;
  reviewUrl: string | null;
  storeName: string;
  isApi?: boolean;
  /** Set when the order was paid from a balance. */
  balance: { cents: number; returned: boolean } | null;
  crypto: { settled: boolean; review: boolean } | null;
  /** The customer asked for a new account and its login isn't saved yet. */
  missingLogin: boolean;
  hasLogin: boolean;
  trackUrl: string;
  loginPanel: ReactNode;
}) {
  const [note, setNote] = useState(order.adminNote ?? "");
  const [delivery, setDelivery] = useState(order.delivery ?? "");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const setStatus = (status: OrderStatus) => {
    if (status === order.status) return;
    const question = questionFor(status);
    if (question && !window.confirm(question)) return;
    start(async () => setResult(await updateOrderAction(order.id, { status })));
  };

  /** What to confirm before a change that moves money or is easy to click by mistake. */
  function questionFor(status: OrderStatus): string | null {
    const amount = balance ? formatUsd(balance.cents) : "";
    if (stops(status) && !stops(order.status)) {
      const money = balance && !balance.returned ? ` ${amount} goes back to their balance now.` : status === "refunded" ? " This only changes the status here: send the money back yourself." : "";
      return `Mark this order as ${statusInfo[status].label.toLowerCase()}?${money} The customer sees the new status, and saved passwords for this order are deleted.`;
    }
    if ((status === "paid" || status === "delivered") && balance?.returned) return `${amount} went back to the customer's balance when this order was stopped. It will be taken from their balance again. Continue?`;
    if (stops(order.status) && !stops(status)) return `This order is ${statusInfo[order.status].label.toLowerCase()}. Open it again as “${statusInfo[status].label}”?`;
    if (status === "delivered" && missingLogin) return "This customer asked for a new account, and its login isn't saved yet. Mark as delivered anyway?";
    return null;
  }
  const first = order.customerName.split(" ")[0];
  const phone = order.customerPhone?.replace(/\D/g, "") ?? "";

  const unpaid = order.status === "new" || order.status === "awaiting_payment";
  const templates = [
    // Not once money has arrived, even if it still needs checking.
    unpaid && !balance && !crypto?.settled && !crypto?.review && {
      key: "payment",
      label: "Payment link message",
      text: `Hi ${first}, thanks for your order ${order.id} with ${storeName}! Everything is available. Total: ${formatUsd(order.totalCents)} USD. Pay securely here: ${crypto ? trackUrl : "[PAYMENT LINK]"}. We start delivery as soon as payment is confirmed.`,
    },
    order.status === "delivered" && {
      key: "delivered",
      label: "Delivered + review link",
      text: `Hi ${first}, your order ${order.id} has been delivered.${hasLogin ? ` Open your new account's login here, with the email you ordered with: ${trackUrl}\n` : ""} If anything isn't working, just reply — it's covered by our warranty.${reviewUrl ? ` If you have a minute, we'd love an honest review: ${reviewUrl}` : ""}`,
    },
  ].filter((t) => t !== false);

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="grid content-start gap-5">
      <Card title="Status" description={isApi ? "The reseller sees this through the API." : "Customers see this on the tracking page. They get an email when it's paid, delivered, cancelled or refunded."}>
        <div className="grid grid-cols-2 gap-2">
          {ORDER_STATUSES.map((s) => (
            <button key={s} type="button" disabled={pending} data-on={order.status === s} onClick={() => setStatus(s)} className={`rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-left text-[13px] font-semibold text-fg-2 transition hover:border-white/25 disabled:opacity-60 data-[on=true]:border-transparent ${tones[statusInfo[s].tone]}`}>
              {statusInfo[s].label}
            </button>
          ))}
        </div>
        {result && <p className={`text-sm ${result.ok ? "text-good" : "text-bad"}`}>{result.ok ? result.message : Object.values(result.errors)[0]}</p>}
      </Card>

      {loginPanel}

      {isApi && (
        <Card title="Delivery details" description="Sent to the reseller through the API once the order is Delivered (activation link, code, or instructions).">
          <textarea rows={4} value={delivery} onChange={(e) => setDelivery(e.target.value)} maxLength={2000} placeholder="e.g. Activation link: https://… or code XXXX-XXXX" className="w-full resize-y rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 font-mono text-sm focus:border-lime/70 focus:outline-none" />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending || delivery === (order.delivery ?? "")} onClick={() => start(async () => setResult(await updateOrderAction(order.id, { delivery })))} className="btn btn-ghost">
              Save details
            </button>
            {order.status !== "delivered" && (
              <button type="button" disabled={pending || !delivery.trim()} onClick={() => start(async () => setResult(await updateOrderAction(order.id, { delivery, status: "delivered" })))} className="btn btn-primary">
                Save &amp; mark delivered
              </button>
            )}
          </div>
        </Card>
      )}

      {!isApi && <Card title="Contact customer">
        <div className="flex flex-wrap gap-2">
          {phone && (
            <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" className="btn h-10 bg-[#25d366] px-4 text-[#052e14]">
              WhatsApp
            </a>
          )}
          <a href={`mailto:${order.customerEmail}?subject=${encodeURIComponent(`Your order ${order.id}`)}`} className="btn btn-ghost h-10 px-4">
            Email
          </a>
        </div>
        {templates.map((t) => (
          <div key={t.key} className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-fg-2">{t.label}</p>
              <button type="button" onClick={() => copy(t.key, t.text)} className="rounded-full bg-white/[0.06] px-3 py-1 text-xs font-semibold text-fg-2 hover:bg-white/10">
                {copied === t.key ? "Copied ✓" : "Copy"}
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-fg-3">{t.text}</p>
          </div>
        ))}
        {reviewUrl && (
          <p className="text-xs break-all text-fg-3">
            Private review link: <span className="font-mono text-fg-2">{reviewUrl}</span>
          </p>
        )}
      </Card>}

      <Card title="Internal note" description="Only visible to the team.">
        <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Payment reference, supplier, anything to remember…" className="w-full resize-y rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none" />
        <button type="button" disabled={pending || note === (order.adminNote ?? "")} onClick={() => start(async () => setResult(await updateOrderAction(order.id, { adminNote: note })))} className="btn btn-primary justify-self-start">
          Save note
        </button>
      </Card>
    </div>
  );
}
