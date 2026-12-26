"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteCategoryAction, saveCategoryAction } from "@/lib/admin/actions";
import { slugify } from "@/lib/catalog/schema";
import type { Category } from "@/lib/catalog/types";
import { Area, Card, ColorInput, ErrorNote, FaqEditor, Field, SaveBar, Text, useEditor } from "./kit";

export function CategoryForm({ initial, isNew, productCount }: { initial: Category; isNew: boolean; productCount: number }) {
  const router = useRouter();
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [deleteError, setDeleteError] = useState<string>();
  const ed = useEditor(initial, (c) => saveCategoryAction(c, isNew ? null : initial.slug), (r) => {
    if (r.id && (isNew || r.id !== initial.slug)) router.replace(`/admin/categories/${r.id}`);
  });
  const { draft: c, set, errors } = ed;

  return (
    <div className="grid gap-6" key={ed.version}>
      <ErrorNote message={errors._ ?? deleteError} />
      <Card title="Category">
        <div className="grid gap-5 sm:grid-cols-2">
          <Text label="Name" value={c.name} max={40} error={errors.name} onChange={(v) => ed.setDraft((x) => ({ ...x, name: v, ...(slugTouched ? {} : { slug: slugify(v) }) }))} />
          <Field label="Web address" error={errors.slug} hint={!isNew && c.slug !== initial.slug ? "Products move with it, and the old address will redirect here automatically." : undefined}>
            <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-black/30 focus-within:border-lime/70">
              <span className="pl-3.5 text-sm text-fg-3">/category/</span>
              <input aria-label="Web address" value={c.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")); }} className="w-full bg-transparent py-2.5 pr-3 font-mono text-sm focus:outline-none" aria-invalid={Boolean(errors.slug)} />
            </div>
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
          <Text label="Short blurb" value={c.blurb} max={60} error={errors.blurb} onChange={(v) => set("blurb", v)} hint="Shown on category tiles." />
          <ColorInput label="Accent colour" value={c.hue} onChange={(v) => set("hue", v)} error={errors.hue} />
        </div>
        <Area label="Intro" value={c.intro} max={1200} rows={4} error={errors.intro} onChange={(v) => set("intro", v)} hint="Unique text at the top of the category page — it helps it rank." />
      </Card>
      <Card title="Search engine listing">
        <Text label="SEO title" value={c.seoTitle} max={60} error={errors.seoTitle} onChange={(v) => set("seoTitle", v)} />
        <Area label="SEO description" value={c.seoDescription} max={160} rows={2} error={errors.seoDescription} onChange={(v) => set("seoDescription", v)} />
      </Card>
      <Card title="Category FAQs">
        <FaqEditor value={c.faqs} onChange={(v) => set("faqs", v)} />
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
                if (productCount > 0) return setDeleteError(`Move or delete its ${productCount} product(s) first.`);
                if (!confirm(`Delete the "${initial.name}" category?`)) return;
                const r = await deleteCategoryAction(initial.slug);
                if (r.ok) router.push("/admin/categories");
                else setDeleteError(r.errors._);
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
