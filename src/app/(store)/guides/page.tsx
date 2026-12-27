import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideLinks } from "@/components/guides";
import { Breadcrumbs, JsonLd, PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { publicGuides } from "@/lib/guides";
import { breadcrumbLd, openGraphBase, paths } from "@/lib/seo";

const title = "Guides: Choose and Set Up Subscriptions";
const description = "Short, plain guides to choosing the right plan and setting up your account. Every fact is checked on the service's official website.";

export async function generateMetadata(): Promise<Metadata> {
  const guides = publicGuides();
  return {
    title,
    description,
    alternates: { canonical: paths.guides() },
    openGraph: { ...openGraphBase(await getSettings()), title, description, url: paths.guides(), images: "/opengraph-image.png" },
    robots: guides.every((g) => g.approved) ? undefined : { index: false, follow: true },
  };
}

export default function GuidesPage() {
  const guides = publicGuides();
  if (!guides.length) notFound();
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Guides", path: paths.guides() }])} />
      <PageHeader eyebrow="Guides" title="Guides" intro="Short answers to help you choose the right plan and set it up. Facts are checked on each service's official website.">
        <div className="mb-6">
          <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Guides" }]} />
        </div>
      </PageHeader>
      <div className="container-x pt-8">
        <GuideLinks guides={guides} heading="h2" />
      </div>
    </>
  );
}
