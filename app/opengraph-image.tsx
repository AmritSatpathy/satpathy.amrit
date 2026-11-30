import { ImageResponse } from "next/og";
import { profile } from "@/content";

export const runtime = "nodejs";
export const alt = `${profile.name} — ${profile.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Branded Open Graph image, generated at build. Uses the site's dark palette
 * and the real name/tagline so social shares look intentional.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0c0e",
          color: "#f2f3f5",
          padding: "72px",
          fontFamily: "sans-serif"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 9999,
              background: "#6fe0a6"
            }}
          />
          <div style={{ fontSize: 26, color: "#a6a7ad", letterSpacing: 1 }}>
            {profile.headline}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>
            {profile.tagline}
          </div>
          <div style={{ fontSize: 34, color: "#6fe0a6", fontWeight: 600 }}>
            {profile.name}
          </div>
        </div>

        <div style={{ fontSize: 24, color: "#74757b" }}>
          satpathy-amrit.vercel.app
        </div>
      </div>
    ),
    { ...size }
  );
}
