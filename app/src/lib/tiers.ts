/** Season tiers, same thresholds as SeasonPoints.tierOf: 100, 500, 2,000, 10,000 points. */
export const TIERS = [
  { name: "No tier yet", min: 0, badge: "" },
  { name: "Bell Boy", min: 100, badge: "/stickers/badge-bellboy.webp" },
  { name: "Bell Ringa", min: 500, badge: "/stickers/badge-ringa.webp" },
  { name: "War Lord", min: 2_000, badge: "/stickers/badge-warlord.webp" },
  { name: "Bell Maxi", min: 10_000, badge: "/stickers/badge-maxi.webp" },
] as const;

export const tierOf = (points: number) => TIERS.reduce((t, x, i) => (points >= x.min ? i : t), 0);
