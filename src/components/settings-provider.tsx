"use client";

import { createContext, use, type ReactNode } from "react";
import type { PublicSettings } from "@/lib/settings/schema";

/*
 * Admin-managed settings for client components (contact channels, support hours, exchange
 * rates). The root layout reads them from the database and passes them in.
 * Types only from the schema file: its validation library would otherwise load on every page.
 */

const SettingsContext = createContext<PublicSettings | null>(null);

export function SettingsProvider({ value, children }: { value: PublicSettings; children: ReactNode }) {
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): PublicSettings {
  const settings = use(SettingsContext);
  if (!settings) throw new Error("useSettings needs a SettingsProvider above it");
  return settings;
}
