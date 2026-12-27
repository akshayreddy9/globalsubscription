import Link from "next/link";
import type { Guide } from "@/lib/guides";
import { paths } from "@/lib/seo";
import { Icon } from "./ui";

/** Cards linking to guides, on the guides page (h2) and on the products they help with (h3). */
export function GuideLinks({ guides, heading: Heading }: { guides: Guide[]; heading: "h2" | "h3" }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {guides.map((g) => (
        <li key={g.slug}>
          <article className="card group relative flex h-full flex-col p-5 transition hover:border-edge-2">
            <Heading className="font-display text-base font-extrabold">
              <Link href={paths.guide(g.slug)} className="after:absolute after:inset-0">
                {g.title}
              </Link>
            </Heading>
            <p className="mt-2 text-sm leading-relaxed text-fg-2">{g.description}</p>
            <span aria-hidden className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-lime">
              Read guide <Icon name="arrow" className="size-4" />
            </span>
          </article>
        </li>
      ))}
    </ul>
  );
}
