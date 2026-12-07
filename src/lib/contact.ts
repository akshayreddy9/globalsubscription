/** Support channels that are configured, with link builders that pre-fill a message where the channel allows it. */
export type Channel = "whatsapp" | "telegram" | "email";

export interface ContactSettings {
  name: string;
  contact: { email: string; whatsapp: string; telegram: string };
}

export const channelLabels: Record<Channel, string> = { whatsapp: "WhatsApp", telegram: "Telegram", email: "Email" };

export function enabledChannels(s: ContactSettings): Channel[] {
  const out: Channel[] = [];
  if (s.contact.whatsapp) out.push("whatsapp");
  if (s.contact.telegram) out.push("telegram");
  out.push("email");
  return out;
}

export function channelHref(s: ContactSettings, channel: Channel, message = "", subject = `${s.name} enquiry`): string {
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/${s.contact.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
    case "telegram":
      // Telegram can't pre-fill a message to a username; callers copy the message to the clipboard first.
      return `https://t.me/${s.contact.telegram}`;
    case "email":
      return `mailto:${s.contact.email}?subject=${encodeURIComponent(subject)}${message ? `&body=${encodeURIComponent(message)}` : ""}`;
  }
}

export function channelHandle(s: ContactSettings, channel: Channel): string {
  return channel === "email" ? s.contact.email : channel === "whatsapp" ? `+${s.contact.whatsapp}` : `@${s.contact.telegram}`;
}
