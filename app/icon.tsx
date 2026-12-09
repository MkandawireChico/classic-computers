import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 96, height: 96 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 22,
          background: "#071b35",
          color: "#ffffff",
          fontSize: 43,
          fontWeight: 900,
          letterSpacing: "-5px",
          border: "5px solid #1d75d2",
        }}
      >
        CC
      </div>
    ),
    { ...size },
  );
}
