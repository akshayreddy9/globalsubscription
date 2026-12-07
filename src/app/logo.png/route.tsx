import { ImageResponse } from "next/og";

/** Square raster logo for Organization structured data (search engines prefer a PNG). */
export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#c8ff3d", borderRadius: 120 }}>
        <svg width="360" height="360" viewBox="0 0 32 32">
          <circle cx="12.5" cy="16" r="5" fill="none" strokeWidth="2.8" stroke="#0b1200" />
          <path d="M17.5 16H25m-3 0v3.5" fill="none" strokeWidth="2.8" strokeLinecap="round" stroke="#0b1200" />
        </svg>
      </div>
    ),
    { width: 512, height: 512 },
  );
}
