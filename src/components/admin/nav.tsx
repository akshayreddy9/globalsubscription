"use client";

import Link from "next/link";
import { Fragment } from "react";
import { usePathname } from "next/navigation";

export const NAV = [
  { group: "Sales", href: "/admin", label: "Dashboard", d: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z" },
  { group: "Sales", href: "/admin/orders", label: "Orders", d: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6M9 16h3" },
  { group: "Sales", href: "/admin/reviews", label: "Reviews", d: "m12 3 2.7 5.5 6 .9-4.4 4.2 1 6L12 16.8 6.7 19.6l1-6L3.3 9.4l6-.9L12 3Z" },
  { group: "Sales", href: "/admin/requests", label: "Requests", d: "M4 5h16v11H8l-4 4V5Zm5 5h6" },
  { group: "Sales", href: "/admin/coupons", label: "Coupons", d: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Zm6 0v10" },
  { group: "Sales", href: "/admin/resellers", label: "Resellers", d: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 9a5 5 0 0 1 10 0M16 4.5a3 3 0 0 1 0 6M18 14.5a5 5 0 0 1 3 5.5" },
  { group: "Catalog", href: "/admin/products", label: "Products", d: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4" },
  { group: "Catalog", href: "/admin/categories", label: "Categories", d: "M4 6h16M4 12h16M4 18h10" },
  { group: "Store", href: "/admin/settings", label: "Store settings", d: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" },
  { group: "Store", href: "/admin/content", label: "Home & FAQs", d: "M4 5h16v14H4V5Zm0 4h16M8 13h8M8 16h5" },
  { group: "Store", href: "/admin/policies", label: "Policies", d: "M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6M10 17h6" },
  { group: "Store", href: "/admin/redirects", label: "Redirects", d: "M5 12h14m-5-5 5 5-5 5" },
] as const;

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

export type NavCounts = Partial<Record<string, number>>;

export function NavLinks({ variant, counts }: { variant: "side" | "top"; counts?: NavCounts }) {
  const pathname = usePathname();
  return <NavList pathname={pathname} variant={variant} counts={counts} />;
}

export function NavList({ pathname, variant, counts }: { pathname: string | null; variant: "side" | "top"; counts?: NavCounts }) {
  return (
    <nav aria-label="Admin" className={variant === "side" ? "grid gap-1" : "flex gap-1 overflow-x-auto px-4 pb-3 [scrollbar-width:none]"}>
      {NAV.map((item, i) => {
        const active = isActive(pathname, item.href);
        const heading = variant === "side" && (i === 0 || NAV[i - 1].group !== item.group);
        return (
          <Fragment key={item.href}>
          {heading && <p className={`px-3 pb-1 font-mono text-[10px] tracking-[0.2em] text-fg-3 uppercase ${i === 0 ? "" : "pt-4"}`}>{item.group}</p>}
          <Link
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              variant === "side"
                ? `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-white/[0.07] text-fg" : "text-fg-3 hover:bg-white/[0.04] hover:text-fg"}`
                : `flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${active ? "bg-lime text-lime-ink" : "bg-white/[0.05] text-fg-2"}`
            }
          >
            {variant === "side" && active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-lime shadow-[0_0_12px] shadow-lime" />}
            <svg viewBox="0 0 24 24" className={`size-[18px] shrink-0 ${variant === "side" && active ? "text-lime" : ""}`} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={item.d} />
            </svg>
            {item.label}
            {Boolean(counts?.[item.href]) && (
              <span className={`ml-auto grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold ${variant === "top" && active ? "bg-lime-ink text-lime" : "bg-coral text-[#2a0a00]"}`}>{counts![item.href]}</span>
            )}
          </Link>
          </Fragment>
        );
      })}
    </nav>
  );
}
