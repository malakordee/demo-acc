// Map symbols. Sites on water (dam, reservoir) are rounded squares; the station and the epicentre stay
// circles (user, 13 Dec 2026). The kind is also told apart by its white glyph: dam = dam wall, reservoir = waves, station = sensor waves, epicentre = seismic trace.
// On the map each site stands as a 3D pin: a shaded badge on top of a shaded pole whose height is the
// site's peak PGA (the old PGA column), with a soft contact shadow where the pole meets the ground.
// The fill carries the ICOLD level (sites) or the magnitude class (epicentre). The glyph is white, or dark
// ink on the light yellow fills, where white would not read.
import type { Map as MLMap } from "maplibre-gl";
import { MAG_CLASSES, type Level, type Site } from "@/lib/ewim-data";

export type SymbolKind = "dam" | "reservoir" | "sensor" | "quake";
export type SiteClass = Exclude<SymbolKind, "quake">;

export const SYMBOL_TEXT: Record<SymbolKind, string> = {
  quake: "จุดศูนย์กลางแผ่นดินไหว",
  dam: "เขื่อน",
  reservoir: "อ่างเก็บน้ำ",
  sensor: "สถานีตรวจวัดแผ่นดินไหว",
};

/** Outline of each symbol in a 32-unit box: rounded square for dams and reservoirs, circle otherwise. */
const CIRCLE = "M16 3a13 13 0 1 0 0 26a13 13 0 1 0 0-26z";
const SQUARE = "M9 4h14a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z";
export const SHAPE: Record<SymbolKind, string> = { dam: SQUARE, reservoir: SQUARE, sensor: CIRCLE, quake: CIRCLE };

/** White glyph drawn inside each symbol, same box. */
export const GLYPH: Record<SymbolKind, string> = {
  dam: "M10 9v13h13M10 9h3.5l1.8 4.2h3l1.8 4.3h2.9",
  reservoir:
    "M10.5 13.9c1.8-1.3 3.7 1.3 5.5 0s3.7-1.3 5.5 0M10.5 18.1c1.8-1.3 3.7 1.3 5.5 0s3.7-1.3 5.5 0",
  sensor:
    "M14.8 16a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0M12.8 12.8a4.5 4.5 0 0 0 0 6.4M19.2 12.8a4.5 4.5 0 0 1 0 6.4M10.4 10.4a7.9 7.9 0 0 0 0 11.2M21.6 10.4a7.9 7.9 0 0 1 0 11.2",
  quake: "M6.5 16h3l2-5 3 10 3-12 2.6 9 1.4-2h4",
};

/** Pole heights in px, by peak-PGA bucket. Bucket 0 = a short neck only (the PGA layer is off). */
export const POLE = [0, 14, 24, 36, 50, 66];
export function poleBucket(pga: number, level: Level): number {
  if (level === "offline" || pga < 0.002) return 1;
  if (pga < 0.006) return 2;
  if (pga < 0.02) return 3;
  if (pga < 0.1) return 4;
  return 5;
}

export function siteClass(s: Site): SiteClass {
  if (s.kind === "network") return "sensor";
  return s.name.startsWith("อ่างเก็บน้ำ") ? "reservoir" : "dam";
}

export interface SymbolColours {
  normal: string;
  watch: string;
  alarm: string;
  offline: string;
  ring: string; // outline that lifts the symbol off the basemap
}

const LEVELS: Level[] = ["normal", "watch", "alarm", "offline"];
const DARK_INK = "#13263d";

/** Mix a hex colour toward white (t > 0) or black (t < 0). */
function shade(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(t > 0 ? c + (255 - c) * t : c * (1 + t)),
  );
  return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
}

// logical width of every pin image: the badge plus 2px each side for its soft shadow. MapLibre collides
// symbols by their whole image, so any spare margin here hides a neighbour that does not touch it (14 Dec 2026)
export const W = 36;
const BADGE = 32;
const FOOT = 8; // room under the pole for the contact shadow

function draw(
  kind: SymbolKind,
  fill: string,
  ring: string,
  pole: number,
  ink = "#ffffff",
): ImageData {
  const px = 2;
  const neck = pole > 0 ? pole : 0;
  const H = BADGE + neck + FOOT;
  const c = document.createElement("canvas");
  c.width = W * px;
  c.height = H * px;
  const g = c.getContext("2d")!;
  g.scale(px, px);
  const cx = W / 2;
  const groundY = H - FOOT / 2 - 1;

  // contact shadow on the ground
  const sh = g.createRadialGradient(cx, groundY, 0, cx, groundY, 9);
  sh.addColorStop(0, "rgba(6, 16, 28, 0.42)");
  sh.addColorStop(1, "rgba(6, 16, 28, 0)");
  g.fillStyle = sh;
  g.beginPath();
  g.ellipse(cx, groundY, 9, 3.2, 0, 0, Math.PI * 2);
  g.fill();

  // the pole: a shaded cylinder from under the badge down to the ground (none when pole is 0)
  if (pole > 0) {
    const top = BADGE - 4;
    const pw = pole > 0 ? 5 : 3;
    const pg = g.createLinearGradient(cx - pw / 2, 0, cx + pw / 2, 0);
    pg.addColorStop(0, shade(fill, -0.35));
    pg.addColorStop(0.45, shade(fill, 0.3));
    pg.addColorStop(1, shade(fill, -0.45));
    g.fillStyle = pg;
    g.beginPath();
    g.roundRect(cx - pw / 2, top, pw, groundY - top, [0, 0, pw / 2, pw / 2]);
    g.fill();
  }

  // the badge, lifted: drop shadow, light-from-top gradient, bevel, gloss
  g.save();
  g.translate((W - BADGE) / 2, 0);
  const shape = new Path2D(SHAPE[kind]);
  g.save();
  g.shadowColor = "rgba(6, 16, 28, 0.45)";
  g.shadowBlur = 3;
  g.shadowOffsetY = 2;
  const bg = g.createLinearGradient(0, 3, 0, 29);
  bg.addColorStop(0, shade(fill, 0.28));
  bg.addColorStop(0.55, fill);
  bg.addColorStop(1, shade(fill, -0.3));
  g.fillStyle = bg;
  g.fill(shape);
  g.restore();
  g.save();
  g.clip(shape);
  // gloss on the upper half
  const gl = g.createLinearGradient(0, 3, 0, 17);
  gl.addColorStop(0, "rgba(255,255,255,0.38)");
  gl.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gl;
  g.beginPath();
  g.ellipse(16, 8, 12, 8, 0, 0, Math.PI * 2);
  g.fill();
  // inner bevel: a dark lip along the lower edge
  g.lineWidth = 3;
  g.strokeStyle = "rgba(0,0,0,0.18)";
  g.translate(0, 1.5);
  g.stroke(shape);
  g.restore();
  g.lineJoin = "round";
  g.lineWidth = 2;
  g.strokeStyle = ring;
  g.stroke(shape);
  // glyph with a small cast shadow so it sits in relief
  const glyph = new Path2D(GLYPH[kind]);
  g.lineCap = "round";
  g.lineWidth = 2.2;
  g.save();
  g.translate(0, 0.9);
  g.strokeStyle = ink === "#ffffff" ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.35)";
  g.stroke(glyph);
  g.restore();
  g.strokeStyle = ink;
  g.stroke(glyph);
  g.restore();
  return g.getImageData(0, 0, c.width, c.height);
}

export const symbolId = (
  theme: string,
  kind: SymbolKind,
  level: Level | "sel",
  pole = 0,
) => `sym-${theme}-${kind}-${level}-${pole}`;

/** Register every symbol for one theme (idempotent). */
export function addSymbols(map: MLMap, theme: string, col: SymbolColours) {
  for (const kind of ["dam", "reservoir", "sensor"] as const)
    for (const lv of LEVELS)
      POLE.forEach((h, i) => {
        const id = symbolId(theme, kind, lv, i);
        if (!map.hasImage(id))
          map.addImage(id, draw(kind, col[lv], col.ring, h, lv === "watch" ? DARK_INK : "#ffffff"), { pixelRatio: 2 });
      });
  // the selected epicentre takes its magnitude class colour (index = class)
  MAG_CLASSES.forEach((m, i) => {
    const q = symbolId(theme, "quake", "sel", i);
    if (!map.hasImage(q))
      map.addImage(q, draw("quake", m.colour, col.ring, 0, i <= 3 ? DARK_INK : "#ffffff"), { pixelRatio: 2 });
  });
}
