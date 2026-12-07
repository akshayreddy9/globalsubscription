"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deletePolicyAction, savePolicyAction } from "@/lib/admin/actions";
import { slugify } from "@/lib/catalog/schema";
import type { Policy } from "@/lib/content";
import { Card, ErrorNote, Field, Repeater, SaveBar, Text, Toggle, useEditor } from "./kit";

type Draft = Omit<Policy, "updated" | "sections"> & { sections: { heading: string; body: string }[] };
const inputCls = "w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none";

export function PolicyForm({ initial, isNew }: { initial: Policy; isNew: boolean }) {
  const router = useRouter();
  const [slugTouched, setSlugTouched] = useState(!isNew);
  // Section paragraphs are edited as one text box, separated by blank lines.
  const start: Draft = { slug: initial.slug, title: initial.title, summary: initial.summary, reviewed: initial.reviewed, sections: initial.sections.map((s) => ({ heading: s.heading, body: s.body.join("\n\n") })) };
  const ed = useEditor(
    start,
    (d) => savePolicyAction({ ...d, sections: d.sections.map((s) => ({ heading: s.heading, body: s.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) })) }, isNew ? null : initial.slug),
    (r) => {
      if (r.id && (isNew || r.id !== initial.slug)) router.replace(`/admin/policies/${r.id}`);
    },
  );
  const { draft: d, set, errors } = ed;

  return (
    <div className="grid gap-6" key={ed.version}>
      <ErrorNote message={errors._} />
      <Card title="Policy">
        <div className="grid gap-5 sm:grid-cols-2">
          <Text label="Title" value={d.title} max={80} error={errors.title} onChange={(v) => ed.setDraft((x) => ({ ...x, title: v, ...(slugTouched ? {} : { slug: slugify(v) }) }))} />
          <Field label="Web address" error={errors.slug}>
            <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-black/30 focus-within:border-lime/70">
              <span className="pl-3.5 text-sm text-fg-3">/policies/</span>
              <input aria-label="Web address" value={d.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")); }} className="w-full bg-transparent py-2.5 pr-3 font-mono text-sm focus:outline-none" />
            </div>
          </Field>
        </div>
        <Text label="One-line summary" value={d.summary} max={200} error={errors.summary} onChange={(v) => set("summary", v)} />
        <div className={`rounded-xl border p-4 ${d.reviewed ? "border-good/25 bg-good/[0.06]" : "border-coral/25 bg-coral/[0.06]"}`}>
          <Toggle checked={d.reviewed} onChange={(v) => set("reviewed", v)} label="Reviewed by a professional" description="Until this is on, the page shows a draft notice and is hidden from search engines." />
        </div>
      </Card>
      <Card title="Sections" description="Leave a blank line between paragraphs.">
        <ErrorNote message={errors.sections} />
        <Repeater
          items={d.sections}
          onChange={(v) => set("sections", v)}
          addLabel="Add section"
          make={() => ({ heading: "", body: "" })}
          render={(s, update) => (
            <div className="grid gap-2">
              <input value={s.heading} onChange={(e) => update({ ...s, heading: e.target.value })} placeholder="Heading" aria-label="Heading" className={`${inputCls} font-semibold`} />
              <textarea rows={5} value={s.body} onChange={(e) => update({ ...s, body: e.target.value })} placeholder="Text" aria-label="Text" className={`${inputCls} resize-y leading-relaxed`} />
            </div>
          )}
        />
      </Card>
      <SaveBar
        dirty={ed.dirty || isNew}
        pending={ed.pending}
        result={ed.result}
        onSave={ed.submit}
        onReset={isNew ? undefined : ed.reset}
        extra={
          !isNew && (
            <button
              type="button"
              onClick={async () => {
                if (!confirm(`Delete "${initial.title}"? Its page will return 404.`)) return;
                const r = await deletePolicyAction(initial.slug);
                if (r.ok) router.push("/admin/policies");
              }}
              className="rounded-full px-4 py-2 text-sm font-semibold text-fg-3 hover:text-bad"
            >
              Delete
            </button>
          )
        }
      />
    </div>
  );
}
