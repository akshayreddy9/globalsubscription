"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProductArt } from "@/components/ui";
import { COUNTRIES, countryName } from "@/config/countries";
import { saveProductAction } from "@/lib/admin/actions";
import type { ProductDraft } from "@/lib/admin/drafts";
import { slugify } from "@/lib/catalog/schema";
import { deliveryLabels } from "@/lib/catalog/logic";
import type { Availability, Category, DeliveryMethod } from "@/lib/catalog/types";
import { formatUsd } from "@/lib/money";
import { Area, Card, ColorInput, ErrorNote, FaqEditor, Field, LinesEditor, Money, NumberInput, Repeater, SaveBar, Select, Text, Toggle, useEditor } from "./kit";

// Only the current way of delivering is offered; older methods stay readable on saved products.
const methods = [{ value: "account_setup" as DeliveryMethod, label: deliveryLabels.account_setup.short }];

export function ProductForm({ initial, categories, allProducts, isNew }: { initial: ProductDraft; categories: Category[]; allProducts: { slug: string; title: string }[]; isNew: boolean }) {
  const router = useRouter();
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const ed = useEditor(
    initial,
    (d) => saveProductAction({ ...d, badge: d.badge || undefined, seoTitle: d.seoTitle || undefined, seoDescription: d.seoDescription || undefined }, isNew ? null : d.id),
    (r) => {
      if (isNew && r.id) router.replace(`/admin/products/${r.id}?created=1`);
    },
  );
  const { draft: d, set, errors } = ed;

  const cheapest = d.plans.length ? Math.min(...d.plans.map((p) => p.priceCents || Infinity)) : 0;
  const seoTitle = d.seoTitle || `${d.title || "Product"} — from ${Number.isFinite(cheapest) ? formatUsd(cheapest) : "$0"}`;
  const seoDesc = d.seoDescription || d.tagline || "Your one-line pitch shows here.";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]" key={ed.version}>
      <div className="grid min-w-0 gap-6">
        <ErrorNote message={errors._} />

        <Card title="Basics" description="What the product is called and where it appears.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Text
              label="Product name"
              value={d.title}
              max={80}
              error={errors.title}
              placeholder="e.g. Spotify Premium"
              onChange={(v) => {
                ed.setDraft((x) => ({ ...x, title: v, ...(slugTouched ? {} : { slug: slugify(v) }), ...(isNew && (!x.brand || x.brand === x.title) ? { brand: v } : {}) }));
              }}
            />
            <Text label="Brand shown on artwork" value={d.brand} max={40} error={errors.brand} onChange={(v) => set("brand", v)} hint="Text only — we never use third-party logos." />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Web address" error={errors.slug} hint={!isNew && d.slug !== initial.slug ? `The old address will redirect here automatically.` : "Lowercase words joined by hyphens."}>
              <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-black/30 focus-within:border-lime/70">
                <span className="shrink-0 pl-3.5 text-sm text-fg-3">/product/</span>
                <input
                  value={d.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                  }}
                  aria-invalid={Boolean(errors.slug)}
                  aria-label="Web address"
                  className="w-full bg-transparent py-2.5 pr-3 font-mono text-sm focus:outline-none"
                />
              </div>
            </Field>
            <Select label="Category" value={d.category} onChange={(v) => set("category", v)} options={categories.map((c) => ({ value: c.slug, label: c.name }))} error={errors.category} />
          </div>
          <Text label="Tagline" value={d.tagline} max={200} error={errors.tagline} onChange={(v) => set("tagline", v)} placeholder="Ad-free music, offline listening, on your own account." hint="One line under the name, on cards and in search results." />
          <div className="grid gap-5 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <Text label="Card badge (optional)" value={d.badge ?? ""} max={20} error={errors.badge} onChange={(v) => set("badge", v)} placeholder="e.g. Bestseller, New" />
            <Toggle checked={d.featured} onChange={(v) => set("featured", v)} label="Featured" description="Shown on the homepage" />
            <Toggle checked={d.active} onChange={(v) => set("active", v)} label="Live" description="Visible on the store" />
          </div>
          <div className="mt-5 max-w-xs">
            <NumberInput
              label="Hero product position (optional)"
              hint="1 = shown first everywhere and highlighted. Leave empty for a normal product."
              value={d.heroRank}
              min={1}
              max={9}
              error={errors.heroRank}
              onChange={(v) => set("heroRank", v)}
            />
          </div>
        </Card>

        <Card title="Plans & prices" description="Each duration is priced separately, in US dollars. Longer plans must cost more than shorter ones.">
          <ErrorNote message={errors.plans} />
          <Repeater
            items={d.plans}
            onChange={(v) => set("plans", v)}
            addLabel="Add plan"
            max={12}
            make={() => ({ id: "", label: "", months: undefined, priceCents: 0, inStock: true })}
            render={(pl, update) => (
              <div className="grid gap-2.5 sm:grid-cols-[1.3fr_0.8fr_1fr_auto] sm:items-center">
                <input value={pl.label} onChange={(e) => update({ ...pl, label: e.target.value })} placeholder="Plan name, e.g. 12 months" aria-label="Plan name" className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none" />
                <div className="relative">
                  <input type="number" min={1} max={60} value={pl.months ?? ""} onChange={(e) => update({ ...pl, months: e.target.value ? Number(e.target.value) : undefined })} placeholder="—" aria-label="Months" className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 pr-16 text-sm focus:border-lime/70 focus:outline-none" />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-fg-3">months</span>
                </div>
                <Money compact label="Price" value={pl.priceCents || undefined} onChange={(c) => update({ ...pl, priceCents: c ?? 0 })} />
                <Toggle size="sm" name={`${pl.label || "This plan"} is in stock`} checked={pl.inStock} onChange={(v) => update({ ...pl, inStock: v })} label={pl.inStock ? "In stock" : "Out"} />
                {pl.months && pl.priceCents > 0 && pl.months > 1 && <p className="text-xs text-fg-3 sm:col-span-4">{formatUsd(Math.round(pl.priceCents / pl.months))}/month</p>}
              </div>
            )}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <Money label="Provider's official monthly price (optional)" value={d.officialMonthlyCents} onChange={(c) => set("officialMonthlyCents", c)} error={errors.officialMonthlyCents} />
            <p className="self-end pb-2 text-xs text-fg-3">Used for &ldquo;save X%&rdquo; labels. Check it on the provider&apos;s own site first — leave empty to show no savings claim.</p>
          </div>
        </Card>

        <Card title="Description" description="Paragraphs on the product page. Write for people first — what they get and why it's safe.">
          <ErrorNote message={errors.description} />
          <LinesEditor value={d.description} onChange={(v) => set("description", v)} multiline addLabel="Add paragraph" placeholder="Paragraph…" />
        </Card>

        <Card title="Delivery & availability">
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Delivery method" value={d.delivery.method} onChange={(v) => set("delivery", { ...d.delivery, method: v })} options={methods} hint={deliveryLabels[d.delivery.method].long} />
            <Text label="Delivery time" value={d.delivery.time} onChange={(v) => set("delivery", { ...d.delivery, time: v })} error={errors.delivery} />
          </div>
          <AvailabilityEditor value={d.availability} onChange={(v) => set("availability", v)} error={errors.availability} />
        </Card>

        <Card title="How it works">
          <div className="grid gap-6 lg:grid-cols-2">
            <Field label="What you need" error={errors.requirements}>
              <LinesEditor value={d.requirements} onChange={(v) => set("requirements", v)} addLabel="Add requirement" />
            </Field>
            <Field label="Activation steps" error={errors.steps}>
              <LinesEditor value={d.steps} onChange={(v) => set("steps", v)} addLabel="Add step" />
            </Field>
          </div>
          <Field label="Good to know" error={errors.goodToKnow}>
            <LinesEditor value={d.goodToKnow} onChange={(v) => set("goodToKnow", v)} addLabel="Add note" />
          </Field>
          <Area label="Warranty" value={d.warranty} onChange={(v) => set("warranty", v)} rows={3} max={800} error={errors.warranty} />
        </Card>

        <Card title="Product FAQs" description="Shown on the product page and sent to Google as FAQ structured data.">
          <ErrorNote message={errors.faqs} />
          <FaqEditor value={d.faqs} onChange={(v) => set("faqs", v)} />
        </Card>

        <Card title="Related products" description="Suggested under “You might also like”.">
          <div className="flex flex-wrap gap-2">
            {allProducts
              .filter((p) => p.slug !== d.slug)
              .map((p) => {
                const on = d.related.includes(p.slug);
                return (
                  <button key={p.slug} type="button" aria-pressed={on} onClick={() => set("related", on ? d.related.filter((s) => s !== p.slug) : [...d.related, p.slug].slice(0, 8))} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition ${on ? "bg-lime/15 text-lime ring-lime/40" : "bg-white/[0.04] text-fg-3 ring-white/10 hover:text-fg"}`}>
                    {on ? "✓ " : ""}
                    {p.title}
                  </button>
                );
              })}
          </div>
        </Card>

        <Card title="Search engine listing" description="Leave empty to use the automatic title and description, which already include price and plan lengths.">
          <Text label="SEO title" value={d.seoTitle ?? ""} max={60} onChange={(v) => set("seoTitle", v)} error={errors.seoTitle} placeholder={seoTitle} />
          <Area label="SEO description" value={d.seoDescription ?? ""} max={160} rows={2} onChange={(v) => set("seoDescription", v)} error={errors.seoDescription} placeholder={seoDesc} />
        </Card>

        <SaveBar dirty={ed.dirty || isNew} pending={ed.pending} result={ed.result} onSave={ed.submit} onReset={isNew ? undefined : ed.reset} />
      </div>

      <aside className="grid content-start gap-5 xl:sticky xl:top-8 xl:self-start">
        <Card title="Look" description="Poster colours for cards and share images.">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/30 p-3">
            <ProductArt product={{ art: d.art, brand: d.brand || "Brand" }} label={d.badge || undefined} />
            <p className="mt-3 truncate text-sm font-bold">{d.title || "Product name"}</p>
            <p className="text-xs text-fg-3">{Number.isFinite(cheapest) && cheapest ? `From ${formatUsd(cheapest)}` : "Add a price"}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
            <ColorInput label="From" value={d.art.from} onChange={(v) => set("art", { ...d.art, from: v })} />
            <ColorInput label="To" value={d.art.to} onChange={(v) => set("art", { ...d.art, to: v })} />
            <ColorInput label="Text" value={d.art.ink} onChange={(v) => set("art", { ...d.art, ink: v })} />
          </div>
          {errors.art && <p className="text-xs text-bad">{errors.art}</p>}
        </Card>
        <div className="rounded-2xl border border-white/[0.07] bg-white p-4 text-left">
          <p className="text-[11px] text-[#4d5156]">yourstore.com › product › {d.slug || "…"}</p>
          <p className="mt-1 line-clamp-2 text-[17px] leading-snug text-[#1a0dab]">{seoTitle}</p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-[#4d5156]">{seoDesc}</p>
          <p className="mt-2 font-mono text-[9px] tracking-wider text-[#70757a] uppercase">Google preview</p>
        </div>
        {!isNew && (
          <Link href={`/product/${initial.slug}`} target="_blank" className="btn btn-ghost w-full">
            View on store ↗
          </Link>
        )}
      </aside>
    </div>
  );
}

function AvailabilityEditor({ value, onChange, error }: { value: Availability; onChange: (v: Availability) => void; error?: string }) {
  const countries = value.kind === "worldwide" ? [] : value.countries;
  const [filter, setFilter] = useState("");
  return (
    <div className="grid gap-3" data-error={error ? true : undefined}>
      <Select
        label="Where it works"
        value={value.kind}
        onChange={(k) => onChange(k === "worldwide" ? { kind: "worldwide" } : { kind: k, countries })}
        options={[
          { value: "worldwide", label: "Worldwide" },
          { value: "except", label: "Everywhere except…" },
          { value: "only", label: "Only in…" },
        ]}
        error={error}
      />
      {value.kind !== "worldwide" && (
        <div className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter countries…" aria-label="Filter countries" className="mb-2.5 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm focus:outline-none" />
          <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
            {COUNTRIES.filter((c) => !filter || countryName(c).toLowerCase().includes(filter.toLowerCase()) || c.toLowerCase() === filter.toLowerCase()).map((c) => {
              const on = countries.includes(c);
              return (
                <button key={c} type="button" aria-pressed={on} onClick={() => onChange({ kind: value.kind, countries: on ? countries.filter((x) => x !== c) : [...countries, c] })} className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition ${on ? (value.kind === "except" ? "bg-bad/15 text-bad ring-bad/30" : "bg-good/15 text-good ring-good/30") : "bg-white/[0.04] text-fg-3 ring-white/10 hover:text-fg"}`}>
                  {countryName(c)}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-fg-3">{countries.length} selected</p>
        </div>
      )}
    </div>
  );
}

