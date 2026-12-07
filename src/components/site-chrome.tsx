import Link from "next/link";
import { listCategories } from "@/lib/catalog";
import { channelHref, channelLabels, enabledChannels } from "@/lib/contact";
import { getSettings, listPolicies } from "@/lib/data";
import { paths } from "@/lib/seo";
import { CartButton } from "./cart";
import { PrefsPicker, SupportStatus } from "./prefs";
import { Icon, Logo } from "./ui";

export function SearchForm({ defaultValue, size = "md" }: { defaultValue?: string; size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <form action={paths.shop()} role="search" className="relative w-full">
      <label htmlFor={`q-${size}`} className="sr-only">
        Search subscriptions
      </label>
      <Icon name="search" className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-fg-3 ${lg ? "left-5 size-5" : "left-4 size-4"}`} />
      <input
        id={`q-${size}`}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder={lg ? "Search YouTube Premium, Spotify, Microsoft 365…" : "Search subscriptions"}
        className={`w-full rounded-full border border-edge-2 bg-panel text-fg placeholder:text-fg-3 focus:border-lime focus:outline-none ${lg ? "h-14 pr-32 pl-13 text-base" : "h-10 pr-4 pl-10 text-sm"}`}
      />
      {lg && (
        <button type="submit" className="btn btn-primary absolute top-1.5 right-1.5 h-11">
          Search
        </button>
      )}
    </form>
  );
}

export async function SiteHeader() {
  const [categories, settings] = await Promise.all([listCategories(), getSettings()]);
  const { announcement } = settings;
  return (
    <>
      {settings.previewMode && <div className="bg-coral px-4 py-1.5 text-center text-xs font-semibold text-night">Preview — sample catalog and prices. Confirm every product before launch.</div>}
      {announcement.enabled && announcement.text && (
        <div className="bg-gradient-to-r from-lime via-[#e6ff9a] to-sky px-4 py-2 text-center text-sm font-semibold text-lime-ink">
          {announcement.href ? (
            <Link href={announcement.href} className="underline-offset-4 hover:underline">
              {announcement.text} →
            </Link>
          ) : (
            announcement.text
          )}
        </div>
      )}
      <div className="border-b border-edge bg-night text-xs text-fg-2">
        <div className="container-x flex h-9 items-center justify-between gap-4">
          <SupportStatus />
          <nav aria-label="Help" className="hidden items-center gap-5 sm:flex">
            <Link href={paths.track()} className="hover:text-fg">
              Track order
            </Link>
            <Link href={paths.help()} className="hover:text-fg">
              Help
            </Link>
            <Link href={paths.contact()} className="hover:text-fg">
              Contact
            </Link>
          </nav>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-edge bg-night/85 backdrop-blur-xl">
        <div className="container-x flex h-16 items-center gap-2 sm:gap-6">
          <Link href={paths.home()} className="min-w-0 shrink" aria-label={`${settings.name} home`}>
            <Logo name={settings.name} />
          </Link>
          <div className="hidden flex-1 md:block">
            <div className="max-w-xl">
              <SearchForm />
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link href={paths.shop()} aria-label="Search subscriptions" className="grid size-10 place-items-center rounded-full border border-edge bg-panel md:hidden">
              <Icon name="search" className="size-4" />
            </Link>
            <PrefsPicker />
            <CartButton />
          </div>
        </div>
        <nav aria-label="Categories" className="border-t border-edge/60">
          <ul className="container-x flex gap-1 overflow-x-auto py-2 text-sm [scrollbar-width:none]">
            <li className="shrink-0">
              <Link href={paths.shop()} className="block rounded-full px-3.5 py-1.5 font-semibold text-fg hover:bg-panel-2">
                All subscriptions
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.slug} className="shrink-0">
                <Link href={paths.category(c.slug)} className="flex items-center gap-2 rounded-full px-3.5 py-1.5 font-medium text-fg-2 hover:bg-panel-2 hover:text-fg">
                  <span aria-hidden className="size-1.5 rounded-full" style={{ background: c.hue }} />
                  {c.name}
                </Link>
              </li>
            ))}
            <li className="shrink-0 sm:hidden">
              <Link href={paths.track()} className="block rounded-full px-3.5 py-1.5 font-medium text-fg-2">
                Track order
              </Link>
            </li>
          </ul>
        </nav>
      </header>
    </>
  );
}

export async function SiteFooter() {
  const [categories, settings, policies] = await Promise.all([listCategories(), getSettings(), listPolicies()]);
  const channels = enabledChannels(settings);
  return (
    <footer className="mt-28 border-t border-edge bg-panel/40">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo name={settings.name} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-fg-2">{settings.tagline} Every plan is activated on your own account — never shared logins.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {channels.map((c) => (
              <a key={c} href={channelHref(settings, c)} className="chip hover:border-lime hover:text-fg" {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                {channelLabels[c]}
              </a>
            ))}
            {settings.socials.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer me" className="chip hover:border-lime hover:text-fg">
                {s.label}
              </a>
            ))}
          </div>
          {settings.paymentMethods.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-bold tracking-[0.16em] text-fg-3 uppercase">We accept</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {settings.paymentMethods.map((m) => (
                  <li key={m} className="rounded-md border border-edge-2 bg-panel-2 px-2 py-1 font-mono text-[11px] font-semibold text-fg-2">
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <FooterCol title="Shop">
          <Link href={paths.shop()}>All subscriptions</Link>
          {categories.map((c) => (
            <Link key={c.slug} href={paths.category(c.slug)}>
              {c.name}
            </Link>
          ))}
          <Link href={paths.request()}>Request a subscription</Link>
        </FooterCol>
        <FooterCol title="Support">
          <Link href={paths.track()}>Track your order</Link>
          <Link href={paths.help()}>Help centre</Link>
          <Link href={`${paths.help()}#safe`}>Is this safe?</Link>
          <Link href={paths.contact()}>Contact us</Link>
          <Link href={paths.reviews()}>Customer reviews</Link>
          <Link href={paths.about()}>About us</Link>
        </FooterCol>
        <FooterCol title="Policies">
          {policies.map((p) => (
            <Link key={p.slug} href={paths.policy(p.slug)}>
              {p.title}
            </Link>
          ))}
        </FooterCol>
      </div>
      <div className="border-t border-edge">
        <div className="container-x flex flex-col gap-3 py-6 text-xs text-fg-3 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <p>
              © 2026 {settings.legalEntity || settings.name}
              {settings.registration && <> · {settings.registration}</>}
            </p>
            {settings.address && <p>{settings.address}</p>}
            <p>Prices in USD; local currencies are estimates.</p>
          </div>
          <p className="max-w-2xl md:text-right">
            {settings.name} is an independent reseller and is not affiliated with or endorsed by the brands listed. Brand names identify products only; all trademarks belong to their owners.
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-4 font-sans text-xs font-bold tracking-[0.16em] text-fg-3 uppercase">{title}</h2>
      <div className="flex flex-col gap-2.5 text-sm text-fg-2 [&_a]:hover:text-lime">{children}</div>
    </div>
  );
}
