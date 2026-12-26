import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageTitle } from "@/components/admin/kit";
import { NewReseller } from "@/components/admin/reseller-manager";
import { TopUps } from "@/components/admin/top-ups";
import { dateTimeIn } from "@/lib/admin/time";
import { readTopUps } from "@/lib/db/crypto";
import { readSettings } from "@/lib/db/repo";
import { readResellers } from "@/lib/db/resellers";
import { formatUsd } from "@/lib/money";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = { title: "Resellers" };

export default async function ResellersPage() {
  const [resellers, stuck, settings] = await Promise.all([readResellers(), readTopUps({ stuck: true, limit: 50 }), readSettings()]);
  const { timeZone } = settings.supportHours;
  const endpoint = absoluteUrl("/api/v2");

  return (
    <>
      <PageTitle
        title="Resellers"
        description="Other stores connect to your API with their own key, import your services and send their orders here automatically. Each order is paid from the reseller's prepaid balance and lands in Orders as “Paid — delivering”. Customers who open a balance or get an API key from their account page appear here too — top them up the same way."
      />

      {stuck.length > 0 && (
        <section className="mb-6 rounded-2xl border border-coral/35 bg-coral/[0.04] p-4 sm:p-5">
          <h2 className="font-sans text-base font-extrabold tracking-normal">Payments to check ({stuck.length})</h2>
          <p className="mt-1 mb-4 text-sm text-fg-3">These customers paid to add balance, but the money couldn&apos;t be added automatically.</p>
          <TopUps topUps={stuck} timeZone={timeZone} showAccount />
        </section>
      )}

      <div className="mb-6 grid gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:grid-cols-[auto_1fr] sm:items-center">
        <p className="text-xs font-semibold text-fg-3">Your API URL</p>
        <code className="font-mono text-[13px] break-all text-fg">{endpoint}</code>
        <p className="text-xs text-fg-3 sm:col-span-2">
          Resellers paste this URL and their key into their panel (the standard reseller API format). Public docs for them:{" "}
          <Link href="/resellers" className="text-lime hover:underline">
            /resellers
          </Link>
        </p>
      </div>

      <div className="mb-6 grid">
        <NewReseller endpoint={endpoint} />
      </div>

      {resellers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-16 text-center">
          <p className="font-semibold">No resellers yet</p>
          <p className="mt-1 text-sm text-fg-3">Create one to get an API key you can send them.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07]">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-left text-xs text-fg-3">
              <tr>
                <th className="px-4 py-3 font-semibold">Reseller</th>
                <th className="px-4 py-3 text-right font-semibold">Balance</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Discount</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Orders</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Last API call</th>
                <th className="px-4 py-3 font-semibold">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {resellers.map((r) => (
                <tr key={r.id} className="group relative transition hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <Link href={`/admin/resellers/${r.id}`} className="font-semibold after:absolute after:inset-0 group-hover:text-lime">
                      {r.name}
                    </Link>
                    <p className="text-xs break-all text-fg-3">{r.contact}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{formatUsd(r.balanceCents)}</td>
                  <td className="hidden px-4 py-3 text-right font-mono sm:table-cell">{r.discountPct}%</td>
                  <td className="hidden px-4 py-3 text-right font-mono sm:table-cell">{r.orders}</td>
                  <td className="hidden px-4 py-3 text-fg-3 md:table-cell">{r.lastUsedAt ? dateTimeIn(r.lastUsedAt, timeZone) : "Never"}</td>
                  <td className="px-4 py-3">{r.active ? <Badge tone="good">On</Badge> : <Badge tone="bad">Paused</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
