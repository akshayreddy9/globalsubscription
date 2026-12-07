import type { ReactNode } from "react";
import { ChatFab } from "./chat-fab";
import { SiteFooter, SiteHeader } from "./site-chrome";

/** Storefront frame: skip link, header, footer and chat button. The admin area has its own. */
export function StoreChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-full bg-lime px-4 py-2 text-lime-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <ChatFab />
    </>
  );
}
