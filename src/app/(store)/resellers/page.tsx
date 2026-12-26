import type { Metadata } from "next";
import Link from "next/link";
import { Icon, PageHeader } from "@/components/ui";
import { channelHandle, channelHref, channelIcons, channelLabels, enabledChannels } from "@/lib/contact";
import { getSettings } from "@/lib/data";
import { absoluteUrl, paths } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: "Reseller API",
    description: `Resell ${s.name} subscriptions from your own store or panel. Import our services with an API key and your orders are sent to us automatically.`,
    alternates: { canonical: paths.resellers() },
  };
}

function Code({ children }: { children: string }) {
  return <pre className="overflow-x-auto rounded-xl border border-edge bg-black/40 p-4 font-mono text-[13px] leading-relaxed text-fg-2">{children}</pre>;
}

/** Public page for other stores: what the reseller programme is and how the API works. */
export default async function ResellersPage() {
  const s = await getSettings();
  const endpoint = absoluteUrl("/api/v2");

  const steps = [
    ["Get your API key", "Sign in to your account with your email (no password) and click “Get my API key”. Message us for wholesale prices."],
    ["Add balance", "Pay us in advance; we add it to your balance in USD. Each order is taken from that balance automatically."],
    ["Import our services", "Add us as a provider in your panel (standard reseller API format) and import the services you want to sell."],
    ["Orders arrive automatically", "When your customer orders, your panel sends it to us. We deliver, and the status updates to Completed in your panel."],
  ];

  const actions: { name: string; params: string; body: string; reply: string }[] = [
    {
      name: "Service list",
      params: "key, action=services",
      body: `curl -X POST ${endpoint} \\\n  -d key=YOUR_API_KEY \\\n  -d action=services`,
      reply: `[\n  {\n    "service": 101,\n    "name": "YouTube Premium — 12 months",\n    "type": "Default",\n    "category": "Streaming",\n    "rate": "24000.00",\n    "min": "1",\n    "max": "1",\n    "refill": false,\n    "cancel": false,\n    "price": "24.00"\n  }\n]`,
    },
    {
      name: "Add order",
      params: "key, action=add, service, link, password (optional), login (optional, default link), backup_code (optional), quantity (optional, default 1), country (optional, 2-letter code)",
      body: `curl -X POST ${endpoint} \\\n  -d key=YOUR_API_KEY \\\n  -d action=add \\\n  -d service=101 \\\n  -d link=customer@example.com \\\n  --data-urlencode "password=CUSTOMER_PASSWORD" \\\n  -d quantity=1`,
      reply: `{ "order": 10001 }`,
    },
    {
      name: "Order status",
      params: "key, action=status, order — or orders=1,2,3 for up to 100 at once",
      body: `curl -X POST ${endpoint} \\\n  -d key=YOUR_API_KEY \\\n  -d action=status \\\n  -d order=10001`,
      reply: `{\n  "charge": "24.00",\n  "start_count": "0",\n  "status": "Completed",\n  "remains": "0",\n  "currency": "USD",\n  "delivery": "Activation details…"\n}`,
    },
    {
      name: "Balance",
      params: "key, action=balance",
      body: `curl -X POST ${endpoint} \\\n  -d key=YOUR_API_KEY \\\n  -d action=balance`,
      reply: `{ "balance": "120.50", "currency": "USD" }`,
    },
  ];

  return (
    <>
      <PageHeader eyebrow="For resellers" title="Sell our subscriptions from your own store" intro={`Connect your website or reseller panel to ${s.name} with an API key. Your orders reach us automatically and we handle delivery.`} />
      <div className="container-x grid gap-12 pt-12">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, text], i) => (
            <li key={title} className="card p-5">
              <span className="font-mono text-xs text-lime">0{i + 1}</span>
              <h2 className="mt-2 font-extrabold">{title}</h2>
              <p className="mt-1 text-sm text-fg-3">{text}</p>
            </li>
          ))}
        </ol>

        <section className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="grid gap-8">
            <div>
              <h2 className="text-2xl font-extrabold">API documentation</h2>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-[auto_1fr]">
                <dt className="font-semibold text-fg-3">API URL</dt>
                <dd>
                  <code className="font-mono break-all text-fg">{endpoint}</code>
                </dd>
                <dt className="font-semibold text-fg-3">Method</dt>
                <dd>POST (form fields or JSON). Requests without a valid key are rejected.</dd>
                <dt className="font-semibold text-fg-3">Response</dt>
                <dd>JSON. Errors look like {`{ "error": "Not enough funds on balance" }`}.</dd>
                <dt className="font-semibold text-fg-3">Rate limit</dt>
                <dd>120 requests per minute per key.</dd>
              </dl>
            </div>

            <div className="card grid gap-2 p-5 text-sm text-fg-2">
              <h3 className="font-extrabold text-fg">Good to know</h3>
              <p>
                <strong className="text-fg">link</strong> is the customer&apos;s account email (or your own order reference) — it tells us whose account to set up. Never put a password in it.
              </p>
              <p>
                <strong className="text-fg">password</strong> lets us activate the plan without asking you first. It is encrypted when it arrives, seen only by our team, and deleted when the order is done (7 days at most). Add <strong className="text-fg">backup_code</strong> if the account has 2-step verification, and <strong className="text-fg">login</strong> if it isn&apos;t the same as link. Send these in the POST body, never in the URL. If your panel can&apos;t send them, leave them out and we&apos;ll arrange the sign-in with you privately.
              </p>
              <p>
                <strong className="text-fg">rate</strong> is the price per 1000, the format reseller panels expect. One unit is one subscription, so the price per order is in <strong className="text-fg">price</strong> (rate ÷ 1000).
              </p>
              <p>
                Status goes <strong className="text-fg">In progress</strong> → <strong className="text-fg">Completed</strong>. When completed, <strong className="text-fg">delivery</strong> carries the activation details. A <strong className="text-fg">Canceled</strong> order is refunded to your balance in full.
              </p>
            </div>

            {actions.map((a) => (
              <div key={a.name} className="grid gap-3">
                <h3 className="text-lg font-extrabold">{a.name}</h3>
                <p className="text-sm text-fg-3">Parameters: {a.params}</p>
                <Code>{a.body}</Code>
                <p className="text-xs font-semibold text-fg-3">Example response</p>
                <Code>{a.reply}</Code>
              </div>
            ))}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="card p-5">
              <h2 className="font-extrabold">Get an API key</h2>
              <p className="mt-1 text-sm text-fg-3">
                Create your key yourself in{" "}
                <Link href={paths.account()} className="text-lime hover:underline">
                  your account
                </Link>
                , or message us with your store name for wholesale prices.
              </p>
              <ul className="mt-4 space-y-2">
                {enabledChannels(s).map((c) => (
                  <li key={c}>
                    <a
                      href={channelHref(s, c, `Hi, I'd like a reseller API key for my store.`, `${s.name} reseller API`)}
                      className="flex items-center gap-3 rounded-xl border border-edge px-4 py-3 hover:border-lime"
                      {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                    >
                      <Icon name={channelIcons[c]} className="size-5 text-lime" />
                      <span className="text-sm">
                        <span className="block font-semibold">{channelLabels[c]}</span>
                        <span className="text-fg-3">{channelHandle(s, c)}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </section>
      </div>
    </>
  );
}
