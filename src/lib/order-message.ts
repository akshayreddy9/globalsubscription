import type { Plan, Product } from "@/lib/catalog";
import { formatUsd } from "@/lib/money";

export interface ResolvedLine {
  product: Pick<Product, "slug" | "title">;
  plan: Pick<Plan, "id" | "label" | "priceCents" | "inStock" | "months">;
  qty: number;
}

export interface Customer {
  name: string;
  email: string;
  phone?: string;
  country?: string;
  note?: string;
  /** "Own account: name@example.com" or "New ready account". */
  account?: string;
}

export function cartTotalCents(lines: ResolvedLine[]): number {
  return lines.reduce((sum, l) => sum + l.plan.priceCents * l.qty, 0);
}

/**
 * Plain-text order request sent to the support team. It carries product and plan ids so staff
 * re-price from the catalog — the total here is informational and never trusted as a charge.
 */
export function buildOrderMessage(lines: ResolvedLine[], customer: Customer, estimate?: string, order?: { id: string; discountCents: number; totalCents: number; coupon: string | null }): string {
  const items = lines.map((l, i) => `${i + 1}. ${l.product.title} — ${l.plan.label} × ${l.qty} = ${formatUsd(l.plan.priceCents * l.qty)} [${l.plan.id}]`);
  const total = formatUsd(order ? order.totalCents : cartTotalCents(lines));
  return [
    order ? `New order ${order.id}` : "New order request",
    "",
    ...items,
    "",
    order && order.discountCents > 0 ? `Discount (${order.coupon}): −${formatUsd(order.discountCents)}` : null,
    `Total: ${total} USD${estimate ? ` (≈ ${estimate})` : ""}`,
    "",
    `Name: ${customer.name}`,
    `Email: ${customer.email}`,
    customer.phone ? `WhatsApp/phone: ${customer.phone}` : null,
    customer.country ? `Country: ${customer.country}` : null,
    customer.account ? `Set up on: ${customer.account}` : null,
    customer.note ? `Note: ${customer.note}` : null,
    "",
    "Please confirm availability and send a payment link.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
