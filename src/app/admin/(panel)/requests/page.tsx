import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/kit";
import { RequestList, RestockGroups } from "@/components/admin/request-list";
import { restockGroups } from "@/lib/admin/restock";
import { readRequests } from "@/lib/db/ops";
import { readProducts, readSettings } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Requests" };

export default async function RequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  const sp = await searchParams;
  const showAll = sp.show === "all";
  const [restock, wanted, rows, settings] = await Promise.all([readRequests({ kind: "restock", status: "open" }), readRequests({ kind: "request", ...(showAll ? {} : { status: "open" as const }) }), readProducts({ includeInactive: true }), readSettings()]);
  const groups = restockGroups(restock, rows);

  return (
    <>
      <PageTitle title="Requests" description="What customers are asking for: restock alerts from out-of-stock products, and services you don't sell yet. Use it to decide what to stock next." />

      <section className="mb-10">
        <h2 className="mb-3 font-sans text-base font-extrabold tracking-normal">Back-in-stock alerts</h2>
        {groups.length ? <RestockGroups groups={groups} /> : <p className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-fg-3">No one is waiting for a restock.</p>}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-sans text-base font-extrabold tracking-normal">Wanted services</h2>
          <Link href={showAll ? "/admin/requests" : "/admin/requests?show=all"} className="text-xs font-semibold text-fg-3 hover:text-fg">
            {showAll ? "Show open only" : "Show all"}
          </Link>
        </div>
        {wanted.length ? <RequestList requests={wanted} timeZone={settings.supportHours.timeZone} /> : <p className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-fg-3">No requests yet. Customers can send one from the “Request a subscription” page.</p>}
      </section>
    </>
  );
}
