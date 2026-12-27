"use client";

import Link from "next/link";
import { useCart } from "@/lib/client/store";
import { paths } from "@/lib/seo";
import { useSearchItems } from "./instant-search";
import { Icon } from "./ui";

/* In its own file because every page's header shows it: importing it must not bring the checkout along. */

export function CartButton() {
  const count = useCartCount();
  return (
    <Link href="/cart" className="relative grid size-10 place-items-center rounded-full border border-edge bg-panel hover:border-edge-2" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
      <Icon name="cart" className="size-5" />
      {count > 0 && <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-lime px-1 text-[11px] font-bold text-lime-ink">{count}</span>}
    </Link>
  );
}

/** How many items the cart page will show: plans no longer sold are left out there, so they don't count here. */
export function useCartCount(): number {
  const plans = useSearchItems().flatMap((i) => (i.plans ?? []).map((id) => `${i.href} ${id}`));
  return useCart().reduce((n, l) => (plans.includes(`${paths.product(l.slug)} ${l.planId}`) ? n + l.qty : n), 0);
}
