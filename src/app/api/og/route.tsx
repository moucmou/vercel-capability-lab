import { ImageResponse } from "next/og";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const title = url.searchParams.get("title") ?? "Vercel Capability Lab";
  const subtitle =
    url.searchParams.get("subtitle") ?? "One deploy · every platform surface";

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#070b09",
          color: "#eef5ef",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", gap: "18px", alignItems: "center" }}>
          <span style={{ color: "#c6f36b", fontSize: "28px" }}>
            CAPABILITY LAB
          </span>
          <span style={{ color: "#94a39b", fontSize: "22px" }}>
            Vercel → EdgeOne
          </span>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: "68px",
            fontWeight: 700,
            lineHeight: 1.1,
            maxWidth: "1000px",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            color: "#94a39b",
            fontSize: "24px",
          }}
        >
          <span>{subtitle}</span>
          <span>1200×630 · ImageResponse</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
