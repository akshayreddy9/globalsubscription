"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { createApiKeyAction, cryptoTopUpAction, demoSignInAction, openBalanceAction, requestCodeAction, signOutAction, verifyCodeAction } from "@/lib/account/actions";
import { Icon, type IconName } from "./ui";

/* Customer account: passwordless sign-in, sign-out, API key and "add balance". */

export function DemoSignIn() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card grid gap-3 border-lime/30 p-6">
      <div>
        <h2 className="text-lg font-extrabold">Try the demo account</h2>
        <p className="mt-1 text-sm text-fg-2">One click, no email needed. It&apos;s shared with everyone trying the site, so don&apos;t enter real personal details.</p>
      </div>
      <button
        type="button"
        disabled={pending}
        className="btn btn-primary justify-self-start"
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await demoSignInAction();
            if (r.ok) router.refresh();
            else setError(r.error);
          })
        }
      >
        {pending ? "Signing in…" : "Sign in to the demo account"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}

export function SignInForm({ available }: { available: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!available) {
    return (
      <div className="card p-6">
        <h2 className="text-lg font-extrabold">Accounts are coming soon</h2>
        <p className="mt-2 text-sm text-fg-2">Account sign-in isn&apos;t switched on yet. You don&apos;t need an account to order — add a plan to your cart and send the order as usual.</p>
      </div>
    );
  }

  const sendCode = () =>
    start(async () => {
      setError(null);
      const r = await requestCodeAction(email);
      if (r.ok) {
        setStep("code");
        setCode("");
      } else setError(r.error);
    });

  const verify = () =>
    start(async () => {
      setError(null);
      const r = await verifyCodeAction(email, code);
      if (r.ok) router.refresh();
      else setError(r.error);
    });

  return (
    <form
      className="card grid gap-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (step === "email") sendCode();
        else verify();
      }}
    >
      <div>
        <h2 className="text-lg font-extrabold">{step === "email" ? "Sign in or create an account" : "Check your email"}</h2>
        <p className="mt-1 text-sm text-fg-2">
          {step === "email" ? (
            "We'll email you a 6-digit code — no password to remember. New here? The same step creates your account."
          ) : (
            <>
              We sent a code to <strong className="text-fg">{email}</strong>. It works once, for 10 minutes. Check spam if you don&apos;t see it.
            </>
          )}
        </p>
      </div>
      {step === "email" ? (
        <div>
          <label htmlFor="acc-email" className="text-sm font-semibold">
            Email
          </label>
          <input id="acc-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-2" />
        </div>
      ) : (
        <div>
          <label htmlFor="acc-code" className="text-sm font-semibold">
            6-digit code
          </label>
          <input
            id="acc-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="field mt-2 font-mono text-lg tracking-[0.4em]"
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="btn btn-primary">
          {pending ? "Please wait…" : step === "email" ? "Email me a code" : "Sign in"}
        </button>
        {step === "code" && (
          <>
            <button type="button" disabled={pending} onClick={sendCode} className="btn btn-ghost">
              Send a new code
            </button>
            <button type="button" onClick={() => setStep("email")} className="text-sm text-fg-3 hover:text-fg">
              Use another email
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
      <p className="flex gap-2 text-xs text-fg-3">
        <Icon name="lock" className="size-4 shrink-0" />
        An account is optional. You can always order and get delivery without one.
      </p>
    </form>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await signOutAction();
          router.refresh();
        })
      }
      className="btn btn-ghost"
    >
      Sign out
    </button>
  );
}

export function AddBalance({ hasBalance, links, crypto = false }: { hasBalance: boolean; links: { label: string; icon: IconName; href: string; external: boolean }[]; crypto?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState("25");
  const returned = params.get("topup") === "crypto";

  if (!open) {
    return (
      <>
      {returned && (
        <p role="status" className="rounded-xl border border-lime/30 bg-lime/[0.06] p-3 text-sm text-fg-2">
          <strong className="text-lime">Thanks!</strong> Your crypto payment is being confirmed. The balance goes up automatically once it clears, usually within a few minutes. Refresh this page to check.
        </p>
      )}
      {params.get("topup") === "partial" && (
        <p role="status" className="rounded-xl border border-warn/40 bg-warn/[0.08] p-3 text-sm text-fg-2">
          <strong className="text-warn">Less than the full amount arrived,</strong> so your balance hasn&apos;t gone up yet. Nothing is lost: message us and we&apos;ll sort it out. Please don&apos;t send another payment first.
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        className="btn btn-primary"
        onClick={() =>
          start(async () => {
            setError(null);
            if (!hasBalance) {
              const r = await openBalanceAction();
              if (!r.ok) return setError(r.error);
              router.refresh();
            }
            setOpen(true);
          })
        }
      >
        {pending ? "Please wait…" : "Add balance"}
      </button>
      </>
    );
  }

  const cents = Math.round(Number(amount) * 100);
  return (
    <div className="grid gap-3 rounded-2xl border border-edge p-4">
      {crypto && (
        <form
          className="grid gap-2 border-b border-edge pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              setError(null);
              const r = await cryptoTopUpAction(cents).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Try again." }));
              if (r.ok) window.location.assign(r.url);
              else setError(r.error);
            });
          }}
        >
          <label htmlFor="topup-amount" className="text-sm font-semibold">
            Add with crypto (USD)
          </label>
          <div className="flex gap-2">
            <input
              id="topup-amount"
              inputMode="decimal"
              type="number"
              min={5}
              max={1000}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="field font-mono"
            />
            <button type="submit" disabled={pending || !(cents >= 500 && cents <= 100_000)} className="btn btn-primary h-11 shrink-0 px-4">
              {pending ? "Opening…" : "Pay with crypto"}
            </button>
          </div>
          <p className="text-xs text-fg-3">$5 to $1,000. USDT, BTC, ETH and more. Added automatically once the payment clears.</p>
        </form>
      )}
      <p className="text-sm text-fg-2">{crypto ? "Or message us" : "Message us"} with the amount you want to add. We&apos;ll share payment details, and the balance shows here as soon as it&apos;s added.</p>
      <div className="flex flex-wrap gap-2">
        {links.map((l) => (
          <a key={l.label} href={l.href} className="btn btn-ghost" {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            <Icon name={l.icon} className="size-4 text-lime" /> {l.label}
          </a>
        ))}
      </div>
      {error && <p className="text-sm text-bad">{error}</p>}
    </div>
  );
}

export function ApiKeyPanel({ keyPreview, endpoint }: { keyPreview: string | null; endpoint: string }) {
  const router = useRouter();
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* ignore */
    }
  };

  const create = () => {
    if (keyPreview && !window.confirm("Create a new API key? Your current key stops working immediately, so update it in your panel.")) return;
    start(async () => {
      setError(null);
      const r = await createApiKeyAction();
      if (r.ok) {
        setKey(r.key);
        router.refresh();
      } else setError(r.error);
    });
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="w-16 shrink-0 text-xs text-fg-3">API URL</span>
        <code className="min-w-0 flex-1 rounded-lg bg-black/40 px-3 py-2 font-mono text-[13px] break-all">{endpoint}</code>
        <button type="button" onClick={() => copy("url", endpoint)} className="chip hover:border-lime">
          {copied === "url" ? "Copied ✓" : "Copy"}
        </button>
      </div>
      {key ? (
        <div className="grid gap-2 rounded-2xl border border-lime/40 bg-lime/[0.06] p-4">
          <p className="text-sm font-semibold text-lime">Copy your key now — we only keep a fingerprint of it, so it can&apos;t be shown again.</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 rounded-lg bg-black/40 px-3 py-2 font-mono text-[13px] break-all">{key}</code>
            <button type="button" onClick={() => copy("key", key)} className="chip hover:border-lime">
              {copied === "key" ? "Copied ✓" : "Copy"}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-16 shrink-0 text-xs text-fg-3">API key</span>
          {keyPreview ? <code className="rounded-lg bg-black/40 px-3 py-2 font-mono text-[13px]">{keyPreview}</code> : <span className="text-fg-3">No key yet</span>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={pending} onClick={create} className={keyPreview ? "btn btn-ghost" : "btn btn-primary"}>
          {pending ? "Creating…" : keyPreview ? "Create a new key" : "Get my API key"}
        </button>
        {error && <p className="text-sm text-bad">{error}</p>}
      </div>
    </div>
  );
}
