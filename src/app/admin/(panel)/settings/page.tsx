import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/kit";
import { SettingsForm } from "@/components/admin/settings-form";
import { readSettings } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Store settings" };

export default async function SettingsPage() {
  const settings = await readSettings();
  return (
    <>
      <PageTitle title="Store settings" description="Business details, contact channels, homepage text, announcement bar and currency rates. Saved changes appear on the store straight away." />
      <SettingsForm initial={settings} />
    </>
  );
}
