import type { Metadata } from "next";
import { Suspense } from "react";
import { TrackForm } from "@/components/track-form";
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
      <PageHeader eyebrow="Orders" title="Track your order" intro="Enter your order number and the email you used to see its live status." />
      <div className="container-x grid gap-8 pt-10 lg:grid-cols-[1fr_380px]">
        <Suspense fallback={<div className="card h-40 animate-pulse" />}>
          <TrackForm />
        </Suspense>
        <aside className="space-y-4">
          <div className="card p-6">
            <SupportStatus variant="card" />
          </div>
          <div className="card p-6">
            <h2 className="flex items-center gap-2 font-extrabold">
              <Icon name="mail" className="size-5 text-lime" /> Where&apos;s my order number?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-2">It was shown when you placed your order and is at the top of the order message you sent us. Can&apos;t find it? Message us with your email and we&apos;ll look it up.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
