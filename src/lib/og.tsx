import { ImageResponse } from "next/og";

/*
 * Share images (1200×630) for links sent on WhatsApp, Telegram and social networks, and the
 * image Google needs for Product rich results. Built from the product's own colours and
 * type — never third-party logos.
 */

export const OG_SIZE = { width: 1200, height: 630 };

export interface OgCard {
  storeName: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  price?: string;
  from: string;
  to: string;
  ink: string;
}

const LIME = "#d4f542";
const EVERGREEN = "#0b3b2c";

/** The SureSubs shield mark, drawn inline (no network fetch while rendering). */
function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <path d="M17 5 H47 Q59 5 59 17 V30 C59 45.5 47 56 31 59.6 C25 61 18 62 12 62.6 Q9.3 62.9 10.2 60.3 L11.8 55.4 C7.4 49.6 5 41 5 30 V17 Q5 5 17 5 Z" fill={LIME} />
      <path d="M16 34 L26.5 44.5 C31 49 47 50 47 40.5 C47 31.5 30 33.5 27 26 C24 18.5 33 13.5 44 16.5" transform="translate(11.21,9.48) scale(0.66)" fill="none" stroke={EVERGREEN} strokeWidth="9.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function renderOg(card: OgCard): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#04130d", color: "#f2f8ef", padding: 48, fontFamily: "sans-serif" }}>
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
              <Mark size={48} />
              {card.storeName}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", fontSize: card.title.length > 28 ? 72 : 92, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{card.title}</div>
            {card.subtitle && <div style={{ display: "flex", fontSize: 30, opacity: 0.85, maxWidth: 900 }}>{card.subtitle}</div>}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ display: "flex", gap: 14, fontSize: 24 }}>
              {["Your own account", "Ready in 6 hours", "Full-term warranty"].map((t) => (
                <div key={t} style={{ display: "flex", padding: "10px 18px", borderRadius: 999, background: "rgba(0,0,0,0.28)", color: "#ffffff" }}>
                  {t}
                </div>
              ))}
            </div>
            {card.price && (
              <div style={{ display: "flex", padding: "14px 26px", borderRadius: 999, background: LIME, color: EVERGREEN, fontSize: 36, fontWeight: 800 }}>{card.price}</div>
            )}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
