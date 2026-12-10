import { TIERS, tierOf } from "@/lib/tiers";

export function TierBadge({ points, big = false }: { points: number; big?: boolean }) {
  const i = tierOf(points);
  const t = TIERS[i];
  const next = TIERS[i + 1];
  return (
    <span className="inline-flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {t.badge && <img src={t.badge} alt="" className={big ? "sticker h-14 w-14 object-contain" : "h-8 w-8 object-contain"} />}
      <span>
        <span className={big ? "heading block text-lg" : "font-extrabold"}>{t.name}</span>
        {big && next && <span className="block text-xs text-mute">{(next.min - points).toLocaleString()} points to {next.name}</span>}
      </span>
    </span>
  );
}
