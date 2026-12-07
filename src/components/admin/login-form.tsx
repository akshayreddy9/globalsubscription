"use client";

import { useActionState, useState } from "react";
import { loginAction } from "@/lib/admin/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="mt-6 grid gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="grid gap-1.5">
        <label htmlFor="password" className="text-[13px] font-semibold text-fg-2">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            autoFocus
            className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-3 pr-16 text-sm text-fg transition focus:border-lime/70 focus:outline-none focus:ring-4 focus:ring-lime/10"
            aria-invalid={Boolean(state?.error)}
            aria-describedby={state?.error ? "login-error" : undefined}
          />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg px-2.5 py-1 text-xs font-semibold text-fg-3 hover:text-fg">
            {show ? "Hide" : "Show"}
          </button>
        </div>
        {state?.error && (
          <p id="login-error" role="alert" className="text-xs font-medium text-bad">
            {state.error}
          </p>
        )}
      </div>
      <button disabled={pending} className="btn btn-primary w-full py-3">
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-xs text-fg-3">Sessions last 12 hours on this device.</p>
    </form>
  );
}
