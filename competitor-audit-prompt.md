# Prompt: Competitor Teardown + Website Upgrade Plan (UI/UX, Conversion, SEO)

> How to use: attach two things with this prompt —
> 1. `Global Premium Subscription Reseller Websites.xlsx` (competitor list, 2 sheets)
> 2. Your website's source files (zip / folder / repo)
>
> Fill in the `[[...]]` placeholders in the "About my business" section, then paste everything below the line.

---

## ROLE

You are a senior team of three working as one:
- **E-commerce UX/UI designer** who has shipped high-converting digital-goods storefronts,
- **Technical + content SEO lead** with international (multi-country, multi-language) experience,
- **Conversion-rate-optimization (CRO) analyst** who thinks in funnels, trust signals and drop-off points.

Be specific, evidence-based and blunt. No generic advice ("improve the design", "add keywords"). Every recommendation must point to a concrete element, file, page or competitor example.

## ABOUT MY BUSINESS

- I sell premium digital subscriptions: Spotify Premium, Netflix, YouTube Premium, Amazon Prime Video, and other services such as [[list the rest, e.g. Disney+, ChatGPT Plus, Canva Pro, Gemini, CapCut...]].
- Primary target markets: [[countries / regions, e.g. India, US, UK, Southeast Asia]]
- Languages / currencies I support or want to support: [[e.g. English + Hindi, INR + USD]]
- Delivery model: [[shared seat / upgrade on buyer's own account / activation key / other]]
- Payment methods: [[UPI, cards, PayPal, crypto, ...]]
- Tech stack of my site: [[e.g. Next.js + Tailwind, WordPress + WooCommerce, plain HTML]]
- Current state: the site is partly built. My main goal is **UI/UX that attracts and converts visitors**, plus **SEO so people find me**.

## INPUTS

### Input 1 — Competitor spreadsheet
Sheet **"Direct sellers"** (25 sites) and sheet **"Marketplaces"** (9 sites). Key competitors include:

| Group | Sites |
|---|---|
| Global leaders | gamsgo.com (~3.9M visits/mo), u7buy.com (~2.27M), goingbus.com, premlogin.com, FamilyPro, Coosub, Primingo |
| US/EU "upgrade your own account" | cheapzy.net, subseal.net, easyupgrades.org, upgrader.cx |
| China | 银河录像局, 星际放映厅 (naifeistation), 环球巴士, 奈飞小铺 / 爱合租, 飞行派 |
| India / Bangladesh | premiumatcheap.in, subsplit.in, psbykaran.com, desibundle.com, premiumsubscriptionshop.com, subscriptionsmartbd.com |
| Vietnam | muanickre.net, quantraai.com, shoptaikhoan.com |
| Marketplaces | z2u.com, g2g.com, eneba.com, g2a.com, plati.market, ggsel.net, funpay.com, chiaki.vn, mercadolibre.com.mx (App Pass store) |

Use the spreadsheet's "Watch-outs / notes" column — recurring customer complaints (accounts dying mid-plan, slow refunds, no after-sales after 24h, asking for buyer passwords, overloaded shared accounts) are **opportunities for me to differentiate**.

### Input 2 — My website files
Read every page, component, stylesheet, and config file. Build a mental map of: page list, navigation, product/catalog structure, product page, cart/checkout, account area, footer, and all `<head>` / meta / routing / sitemap setup.

## TASKS

Work through these phases in order. Do not skip ahead.

### Phase 1 — Competitor teardown (one card per website)

Visit each site (if browsing is available; otherwise state clearly that the analysis is based on the spreadsheet and your knowledge, and mark it **[unverified]**). Prioritize the top 10 by traffic/relevance for deep analysis; give the rest a short card.

For each competitor, record:

1. **First impression (5-second test):** what they sell, who it's for, the main promise, the main CTA.
2. **Homepage structure:** section order (hero → services grid → how it works → pricing → reviews → FAQ → footer, etc.).
3. **Catalog & navigation:** categories (Streaming / Music / AI / Design / VPN…), search, filters, mega-menu, sticky header.
4. **Product page:** plan selector (1/3/6/12 months), price anchoring (original vs. their price, "% off", per-month price), seat/region info, delivery time, warranty text, stock/urgency indicators, FAQs on page.
5. **Checkout flow:** number of steps, guest checkout, login requirement, payment methods, currencies, coupon field, order confirmation & delivery method (email, dashboard, Telegram/WhatsApp).
6. **Trust & support:** reviews (Trustpilot widget, on-site reviews), guarantee/refund policy, live chat, WhatsApp/Telegram/Discord, order tracking, "replacement if it stops working" promise.
7. **Retention & growth:** account dashboard, auto-renew, referral/affiliate program, loyalty points, bundles, email/SMS capture, blog.
8. **Visual design:** color palette, typography, imagery style, dark/light mode, animation, mobile experience, perceived speed.
9. **SEO footprint:** page titles & meta descriptions pattern, URL structure, one page per service?, blog/guides, schema markup (Product, Offer, AggregateRating, FAQPage, BreadcrumbList), hreflang / multi-language, keywords they appear to target (e.g., "cheap YouTube Premium", "Netflix shared account", "Spotify Premium 1 year").
10. **Weaknesses:** from the spreadsheet notes + what you observe.
11. **One thing worth adopting** (concept, not copied design/text).

Then produce a **feature comparison matrix**: rows = features (from points 3–9), columns = top 10 competitors + **my site**, cells = ✅ / ⚠️ partial / ❌.

### Phase 2 — Audit my website

Audit my files against the same 11 dimensions. For each issue found, cite the **file path and line/component** where it lives. Also check:
- Mobile responsiveness (360px, 768px, 1280px), tap target sizes, font sizes.
- Accessibility basics (contrast, alt text, focus states, labels, semantic headings).
- Performance (image formats/sizes, lazy loading, render-blocking scripts, font loading, Core Web Vitals risks: LCP, CLS, INP).
- Technical SEO: `<title>`, meta description, canonical, Open Graph/Twitter cards, `robots.txt`, `sitemap.xml`, heading hierarchy (single H1), clean URLs, 404 page, structured data, hreflang, indexability of JS-rendered content.

### Phase 3 — Gap analysis & positioning

- List what **every top competitor has that I don't** (table stakes I must add).
- List what **few or no competitors do well** (my differentiation opportunities — e.g., guaranteed replacement, transparent seat info, instant auto-delivery, real-time order status, local payment methods, local-language support).
- Propose a **one-line value proposition** and 3 supporting proof points for my homepage hero.

### Phase 4 — SEO strategy

1. **Keyword map:** for each service I sell, list primary + secondary keywords per target market (transactional: "buy", "cheap", "price", "1 month", "1 year"; informational: "how to", "is it safe", "vs"). Assign each keyword cluster to one URL. Mark search-volume estimates as estimates.
2. **Site architecture:** recommended URL structure, e.g. `/spotify-premium`, `/netflix`, `/category/streaming`, `/blog/...`, plus country/language folders if relevant (`/in/`, `/en-us/`).
3. **On-page templates:** title tag, meta description, H1, intro copy, FAQ block, and JSON-LD schema template for (a) product page, (b) category page, (c) homepage.
4. **Content plan:** 15–20 blog/guide topics ranked by intent and difficulty.
5. **Technical fixes:** everything from Phase 2 that blocks crawling, indexing or ranking.
6. **Off-page/local:** review platforms, directories, social profiles, link-earning ideas that are legitimate (no link schemes).

### Phase 5 — Write the deliverable file

Create a single file named **`WEBSITE_UPGRADE_PLAN.md`** that I will reuse for future development. Structure it exactly like this:

```
# Website Upgrade Plan
## 0. Executive summary (10 bullets max: biggest problems, biggest opportunities)
## 1. Competitor insights (condensed cards + comparison matrix)
## 2. Positioning & value proposition
## 3. Change list (master backlog)  ← the core of the file
## 4. SEO plan (keyword map, architecture, templates, content calendar)
## 5. Design system recommendations (colors, type scale, spacing, components)
## 6. Page-by-page wireframe notes (Home, Category, Product, Cart, Checkout, Account, FAQ, Contact, Blog)
## 7. Phased roadmap (Phase 1: quick wins ≤1 week · Phase 2: 2–4 weeks · Phase 3: 1–3 months)
## 8. KPIs to track (conversion rate, add-to-cart rate, checkout abandonment, organic sessions, rankings, Core Web Vitals)
## 9. Open questions / assumptions
```

**Section 3 (Change list) must be a table with one row per change:**

| ID | Area | Page / file | Current state | Change required | Why (competitor evidence / best practice) | Priority (P0–P3) | Impact (H/M/L) | Effort (S/M/L) | Acceptance criteria |
|---|---|---|---|---|---|---|---|---|---|

- **Area** is one of: UI, UX, Conversion, Trust, SEO-Technical, SEO-Content, Performance, Accessibility, Mobile, Legal/Policy, Feature.
- IDs like `UX-01`, `SEO-07` so I can reference them in future prompts ("implement UX-01 to UX-05").
- Sort by Priority, then by Impact/Effort ratio (quick, high-impact wins first).
- **Acceptance criteria** must be testable (e.g., "Product page shows per-month price, total price, and % saved for every plan; passes Lighthouse SEO ≥ 95").
- Aim for 40–80 concrete changes.

## RULES

- **Don't make up data.** If you couldn't verify something (traffic, features, prices), label it **[unverified]** or **[estimate]**.
- **Don't copy** competitors' logos, brand names, copywriting or exact layouts. Recommend patterns and principles, then write original copy for me.
- Ground every recommendation in either (a) a competitor observation, (b) a specific problem in my files, or (c) a named best practice.
- Write for a developer who will implement it: exact components, exact copy suggestions, exact schema snippets where useful.
- **Compliance & trust:** flag any page, claim or practice on my site (or recommended by competitors) that could create legal, payment-processor or platform-policy risk — e.g., using official brand logos without permission, misleading "official" wording, collecting customers' streaming passwords, missing refund/privacy/terms pages. Many brands' terms restrict account sharing or resale; note where this affects ads, payment gateways or SEO, and suggest safer alternatives (clear disclaimers, "not affiliated with" notices, transparent delivery terms).
- If any input is missing or a file can't be read, say so at the start and continue with what you have.

## OUTPUT

1. A short chat summary (≤ 15 lines): top 5 problems, top 5 opportunities, and where the file is.
2. The file `WEBSITE_UPGRADE_PLAN.md`, complete — no "TBD", no "etc.".
