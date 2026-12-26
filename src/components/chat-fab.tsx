"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { channelHref, channelIcons, channelStyles, channelLabels, enabledChannels, type Channel } from "@/lib/contact";
import { currentShift } from "@/lib/hours";
import { useSettings } from "./settings-provider";
import { Icon } from "./ui";

function subscribeMinute(cb: () => void) {
  const id = window.setInterval(cb, 60_000);
  return () => window.clearInterval(id);
}

/**
 * Floating "chat with us" button on every page. Opens a small menu of the configured
 * channels with an honest reply-time promise based on the team's live hours.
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
  const minute = useSyncExternalStore(subscribeMinute, () => Math.floor(Date.now() / 60_000), () => null);
  const isOpen = minute === null ? null : currentShift(new Date(minute * 60_000), settings.supportHours).isOpen;
  const channels = enabledChannels(settings);
  const page = usePathname();
  const hello = `Hi ${settings.name}! I have a question${page && page !== "/" ? ` about ${page}` : ""}.`;
  const reply = isOpen === false ? "Offline now. We reply when the team is back." : `Usually replies in ${settings.replyMinutes} min`;

  return (
    <div ref={rootRef} className="fixed right-4 bottom-4 z-40 transition-[bottom] duration-200 sm:right-5 sm:bottom-5 [body[data-buybar]_&]:bottom-24">
      {open && (
        <div id="chat-menu" role="dialog" aria-label="Chat with us" className="card mb-3 ml-auto w-fit max-w-[calc(100vw-2rem)] animate-[rise_.15s_ease-out] border-edge-2 bg-panel-2 p-3 shadow-2xl shadow-black/60">
          <p className="flex max-w-56 items-start gap-1.5 text-xs text-fg-2">
            <span className={`mt-1 inline-block size-2 shrink-0 rounded-full ${isOpen === false ? "bg-fg-3" : "bg-good"}`} />
            {reply}
          </p>
          {/* Four to a row, so another platform adds an icon rather than another full-width button. */}
          <ul className="mt-2.5 flex max-w-60 flex-wrap gap-y-2">
            {channels.map((c: Channel) => (
              <li key={c} className="w-15">
                <a
                  href={channelHref(settings, c, hello)}
                  {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                  className="group flex flex-col items-center gap-1 rounded-xl py-1 text-[11px] font-semibold text-fg-2 hover:text-fg"
                >
                  <span className={`grid size-11 place-items-center rounded-full transition group-hover:scale-105 ${channelStyles[c]}`}>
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
