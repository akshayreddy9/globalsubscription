/** Support channels that are configured, with link builders that pre-fill a message where the channel allows it. */
export type Channel = "whatsapp" | "telegram" | "instagram" | "email";

export interface ContactSettings {
  name: string;
  contact: { email: string; whatsapp: string; telegram: string; instagram: string };
}

export const channelLabels: Record<Channel, string> = { whatsapp: "WhatsApp", telegram: "Telegram", instagram: "Instagram", email: "Email" };

/** Icon names from the `Icon` component. */
export const channelIcons = { whatsapp: "whatsapp", telegram: "telegram", instagram: "instagram", email: "mail" } as const satisfies Record<Channel, string>;

/** Button colours for each app; email uses the store's quiet button. */
export const channelStyles: Record<Channel, string> = {
  whatsapp: "bg-[#25d366] text-[#052e14] hover:brightness-110",
  telegram: "bg-[#2aabee] text-[#03203a] hover:brightness-110",
  instagram: "bg-gradient-to-r from-[#833ab4] to-[#c13584] text-white hover:brightness-110",
  email: "btn-ghost",
};

/** The username from what someone typed or pasted: "@store", "https://instagram.com/store/" → "store". */
export function usernameFrom(v: string): string {
  return v
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(instagram\.com|t\.me|telegram\.me)\//i, "")
    .replace(/^@/, "")
    .replace(/[/?].*$/, "");
}

export function enabledChannels(s: ContactSettings): Channel[] {
  const out: Channel[] = [];
  if (s.contact.whatsapp) out.push("whatsapp");
  if (s.contact.telegram) out.push("telegram");
  if (s.contact.instagram) out.push("instagram");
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
    case "instagram":
      // Opens the profile, which has the Message button; Instagram can't pre-fill a message either.
      return `https://www.instagram.com/${s.contact.instagram}/`;
    case "email":
      return `mailto:${s.contact.email}?subject=${encodeURIComponent(subject)}${message ? `&body=${encodeURIComponent(message)}` : ""}`;
  }
}

export function channelHandle(s: ContactSettings, channel: Channel): string {
  return channel === "email" ? s.contact.email : channel === "whatsapp" ? `+${s.contact.whatsapp}` : `@${channel === "instagram" ? s.contact.instagram : s.contact.telegram}`;
}
