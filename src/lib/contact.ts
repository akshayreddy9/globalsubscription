import { site } from "@/config/site";

/** Support channels that are configured, with link builders that pre-fill a message where the channel allows it. */
export type Channel = "whatsapp" | "telegram" | "email";

export const channelLabels: Record<Channel, string> = { whatsapp: "WhatsApp", telegram: "Telegram", email: "Email" };

export function enabledChannels(): Channel[] {
  const out: Channel[] = [];
  if (site.contact.whatsapp) out.push("whatsapp");
  if (site.contact.telegram) out.push("telegram");
  out.push("email");
  return out;
}

export function channelHref(channel: Channel, message = "", subject = `${site.name} enquiry`): string {
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/${site.contact.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
    case "telegram":
      // Telegram can't pre-fill a message to a username; callers copy the message to the clipboard first.
      return `https://t.me/${site.contact.telegram}`;
    case "email":
      return `mailto:${site.contact.email}?subject=${encodeURIComponent(subject)}${message ? `&body=${encodeURIComponent(message)}` : ""}`;
  }
}
