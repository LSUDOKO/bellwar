import { ImageResponse } from "next/og";

/** Renders a meme card for memes whose `uri` is a caption rather than an image link. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const name = (q.get("name") ?? "Meme").slice(0, 32);
  const symbol = (q.get("symbol") ?? "MEME").slice(0, 10);
  const caption = (q.get("caption") ?? "").slice(0, 140);
  const stock = (q.get("stock") ?? "").slice(0, 12);
  // Stable card colour per symbol, from the site palette.
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const bg = ["#e2c6f8", "#dcb0ff", "#c9a6e8", "#f0dcff"][h % 4];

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
          color: "#000",
          background: bg,
          border: "14px solid #000",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30 }}>
          <span>${symbol}</span>
          {stock && <span style={{ background: "#000", color: "#fff", padding: "4px 14px", borderRadius: 10 }}>{stock}</span>}
        </div>
        <div style={{ display: "flex", fontSize: caption.length > 70 ? 44 : 58, fontWeight: 800, lineHeight: 1.1 }}>
          {caption || name}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, opacity: 0.75 }}>
          <span>{name}</span>
          <span style={{ background: "#6ce736", border: "4px solid #000", padding: "2px 14px", borderRadius: 10, opacity: 1 }}>BELLWAR</span>
        </div>
      </div>
    ),
    { width: 800, height: 800, headers: { "cache-control": "public, max-age=86400, immutable" } },
  );
}
