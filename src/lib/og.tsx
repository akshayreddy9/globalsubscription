import { ImageResponse } from "next/og";
import { site } from "@/config/site";

/*
 * Share images (1200×630) for links sent on WhatsApp, Telegram and social networks, and the
 * image Google needs for Product rich results. Built from the product's own colours and
 * type — never third-party logos.
 */

export const OG_SIZE = { width: 1200, height: 630 };

export interface OgCard {
  eyebrow: string;
  title: string;
  subtitle?: string;
  price?: string;
  from: string;
  to: string;
  ink: string;
}

const LIME = "#c8ff3d";

export function renderOg(card: OgCard): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#08090d", color: "#f3f4f8", padding: 48, fontFamily: "sans-serif" }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            borderRadius: 36,
            padding: 56,
            background: `radial-gradient(120% 90% at 15% 10%, ${card.from} 0%, ${card.to} 80%)`,
            color: card.ink,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, textTransform: "uppercase", opacity: 0.85 }}>{card.eyebrow}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 700 }}>
              <div style={{ width: 44, height: 44, borderRadius: 14, background: LIME, display: "flex" }} />
              {site.name}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", fontSize: card.title.length > 28 ? 72 : 92, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{card.title}</div>
            {card.subtitle && <div style={{ display: "flex", fontSize: 30, opacity: 0.85, maxWidth: 900 }}>{card.subtitle}</div>}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ display: "flex", gap: 14, fontSize: 24 }}>
              {["Your own account", "No password", "Full-term warranty"].map((t) => (
                <div key={t} style={{ display: "flex", padding: "10px 18px", borderRadius: 999, background: "rgba(0,0,0,0.28)", color: "#ffffff" }}>
                  {t}
                </div>
              ))}
            </div>
            {card.price && (
              <div style={{ display: "flex", padding: "14px 26px", borderRadius: 999, background: LIME, color: "#0b1200", fontSize: 36, fontWeight: 800 }}>{card.price}</div>
            )}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
