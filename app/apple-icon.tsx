import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 38,
          background: "#071b35",
          color: "#ffffff",
          fontSize: 82,
          fontWeight: 900,
          letterSpacing: "-9px",
          border: "9px solid #1d75d2",
        }}
      >
        CC
      </div>
    ),
    { ...size },
  );
}
