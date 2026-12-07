import type { Metadata, Viewport } from "next";
import { SettingsProvider } from "@/components/settings-provider";
import { site } from "@/config/site";
import { getSettings } from "@/lib/data";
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
    openGraph: { siteName: s.name, type: "website", locale: "en" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = {
  themeColor: "#08090d",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  return (
    <html lang="en" className={`${fontVariables} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <SettingsProvider value={toPublic(settings)}>{children}</SettingsProvider>
      </body>
    </html>
  );
}
