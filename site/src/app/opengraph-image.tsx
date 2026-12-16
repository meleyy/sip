import { ImageResponse } from "next/og";

export const alt = "Sip — A tiny glass at the top of your screen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#0b0b0e",
          color: "#f5f5f3",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 72px 64px",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Top notch island */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            background: "#000000",
            borderBottomLeftRadius: 34,
            borderBottomRightRadius: 34,
            padding: "22px 34px",
            border: "1px solid #222228",
            borderTop: "none",
          }}
        >
          <div
            style={{
              width: 18,
              height: 18,
              borderRadius: 999,
              background: "#2f8cff",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 24, fontWeight: 700, color: "#ffffff" }}>Time for a sip</span>
            <span style={{ fontSize: 16, color: "#8b8b93" }}>4 of 8 glasses today</span>
          </div>
          <div
            style={{
              marginLeft: 24,
              background: "#ffffff",
              color: "#000000",
              padding: "10px 22px",
              borderRadius: 999,
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            Drink
          </div>
        </div>

        {/* Center copy */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: 72,
              fontWeight: 700,
              letterSpacing: -3,
              lineHeight: 1.05,
              maxWidth: 960,
            }}
          >
            A tiny glass at the top of your screen
          </div>
          <div style={{ fontSize: 34, color: "#6ea8ff", marginTop: 18, fontWeight: 500 }}>
            Drink more. Think less.
          </div>
        </div>

        {/* Bottom pills */}
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 22, color: "#a8a8b1" }}>
          <span>Mac &amp; Windows</span>
          <span>·</span>
          <span>Free forever</span>
          <span>·</span>
          <span style={{ color: "#c8f03c", fontWeight: 600 }}>Pro $2.99 once</span>
        </div>
      </div>
    ),
    size,
  );
}
