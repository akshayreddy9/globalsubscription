"use client";

import Link from "next/link";
import { useOptimistic, useTransition, type ReactNode } from "react";
import { reorderAction } from "@/lib/admin/actions";

/** A simple list with up/down ordering that saves straight away. */
export function SortableList({ table, items }: { table: "categories" | "policies"; items: { key: string; href: string; title: string; meta: ReactNode; swatch?: string; badge?: ReactNode }[] }) {
  const [list, setList] = useOptimistic(items, (_s, next: typeof items) => next);
  const [, start] = useTransition();
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    start(async () => {
      setList(next);
      await reorderAction(table, next.map((x) => x.key));
    });
  };
  return (
    <ul className="grid gap-2.5">
      {list.map((item, i) => (
        <li key={item.key} className="group flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 pr-4 transition hover:border-white/15">
          <div className="flex flex-col">
            <button type="button" aria-label={`Move ${item.title} up`} disabled={i === 0} onClick={() => move(i, -1)} className="grid size-6 place-items-center rounded-md text-fg-3 hover:bg-white/10 disabled:opacity-20">▲</button>
            <button type="button" aria-label={`Move ${item.title} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)} className="grid size-6 place-items-center rounded-md text-fg-3 hover:bg-white/10 disabled:opacity-20">▼</button>
          </div>
          {item.swatch && <span className="size-10 shrink-0 rounded-xl" style={{ background: `radial-gradient(circle at 30% 20%, ${item.swatch}, #0b0d12 85%)` }} />}
          <Link href={item.href} className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 font-bold group-hover:text-lime">
              {item.title} {item.badge}
            </span>
            <span className="block truncate text-xs text-fg-3">{item.meta}</span>
          </Link>
          <Link href={item.href} className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/10">Edit</Link>
        </li>
      ))}
    </ul>
  );
}
