import { ImageResponse } from "next/og";

/** Renders a meme card for memes whose `uri` is a caption rather than an image link. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const name = (q.get("name") ?? "Meme").slice(0, 32);
  const symbol = (q.get("symbol") ?? "MEME").slice(0, 10);
  const caption = (q.get("caption") ?? "").slice(0, 140);
  const stock = (q.get("stock") ?? "").slice(0, 12);
  // Stable gradient per symbol.
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) % 360;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 48,
          color: "white",
          background: `linear-gradient(135deg, hsl(${h},70%,22%), hsl(${(h + 60) % 360},70%,12%) 60%, #07080c)`,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, opacity: 0.85 }}>
          <span>${symbol}</span>
          {stock && <span style={{ color: "#ffb547" }}>🔔 {stock}</span>}
        </div>
        <div style={{ display: "flex", fontSize: caption.length > 70 ? 44 : 58, fontWeight: 800, lineHeight: 1.1 }}>
          {caption || name}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, opacity: 0.75 }}>
          <span>{name}</span>
          <span>bellwar</span>
        </div>
      </div>
    ),
    { width: 800, height: 800, headers: { "cache-control": "public, max-age=86400, immutable" } },
  );
}
