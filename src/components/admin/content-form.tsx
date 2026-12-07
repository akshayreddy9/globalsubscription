"use client";

import { saveContentAction } from "@/lib/admin/actions";
import type { StoreContent } from "@/lib/db/repo";
import { Card, ErrorNote, FaqEditor, Repeater, SaveBar, useEditor } from "./kit";

const inputCls = "w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none";
const ICONS = ["key", "lock", "refresh", "shield"] as const;

export function ContentForm({ initial }: { initial: StoreContent }) {
  const ed = useEditor(initial, saveContentAction);
  const { draft: c, set, errors } = ed;
  return (
    <div className="grid gap-6" key={ed.version}>
      <ErrorNote message={errors._} />
      <Card title="“Is this safe?” points" description="The trust section on the homepage and help page. Only promise what you actually do.">
        <ErrorNote message={errors.safetyPoints} />
        <Repeater
          items={c.safetyPoints}
          onChange={(v) => set("safetyPoints", v)}
          addLabel="Add point"
          max={8}
          make={() => ({ icon: "shield" as const, title: "", body: "" })}
          render={(p, update) => (
            <div className="grid gap-2 sm:grid-cols-[130px_1fr]">
              <select value={p.icon} onChange={(e) => update({ ...p, icon: e.target.value as (typeof ICONS)[number] })} aria-label="Icon" className={inputCls}>
                {ICONS.map((i) => (
                  <option key={i} value={i}>
                    {i[0].toUpperCase() + i.slice(1)}
                  </option>
                ))}
              </select>
              <input value={p.title} onChange={(e) => update({ ...p, title: e.target.value })} placeholder="Title" aria-label="Title" className={`${inputCls} font-semibold`} />
              <textarea rows={2} value={p.body} onChange={(e) => update({ ...p, body: e.target.value })} placeholder="Explanation" aria-label="Explanation" className={`${inputCls} resize-y sm:col-span-2`} />
            </div>
          )}
        />
      </Card>
      <Card title="Homepage FAQs" description="Also used on the help page and sent to Google as FAQ structured data.">
        <ErrorNote message={errors.homeFaqs} />
        <FaqEditor value={c.homeFaqs} onChange={(v) => set("homeFaqs", v)} />
      </Card>
      <SaveBar dirty={ed.dirty} pending={ed.pending} result={ed.result} onSave={ed.submit} onReset={ed.reset} />
    </div>
  );
}
