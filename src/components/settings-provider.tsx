"use client";

import { createContext, use, type ReactNode } from "react";
import { defaultSettings, toPublic, type PublicSettings } from "@/lib/settings/schema";

/*
 * Admin-managed settings for client components (contact channels, support hours, exchange
 * rates). The root layout reads them from the database and passes them in.
 */

const SettingsContext = createContext<PublicSettings>(toPublic(defaultSettings));

export function SettingsProvider({ value, children }: { value: PublicSettings; children: ReactNode }) {
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): PublicSettings {
  return use(SettingsContext);
}
