"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { channelHref, channelLabels, enabledChannels, type Channel } from "@/lib/contact";
import { useSettings } from "./settings-provider";
import { Icon } from "./ui";

/**
 * Sends a composed message through the store's configured support channels.
 * `build` returns null when the form is invalid (after showing the browser's validation).
 */
export function ChannelButtons({
  formRef,
  build,
  subject,
  onSent,
  verb = "Send",
}: {
  formRef: RefObject<HTMLFormElement | null>;
  build: ((channel: Channel) => string | null) | ((channel: Channel) => Promise<string | null>);
  subject: string;
  onSent?: (channel: Channel) => void;
  verb?: string;
}) {
  const [copied, setCopied] = useState(false);
  const settings = useSettings();

  const [busy, setBusy] = useState(false);

  async function send(channel: Channel) {
    if (formRef.current && !formRef.current.reportValidity()) return;
    const pending = build(channel);
    // Chat apps open in a new tab, which browsers only allow during the click itself. When the
    // message needs a server round trip first (saving the order), open the tab now and point it
    // at the chat once the message is ready.
    const isAsync = pending instanceof Promise;
    const tab = isAsync && channel !== "email" ? window.open("about:blank", "_blank") : null;
    if (tab) tab.opener = null;
    setBusy(isAsync);
    let message: string | null;
    try {
      message = await pending;
    } finally {
      setBusy(false);
    }
    if (!message) {
      tab?.close();
      return;
    }
    const go = (url: string) => (tab ? tab.location.replace(url) : window.open(url, "_blank", "noopener"));
    if (channel === "telegram") {
      try {
        await navigator.clipboard.writeText(message);
        setCopied(true);
      } catch {
        /* clipboard blocked — the chat still opens */
      }
      go(channelHref(settings, "telegram"));
    } else if (channel === "whatsapp") {
      go(channelHref(settings, "whatsapp", message));
    } else {
      window.location.assign(channelHref(settings, "email", message, subject));
    }
    onSent?.(channel);
  }

  const style: Record<Channel, string> = {
    whatsapp: "bg-[#25d366] text-[#052e14] hover:brightness-110",
    telegram: "bg-[#2aabee] text-[#03203a] hover:brightness-110",
    email: "btn-ghost",
  };

  return (
    <div>
      <div className="flex flex-col gap-2.5">
        {enabledChannels(settings).map((c, i) => (
          <button key={c} type="button" disabled={busy} onClick={() => send(c)} className={`btn h-12 w-full text-base ${i === 0 && c === "email" ? "btn-primary" : style[c]}`}>
            <Icon name={c === "email" ? "mail" : "chat"} className="size-5" />
            {busy ? "Saving your order…" : `${verb} via ${channelLabels[c]}`}
          </button>
        ))}
      </div>
      {copied && <p className="mt-3 text-sm text-good">Message copied — paste it into the Telegram chat that just opened.</p>}
    </div>
  );
}

/** Contact and order-tracking forms. Messages go to support through the configured channels. */
export function MessageForm({ mode, children }: { mode: "contact" | "track"; children?: ReactNode }) {
  const ref = useRef<HTMLFormElement>(null);
  const [sent, setSent] = useState(false);

  function build(): string | null {
    const data = new FormData(ref.current!);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    if (mode === "track") {
      return [`Order status request`, ``, `Order number: ${get("order")}`, `Email used for the order: ${get("email")}`].join("\n");
    }
    return [`Message from ${get("name")}`, `Email: ${get("email")}`, get("order") ? `Order number: ${get("order")}` : null, ``, get("message")]
      .filter((l): l is string => l !== null)
      .join("\n");
  }

  return (
    <form ref={ref} onSubmit={(e) => e.preventDefault()} className="card space-y-4 p-6 sm:p-8">
      {children}
      {mode === "contact" && (
        <Field label="Your name" name="name" required autoComplete="name" />
      )}
      {mode === "track" && <Field label="Order number" name="order" required placeholder="e.g. NK-10482" />}
      <Field label={mode === "track" ? "Email used for the order" : "Your email"} name="email" type="email" required autoComplete="email" />
      {mode === "contact" && (
        <>
          <Field label="Order number (optional)" name="order" />
          <div>
            <label htmlFor="message" className="text-sm font-semibold">
              Message
            </label>
            <textarea id="message" name="message" required rows={5} maxLength={2000} className="field mt-2 h-auto py-3" />
          </div>
        </>
      )}
      <ChannelButtons formRef={ref} build={build} subject={mode === "track" ? "Order status request" : "Support request"} onSent={() => setSent(true)} />
      {sent && <p className="text-sm text-fg-2">Thanks — we reply during team hours, usually within the hour.</p>}
    </form>
  );
}

export function Field({ label, name, type = "text", required, autoComplete, placeholder }: { label: string; name: string; type?: string; required?: boolean; autoComplete?: string; placeholder?: string }) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className="text-sm font-semibold">
        {label}
        {required && <span className="text-lime"> *</span>}
      </label>
      <input id={`f-${name}`} name={name} type={type} required={required} autoComplete={autoComplete} placeholder={placeholder} maxLength={200} className="field mt-2" />
    </div>
  );
}
