"use client";

import { useEffect, useId, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/lib/admin/actions";

/* Small, consistent building blocks for every admin form. */

export function Card({ title, description, children, aside }: { title: string; description?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.035] to-white/[0.01] p-5 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-sans text-base font-extrabold tracking-normal text-fg">{title}</h2>
          {description && <p className="mt-1 max-w-2xl text-sm text-fg-3">{description}</p>}
        </div>
        {aside}
      </div>
      <div className="grid gap-5">{children}</div>
    </section>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-fg-2">
        {label}
      </label>
      {children}
      {error ? <p className="text-xs font-medium text-bad">{error}</p> : hint ? <p className="text-xs text-fg-3">{hint}</p> : null}
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-3/70 transition focus:border-lime/70 focus:bg-black/40 focus:outline-none focus:ring-4 focus:ring-lime/10";

export function Text({ label, hint, error, value, onChange, placeholder, max, type = "text", mono }: { label: string; hint?: string; error?: string; value: string; onChange: (v: string) => void; placeholder?: string; max?: number; type?: string; mono?: boolean }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div className="relative">
        <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputCls} ${mono ? "font-mono" : ""} ${max ? "pr-14" : ""}`} aria-invalid={Boolean(error)} />
        {max && <Counter n={value.length} max={max} />}
      </div>
    </Field>
  );
}

export function Area({ label, hint, error, value, onChange, placeholder, rows = 4, max }: { label: string; hint?: string; error?: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number; max?: number }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div className="relative">
        <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputCls} resize-y leading-relaxed`} aria-invalid={Boolean(error)} />
        {max && <Counter n={value.length} max={max} bottom />}
      </div>
    </Field>
  );
}

function Counter({ n, max, bottom }: { n: number; max: number; bottom?: boolean }) {
  return <span className={`pointer-events-none absolute right-3 font-mono text-[10px] ${bottom ? "bottom-2.5" : "top-1/2 -translate-y-1/2"} ${n > max ? "text-bad" : "text-fg-3"}`}>{n}/{max}</span>;
}

export function NumberInput({ label, hint, error, value, onChange, min, max, step = 1, suffix }: { label: string; hint?: string; error?: string; value: number | undefined; onChange: (v: number | undefined) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div className="relative">
        <input id={id} type="number" inputMode="decimal" value={value ?? ""} min={min} max={max} step={step} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} className={`${inputCls} ${suffix ? "pr-16" : ""}`} />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs text-fg-3">{suffix}</span>}
      </div>
    </Field>
  );
}

/** Dollar amount edited as text, stored as integer cents. Remount (key) to load a new value. */
export function Money({ label, value, onChange, error, compact }: { label: string; value: number | undefined; onChange: (cents: number | undefined) => void; error?: string; compact?: boolean }) {
  const [text, setText] = useState(value === undefined ? "" : (value / 100).toFixed(2));
  const input = (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-fg-3">$</span>
      <input
        aria-label={compact ? label : undefined}
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9.]/g, "");
          setText(t);
          const n = Number(t);
          onChange(t === "" || Number.isNaN(n) ? undefined : Math.round(n * 100));
        }}
        onBlur={() => value !== undefined && setText((value / 100).toFixed(2))}
        className={`${inputCls} pl-7 tabular-nums`}
        placeholder="0.00"
      />
    </div>
  );
  return compact ? input : <Field label={label} error={error}>{input}</Field>;
}

export function Select<T extends string>({ label, hint, value, onChange, options, error }: { label: string; hint?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; error?: string }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={`${inputCls} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22%237a8197%22><path d=%22M5.5 7.5 10 12l4.5-4.5%22 stroke=%22%237a8197%22 stroke-width=%221.5%22 fill=%22none%22/></svg>')] bg-[length:18px] bg-[right_0.75rem_center] bg-no-repeat pr-10`}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Toggle({ checked, onChange, label, name, description, size = "md" }: { checked: boolean; onChange: (v: boolean) => void; description?: string; size?: "sm" | "md" } & ({ label: string; name?: string } | { label?: undefined; /** What a screen reader says when there is no visible label. */ name: string })) {
  const sm = size === "sm";
  return (
    <label className="group flex cursor-pointer items-start gap-3 select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={name ?? label}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 rounded-full transition-colors duration-200 ${sm ? "mt-0 h-5 w-9" : "mt-0.5 h-6 w-11"} ${checked ? "bg-lime shadow-[0_0_16px_-2px] shadow-lime/50" : "bg-white/12 group-hover:bg-white/18"}`}
      >
        <span className={`absolute top-0.5 left-0.5 rounded-full bg-white shadow transition-transform duration-200 ${sm ? "size-4" : "size-5"} ${checked ? (sm ? "translate-x-4 bg-lime-ink" : "translate-x-5 bg-lime-ink") : ""}`} />
      </button>
      {(label || description) && (
        <span className="grid gap-0.5">
          {label && <span className="text-sm font-semibold text-fg">{label}</span>}
          {description && <span className="text-xs text-fg-3">{description}</span>}
        </span>
      )}
    </label>
  );
}

export function ColorInput({ label, value, onChange, error }: { label: string; value: string; onChange: (v: string) => void; error?: string }) {
  const id = useId();
  return (
    <Field label={label} error={error} htmlFor={id}>
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-1.5 pr-3 focus-within:border-lime/70">
        <input type="color" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="size-8 cursor-pointer rounded-lg border-0 bg-transparent p-0 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0" />
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-transparent font-mono text-sm uppercase text-fg focus:outline-none" />
      </div>
    </Field>
  );
}

/** A reorderable list of rows, used for plans, paragraphs, steps, FAQs... */
export function Repeater<T>({ items, onChange, render, make, addLabel, max = 30, empty }: { items: T[]; onChange: (items: T[]) => void; render: (item: T, update: (v: T) => void, index: number) => ReactNode; make: () => T; addLabel: string; max?: number; empty?: string }) {
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="grid gap-2.5">
      {items.length === 0 && empty && <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center text-sm text-fg-3">{empty}</p>}
      {items.map((item, i) => (
        <div key={i} className="group/row flex items-start gap-2 rounded-xl border border-white/[0.06] bg-black/20 p-2.5 transition hover:border-white/12">
          <div className="flex shrink-0 flex-col gap-0.5 pt-1">
            <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0} d="m6 14 6-6 6 6" />
            <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1} d="m6 10 6 6 6-6" />
          </div>
          <div className="min-w-0 flex-1">{render(item, (v) => onChange(items.map((x, k) => (k === i ? v : x))), i)}</div>
          <IconBtn label="Remove" onClick={() => onChange(items.filter((_, k) => k !== i))} d="m6 6 12 12M18 6 6 18" danger />
        </div>
      ))}
      {items.length < max && (
        <button type="button" onClick={() => onChange([...items, make()])} className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/12 py-2.5 text-sm font-semibold text-fg-2 transition hover:border-lime/50 hover:bg-lime/[0.04] hover:text-lime">
          <span className="text-lg leading-none">+</span> {addLabel}
        </button>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, d, danger }: { label: string; onClick: () => void; disabled?: boolean; d: string; danger?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={`grid size-7 place-items-center rounded-lg text-fg-3 transition disabled:opacity-25 ${danger ? "hover:bg-bad/15 hover:text-bad" : "hover:bg-white/10 hover:text-fg"}`}>
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={d} />
      </svg>
    </button>
  );
}

export function LinesEditor({ value, onChange, placeholder, addLabel = "Add line", multiline }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; addLabel?: string; multiline?: boolean }) {
  return (
    <Repeater
      items={value}
      onChange={onChange}
      make={() => ""}
      addLabel={addLabel}
      render={(line, update) =>
        multiline ? (
          <textarea rows={3} value={line} onChange={(e) => update(e.target.value)} placeholder={placeholder} className={`${inputCls} resize-y`} />
        ) : (
          <input value={line} onChange={(e) => update(e.target.value)} placeholder={placeholder} className={inputCls} />
        )
      }
    />
  );
}

export function FaqEditor({ value, onChange }: { value: { q: string; a: string }[]; onChange: (v: { q: string; a: string }[]) => void }) {
  return (
    <Repeater
      items={value}
      onChange={onChange}
      make={() => ({ q: "", a: "" })}
      addLabel="Add question"
      max={20}
      empty="No questions yet. FAQs help buyers decide and can show as rich results on Google."
      render={(f, update) => (
        <div className="grid gap-2">
          <input value={f.q} onChange={(e) => update({ ...f, q: e.target.value })} placeholder="Question" className={`${inputCls} font-semibold`} />
          <textarea rows={2} value={f.a} onChange={(e) => update({ ...f, a: e.target.value })} placeholder="Answer" className={`${inputCls} resize-y`} />
        </div>
      )}
    />
  );
}

/** Sticky save bar with live status, shared by every editor. */
export function SaveBar({ dirty, pending, result, onSave, onReset, extra }: { dirty: boolean; pending: boolean; result: ActionResult | null; onSave: () => void; onReset?: () => void; extra?: ReactNode }) {
  const errorCount = result && !result.ok ? Object.keys(result.errors).length : 0;
  return (
    <div className="sticky bottom-3 z-20 mt-6">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#0d0f15]/90 px-4 py-3 shadow-2xl shadow-black/50 backdrop-blur-xl">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 text-sm">
          <span className={`size-2 shrink-0 rounded-full ${pending ? "animate-pulse bg-sky" : errorCount ? "bg-bad" : dirty ? "bg-coral" : "bg-good"}`} />
          <span className="truncate text-fg-2">
            {pending ? "Saving…" : errorCount ? `Fix ${errorCount} issue${errorCount === 1 ? "" : "s"} highlighted below${result && !result.ok && result.errors._ ? `: ${result.errors._}` : ""}` : dirty ? "Unsaved changes" : result?.ok && result.message ? result.message : "All changes saved"}
          </span>
        </div>
        {extra}
        {onReset && dirty && !pending && (
          <button type="button" onClick={onReset} className="rounded-full px-4 py-2 text-sm font-semibold text-fg-3 hover:text-fg">
            Discard
          </button>
        )}
        <button type="button" onClick={onSave} disabled={pending || !dirty} className="btn btn-primary px-6">
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}

/** Warns before leaving a page with unsaved edits. */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
}

export function Badge({ tone = "neutral", children }: { tone?: "good" | "bad" | "warn" | "neutral" | "lime"; children: ReactNode }) {
  const tones = {
    good: "bg-good/12 text-good ring-good/20",
    bad: "bg-bad/12 text-bad ring-bad/20",
    warn: "bg-coral/12 text-coral ring-coral/20",
    neutral: "bg-white/[0.06] text-fg-2 ring-white/10",
    lime: "bg-lime/12 text-lime ring-lime/25",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${tones[tone]}`}>{children}</span>;
}

export function PageTitle({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-fg-3">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Draft state for an editor: tracks unsaved changes, runs the save action in a transition and
 * keeps the last result for the save bar. `version` changes on discard so inputs remount.
 */
export function useEditor<T>(initial: T, save: (draft: T) => Promise<ActionResult>, onSaved?: (r: ActionResult & { ok: true }) => void) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [version, setVersion] = useState(0);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useLeaveGuard(dirty);

  const set = <K extends keyof T>(key: K, value: T[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const submit = () =>
    startTransition(async () => {
      const r = await save(draft);
      setResult(r);
      if (r.ok) {
        setSaved(draft);
        onSaved?.(r);
      } else {
        // Bring the first problem into view.
        requestAnimationFrame(() => document.querySelector("[aria-invalid=true], [data-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      }
    });
  const reset = () => {
    setDraft(saved);
    setResult(null);
    setVersion((v) => v + 1);
  };
  const errors = result && !result.ok ? result.errors : {};
  return { draft, setDraft, set, dirty, pending, result, submit, reset, errors, version };
}

/** Inline error marker for errors that don't belong to a single input. */
export function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p data-error className="rounded-xl border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-sm font-medium text-bad">
      {message}
    </p>
  );
}
