import Link from "next/link";
import { listCategories } from "@/lib/catalog";
import { channelHref, channelIcons, channelLabels, enabledChannels } from "@/lib/contact";
import { getSettings, listPolicies } from "@/lib/data";
import { publicGuides } from "@/lib/guides";
import { paths } from "@/lib/seo";
import { CartButton } from "./cart-button";
import { HelpMenu } from "./help-menu";
import { CurrencyPicker } from "./prefs";
import { Icon, Logo } from "./ui";

import { SearchForm } from "./instant-search";

export { SearchForm };

export async function SiteHeader() {
  const [categories, settings] = await Promise.all([listCategories(), getSettings()]);
  const { announcement } = settings;
  return (
    <>
      {settings.previewMode && <div className="border-b border-lime/15 bg-evergreen px-4 py-1.5 text-center text-xs font-semibold text-lime">Preview — sample catalog and prices. Confirm every product before launch.</div>}
      {announcement.enabled && announcement.text && (
        <div className="bg-gradient-to-r from-lime via-[#e9ff9e] to-[#7fe3a6] px-4 py-2 text-center text-sm font-semibold text-lime-ink">
          {announcement.href ? (
            <Link href={announcement.href} className="underline-offset-4 hover:underline">
              {announcement.text} →
            </Link>
          ) : (
            announcement.text
          )}
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-edge bg-night/85 backdrop-blur-xl">
        <div className="container-x flex h-16 items-center gap-2 sm:gap-6">
          <Link href={paths.home()} className="min-w-0 shrink" aria-label={`${settings.name} home`}>
            <Logo name={settings.name} compact />
          </Link>
          <div className="hidden flex-1 md:block">
            <div className="max-w-xl">
              <SearchForm />
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link href={paths.shop()} aria-label="Search subscriptions" className="hidden size-10 place-items-center rounded-full border border-edge bg-panel sm:grid md:hidden">
              <Icon name="search" className="size-4" />
            </Link>
            <CurrencyPicker />
            <CartButton />
            <HelpMenu />
          </div>
        </div>
        <div className="border-t border-edge/60">
          <div className="container-x flex items-center justify-between gap-6">
            <nav aria-label="Categories" className="min-w-0 max-sm:-mx-4">
              <ul className="flex gap-1 overflow-x-auto py-2 text-sm [scrollbar-width:none] max-sm:px-4">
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
              </ul>
            </nav>
            {/* Narrower screens have these in the menu button above. */}
            <nav aria-label="Help" className="hidden shrink-0 items-center gap-5 text-xs text-fg-2 xl:flex">
              <Link href={paths.track()} className="hover:text-fg">
                Track order
              </Link>
              <Link href={paths.help()} className="hover:text-fg">
                Help
              </Link>
              <Link href={paths.contact()} className="hover:text-fg">
                Contact
              </Link>
              <Link href={paths.account()} className="hover:text-fg">
                Account
              </Link>
            </nav>
          </div>
        </div>
      </header>
    </>
  );
}

export async function SiteFooter() {
  const [categories, settings, policies] = await Promise.all([listCategories(), getSettings(), listPolicies()]);
  const channels = enabledChannels(settings);
  return (
    <footer className="mt-28 border-t border-edge bg-gradient-to-b from-panel/50 to-evergreen-deep">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo name={settings.name} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-fg-2">{settings.tagline} Every plan is activated on your own account — never shared logins.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {channels.map((c) => (
              <a key={c} href={channelHref(settings, c)} className="chip hover:border-lime hover:text-fg" {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                <Icon name={channelIcons[c]} className="size-3.5 text-lime" />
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
          <Link href={paths.account()}>My account</Link>
          <Link href={paths.track()}>Track your order</Link>
          <Link href={paths.help()}>Help centre</Link>
          {publicGuides().length > 0 && <Link href={paths.guides()}>Guides</Link>}
          <Link href={`${paths.help()}#safe`}>Is this safe?</Link>
          <Link href={paths.contact()}>Contact us</Link>
          <Link href={paths.reviews()}>Customer reviews</Link>
          <Link href={paths.about()}>About us</Link>
          <Link href={paths.resellers()}>Reseller API</Link>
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
      <h2 className="mb-4 font-sans text-xs font-extrabold tracking-[0.16em] text-fg-3 uppercase">{title}</h2>
      <div className="flex flex-col gap-2.5 text-sm text-fg-2 [&_a]:hover:text-lime">{children}</div>
    </div>
  );
}
