import type { Metadata, Viewport } from "next";
import { SettingsProvider } from "@/components/settings-provider";
import { site } from "@/config/site";
import { getRates, getSettings } from "@/lib/data";
import { openGraphBase } from "@/lib/seo";
import { toPublic } from "@/lib/settings/schema";
import { fontVariables } from "./fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(site.url),
    title: { default: `${s.name} — Premium Subscriptions Worldwide`, template: `%s | ${s.name}` },
    description: s.tagline,
    applicationName: s.name,
    openGraph: openGraphBase(s),
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = {
  themeColor: "#04130d",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [settings, rates] = await Promise.all([getSettings(), getRates()]);
  return (
    <html lang="en" className={`${fontVariables} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <SettingsProvider value={toPublic(settings, rates)}>{children}</SettingsProvider>
      </body>
    </html>
  );
}
