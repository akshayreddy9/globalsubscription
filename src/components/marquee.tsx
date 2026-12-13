"use client";

import { useState } from "react";
import { BrandMark } from "./ui";

/** Scrolling brand strip with a pause button (WCAG 2.2.2). Reduced-motion users get it static. */
export function Marquee({ items }: { items: string[] }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className="relative flex items-center">
      <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
        <ul
          className="flex w-max animate-marquee gap-12 pr-12 font-display text-xl font-semibold text-fg-3 hover:[animation-play-state:paused]"
          style={paused ? { animationPlayState: "paused" } : undefined}
        >
          {[...items, ...items].map((b, i) => (
            <li key={`${b}-${i}`} aria-hidden={i >= items.length} className="group/brand flex items-center gap-2.5 whitespace-nowrap transition-colors hover:text-fg">
              <BrandMark brand={b} className="size-6 opacity-80 transition group-hover/brand:opacity-100" />
              {b}
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? "Play brand animation" : "Pause brand animation"}
        className="mr-4 ml-2 grid size-8 shrink-0 place-items-center rounded-full border border-edge-2 bg-panel text-fg-3 transition hover:text-fg motion-reduce:hidden"
      >
        <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
          {paused ? <path d="M8 5.5v13l10-6.5-10-6.5Z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
        </svg>
      </button>
    </div>
  );
}
