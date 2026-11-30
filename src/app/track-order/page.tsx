import type { Metadata } from "next";
import { MessageForm } from "@/components/channels";
import { SupportStatus } from "@/components/prefs";
import { Icon, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of your order with your order number and email.",
  robots: { index: false, follow: true },
};

export default function TrackOrderPage() {
  return (
    <>
      <PageHeader eyebrow="Orders" title="Track your order" intro="Send us your order number and the email you used. Our team replies with the current status." />
      <div className="container-x grid gap-8 pt-10 lg:grid-cols-[1fr_380px]">
        <MessageForm mode="track" />
        <aside className="space-y-4">
          <div className="card p-6">
            <SupportStatus variant="card" />
          </div>
          <div className="card p-6">
            <h2 className="flex items-center gap-2 font-semibold">
              <Icon name="mail" className="size-5 text-lime" /> Where&apos;s my order number?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-2">It&apos;s in the confirmation message our team sent after your order — by email, WhatsApp or Telegram, depending on how you ordered.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
