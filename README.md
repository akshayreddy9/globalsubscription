# SureSubs — global premium subscription store (suresubs.com)

One storefront that sells the same set of services to customers in every country, built SEO-first with Next.js 16 (App Router, Cache Components) and Tailwind CSS 4.

> **Status: working storefront with chat/email ordering.** Customers browse, pick plans and place an order. The order is saved with a number (e.g. `SS-7QK3M`) and sent to your team by WhatsApp, Telegram or email; the team replies with a payment link. Customers can track the order and, after delivery, leave a verified review. The catalog and prices are **samples**, and a banner says so on every page. Everything — products, prices, stock, orders, reviews, texts and settings — is managed in the admin panel at `/admin`. Online card payment and customer accounts are not built yet.

## Quick start

```bash
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_SITE_URL, ADMIN_PASSWORD, ADMIN_SESSION_SECRET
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
- **Prices in 20 currencies.** Orders are priced and charged in USD, and prices are also shown as clearly marked estimates (`≈ ₹3,802`) in the visitor's currency. Visitors start in USD and can pick another currency. A scheduled job (`/api/jobs/rates`, see `vercel.json`) updates the exchange rates every day; **Store settings → Currency rates** can switch to your own.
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
| `/cart` | Cart and order form → the order is saved with a number (e.g. `SS-7QK3M`), then sent via WhatsApp / Telegram / email |
| `/track-order` | Live order status from order number + email |
| `/review?t=…` | Private review link the customer gets after delivery (verified purchases only) |
| `/guides`, `/guides/{slug}` | Help articles from `src/lib/guides.ts`. Drafts are 404s until `approved: true`; run with `GUIDE_DRAFTS=1` to read them locally |
| `/request` | Ask for a service you don't sell yet |
| `/contact` | Contact form |
| `/help`, `/reviews`, `/policies/{slug}` | Help centre, approved customer reviews, policy drafts |

## Admin panel — change things without code

Open **`/admin`** and sign in. Everything below is edited there and goes live on the next page load — no code change, no redeploy:

| Admin page | What you control |
| --- | --- |
| Dashboard | New orders, paid revenue (30 days), items needing a reply, latest orders, launch checklist, out-of-stock plans |
| Orders | Every saved order: search, filter by status, mark paid / delivered / cancelled / refunded, message the customer, copy reply templates, internal notes, review link, send the login of a new account (encrypted) |
| Reviews | Approve, hide, reply to or delete reviews. Only published reviews show on the site and in search results |
| Requests | Back-in-stock alerts grouped by plan, and "wanted service" requests |
| Resellers | Reseller API accounts: create a key, set their discount, add or remove prepaid balance, pause access, replace a leaked key, see their orders and balance history, settle crypto top-ups that got stuck |
| Products | Add / edit / hide / delete / reorder; plans and prices; one-click stock per plan; colours, badge, delivery, countries, FAQs, related items, SEO title and description |
| Categories | Names, intro text, colours, SEO, FAQs, order |
| Store settings | Name, legal details, About text, **email / WhatsApp / Telegram**, team hours, homepage headline, announcement bar, social and review links, payment methods, order prefix, currency rates, preview mode |
| Home & FAQs | "Is this safe?" points and homepage FAQs |
| Policies | Policy pages, and whether each is reviewed (drafts stay out of search) |
| Redirects | Old product URL → new one. Renaming a product, category or policy adds one automatically |

**Set-up:** add `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` (32+ random characters) to `.env.local` — see `.env.example`. Sign-in is limited to 5 wrong attempts per 15 minutes, sessions last 12 hours, and every admin action re-checks the session on the server.

**Data:** stored in SQLite at `data/store.db` (created and filled with the sample catalog on first run; git-ignored). In production set `DATABASE_URL` / `DATABASE_AUTH_TOKEN` to a hosted libSQL database such as Turso so data survives redeploys. The files `src/config/*.ts`, `src/lib/catalog/seed.ts` and `src/lib/content.ts` are now only first-run defaults.

**Daily clean-up:** a Vercel schedule (`vercel.json` → `src/app/api/jobs/cleanup/route.ts`) deletes customer passwords after 7 days and new-account logins after 30, even if nobody opens the admin.

**Emails:** everything is sent from `SMTP_USER` (support@suresubs.com). Customers get an email when they order, when part of a payment arrives, and when the order is paid, delivered, cancelled or refunded. The team gets one at the support email in Store settings when an order is ready to deliver or needs a payment link, a payment needs checking, or a request or review comes in. Passwords and logins are never emailed.

## Customer accounts and balance

Accounts are **optional** — anyone can still order and get delivery as a guest. At **`/account`** (linked in the header and footer) a customer signs in with a 6-digit code sent to their email (no passwords; codes work once for 10 minutes, five guesses at most, rate-limited). Signed in, they see:

- **My orders** — every website order placed with their email or paid from their balance, with tracking links.
- **Balance** — "Add balance" opens WhatsApp / Telegram / email with a pre-filled message; you add the money in **Admin → Resellers** once they've paid. At checkout, signed-in customers with enough balance get **"Pay from balance"**: the order is saved as *Paid — delivering* and the amount is taken from the balance at once. Cancelling or refunding it returns the money (once).
- **Reseller API** — "Get my API key" creates their key instantly (shown once). API orders use the same balance.

An account and a reseller created by you in the admin are linked automatically when the emails match. To turn sign-in on in production, set the SMTP variables from `.env.example` (a Gmail app password works) and redeploy.

## Reseller API

Other stores and reseller panels can import your services and send their orders to you automatically.

1. Resellers can get a key themselves at `/account`, or you create one in **Admin → Resellers**. You get an API key (shown once — only a SHA-256 fingerprint is stored) and your API URL, `https://<your-domain>/api/v2`. Send both to the reseller.
2. When they pay you, add the amount to their balance. API orders are paid from that balance at your price minus their discount.
3. They add you as a provider in their panel. The API uses the standard reseller-panel format: `POST` with `key` and `action` = `services` | `add` | `status` | `balance`.
4. Their orders appear in **Orders** as *Paid — delivering*, with a "Reseller API order" box showing who to activate. Write the activation details in **Delivery details** and mark it delivered — their panel then sees `Completed` plus the details. Cancelling or refunding an API order returns the charge to their balance (once).

Public docs for resellers are at `/resellers` (linked in the footer). Keys are rate-limited to 120 requests a minute, wrong keys to 30 tries an hour per address, and keys are accepted only in POST bodies so they don't end up in logs.

## SEO

- Every page has its own title, description and canonical URL.
- Search, sort and filter URLs canonicalise to the clean page, and filter links are `nofollow`.
- The cart, order tracking, review links and draft policies are `noindex`, and `robots.txt` keeps `/admin`, `/cart`, `/track-order` and review links out of crawling (the public `/reviews` page stays crawlable). The reviews page is indexed once it has 3+ real reviews.
- Unknown URLs return a real **404**, and renamed product slugs **308**-redirect. This is decided in `src/proxy.ts` before streaming starts.
- JSON-LD: Organization, WebSite with SearchAction, BreadcrumbList, ItemList, and Product with an AggregateOffer in USD built from the real plan prices. Rating markup (`aggregateRating`, `review`) is added only from approved, verified-purchase reviews.
- `sitemap.xml` lists only indexable pages.
- The site is a single English version, so it carries no hreflang tags. Add language versions only when real translations exist.

## Tests

`npm test` runs 67 tests covering:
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
- robots.txt rules
- customer sign-in codes, sessions, balance payments for website orders and refund-once
- the reseller API: pricing, key format, services, orders paid from the balance, status per reseller, delivery details and refund-once

The whole flow was also checked end to end in a real browser on a production build: product → cart → coupon → saved order → tracking → admin marks it delivered → customer review → admin publishes it → rating on the product page; plus every admin page, stock changes regenerating store pages, and phone-width layouts.

## Before launch

Work through the **Launch checklist** on the admin dashboard. In short:

1. Set `NEXT_PUBLIC_SITE_URL`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` in your host's environment, and `DATABASE_URL` / `DATABASE_AUTH_TOKEN` for a hosted libSQL database (e.g. Turso) so data survives redeploys.
2. In **Store settings**: store name, legal business name, registration number, support email, WhatsApp / Telegram, team hours, payment methods and social / review links.
3. In **Products**: replace the sample catalog with your real services. For each one, confirm:
   - the supply source and that you're authorised to resell it
   - the delivery method
   - the countries it works in
   - the provider's current official price (only if you want "Save X%" shown)
4. In **Store settings → Currency**: update the exchange rates.
5. In **Policies**: have the drafts reviewed by a lawyer, then mark each one reviewed.
6. In **Store settings**: turn off preview mode.

## Not built yet

- Online card payments with verified webhooks. Orders are currently confirmed by your team, who send a payment link.
- Customer accounts and order history (customers track orders by number + email instead).
- Additional languages.
