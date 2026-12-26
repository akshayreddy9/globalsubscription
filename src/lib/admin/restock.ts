import type { StoreRequest } from "@/lib/db/ops";
import type { ProductRow } from "@/lib/db/repo";

export type RestockGroup = { product: string; state: "back" | "out" | "hidden" | "gone"; requests: StoreRequest[] };

/**
 * Groups "tell me when it's back" alerts by the plan the customer wanted. An alert is saved as
 * "Product — plan" (see RestockForm), so each plan's own stock decides whether it is back.
 */
export function restockGroups(alerts: StoreRequest[], rows: Pick<ProductRow, "product" | "active">[]): RestockGroup[] {
  const bySlug = new Map(rows.map((r) => [r.product.slug, r]));
  const groups = new Map<string, RestockGroup>();
  for (const alert of alerts) {
    const group = groups.get(alert.product);
    if (group) {
      group.requests.push(alert);
      continue;
    }
    const row = bySlug.get(alert.productSlug ?? "");
    const plan = row?.product.plans.find((p) => alert.product.endsWith(` — ${p.label}`));
    groups.set(alert.product, { product: alert.product, state: !row || !plan ? "gone" : !row.active ? "hidden" : plan.inStock ? "back" : "out", requests: [alert] });
  }
  return [...groups.values()].sort((a, b) => Number(b.state === "back") - Number(a.state === "back"));
}
