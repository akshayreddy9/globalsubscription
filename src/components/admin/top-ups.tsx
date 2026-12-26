"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { closeTopUpAction, type ActionResult } from "@/lib/admin/actions";
import { dateTimeIn } from "@/lib/admin/time";
import type { TopUp } from "@/lib/db/crypto";
import { formatUsd } from "@/lib/money";
import { coinLabel, cryptoStatusLabel } from "@/lib/payments/labels";
import { Badge, Money } from "./kit";

/** Crypto payments into balances. Stuck ones can be settled by hand. */
export function TopUps({ topUps, timeZone, showAccount = false }: { topUps: TopUp[]; timeZone: string; showAccount?: boolean }) {
  return (
    <ul className="grid gap-2.5">
      {topUps.map((t) => (
        <TopUpRow key={t.ref} topUp={t} timeZone={timeZone} showAccount={showAccount} />
      ))}
    </ul>
  );
}

function TopUpRow({ topUp: t, timeZone, showAccount }: { topUp: TopUp; timeZone: string; showAccount: boolean }) {
  const [cents, setCents] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const close = (amount: number, question: string) => {
    if (window.confirm(question)) start(async () => setResult(await closeTopUpAction(t.ref, amount)));
  };
  return (
    <li className={`rounded-xl border bg-black/20 p-4 ${t.stuck ? "border-coral/35" : "border-white/[0.06]"}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 text-sm">
        <div className="min-w-0">
          {showAccount && t.resellerId !== null && (
            <Link href={`/admin/resellers/${t.resellerId}`} className="font-semibold hover:text-lime">
              {t.account}
            </Link>
          )}
          <p>
            <span className="text-fg-3">Asked for</span> <span className="font-mono font-semibold">{formatUsd(t.amountCents)}</span>
            {t.paidAmount && Number(t.paidAmount) > 0 && (
              <>
                {" "}
                <span className="text-fg-3">· received</span>{" "}
                <span className="font-mono font-semibold">
                  {t.paidAmount} {coinLabel(t.payCurrency)}
                </span>
              </>
            )}
          </p>
          <p className="mt-0.5 text-xs break-all text-fg-3">
            {dateTimeIn(t.createdAt, timeZone)}
            {t.paymentId && ` · NOWPayments ID ${t.paymentId}`}
          </p>
        </div>
        <Badge tone={t.stuck ? "warn" : t.settled ? "good" : "neutral"}>{cryptoStatusLabel[t.status] ?? t.status}</Badge>
      </div>
      {t.stuck && (
        <div className="mt-3 grid gap-3 border-t border-white/[0.06] pt-3">
          <p className="text-xs text-fg-3">This money was not added to the balance. Check the payment in your NOWPayments dashboard, then add what really arrived, in US dollars.</p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-32">
              <Money compact label="Amount to add" value={cents} onChange={setCents} />
            </div>
            <button type="button" disabled={pending || !cents} onClick={() => cents && close(cents, `Add ${formatUsd(cents)} to ${t.account}'s balance?`)} className="btn btn-primary">
              Add to balance
            </button>
            <button type="button" disabled={pending} onClick={() => close(0, "Close this payment without adding anything? Do this only if you refunded it or already added it.")} className="btn btn-ghost">
              Close, add nothing
            </button>
          </div>
        </div>
      )}
      {result && <p role="status" className={`mt-3 text-sm ${result.ok ? "text-good" : "text-bad"}`}>{result.ok ? result.message : Object.values(result.errors)[0]}</p>}
    </li>
  );
}
