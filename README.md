# Northkey — global premium subscription store

One storefront that sells the same set of services to customers in every country, built SEO-first with Next.js 16 (App Router, Cache Components) and Tailwind CSS 4.

> **Status: working storefront with chat/email ordering.** Customers can browse, pick plans and build a cart. They then send their order to your team by WhatsApp, Telegram or email, and the team replies with a payment link. The catalog and prices are **samples**, and a banner says so on every page. Products, prices, stock, texts and settings are managed in the admin panel at `/admin`. Online card payment and customer accounts are not built yet.

## Quick start

```bash
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_SITE_URL
npm run dev                  # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server (keep the terminal open) |
| `npm run build && npm start` | Production build and server |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` / `npm run lint` | TypeScript (strict) / ESLint |

## What makes it work for a global audience

- **One catalog for every country.** Each product declares where it works: worldwide, everywhere except a list, or only a list. Visitors pick their country once, and every product shows **Works in India ✓** or **Not available ✕**. A product that doesn't work in the selected country can't be ordered for it.
- **Prices in 20 currencies.** Orders are priced and charged in USD, and prices are also shown as clearly marked estimates (`≈ ₹3,802`) in the visitor's currency. The country and currency are auto-detected from the device time zone, then the browser language, and the visitor can change them.
- **Support hours in the visitor's time zone.** The delivery team's hours (set in one time zone) are converted to each visitor's local time, with a live online/offline indicator.
- **Honest pricing.** Every duration has its own price, with the per-month cost shown. "Save X%" appears only when an official provider price is recorded for comparison.
- **Trust by design.** Customers keep their own account, and no password is ever requested. There are no fake countdowns, no invented ratings, written refund and warranty terms, and an independence notice on every product.

## Pages

| URL | Purpose |
| --- | --- |
| `/` | Home: hero, categories, featured, how it works, country checker, comparison, FAQ |
| `/shop` | All products with search (`?q=`), sort and filters. The header search shows instant results as you type |
| `/category/{slug}` | Category listing with intro and FAQs |
| `/product/{slug}` | Plan picker, availability check, delivery, warranty, FAQs |
| `/cart` | Cart, coupon code and order form → the order is saved with a number (e.g. `NK-7QK3M`), then sent via WhatsApp / Telegram / email |
| `/track-order` | Live order status from order number + email |
| `/review?t=…` | Private review link the customer gets after delivery (verified purchases only) |
| `/request` | Ask for a service you don't sell yet |
| `/contact` | Contact form |
| `/help`, `/reviews`, `/policies/{slug}` | Help centre, approved customer reviews, policy drafts |

## Admin panel — change things without code

Open **`/admin`** and sign in. Everything below is edited there and goes live on the next page load — no code change, no redeploy:

| Admin page | What you control |
| --- | --- |
| Dashboard | New orders, paid revenue (30 days), items needing a reply, latest orders, launch checklist, out-of-stock plans |
| Orders | Every saved order: search, filter by status, mark paid / delivered / cancelled / refunded, message the customer, copy reply templates, internal notes, review link |
| Reviews | Approve, hide, reply to or delete reviews. Only published reviews show on the site and in search results |
| Requests | Back-in-stock alerts grouped by product, and "wanted service" requests |
| Coupons | Percent or fixed-amount codes with minimum order, usage limit and expiry |
| Products | Add / edit / hide / delete / reorder; plans and prices; one-click stock per plan; colours, badge, delivery, countries, FAQs, related items, SEO title and description |
| Categories | Names, intro text, colours, SEO, FAQs, order |
| Store settings | Name, legal details, About text, **email / WhatsApp / Telegram**, team hours, homepage headline, announcement bar, social and review links, payment methods, order prefix, currency rates, preview mode |
| Home & FAQs | "Is this safe?" points and homepage FAQs |
| Policies | Policy pages, and whether each is reviewed (drafts stay out of search) |
| Redirects | Old product URL → new one (renaming a product adds one automatically) |

**Set-up:** add `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` (32+ random characters) to `.env.local` — see `.env.example`. Sign-in is limited to 5 wrong attempts per 15 minutes, sessions last 12 hours, and every admin action re-checks the session on the server.

**Data:** stored in SQLite at `data/store.db` (created and filled with the sample catalog on first run; git-ignored). In production set `DATABASE_URL` / `DATABASE_AUTH_TOKEN` to a hosted libSQL database such as Turso so data survives redeploys. The files `src/config/*.ts`, `src/lib/catalog/seed.ts` and `src/lib/content.ts` are now only first-run defaults.

## SEO

- Every page has its own title, description and canonical URL.
- Search, sort and filter URLs canonicalise to the clean page, and filter links are `nofollow`.
- The cart, order tracking, review links and draft policies are `noindex`. The reviews page is indexed once it has 3+ real reviews.
- Unknown URLs return a real **404**, and renamed product slugs **308**-redirect. This is decided in `src/proxy.ts` before streaming starts.
- JSON-LD: Organization, WebSite with SearchAction, BreadcrumbList, ItemList, and Product with an AggregateOffer in USD built from the real plan prices. Rating markup (`aggregateRating`, `review`) is added only from approved, verified-purchase reviews.
- `sitemap.xml` lists only indexable pages.
- The site is a single English version, so it carries no hreflang tags. Add language versions only when real translations exist.

## Tests

`npm test` runs 48 tests covering:
- catalog integrity: unique IDs, prices that rise with duration, no password requests in copy
- savings maths
- availability rules
- country and currency detection
- converting team hours across time zones
- the order message, including plan IDs for re-pricing
- routing: 404s and redirects
- structured data and the sitemap
- order pricing, coupons, order numbers, the review-link lifecycle and rate limits
- instant-search matching

The purchase flow (country detection → plan → cart → order form) was also checked in a real headless browser.

## Before launch

1. Set `NEXT_PUBLIC_SITE_URL`, and replace the store name and `support@example.com` in `src/config/site.ts`. Add your WhatsApp number and Telegram username there too.
2. Replace the sample catalog with your real services. For each one, confirm:
   - the supply source and that you're authorised to resell it
   - the delivery method
   - the countries it works in
   - the provider's current official price (only if you want "Save X%" shown)
3. Update the exchange rates, or connect an FX API.
4. Have the policy drafts reviewed by a lawyer, then set `reviewed: true`.
5. Set `previewMode: false`.

## Not built yet

- Online card payments with verified webhooks. Orders are currently confirmed by your team, who send a payment link.
- Customer accounts and order history (customers track orders by number + email instead).
- Automatic emails/notifications when an order changes status (the admin sends them by chat or email for now).
- Additional languages.
