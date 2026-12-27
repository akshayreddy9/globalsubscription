"use client";

import { useSyncExternalStore } from "react";
import { saveSettingsAction } from "@/lib/admin/actions";
import type { LiveRates } from "@/lib/rates";
import type { SiteSettings } from "@/lib/settings/schema";
import { usernameFrom } from "@/lib/contact";
import { Area, Card, ErrorNote, Field, NumberInput, Repeater, SaveBar, Text, Toggle, useEditor } from "./kit";

const SECTIONS = [
  ["identity", "Identity"],
  ["contact", "Contact"],
  ["hours", "Team hours"],
  ["home", "Homepage"],
  ["promo", "Announcement"],
  ["links", "Links & reviews"],
  ["payments", "Payments"],
  ["currency", "Currency rates"],
] as const;

const noop = () => () => {};
const NO_ZONES: string[] = [];
let zones: string[] | null = null;
const browserZones = () => (zones ??= typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : NO_ZONES);
const serverZones = () => NO_ZONES;

const inputCls = "w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none";

export function SettingsForm({ initial, live }: { initial: SiteSettings; live: LiveRates }) {
  const ed = useEditor(initial, saveSettingsAction);
  const { draft: s, set, errors } = ed;
  const e = (k: string) => errors[k];
  const { auto } = s.currency;
  // Browser-only list (the server and browser may know different zones), so it never causes a hydration mismatch.
  const timeZones = useSyncExternalStore(noop, browserZones, serverZones);

  return (
    <div className="grid gap-6 lg:grid-cols-[180px_minmax(0,1fr)]" key={ed.version}>
      <nav aria-label="Settings sections" className="hidden lg:block">
        <ul className="sticky top-8 grid gap-0.5 text-sm">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="block rounded-lg px-3 py-2 font-semibold text-fg-3 transition hover:bg-white/[0.04] hover:text-fg">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid min-w-0 gap-6 [&>section]:scroll-mt-24">
        <ErrorNote message={errors._} />

        <div id="identity" className="scroll-mt-24">
          <Card title="Identity" description="Your store's name and the business details shown in the footer and on the About page.">
            <div className="grid gap-5 sm:grid-cols-2">
              <Text label="Store name" value={s.name} max={40} error={e("name")} onChange={(v) => set("name", v)} />
              <Text label="Tagline" value={s.tagline} max={160} error={e("tagline")} onChange={(v) => set("tagline", v)} hint="Default description for search engines." />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Text label="Legal business name" value={s.legalEntity} max={120} error={e("legalEntity")} onChange={(v) => set("legalEntity", v)} />
              <Text label="Registration / GST / licence number" value={s.registration} max={120} error={e("registration")} onChange={(v) => set("registration", v)} placeholder="Shown in the footer when set" />
            </div>
            <Text label="Business address" value={s.address} max={200} error={e("address")} onChange={(v) => set("address", v)} placeholder="Optional" />
            <Area label="About us" value={s.about} max={4000} rows={7} error={e("about")} onChange={(v) => set("about", v)} hint="Shown on /about. Leave a blank line between paragraphs." />
            <div className="rounded-xl border border-coral/25 bg-coral/[0.06] p-4">
              <Toggle checked={s.previewMode} onChange={(v) => set("previewMode", v)} label="Preview mode" description="Shows a banner saying the catalog and prices are samples. Turn off when you're ready to sell." />
            </div>
          </Card>
        </div>

        <div id="contact" className="scroll-mt-24">
          <Card title="Contact channels" description="These become the support buttons across the store. Leave WhatsApp, Telegram or Instagram empty to hide that button everywhere.">
            <Text label="Support email" type="email" value={s.contact.email} error={e("contact.email")} onChange={(v) => set("contact", { ...s.contact, email: v })} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Text label="WhatsApp number" mono value={s.contact.whatsapp} error={e("contact.whatsapp")} onChange={(v) => set("contact", { ...s.contact, whatsapp: v.replace(/\D/g, "") })} placeholder="919876543210" hint="Country code + number, digits only." />
              <Text label="Telegram username" mono value={s.contact.telegram} error={e("contact.telegram")} onChange={(v) => set("contact", { ...s.contact, telegram: usernameFrom(v) })} placeholder="yourstore" hint="Without the @." />
              <Text label="Instagram username" mono value={s.contact.instagram} error={e("contact.instagram")} onChange={(v) => set("contact", { ...s.contact, instagram: usernameFrom(v) })} placeholder="yourstore" hint="Without the @. Pasting your profile link works too." />
            </div>
          </Card>
        </div>

        <div id="hours" className="scroll-mt-24">
          <Card title="Team hours" description="Shown to every visitor converted into their own time zone, with a live open/closed status.">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Your time zone" error={e("supportHours.timeZone")}>
                <input list="tz-list" value={s.supportHours.timeZone} onChange={(ev) => set("supportHours", { ...s.supportHours, timeZone: ev.target.value })} className={inputCls} />
                <datalist id="tz-list">
                  {timeZones.map((tz) => (
                    <option key={tz} value={tz} />
                  ))}
                </datalist>
              </Field>
              <Field label="Opens" error={e("supportHours.open")}>
                <input type="time" value={s.supportHours.open} onChange={(ev) => set("supportHours", { ...s.supportHours, open: ev.target.value })} className={inputCls} />
              </Field>
              <Field label="Closes" error={e("supportHours.close")}>
                <input type="time" value={s.supportHours.close} onChange={(ev) => set("supportHours", { ...s.supportHours, close: ev.target.value })} className={inputCls} />
              </Field>
            </div>
            <NumberInput label="Typical first reply" suffix="minutes" min={1} max={1440} value={s.replyMinutes} error={e("replyMinutes")} onChange={(v) => set("replyMinutes", v ?? 15)} hint="Shown next to chat buttons. Keep it honest." />
          </Card>
        </div>

        <div id="home" className="scroll-mt-24">
          <Card title="Homepage" description="The big headline at the top of the homepage and how the homepage appears on Google.">
            <Text label="Small line above the headline" value={s.home.heroEyebrow} max={80} error={e("home.heroEyebrow")} onChange={(v) => set("home", { ...s.home, heroEyebrow: v })} />
            <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
              <Text label="Headline" value={s.home.heroTitle} max={120} error={e("home.heroTitle")} onChange={(v) => set("home", { ...s.home, heroTitle: v })} />
              <Text label="Highlighted word(s)" value={s.home.heroHighlight} max={60} error={e("home.heroHighlight")} onChange={(v) => set("home", { ...s.home, heroHighlight: v })} hint="Shown in lime after the headline." />
            </div>
            <Area label="Sub-headline" value={s.home.heroSubtitle} max={300} rows={3} error={e("home.heroSubtitle")} onChange={(v) => set("home", { ...s.home, heroSubtitle: v })} />
            <div className="rounded-2xl border border-white/[0.06] bg-black/30 p-5">
              <p className="font-mono text-[10px] tracking-[0.18em] text-lime uppercase">{s.home.heroEyebrow || "Eyebrow"}</p>
              <p className="mt-2 font-display text-2xl leading-tight font-semibold">
                {s.home.heroTitle} <span className="text-lime">{s.home.heroHighlight}</span>
              </p>
              <p className="mt-2 text-sm text-fg-2">{s.home.heroSubtitle}</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Text label="Homepage SEO title" value={s.home.seoTitle} max={60} error={e("home.seoTitle")} onChange={(v) => set("home", { ...s.home, seoTitle: v })} hint={`Shown as “${s.home.seoTitle} | ${s.name}”.`} />
              <Area label="Homepage SEO description" value={s.home.seoDescription} max={160} rows={2} error={e("home.seoDescription")} onChange={(v) => set("home", { ...s.home, seoDescription: v })} />
            </div>
          </Card>
        </div>

        <div id="promo" className="scroll-mt-24">
          <Card title="Announcement bar" description="A thin strip at the very top of every page — for a sale, a new product or holiday hours.">
            <Toggle checked={s.announcement.enabled} onChange={(v) => set("announcement", { ...s.announcement, enabled: v })} label="Show announcement" />
            <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
              <Text label="Message" value={s.announcement.text} max={140} error={e("announcement.text")} onChange={(v) => set("announcement", { ...s.announcement, text: v })} placeholder="New: Google AI Pro now in stock" />
              <Text label="Link (optional)" value={s.announcement.href} max={200} error={e("announcement.href")} onChange={(v) => set("announcement", { ...s.announcement, href: v })} placeholder="/product/google-ai-pro" />
            </div>
            {s.announcement.enabled && s.announcement.text && <div className="rounded-xl bg-lime px-4 py-2 text-center text-[13px] font-semibold text-lime-ink">{s.announcement.text}</div>}
          </Card>
        </div>

        <div id="links" className="scroll-mt-24">
          <Card title="Links & reviews">
            <Text label="Public review profile" value={s.reviewsUrl} error={e("reviewsUrl")} onChange={(v) => set("reviewsUrl", v)} placeholder="https://www.trustpilot.com/review/yourstore.com" hint="Linked from the reviews page. Only link a real, independent profile." />
            <Field label="Social profiles" error={e("socials")}>
              <Repeater
                items={s.socials}
                onChange={(v) => set("socials", v)}
                addLabel="Add profile"
                max={10}
                make={() => ({ label: "", url: "" })}
                empty="No profiles yet. They appear in the footer and tell Google which accounts are yours."
                render={(so, update) => (
                  <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
                    <input value={so.label} onChange={(ev) => update({ ...so, label: ev.target.value })} placeholder="Instagram" aria-label="Network" className={inputCls} />
                    <input value={so.url} onChange={(ev) => update({ ...so, url: ev.target.value })} placeholder="https://instagram.com/yourstore" aria-label="URL" className={inputCls} />
                  </div>
                )}
              />
            </Field>
          </Card>
        </div>

        <div id="payments" className="scroll-mt-24">
          <Card title="Payments & orders">
            <Field label="Payment methods you accept" hint="Shown as a strip in the footer and cart." error={e("paymentMethods")}>
              <Repeater
                items={s.paymentMethods}
                onChange={(v) => set("paymentMethods", v)}
                addLabel="Add method"
                max={12}
                make={() => ""}
                render={(m, update) => <input value={m} onChange={(ev) => update(ev.target.value)} placeholder="e.g. UPI" aria-label="Payment method" className={inputCls} />}
              />
            </Field>
            <Text label="Order number prefix" mono value={s.orderPrefix} max={5} error={e("orderPrefix")} onChange={(v) => set("orderPrefix", v.toUpperCase().replace(/[^A-Z]/g, ""))} hint={`Orders are numbered like ${s.orderPrefix || "SS"}-7Q4K2.`} />
          </Card>
        </div>

        <div id="currency" className="scroll-mt-24">
          <Card title="Currency rates" description="Prices are charged in USD. Visitors who pick another currency see an estimate using these rates (units per 1 USD).">
            <Toggle
              checked={auto}
              // Switching to your own rates starts from today's, not from old saved ones.
              onChange={(on) => set("currency", on ? { ...s.currency, auto: true } : { auto: false, ratesAsOf: live.asOf, rates: { ...live.rates } })}
              label="Update automatically"
              description="Follows the real exchange rates every day. Turn off to type your own."
            />
            {auto ? (
              <p className="text-sm text-fg-2">Rates for {live.asOf}.</p>
            ) : (
              <Text label="Rates checked on" type="date" value={s.currency.ratesAsOf} error={e("currency.ratesAsOf")} onChange={(v) => set("currency", { ...s.currency, ratesAsOf: v })} />
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Object.entries(auto ? live.rates : s.currency.rates).map(([code, rate]) => (
                <label key={code} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 py-1 pr-1 pl-3.5 focus-within:border-lime/70">
                  <span className="w-10 font-mono text-xs font-bold text-fg-2">{code}</span>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    disabled={auto || code === "USD"}
                    value={rate}
                    onChange={(ev) => set("currency", { ...s.currency, rates: { ...s.currency.rates, [code]: Number(ev.target.value) } })}
                    className="w-full min-w-0 rounded-lg bg-transparent px-2 py-2 text-right font-mono text-sm tabular-nums focus:outline-none disabled:text-fg-3"
                    aria-label={`${code} per USD`}
                  />
                </label>
              ))}
            </div>
            {e("currency.rates") && <p className="text-xs text-bad">{e("currency.rates")}</p>}
          </Card>
        </div>

        <SaveBar dirty={ed.dirty} pending={ed.pending} result={ed.result} onSave={ed.submit} onReset={ed.reset} />
      </div>
    </div>
  );
}
