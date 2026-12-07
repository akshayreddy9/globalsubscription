import Link from "next/link";
import { Suspense } from "react";
import { NavLinks, NavList } from "@/components/admin/nav";
import { isAdmin } from "@/lib/admin/auth";
import { openCounts, orderStats } from "@/lib/db/ops";
import { logoutAction } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/data";

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-1">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-white/[0.06] bg-black/30 px-3 py-5 backdrop-blur-xl lg:flex">
        <Brand />
        <div className="mt-7 flex-1 overflow-y-auto">
          <p className="mb-2 px-3 font-mono text-[10px] tracking-[0.2em] text-fg-3 uppercase">Manage</p>
          <Suspense fallback={<NavList pathname={null} variant="side" />}>
            <CountedNav variant="side" />
          </Suspense>
        </div>
        <div className="grid gap-1 border-t border-white/[0.06] pt-4">
          <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-fg-3 transition hover:bg-white/[0.04] hover:text-fg">
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M14 4h6v6m0-6-9 9M18 14v5H5V6h5" />
            </svg>
            View store
          </Link>
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-fg-3 transition hover:bg-bad/10 hover:text-bad">
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
              </svg>
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#08090d]/85 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Brand />
            <form action={logoutAction}>
              <button className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg-2">Sign out</button>
            </form>
          </div>
          <Suspense fallback={<NavList pathname={null} variant="top" />}>
            <CountedNav variant="top" />
          </Suspense>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          <Suspense fallback={<PanelSkeleton />}>
            <Guard>{children}</Guard>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/** Navigation with "needs attention" counts (new orders, reviews waiting, open requests). */
async function CountedNav({ variant }: { variant: "side" | "top" }) {
  if (!(await isAdmin())) return <NavList pathname={null} variant={variant} />;
  const [stats, open] = await Promise.all([orderStats(), openCounts()]);
  return <NavLinks variant={variant} counts={{ "/admin/orders": stats.newCount, "/admin/reviews": open.pendingReviews, "/admin/requests": open.openRequests }} />;
}

/** Verifies the session on the server before any admin page renders. */
async function Guard({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return children;
}

async function Brand() {
  const s = await getSettings();
  return (
    <Link href="/admin" className="flex items-center gap-2.5 px-2">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-lime to-[#7bd000] font-display text-sm font-bold text-lime-ink shadow-[0_6px_24px_-6px] shadow-lime/60">
        {s.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="grid leading-tight">
        <span className="font-display text-sm font-semibold">{s.name}</span>
        <span className="font-mono text-[10px] tracking-[0.18em] text-fg-3 uppercase">Control room</span>
      </span>
    </Link>
  );
}

function PanelSkeleton() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-56 rounded-lg bg-white/[0.06]" />
      <div className="mt-3 h-4 w-80 max-w-full rounded bg-white/[0.04]" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[0.04]" />
        ))}
      </div>
      <div className="mt-6 h-72 rounded-2xl bg-white/[0.03]" />
    </div>
  );
}
