import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Grant Henderson — Software, AI & Robotics";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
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
          background: "#0c0d0c",
          color: "#ebebE5",
          fontFamily: "monospace",
        }}
      >
        <div style={{ fontSize: 28, color: "#52dea4", letterSpacing: 4 }}>
          GRANTHENDERSON.NET
        </div>
        <div style={{ fontSize: 72, fontWeight: 700, marginTop: 24, lineHeight: 1.1 }}>
          Grant Henderson
        </div>
        <div style={{ fontSize: 32, color: "#9e9e94", marginTop: 24, maxWidth: 900 }}>
          Software · AI · Robotics · Automation — CS @ University of South Florida
        </div>
        <div
          style={{
            marginTop: 48,
            fontSize: 22,
            color: "#52dea4",
            display: "flex",
            gap: 8,
          }}
        >
          $ ships real tools, not just assignments
        </div>
      </div>
    ),
    size
  );
}
