import { ImageResponse } from "next/og";

export const alt = "ServiceVision AI - Enterprise Software & AI Solutions";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "#0a0a0a",
          fontFamily: "monospace",
        }}
      >
        <div style={{ fontSize: 32, color: "#7FC062" }}>$ servicevision --about</div>
        <div style={{ fontSize: 88, fontWeight: 700, color: "#ffffff", marginTop: 24 }}>ServiceVision AI</div>
        <div style={{ fontSize: 40, color: "#FCAB00", marginTop: 16 }}>Enterprise Software &amp; AI Solutions</div>
        <div style={{ fontSize: 28, color: "#9ca3af", marginTop: 40 }}>
          LLM integration · RAG · AI agents · Legacy modernization
        </div>
        <div style={{ fontSize: 28, color: "#7FC062", marginTop: 48 }}>servicevisionai.com</div>
      </div>
    ),
    { ...size }
  );
}
