"use client";

import { useTransition } from "react";
import { closeRestockAlertsAction, deleteRequestAction, setRequestStatusAction } from "@/lib/admin/actions";
import { dateTimeIn } from "@/lib/admin/time";
import type { StoreRequest } from "@/lib/db/ops";
import { Badge } from "./kit";

function contactHref(contact: string): string | null {
  if (contact.includes("@")) return `mailto:${contact}`;
  const digits = contact.replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

export function RestockGroups({ groups }: { groups: { product: string; state: "back" | "out" | "hidden" | "gone"; requests: StoreRequest[] }[] }) {
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {groups.map((g) => (
        <div key={g.product} className={`rounded-2xl border bg-white/[0.02] p-4 ${g.state === "back" ? "border-good/30" : "border-white/[0.07]"}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-bold">{g.product}</p>
              <p className="text-xs text-fg-3">
                {g.requests.length} waiting · {g.state === "back" ? <span className="text-good">back in stock — message them!</span> : g.state === "out" ? "still out of stock" : g.state === "hidden" ? "this product is hidden from the store" : "this plan is no longer sold"}
              </p>
            </div>
            <button type="button" disabled={pending} onClick={() => start(async () => void (await closeRestockAlertsAction(g.product)))} className="shrink-0 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/10">
              All notified ✓
            </button>
          </div>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {g.requests.map((r) => {
              const href = contactHref(r.contact);
              return (
                <li key={r.id}>
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="block rounded-full bg-black/30 px-2.5 py-1 font-mono text-xs text-fg-2 ring-1 ring-white/10 hover:text-lime">
                      {r.contact}
                    </a>
                  ) : (
                    <span className="block rounded-full bg-black/30 px-2.5 py-1 font-mono text-xs text-fg-2 ring-1 ring-white/10">{r.contact}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function RequestList({ requests, timeZone }: { requests: StoreRequest[]; timeZone: string }) {
  const [pending, start] = useTransition();
  const act = (fn: () => Promise<unknown>) => start(async () => void (await fn()));
  return (
    <ul className={`grid gap-2.5 ${pending ? "opacity-70" : ""}`}>
      {requests.map((r) => {
        const href = contactHref(r.contact);
        return (
          <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold">{r.product}</p>
                <Badge tone={r.status === "open" ? "warn" : r.status === "done" ? "good" : "neutral"}>{r.status === "open" ? "Open" : r.status === "done" ? "Answered" : "Closed"}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-fg-3">
                {dateTimeIn(r.createdAt, timeZone)}
                {r.country && ` · ${r.country}`} ·{" "}
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="font-mono text-fg-2 hover:text-lime">
                    {r.contact}
                  </a>
                ) : (
                  <span className="font-mono text-fg-2">{r.contact}</span>
                )}
              </p>
              {r.note && <p className="mt-2 text-sm break-words whitespace-pre-line text-fg-2">{r.note}</p>}
            </div>
            <div className="flex gap-1.5">
              {r.status !== "done" && (
                <button type="button" onClick={() => act(() => setRequestStatusAction(r.id, "done"))} className="rounded-full bg-good/15 px-3 py-1.5 text-xs font-bold text-good hover:bg-good/25">
                  Answered
                </button>
              )}
              {r.status === "open" ? (
                <button type="button" onClick={() => act(() => setRequestStatusAction(r.id, "closed"))} className="rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/10">
                  Close
                </button>
              ) : (
                <button type="button" onClick={() => act(() => setRequestStatusAction(r.id, "open"))} className="rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/10">
                  Reopen
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (confirm(r.kind === "message" ? "Delete this message?" : "Delete this request?")) act(() => deleteRequestAction(r.id));
                }}
                className="rounded-full px-2 py-1.5 text-xs text-fg-3 hover:text-bad"
              >
                Delete
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
