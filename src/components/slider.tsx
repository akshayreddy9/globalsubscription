"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Horizontal, swipeable row (scroll-snap) with arrow buttons and position dots. Children are the
 * slides; each should set its own width (e.g. `basis-full shrink-0` for whole pages). `count` is
 * the number of slides. Works with touch, trackpad,
 * mouse wheel + shift, and the arrow buttons; nothing moves on its own.
 */
export function Slider({ children, label, count }: { children: ReactNode; label: string; count: number }) {
  const ref = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ atStart: true, atEnd: count <= 1, page: 0, pages: count });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const pages = Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.05));
      setState({
        atStart: el.scrollLeft <= 4,
        atEnd: el.scrollLeft >= max - 4,
        page: max <= 0 ? 0 : Math.round((el.scrollLeft / max) * (pages - 1)),
        pages,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [count]);

  // Go to a whole page from the nearest one, so a click mid-swipe still lands exactly on a page.
  const move = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const step = el.scrollWidth / Math.max(1, count);
    const target = Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / step) + dir));
    el.scrollTo({ left: target * step, behavior: "smooth" });
  };
  const arrow = "grid size-9 place-items-center rounded-full border border-edge bg-panel text-fg-2 transition hover:border-lime hover:text-lime disabled:pointer-events-none disabled:opacity-30";

  return (
    <div>
      <ul
        ref={ref}
        aria-label={label}
        className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pt-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      {state.pages > 1 && (
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: state.pages }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === state.page ? "w-5 bg-lime" : "w-1.5 bg-edge-2"}`} />
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => move(-1)} disabled={state.atStart} aria-label="Previous" className={arrow}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4" aria-hidden>
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
            <button type="button" onClick={() => move(1)} disabled={state.atEnd} aria-label="Next" className={arrow}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4" aria-hidden>
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
