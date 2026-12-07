"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  adjustResellerBalanceAction,
  createResellerAction,
  rotateResellerKeyAction,
  updateResellerAction,
  type ActionResult,
  type ResellerResult,
} from "@/lib/admin/actions";
import type { Reseller } from "@/lib/db/resellers";
import { formatUsd } from "@/lib/money";
import { Card, Money, NumberInput, Select, Text, Toggle } from "./kit";

/* Admin tools for reseller API accounts: create, edit, top up, and rotate keys. */

function Message({ result }: { result: ActionResult | ResellerResult | null }) {
  if (!result) return null;
  return result.ok ? (
    <p className="text-sm text-good">{result.message}</p>
  ) : (
    <p className="text-sm text-bad">{Object.values(result.errors)[0]}</p>
  );
}

/** Shows a freshly created API key once, with the endpoint, ready to copy and send. */
export function KeyReveal({
  apiKey,
  endpoint,
}: {
  apiKey: string;
  endpoint: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* ignore */
    }
  };
  const both = `API URL: ${endpoint}\nAPI key: ${apiKey}`;
  return (
    <div className="grid gap-3 rounded-2xl border border-lime/40 bg-lime/[0.06] p-4">
      <p className="text-sm font-semibold text-lime">
        Copy this key now — we only keep a fingerprint of it, so it can&apos;t
        be shown again.
      </p>
      {(
        [
          ["API URL", endpoint],
          ["API key", apiKey],
        ] as const
      ).map(([label, value]) => (
        <div key={label} className="flex flex-wrap items-center gap-2">
          <span className="w-16 shrink-0 text-xs text-fg-3">{label}</span>
          <code className="min-w-0 flex-1 rounded-lg bg-black/40 px-3 py-2 font-mono text-[13px] break-all text-fg">
            {value}
          </code>
          <button
            type="button"
            onClick={() => copy(label, value)}
            className="rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/15"
          >
            {copied === label ? "Copied ✓" : "Copy"}
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => copy("both", both)}
        className="btn btn-primary justify-self-start"
      >
        {copied === "both" ? "Copied ✓" : "Copy both to send to the reseller"}
      </button>
    </div>
  );
}

type Draft = {
  name: string;
  contact: string;
  note: string;
  discountPct: number;
  active: boolean;
};

export function NewReseller({ endpoint }: { endpoint: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    name: "",
    contact: "",
    note: "",
    discountPct: 10,
    active: true,
  });
  const [result, setResult] = useState<ResellerResult | null>(null);
  const [pending, start] = useTransition();
  const errors = result && !result.ok ? result.errors : {};
  const created = result?.ok && "key" in result ? result : null;
  const router = useRouter();

  if (created) {
    return (
      <Card
        title="Reseller created"
        description="Send the API URL and key to the reseller. Then add balance so they can place orders."
      >
        <KeyReveal apiKey={created.key} endpoint={endpoint} />
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/resellers/${created.id}`}
            className="btn btn-primary"
          >
            Add balance →
          </Link>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setResult(null);
              setOpen(false);
              setDraft({
                name: "",
                contact: "",
                note: "",
                discountPct: 10,
                active: true,
              });
            }}
          >
            Done
          </button>
        </div>
      </Card>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-primary justify-self-start"
      >
        + New reseller
      </button>
    );
  }

  return (
    <Card
      title="New reseller"
      description="Each reseller gets their own API key and prepaid balance. Orders through the API are paid from that balance."
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Text
          label="Name / business"
          value={draft.name}
          max={80}
          error={errors.name}
          onChange={(v) => setDraft({ ...draft, name: v })}
          placeholder="e.g. Star Digital Store"
        />
        <Text
          label="Contact (email or WhatsApp)"
          value={draft.contact}
          max={120}
          error={errors.contact}
          onChange={(v) => setDraft({ ...draft, contact: v })}
          placeholder="owner@their-store.com"
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
        <NumberInput
          label="Discount on your prices"
          suffix="%"
          min={0}
          max={90}
          value={draft.discountPct}
          error={errors.discountPct}
          onChange={(v) => setDraft({ ...draft, discountPct: v ?? 0 })}
          hint="Their price = your price minus this."
        />
        <Text
          label="Internal note (optional)"
          value={draft.note}
          max={500}
          onChange={(v) => setDraft({ ...draft, note: v })}
          placeholder="Where they sell, how they pay you…"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await createResellerAction(draft);
              setResult(r);
              if (r.ok) router.refresh();
            })
          }
          className="btn btn-primary"
        >
          {pending ? "Creating…" : "Create and get API key"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn btn-ghost"
        >
          Cancel
        </button>
        <Message result={result} />
      </div>
    </Card>
  );
}

export function ResellerEditor({ reseller }: { reseller: Reseller }) {
  const initial: Draft = {
    name: reseller.name,
    contact: reseller.contact,
    note: reseller.note ?? "",
    discountPct: reseller.discountPct,
    active: reseller.active,
  };
  const [draft, setDraft] = useState<Draft>(initial);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const errors = result && !result.ok ? result.errors : {};
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const router = useRouter();

  return (
    <Card
      title="Details"
      description="A paused reseller's API key stops working until you switch it back on."
    >
      <Toggle
        checked={draft.active}
        onChange={(v) => setDraft({ ...draft, active: v })}
        label={draft.active ? "API access on" : "API access paused"}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Text
          label="Name / business"
          value={draft.name}
          max={80}
          error={errors.name}
          onChange={(v) => setDraft({ ...draft, name: v })}
        />
        <Text
          label="Contact (email or WhatsApp)"
          value={draft.contact}
          max={120}
          error={errors.contact}
          onChange={(v) => setDraft({ ...draft, contact: v })}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
        <NumberInput
          label="Discount"
          suffix="%"
          min={0}
          max={90}
          value={draft.discountPct}
          error={errors.discountPct}
          onChange={(v) => setDraft({ ...draft, discountPct: v ?? 0 })}
          hint="Applies to new orders."
        />
        <Text
          label="Internal note"
          value={draft.note}
          max={500}
          onChange={(v) => setDraft({ ...draft, note: v })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pending || !dirty}
          onClick={() =>
            start(async () => {
              const r = await updateResellerAction(reseller.id, draft);
              setResult(r);
              if (r.ok) router.refresh();
            })
          }
          className="btn btn-primary"
        >
          Save changes
        </button>
        <Message result={result} />
      </div>
    </Card>
  );
}

export function BalanceForm({ reseller }: { reseller: Reseller }) {
  const [amount, setAmount] = useState<number | undefined>(undefined);
  const [direction, setDirection] = useState<"add" | "remove">("add");
  const [kind, setKind] = useState<"topup" | "adjust">("topup");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [pending, start] = useTransition();
  const errors = result && !result.ok ? result.errors : {};
  const router = useRouter();

  const submit = () =>
    start(async () => {
      const cents = (amount ?? 0) * (direction === "remove" ? -1 : 1);
      const r = await adjustResellerBalanceAction(reseller.id, {
        amountCents: cents,
        kind: direction === "remove" ? "adjust" : kind,
        note,
      });
      setResult(r);
      if (r.ok) {
        setAmount(undefined);
        setNote("");
        setFormKey((k) => k + 1);
        router.refresh();
      }
    });

  return (
    <Card
      title="Balance"
      description="Add balance after the reseller pays you. Every change is recorded in the history below."
      aside={
        <span className="font-display text-2xl font-semibold tabular-nums">
          {formatUsd(reseller.balanceCents)}
        </span>
      }
    >
      <div className="grid gap-5 sm:grid-cols-3">
        <Select
          label="Action"
          value={direction}
          onChange={setDirection}
          options={[
            { value: "add", label: "Add balance" },
            { value: "remove", label: "Remove balance" },
          ]}
        />
        <Money
          key={formKey}
          label="Amount (USD)"
          value={amount}
          error={errors.amountCents}
          onChange={setAmount}
        />
        {direction === "add" ? (
          <Select
            label="Type"
            value={kind}
            onChange={setKind}
            options={[
              { value: "topup", label: "Payment received" },
              { value: "adjust", label: "Correction / bonus" },
            ]}
          />
        ) : (
          <div />
        )}
      </div>
      <Text
        label="Note (optional)"
        value={note}
        max={200}
        onChange={setNote}
        placeholder="e.g. UPI ref 4821…, bank transfer, bonus"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pending || !amount}
          onClick={submit}
          className="btn btn-primary"
        >
          {direction === "add" ? "Add to balance" : "Remove from balance"}
        </button>
        <Message result={result} />
      </div>
    </Card>
  );
}

export function RotateKey({
  reseller,
  endpoint,
}: {
  reseller: Reseller;
  endpoint: string;
}) {
  const [result, setResult] = useState<ResellerResult | null>(null);
  const [pending, start] = useTransition();
  const fresh = result?.ok && "key" in result ? result.key : null;
  const router = useRouter();
  return (
    <Card
      title="API key"
      description="If a key leaks, create a new one: the old key stops working at once."
    >
      <p className="text-sm text-fg-2">
        Current key:{" "}
        {reseller.keyPrefix ? (
          <code className="rounded bg-black/40 px-2 py-1 font-mono text-[13px]">
            {reseller.keyPrefix}
          </code>
        ) : (
          <span className="text-fg-3">none yet</span>
        )}
        {reseller.lastUsedAt && (
          <span className="text-fg-3">
            {" "}
            · last used{" "}
            {new Date(reseller.lastUsedAt).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>
        )}
      </p>
      {fresh ? (
        <KeyReveal apiKey={fresh} endpoint={endpoint} />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (
                window.confirm(
                  `Create a new API key for ${reseller.name}? Their current key stops working immediately.`,
                )
              )
                start(async () => {
                  const r = await rotateResellerKeyAction(reseller.id);
                  setResult(r);
                  if (r.ok) router.refresh();
                });
            }}
            className="btn btn-ghost"
          >
            Create new key
          </button>
          <Message result={result} />
        </div>
      )}
    </Card>
  );
}
