/**
 * Crisp-edge inline SVG pixel icons for Pocket Zoo (needs, actions, sky, weather, decor).
 * Each icon is a small char grid; chars map to palette colors ('.' = transparent).
 */
type Icon = { pal: Record<string, string>; rows: string[] };

const ICONS = {
  meat: { pal: { a: "#f5e6c8", b: "#c0392b", c: "#e74c3c" }, rows: [
    "....bbb.", "...bcccb", "..bcccb.", ".bcccb..", "abccb...", "aabb....", ".aa.....", "a.a....."] },
  bath: { pal: { a: "#e0f7ff", b: "#38bdf8", c: "#94a3b8" }, rows: [
    "..a..a..", ".a.a....", "........", "cbbbbbbc", "cbbbbbbc", ".cbbbbc.", "..cccc..", ".c....c."] },
  ball: { pal: { a: "#d9f99d", b: "#84cc16", c: "#f8fafc" }, rows: [
    "..bbbb..", ".baaacb.", "baaaccab", "baacaaab", "bacaaaab", "bcaaaaab", ".baaaab.", "..bbbb.."] },
  zzz: { pal: { a: "#a5b4fc", b: "#e0e7ff" }, rows: [
    "....aaaa", "......a.", ".....a..", "bbb.aaaa", "..b.....", ".b......", "bbb.....", "........"] },
  spark: { pal: { a: "#fde047", b: "#fff" }, rows: [
    "...a....", "...a....", "..aba...", "aabbbaa.", "..aba...", "...a....", "...a....", "........"] },
  house: { pal: { a: "#f472b6", b: "#22d3ee", c: "#fde047" }, rows: [
    "...aa...", "..aaaa..", ".aaaaaa.", "aaaaaaaa", ".bbbbbb.", ".bcbbcb.", ".bbccbb.", ".bbccbb."] },
  sun: { pal: { a: "#fde047", b: "#fbbf24" }, rows: [
    "a..a..a.", ".a.a.a..", "..bbb...", "aabbbaa.", "..bbb...", ".a.a.a..", "a..a..a.", "........"] },
  moon: { pal: { a: "#f1f5f9", b: "#cbd5e1" }, rows: [
    "..aaa...", ".aab....", "aab.....", "aab.....", "aab.....", "aaab....", ".aaaab..", "..aaa..."] },
  drop: { pal: { a: "#7dd3fc", b: "#e0f2fe" }, rows: ["..a..", ".aaa.", "abaaa", "aaaaa", ".aaa."] },
  star: { pal: { a: "#fde047", b: "#fff7ae" }, rows: [
    "...a....", "..aba...", "aabbbaa.", ".abbba..", ".aa.aa..", "a.....a.", "........", "........"] },
  fly: { pal: { a: "#c084fc", b: "#22d3ee", c: "#1e1b4b" }, rows: ["aa.c.bb", "aaacbbb", ".aacbb.", "aa.c.bb"] },
  cake: { pal: { a: "#fde047", b: "#f9a8d4", c: "#fff", d: "#a16207" }, rows: [
    "..a..a..", "..c..c..", ".bbbbbb.", ".cccccc.", ".bbbbbb.", "dddddddd", "........", "........"] },
  truck: { pal: { a: "#22d3ee", b: "#f472b6", c: "#0f172a", d: "#e0f2fe" }, rows: [
    "bbbbbb....", "bbbbbbaaa.", "bbbbbbadda", "bbbbbbaaaa", "bbbbbbaaaa", ".cc...cc..", ".cc...cc.."] },
  confetti: { pal: { a: "#f472b6", b: "#22d3ee", c: "#fde047" }, rows: ["a..", ".b.", "..c"] },
  tree: { pal: { a: "#22c55e", b: "#15803d", c: "#78350f" }, rows: [
    "..aaa...", ".aaaaa..", "aaabaaa.", "aabaaba.", ".bbbbb..", "...c....", "...c....", "..ccc..."] },
  pine: { pal: { a: "#16a34a", b: "#14532d", c: "#78350f" }, rows: [
    "...a....", "..aaa...", ".aabaa..", "..aaa...", ".aaaaa..", "aabbbaa.", "...c....", "...c...."] },
  tent: { pal: { a: "#f472b6", b: "#f8fafc", c: "#fde047" }, rows: [
    "...c....", "...a....", "..aba...", ".ababa..", "abababa.", "abab.ba.", "abab.ba.", "........"] },
  palm: { pal: { a: "#22c55e", b: "#a16207" }, rows: [
    ".aa.aa..", "aaaaaaa.", "a..b..a.", "...b....", "...b....", "..b.....", "..b.....", ".bbb...."] },
  snowman: { pal: { a: "#f8fafc", b: "#0f172a", c: "#fb923c" }, rows: [
    "..aaa...", "..bab...", "..acc...", ".aaaaa..", ".aabaa..", "aaaaaaa.", "aaabaaa.", ".aaaaa.."] },
  blossom: { pal: { a: "#f9a8d4", b: "#ec4899", c: "#78350f" }, rows: [
    ".aba.ab.", "aaaaaaa.", ".abaaba.", "..aaaa..", "...c....", "...c....", "..cc....", "..c....."] },
  pagoda: { pal: { a: "#dc2626", b: "#fca5a5", c: "#1f2937" }, rows: [
    "...a....", "aaaaaaa.", ".bcbcb..", "aaaaaaaa", ".bcbcbb.", ".bbccbb.", ".bbccbb.", "........"] },
  ufo: { pal: { a: "#22d3ee", b: "#a78bfa", c: "#fde047" }, rows: [
    "..aaa...", ".aaaaa..", "bbbbbbb.", "bcbcbcbb", ".bbbbb..", "..c.c...", ".c...c..", "........"] },
  crystal: { pal: { a: "#22d3ee", b: "#e0f7ff", c: "#0891b2" }, rows: [
    "...a....", "..aba...", ".aabaa..", "aaabaac.", ".aabac..", "..aac...", "...c....", "........"] },
} satisfies Record<string, Icon>;

export type PixelIconId = keyof typeof ICONS;

export default function PixelIcon({ id, size = 24, className, style }: {
  id: PixelIconId; size?: number; className?: string; style?: React.CSSProperties;
}) {
  const icon: Icon = ICONS[id];
  const w = Math.max(...icon.rows.map((r) => r.length));
  const h = icon.rows.length;
  return (
    <svg width={size} height={(size * h) / w} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges"
      className={className} style={style} aria-hidden>
      {icon.rows.flatMap((row, y) => [...row].map((ch, x) =>
        icon.pal[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={icon.pal[ch]} /> : null))}
    </svg>
  );
}

export const NEED_ICON: Record<string, PixelIconId> = { feed: "meat", wash: "bath", play: "ball", sleep: "zzz", special: "spark", take_home: "house" };
export const SKIN_DECOR: Record<string, PixelIconId[]> = {
  default: ["tree", "pine", "tent", "tree"],
  tropical: ["palm", "tree", "palm", "palm"],
  snowy: ["pine", "snowman", "pine", "pine"],
  blossom: ["blossom", "pagoda", "blossom", "tree"],
  cyber: ["ufo", "crystal", "crystal", "ufo"],
};
export const EVENT_ICON: Record<string, PixelIconId> = { festival: "tent", rain: "drop", butterflies: "fly", shooting_star: "star", birthday: "cake", visitor: "truck" };
