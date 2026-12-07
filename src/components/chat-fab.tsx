"use client";

import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { channelHref, channelLabels, enabledChannels, type Channel } from "@/lib/contact";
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
  const settings = useSettings();
  const minute = useSyncExternalStore(subscribeMinute, () => Math.floor(Date.now() / 60_000), () => null);
  const isOpen = minute === null ? null : currentShift(new Date(minute * 60_000), settings.supportHours).isOpen;
  const channels = enabledChannels(settings);
  const page = usePathname();
  const hello = `Hi ${settings.name}! I have a question${page && page !== "/" ? ` about ${page}` : ""}.`;
  const reply = isOpen === false ? "We're offline now — we reply when the team is back." : `Usually replies within ${settings.replyMinutes} minutes.`;

  return (
    <div className="fixed right-4 bottom-4 z-40 transition-[bottom] duration-200 sm:right-5 sm:bottom-5 [body[data-buybar]_&]:bottom-24">
      {open && (
        <div id="chat-menu" className="card mb-3 w-72 animate-[rise_.15s_ease-out] border-edge-2 bg-panel-2 p-4 shadow-2xl shadow-black/60">
          <p className="font-semibold">Chat with a real person</p>
          <p className="mt-1 flex items-center gap-2 text-xs text-fg-2">
            <span className={`inline-block size-2 rounded-full ${isOpen === false ? "bg-fg-3" : "bg-good"}`} />
            {reply}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            {channels.map((c: Channel) => (
              <a
                key={c}
                href={channelHref(settings, c, hello)}
                {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                className={`btn h-11 w-full justify-start ${c === "whatsapp" ? "bg-[#25d366] text-[#052e14]" : c === "telegram" ? "bg-[#2aabee] text-[#03203a]" : "btn-ghost"}`}
              >
                <Icon name={c === "email" ? "mail" : "chat"} className="size-4" />
                {channelLabels[c]}
              </a>
            ))}
          </div>
        </div>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="chat-menu"
          className="flex h-13 items-center gap-2 rounded-full bg-lime pr-5 pl-4 font-bold text-lime-ink shadow-xl shadow-lime/20 transition hover:brightness-110 active:scale-95"
        >
          <Icon name={open ? "x" : "chat"} className="size-5" />
          <span className="text-sm">{open ? "Close" : "Chat"}</span>
        </button>
      </div>
    </div>
  );
}
