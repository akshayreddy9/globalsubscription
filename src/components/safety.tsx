import Link from "next/link";
import type { SafetyPoint } from "@/lib/content";
import { paths } from "@/lib/seo";
import { Icon, SectionHeading } from "./ui";

/** "Is this safe?" explainer, shown on the home page and in the help centre. */
export function SafetySection({ points, id = "safe", withLink = true }: { points: SafetyPoint[]; id?: string; withLink?: boolean }) {
  if (points.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <SectionHeading
        id={id}
        eyebrow="Is this safe?"
        title="Safe by design, not by promise"
        intro="How every order works — the same way, every time."
        action={
          withLink ? (
            <Link href={`${paths.help()}#safe`} className="btn btn-ghost">
              How it works <Icon name="arrow" className="size-4" />
            </Link>
          ) : undefined
        }
      />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {points.map((p) => (
          <li key={p.title} className="card relative overflow-hidden p-6">
            <div aria-hidden className="absolute -top-10 -right-10 size-28 rounded-full bg-lime/10 blur-2xl" />
            <span className="grid size-11 place-items-center rounded-xl bg-lime/10 text-lime">
              <Icon name={p.icon} />
            </span>
            <h3 className="mt-5 text-lg font-extrabold">{p.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-fg-2">{p.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
