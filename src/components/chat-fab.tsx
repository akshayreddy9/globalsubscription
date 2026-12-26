"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { channelHref, channelIcons, channelStyles, channelLabels, enabledChannels, type Channel } from "@/lib/contact";
import { useSettings } from "./settings-provider";
import { Icon } from "./ui";

/**
 * Floating "chat with us" button on every page. Opens a small menu of the configured
 * channels, one under another.
 */
export function ChatFab() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const settings = useSettings();

  // Close on Escape (focus goes back to the button) or on a click outside the widget.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);
  const channels = enabledChannels(settings);
  const page = usePathname();
  const hello = `Hi ${settings.name}! I have a question${page && page !== "/" ? ` about ${page}` : ""}.`;

  return (
    <div ref={rootRef} className="fixed right-4 bottom-4 z-40 transition-[bottom] duration-200 sm:right-5 sm:bottom-5 [body[data-buybar]_&]:bottom-24">
      {open && (
        <div id="chat-menu" role="dialog" aria-label="Chat with us" className="card mb-3 ml-auto max-h-[60dvh] w-fit animate-[rise_.15s_ease-out] overflow-y-auto border-edge-2 bg-panel-2 p-2 shadow-2xl shadow-black/60">
          <ul className="grid gap-1">
            {channels.map((c: Channel) => (
              <li key={c}>
                <a
                  href={channelHref(settings, c, hello)}
                  {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                  className="flex items-center gap-2.5 rounded-full p-1 pr-3 text-sm font-semibold text-fg-2 transition hover:bg-white/5 hover:text-fg"
                >
                  <span className={`grid size-10 shrink-0 place-items-center rounded-full ${channelStyles[c]}`}>
                    <Icon name={channelIcons[c]} className="size-5" />
                  </span>
                  {channelLabels[c]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex justify-end">
        {/* Icon-only on phones so it covers as little of the page as possible. */}
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="chat-menu"
          aria-label={open ? "Close chat" : "Chat with us"}
          className="flex size-12 items-center justify-center gap-2 rounded-full bg-lime font-bold text-lime-ink shadow-xl shadow-lime/20 transition hover:brightness-110 active:scale-95 sm:h-13 sm:w-auto sm:pr-5 sm:pl-4"
        >
          <Icon name={open ? "x" : "chat"} className="size-5" />
          <span aria-hidden className="hidden text-sm sm:inline">
            {open ? "Close" : "Chat"}
          </span>
        </button>
      </div>
    </div>
  );
}
