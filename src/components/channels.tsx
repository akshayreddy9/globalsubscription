"use client";

import { startTransition, useActionState, useRef, useState, type RefObject } from "react";
import { channelHref, channelIcons, channelStyles, channelLabels, enabledChannels, type Channel } from "@/lib/contact";
import { contactAction } from "@/lib/store-actions";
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
  verb = "Send",
}: {
  formRef: RefObject<HTMLFormElement | null>;
  build: ((channel: Channel) => string | null) | ((channel: Channel) => Promise<string | null>);
  subject: string;
  verb?: string;
}) {
  const [copied, setCopied] = useState<Channel | null>(null);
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
    if (channel === "telegram" || channel === "instagram") {
      try {
        await navigator.clipboard.writeText(message);
        setCopied(channel);
      } catch {
        /* clipboard blocked — the chat still opens */
      }
      go(channelHref(settings, channel));
    } else if (channel === "whatsapp") {
      go(channelHref(settings, "whatsapp", message));
    } else {
      window.location.assign(channelHref(settings, "email", message, subject));
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-2.5">
        {enabledChannels(settings).map((c, i) => (
          <button key={c} type="button" disabled={busy} onClick={() => send(c)} className={`btn h-12 w-full text-base ${i === 0 && c === "email" ? "btn-primary" : channelStyles[c]}`}>
            <Icon name={channelIcons[c]} className="size-5" />
            {busy ? "Saving your order…" : `${verb} via ${channelLabels[c]}`}
          </button>
        ))}
      </div>
      {copied && <p className="mt-3 text-sm text-good">Message copied — {copied === "instagram" ? "tap Message on the Instagram page that just opened and paste it." : "paste it into the Telegram chat that just opened."}</p>}
    </div>
  );
}

/**
 * The contact form. "Send message" saves it for the team (admin → Requests); the chat buttons
 * below open the same message in the customer's own app instead.
 */
export function ContactForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(contactAction, null);

  function build(): string {
    const data = new FormData(ref.current!);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    return [`Message from ${get("name")}`, `Email: ${get("email")}`, get("order") ? `Order number: ${get("order")}` : null, ``, get("message")]
      .filter((l): l is string => l !== null)
      .join("\n");
  }

  if (state?.ok) {
    return (
      <div role="status" className="card p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-lime text-lime-ink">
          <Icon name="check" className="size-7" />
        </span>
        <h2 className="mt-5 text-2xl font-extrabold">Message sent</h2>
        <p className="mt-3 text-fg-2">Thanks for writing. Our team will answer you by email.</p>
      </div>
    );
  }

  return (
    <form
      ref={ref}
      // Submitted by hand rather than with `action`, so an error doesn't empty the fields.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="card space-y-4 p-6 sm:p-8"
    >
      <Field label="Your name" name="name" required autoComplete="name" />
      <Field label="Your email" name="email" type="email" required autoComplete="email" />
      <Field label="Order number (optional)" name="order" />
      <div>
        <label htmlFor="message" className="text-sm font-semibold">
          Message<span className="text-lime"> *</span>
        </label>
        <textarea id="message" name="message" required minLength={5} maxLength={2000} rows={5} className="field mt-2 h-auto py-3" />
        <p className="mt-1.5 text-xs text-fg-3">Please don&apos;t write a password here.</p>
      </div>
      {/* Hidden from people; bots that fill it are ignored. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {state && !state.ok && (
        <p role="alert" className="rounded-xl bg-bad/10 p-3 text-sm text-bad">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary h-12 w-full text-base">
        <Icon name="mail" className="size-5" />
        {pending ? "Sending…" : "Send message"}
      </button>
      <p className="text-center text-xs text-fg-3">Or send it from your own app</p>
      <ChannelButtons formRef={ref} build={build} subject="Support request" />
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
