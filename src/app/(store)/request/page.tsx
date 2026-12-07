import type { Metadata } from "next";
import { WantedForm } from "@/components/request-form";
import { Icon, PageHeader } from "@/components/ui";
import { COUNTRIES, countryName } from "@/config/countries";
import { paths } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Request a subscription",
  description: "Can't find the subscription or software you need? Tell us and we'll check whether we can supply it for your own account.",
  alternates: { canonical: paths.request() },
};

export default function RequestPage() {
  const countries = COUNTRIES.map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <PageHeader eyebrow="Request" title="Can't find what you need?" intro="Tell us which subscription or software you're looking for. If we can supply it legitimately, for your own account, we'll message you with a price." />
      <div className="container-x grid gap-8 pt-10 lg:grid-cols-[1fr_360px]">
        <WantedForm countries={countries} />
        <aside className="space-y-4">
          {(
            [
              ["key", "Always your own account", "We only offer plans activated on an account you own. No shared logins."],
              ["clock", "We reply within a day", "Usually much faster during team hours."],
              ["lock", "No spam", "We use your contact only to answer this request."],
            ] as const
          ).map(([icon, title, body]) => (
            <div key={title} className="card flex gap-4 p-5">
              <Icon name={icon} className="size-6 shrink-0 text-lime" />
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-sm text-fg-2">{body}</p>
              </div>
            </div>
          ))}
        </aside>
      </div>
    </>
  );
}
