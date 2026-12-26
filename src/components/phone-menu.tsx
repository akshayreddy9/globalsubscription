"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { paths } from "@/lib/seo";
import { Icon, type IconName } from "./ui";

const LINKS: { label: string; href: string; icon: IconName }[] = [
  { label: "Track order", href: paths.track(), icon: "box" },
  { label: "Account", href: paths.account(), icon: "key" },
  { label: "Help", href: paths.help(), icon: "shield" },
  { label: "Contact", href: paths.contact(), icon: "chat" },
];

/** The help links on phones, where the top bar has no room for them. */
export function PhoneMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0 sm:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="phone-menu"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 items-center gap-1.5 pl-3 font-semibold text-fg"
      >
        <Icon name={open ? "x" : "menu"} className="size-4" /> Menu
      </button>
      {open && (
        <nav id="phone-menu" aria-label="Help" className="absolute top-full right-0 z-50 mt-1 w-48 rounded-2xl border border-edge-2 bg-panel-2 p-1.5 shadow-2xl shadow-black/60">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-panel">
              <Icon name={l.icon} className="size-4 text-lime" /> {l.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
