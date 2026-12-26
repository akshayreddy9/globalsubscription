"use client";

import { useState, useTransition } from "react";
import { deleteLoginAction, saveLoginAction, showLoginAction, type ActionResult } from "@/lib/admin/actions";
import { dateTimeIn } from "@/lib/admin/time";
import { Card } from "./kit";

/** Where the team saves the login of an account it created, for the customer to open on their order page. */
export function LoginPanel({ orderId, saved, enabled, delivered, stopped, keepDays, timeZone }: { orderId: string; saved: { createdAt: string; seenAt: string | null } | null; enabled: boolean; delivered: boolean; stopped: boolean; keepDays: number; timeZone: string }) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(!saved);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();

  const save = (deliver: boolean) =>
    start(async () => {
      const r = await saveLoginAction(orderId, text, deliver);
      setResult(r);
      if (r.ok) {
        setText("");
        setEditing(false);
      }
    });

  return (
    <Card title="New account login" description={`This customer asked for a new ready account. Save its login here: they open it on their order page once the order is Delivered. It is encrypted, and deleted after ${keepDays} days.`}>
      {!enabled ? (
        <p className="text-sm text-bad">Password protection isn&apos;t set up on this site (CREDENTIALS_KEY), so logins can&apos;t be saved safely.</p>
      ) : stopped ? (
        <p className="text-sm text-fg-3">This order was stopped, so no login can be added.</p>
      ) : editing ? (
        <>
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} autoComplete="off" spellCheck={false} aria-label="Login details" placeholder={"Email: …\nPassword: …"} className="w-full resize-y rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 font-mono text-sm focus:border-lime/70 focus:outline-none" />
          <div className="flex flex-wrap gap-2">
            {!delivered && (
              <button type="button" disabled={pending || !text.trim()} onClick={() => save(true)} className="btn btn-primary">
                Save &amp; mark delivered
              </button>
            )}
            <button type="button" disabled={pending || !text.trim()} onClick={() => save(false)} className={`btn ${delivered ? "btn-primary" : "btn-ghost"}`}>
              Save login
            </button>
            {saved && (
              <button
                type="button"
                onClick={() => {
                  setText("");
                  setEditing(false);
                }}
                className="btn btn-ghost"
              >
                Cancel
              </button>
            )}
          </div>
        </>
      ) : saved ? (
        <>
          <p className="text-sm text-fg-2">
            Saved {dateTimeIn(saved.createdAt, timeZone)}. {saved.seenAt ? `The customer opened it ${dateTimeIn(saved.seenAt, timeZone)}.` : delivered ? "The customer hasn't opened it yet." : "The customer can open it once the order is Delivered."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await showLoginAction(orderId);
                  if (r.ok) setText(r.text);
                  setResult(r.ok ? null : { ok: false, errors: { _: r.error } });
                  setEditing(true);
                })
              }
              className="btn btn-ghost"
            >
              Show or change
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!window.confirm("Delete this login? The customer won't be able to open it any more.")) return;
                start(async () => {
                  setResult(await deleteLoginAction(orderId));
                  setEditing(true);
                });
              }}
              className="btn btn-ghost text-bad"
            >
              Delete
            </button>
          </div>
        </>
      ) : null}
      {result && <p role="status" className={`text-sm ${result.ok ? "text-good" : "text-bad"}`}>{result.ok ? result.message : Object.values(result.errors)[0]}</p>}
    </Card>
  );
}
