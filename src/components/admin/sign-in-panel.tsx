"use client";

import { useState, useTransition } from "react";
import { deleteSignInAction, revealSignInAction } from "@/lib/admin/actions";
import { dateTimeIn } from "@/lib/admin/time";
import type { SignInDetails } from "@/lib/credentials";

/**
 * The customer's sign-in details for an order. Hidden until an admin clicks "Show"; the details
 * are decrypted on the server for that click only and never kept in the page's HTML.
 */
export function SignInPanel({ orderId, savedAt, viewedAt, timeZone }: { orderId: string; savedAt: string; viewedAt: string | null; timeZone: string }) {
  const [details, setDetails] = useState<SignInDetails[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const when = (iso: string) => dateTimeIn(iso, timeZone);

  if (gone) return <p className="text-sm text-fg-3">Sign-in details deleted.</p>;

  const copy = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value).catch(() => undefined);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div>
      <p className="text-xs text-fg-3">
        Saved {when(savedAt)}
        {viewedAt ? ` · last viewed ${when(viewedAt)}` : " · not viewed yet"}. Deleted automatically when the order is delivered, cancelled or refunded, or after 7 days.
      </p>
      {details?.map((d, i) => (
        <div key={i} className="mt-4">
          {d.service && <h3 className="mb-2 font-sans text-sm font-bold tracking-normal">{d.service}</h3>}
          <dl className="grid gap-3 text-sm">
          {(
            [
              ["Email / phone", d.login],
              ["Password", d.password],
              ["Backup code", d.backupCode ?? ""],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2">
              <div className="min-w-0">
                <dt className="text-xs text-fg-3">{k}</dt>
                <dd className="mt-0.5 font-mono font-semibold break-all">{v || "—"}</dd>
              </div>
              {v && (
                <button type="button" onClick={() => copy(`${i}${k}`, v)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-fg-2 hover:text-lime">
                  {copied === `${i}${k}` ? "Copied" : "Copy"}
                </button>
              )}
            </div>
          ))}
          </dl>
        </div>
      ))}
      {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {details ? (
          <button type="button" onClick={() => setDetails(null)} className="btn btn-ghost h-9 px-4 text-sm">
            Hide
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await revealSignInAction(orderId);
                if (r.ok) setDetails(r.details);
                else setError(r.error);
              })
            }
            className="btn btn-primary h-9 px-4 text-sm"
          >
            {pending ? "…" : "Show sign-in details"}
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("Delete this customer's sign-in details now? This can't be undone.")) return;
            start(async () => {
              await deleteSignInAction(orderId);
              setDetails(null);
              setGone(true);
            });
          }}
          className="btn btn-ghost h-9 px-4 text-sm text-bad"
        >
          Delete now
        </button>
      </div>
    </div>
  );
}
