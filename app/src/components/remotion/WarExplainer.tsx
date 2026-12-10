import { AbsoluteFill, Img, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";

// A 12-second loop of one whole war: the bell rings, the AI drafts memes, the crowd backs one, the winner launches.
export const EXPLAINER = { fps: 30, durationInFrames: 360, width: 1280, height: 720 } as const;

const INK = "#000000";
const MEMES = [
  { name: "GPU GOBLIN", color: "#6ce736", share: 0.46 },
  { name: "JENSEN JACKET", color: "#ffc83a", share: 0.27 },
  { name: "CUDA CRY", color: "#ff7ab6", share: 0.17 },
  { name: "WAFER WIFE", color: "#7ad3ff", share: 0.1 },
];

const display: React.CSSProperties = { fontFamily: "var(--font-coiny), sans-serif", color: INK, lineHeight: 0.95 };

function Caption({ step, text }: { step: number; text: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14 } });
  return (
    <div
      style={{
        position: "absolute", left: 60, top: 48, display: "flex", alignItems: "center", gap: 18,
        transform: `translateX(${interpolate(s, [0, 1], [-80, 0])}px)`, opacity: s,
      }}
    >
      <div style={{ ...display, width: 72, height: 72, borderRadius: 18, border: `5px solid ${INK}`, background: "#6ce736", display: "grid", placeItems: "center", fontSize: 40 }}>
        {step}
      </div>
      <div style={{ ...display, fontSize: 54 }}>{text}</div>
    </div>
  );
}

function BellRings() {
  const frame = useCurrentFrame();
  const swing = Math.sin(frame / 3) * interpolate(frame, [0, 60, 90], [18, 10, 2], { extrapolateRight: "clamp" });
  const path = "M0 220 L80 200 L160 210 L240 160 L320 175 L400 90 L480 40";
  const drawn = interpolate(frame, [5, 60], [600, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Caption step={1} text="A stock makes a big move" />
      <svg width={560} height={260} style={{ position: "absolute", left: 90, top: 260 }} viewBox="-20 0 520 260">
        <path d={path} fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={600} strokeDashoffset={drawn} />
        <path d={path} fill="none" stroke="#6ce736" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={600} strokeDashoffset={drawn} />
      </svg>
      <div style={{ ...display, position: "absolute", left: 120, top: 540, fontSize: 64, opacity: interpolate(frame, [40, 55], [0, 1], { extrapolateRight: "clamp" }) }}>
        NVDAc +6%
      </div>
      <Img src="/stickers/bellringer.webp" style={{ position: "absolute", right: 120, top: 170, width: 400, transform: `rotate(${swing}deg)`, transformOrigin: "50% 10%" }} />
    </AbsoluteFill>
  );
}

function MemesDrafted() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Caption step={2} text="The AI drafts four memes" />
      {MEMES.map((m, i) => {
        const s = spring({ frame: frame - 8 - i * 8, fps, config: { damping: 11 } });
        return (
          <div
            key={m.name}
            style={{
              position: "absolute", left: 70 + i * 290, top: 220, width: 250, height: 300, borderRadius: 26,
              border: `6px solid ${INK}`, background: m.color, boxShadow: `10px 10px 0 ${INK}`,
              display: "grid", placeItems: "center", padding: 18, textAlign: "center",
              transform: `translateY(${interpolate(s, [0, 1], [380, 0])}px) rotate(${(i - 1.5) * 3}deg)`,
            }}
          >
            <div style={{ ...display, fontSize: 40 }}>{m.name}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

function CrowdBacks() {
  const frame = useCurrentFrame();
  const grow = interpolate(frame, [10, 70], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Caption step={3} text="You back one with USDC" />
      {MEMES.map((m, i) => (
        <div key={m.name} style={{ position: "absolute", left: 80, top: 200 + i * 110, display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ ...display, width: 300, fontSize: 32 }}>{m.name}</div>
          <div style={{ height: 64, width: 640 * m.share * 2 * grow, borderRadius: 14, border: `5px solid ${INK}`, background: m.color }} />
          <div style={{ ...display, fontSize: 32 }}>${Math.round(m.share * 4200 * grow).toLocaleString()}</div>
        </div>
      ))}
      <Img src="/stickers/usdc-bag.webp" style={{ position: "absolute", right: 70, bottom: 60, width: 230, transform: `rotate(${Math.sin(frame / 6) * 6}deg)` }} />
    </AbsoluteFill>
  );
}

function WinnerLaunches() {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 10 } });
  const rocketX = interpolate(frame, [20, 85], [-420, width + 100], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Caption step={4} text="The winner launches on Base" />
      <div
        style={{
          position: "absolute", left: 140, top: 200, width: 400, height: 300, borderRadius: 30, border: `7px solid ${INK}`,
          background: MEMES[0].color, boxShadow: `14px 14px 0 ${INK}`, display: "grid", placeItems: "center",
          transform: `scale(${interpolate(pop, [0, 1], [0.4, 1])}) rotate(-4deg)`,
        }}
      >
        <div style={{ ...display, fontSize: 60, textAlign: "center" }}>GPU GOBLIN<br />$GOBLIN</div>
      </div>
      <Img src="/stickers/badge-refund.webp" style={{ position: "absolute", right: 150, top: 210, width: 260, opacity: interpolate(frame, [30, 45], [0, 1], { extrapolateRight: "clamp" }) }} />
      <div style={{ ...display, position: "absolute", right: 90, top: 470, width: 380, textAlign: "center", fontSize: 30, opacity: interpolate(frame, [35, 50], [0, 1], { extrapolateRight: "clamp" }) }}>
        Everyone else gets every cent back
      </div>
      <Img src="/stickers/rocket-tsla.webp" style={{ position: "absolute", left: rocketX, top: 560 - interpolate(frame, [20, 85], [0, 120]), width: 300 }} />
    </AbsoluteFill>
  );
}

export function WarExplainer() {
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #dcb0ff 0%, #c9a6e8 50%, #b959e9 100%)" }}>
      <Sequence durationInFrames={90}><BellRings /></Sequence>
      <Sequence from={90} durationInFrames={90}><MemesDrafted /></Sequence>
      <Sequence from={180} durationInFrames={90}><CrowdBacks /></Sequence>
      <Sequence from={270} durationInFrames={90}><WinnerLaunches /></Sequence>
    </AbsoluteFill>
  );
}
