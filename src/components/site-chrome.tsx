import Link from "next/link";
import { site } from "@/config/site";
import { listCategories } from "@/lib/catalog";
import { channelHref, channelLabels, enabledChannels } from "@/lib/contact";
import { policies } from "@/lib/content";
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
  const categories = await listCategories();
  return (
    <>
      {site.previewMode && <div className="bg-coral px-4 py-1.5 text-center text-xs font-semibold text-night">Preview — sample catalog and prices. Confirm every product before launch.</div>}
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
          <Link href={paths.home()} className="min-w-0 shrink" aria-label={`${site.name} home`}>
            <Logo name={site.name} />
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
  const categories = await listCategories();
  const channels = enabledChannels();
  return (
    <footer className="mt-28 border-t border-edge bg-panel/40">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo name={site.name} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-fg-2">{site.tagline} Every plan is activated on your own account — never shared logins.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {channels.map((c) => (
              <a key={c} href={channelHref(c)} className="chip hover:border-lime hover:text-fg" {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                {channelLabels[c]}
              </a>
            ))}
          </div>
        </div>
        <FooterCol title="Shop">
          <Link href={paths.shop()}>All subscriptions</Link>
          {categories.map((c) => (
            <Link key={c.slug} href={paths.category(c.slug)}>
              {c.name}
            </Link>
          ))}
        </FooterCol>
        <FooterCol title="Support">
          <Link href={paths.track()}>Track your order</Link>
          <Link href={paths.help()}>Help centre</Link>
          <Link href={paths.contact()}>Contact us</Link>
          <Link href={paths.reviews()}>Customer reviews</Link>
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
        <div className="container-x flex flex-col gap-3 py-6 text-xs text-fg-3 md:flex-row md:items-center md:justify-between">
          <p>© 2026 {site.legalEntity}. Prices in USD; local currencies are estimates.</p>
          <p className="max-w-2xl md:text-right">
            {site.name} is an independent reseller and is not affiliated with or endorsed by the brands listed. Brand names identify products only; all trademarks belong to their owners.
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
