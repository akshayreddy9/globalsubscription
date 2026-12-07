import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { isAdmin } from "@/lib/admin/auth";
import { adminConfigured } from "@/lib/admin/session";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main id="main" className="grid flex-1 place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-white/[0.04]" />}>
          <Login searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Login({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const [settings, params, signedIn] = await Promise.all([getSettings(), searchParams, isAdmin()]);
  const next = typeof params.next === "string" ? params.next : "";
  if (signedIn) redirect(next.startsWith("/admin") ? next : "/admin");
  const config = adminConfigured();

  return (
    <div className="rounded-3xl border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-white/[0.01] p-7 shadow-2xl shadow-black/40 backdrop-blur-xl">
      <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-lime to-[#7bd000] font-display text-lg font-bold text-lime-ink shadow-[0_10px_30px_-8px] shadow-lime/60">
        {settings.name.slice(0, 1).toUpperCase()}
      </span>
      <h1 className="mt-5 text-xl font-semibold">{settings.name} admin</h1>
      <p className="mt-1 text-sm text-fg-3">Sign in to manage products, prices and store content.</p>
      {config.ok ? (
        <LoginForm next={next} />
      ) : (
        <div className="mt-6 rounded-2xl border border-coral/30 bg-coral/10 p-4 text-sm text-fg-2">
          <p className="font-semibold text-coral">Admin isn&apos;t set up yet</p>
          <p className="mt-1.5">
            Add {config.missing.map((m, i) => (
              <span key={m}>
                {i > 0 && " and "}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs text-fg">{m}</code>
              </span>
            ))}{" "}
            to <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs text-fg">.env.local</code> (or your host&apos;s environment variables), then restart the server. See <code className="font-mono text-xs">.env.example</code>.
          </p>
        </div>
      )}
    </div>
  );
}
