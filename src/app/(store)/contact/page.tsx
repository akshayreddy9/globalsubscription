import type { Metadata } from "next";
import { MessageForm } from "@/components/channels";
import { SupportStatus } from "@/components/prefs";
import { Icon, PageHeader } from "@/components/ui";
import { channelHandle, channelHref, channelIcons, channelLabels, enabledChannels } from "@/lib/contact";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Message our team by WhatsApp, Telegram, Instagram or email. Support hours shown in your local time.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHeader eyebrow="Support" title="Talk to a real person" intro="Questions before buying, help with activation, or anything else — write to us and our team replies during working hours." />
      <div className="container-x grid gap-8 pt-10 lg:grid-cols-[1fr_380px]">
        <MessageForm mode="contact" />
        <aside className="space-y-4">
          <div className="card p-6">
            <SupportStatus variant="card" />
          </div>
          <div className="card p-6">
            <h2 className="font-extrabold">Reach us directly</h2>
            <ul className="mt-4 space-y-2">
              {enabledChannels(settings).map((c) => (
                <li key={c}>
                  <a href={channelHref(settings, c)} className="flex items-center gap-3 rounded-xl border border-edge px-4 py-3 hover:border-lime" {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                    <Icon name={channelIcons[c]} className="size-5 text-lime" />
                    <span>
                      <span className="block text-sm font-semibold">{channelLabels[c]}</span>
                      <span className="block text-xs text-fg-3">{channelHandle(settings, c)}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
