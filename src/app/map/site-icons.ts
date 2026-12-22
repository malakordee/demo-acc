// Map symbols. Each kind has its own silhouette (17 Dec 2026): the dam a rounded square, the reservoir a drop
// and the station a triangle, both standing on their point; the earthquake a disc in its magnitude colour.
// The white glyph says the kind again: dam = dam wall with water, reservoir = waves, station = seismogram.
// On the map each site stands as a 3D pin: a shaded badge on top of a shaded pole whose height is the
// site's peak PGA (the old PGA column), with a soft contact shadow where the pole meets the ground.
// The fill carries the ICOLD level (sites) or the magnitude class (epicentre). The glyph is white, or dark
// ink on the light yellow fills, where white would not read.
import type { Map as MLMap } from "maplibre-gl";
import { LEVEL_FILL, MAG_CLASSES, type Level, type Site } from "@/lib/ewim-data";

export type SymbolKind = "dam" | "reservoir" | "sensor" | "quake";
export type SiteClass = Exclude<SymbolKind, "quake">;

export const SYMBOL_TEXT: Record<SymbolKind, string> = {
  quake: "จุดศูนย์กลางแผ่นดินไหว",
  dam: "เขื่อน",
  reservoir: "เขื่อน/อ่างเก็บน้ำ",
  sensor: "สถานีตรวจวัดแผ่นดินไหว",
};

/**
 * Outline of each symbol in a 32-unit box (direction A, user 17 Dec 2026: "ลองทำจริงในแผนที่").
 * One silhouette per kind, after the conventions in use: the dam a rounded square, the reservoir a
 * drop and the station a triangle (USGS ShakeMap draws stations as triangles). The drop and the
 * triangle stand on their point ("กลับด้าน 3 เหลี่ยมและหยดน้ำ"), so they read as pins on the spot.
 * The quake circle is only the legend's; on the map an earthquake is a neutral target (quakeMark).
 */
const CIRCLE = "M16 3a13 13 0 1 0 0 26a13 13 0 1 0 0-26z";
const SQUARE = "M9 4h14a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z";
const DROP_DOWN = "M16 28.8C16 28.8 5.5 17.4 5.5 11.6a10.5 10.5 0 0 1 21 0C26.5 17.4 16 28.8 16 28.8z";
// 86% of the first triangle (user, 17 Dec 2026: "สามเหลี่ยมดูใหญ่ไป ปรับให้เท่ากับอันอื่น"): about as wide as
// the square (24 units) and the drop, its point still on the foot
const TRI_DOWN =
  "M6.37 7.85H25.63Q27.01 7.85 27.44 9.06Q27.7 9.74 27.27 10.35L17.72 26.94Q17.12 27.98 16 27.98Q14.88 27.98 14.28 26.94L4.73 10.35Q4.3 9.74 4.56 9.06Q4.99 7.85 6.37 7.85z";
export const SHAPE: Record<SymbolKind, string> = { dam: SQUARE, reservoir: DROP_DOWN, sensor: TRI_DOWN, quake: CIRCLE };

/** Glyph strokes inside each symbol, same box: a dam wall seen from the side with water against it
 *  (as Maki's dam), waves, a seismogram, and the legend's quake trace. */
export const GLYPH: Record<SymbolKind, string> = {
  // less white (user, 17 Dec 2026: "เขื่อน ดูเล็ก เเละไม่เด่น เหมือนสีขาวเยอะไป"): a slimmer wall, no ground line,
  // two short waves, so the status fill carries the badge
  dam: "M8 13.4c1.3-.9 2.6.9 3.9 0s2.6-.9 3.9 0M8 18.2c1.3-.9 2.6.9 3.9 0s2.6-.9 3.9 0M18.4 9.6h2.4l4.4 13.2h-6.8z",
  reservoir: "M10.2 9.8c1.9-1.3 3.9 1.3 5.8 0s3.9-1.3 5.8 0M11.8 14c1.4-1 2.8 1 4.2 0s2.8-1 4.2 0",
  // the seismogram alone (user, 17 Dec 2026: "จัดขีดล่างออก เหลือเเต่เส้นคลื่น"), set on the triangle's
  // optical centre (y ≈ 12, a third down from its top edge) where it is widest
  sensor: "M9.46 13.87h2.06l1.38-3.1 1.98 6.19 1.98-5.5 1.46 3.61 1.03-1.2h3.27",
  quake: "M6.5 16h3l2-5 3 10 3-12 2.6 9 1.4-2h4",
};
/** Glyph parts that are filled as well as stroked (the dam wall), so they hold at 20px. */
const GLYPH_FILL: Partial<Record<SymbolKind, string>> = { dam: "M18.4 9.6h2.4l4.4 13.2h-6.8z" };

/** Pole heights in px, by peak-PGA bucket. Bucket 0 = a short neck only (the PGA layer is off). */
export const POLE = [0, 14, 24, 36, 50, 66];
export function poleBucket(pga: number, level: Level): number {
  if (level === "offline" || pga < 0.002) return 1;
  if (pga < 0.006) return 2;
  if (pga < 0.02) return 3;
  if (pga < 0.1) return 4;
  return 5;
}

/** Every site wears the dam badge (user, 22 Dec 2026: "ทำไมเขื่อนแล้วถึงเป็นรูปหยดน้ำ"): RID MIS files all of them as
 *  "เขื่อน / อ่างเก็บน้ำ" and does not tell a dam from a reservoir, and the ACC set has no network stations. */
export function siteClass(_s: Site): SiteClass {
  return "dam";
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
// the glyph on the watch yellow: a dark grey rather than navy-black, which stood apart from the white glyphs
// on the other levels (user, 17 Dec 2026: "ไอคอนเขื่อนให้เป็นสีเทาเข้ม ดำดูเเปลกเเยกเกินไป"); 6.6:1 on #f5c400
export const WATCH_INK = "#3f4650";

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
  // offline: the same silhouette, hollow (white face, grey edge and glyph), as ShakeMap and Grillo
  // draw a station without data, so it never reads as a status colour
  hollow = false,
  // the contact shadow on the ground; off for the picked badge, which rises off the map and would carry its
  // shadow up with it (user, 21 Dec 2026: "เงาของสัญลักษณ์ที่มันลอยขึ้นลงอยู่เอาออกด้วย")
  ground = true,
  // a small station triangle on the badge's corner: this dam carries instruments (user, 22 Dec 2026: "เขื่อนไหนที่มี
  // เครื่องวัดติดอยู่ก็เพิ่มให้เป็นสัญลักษณ์โชว์นิดนึง"); the same shape and colour as those the fan brings out on hover
  mark = false,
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
  if (ground) {
    const sh = g.createRadialGradient(cx, groundY, 0, cx, groundY, 9);
    sh.addColorStop(0, "rgba(6, 16, 28, 0.42)");
    sh.addColorStop(1, "rgba(6, 16, 28, 0)");
    g.fillStyle = sh;
    g.beginPath();
    g.ellipse(cx, groundY, 9, 3.2, 0, 0, Math.PI * 2);
    g.fill();
  }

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
  const face = hollow ? "#ffffff" : fill;
  const bg = g.createLinearGradient(0, 3, 0, 29);
  bg.addColorStop(0, shade(face, hollow ? 0 : 0.28));
  bg.addColorStop(0.55, face);
  bg.addColorStop(1, shade(face, hollow ? -0.12 : -0.3));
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
  if (hollow) {
    g.lineWidth = 3;
    g.strokeStyle = fill;
    g.stroke(shape);
    g.lineWidth = 1;
    g.strokeStyle = "rgba(6,16,28,0.35)";
    g.stroke(shape);
  } else {
    g.lineWidth = 2;
    g.strokeStyle = ring;
    g.stroke(shape);
  }
  // glyph with a small cast shadow so it sits in relief
  const glyph = new Path2D(GLYPH[kind]);
  const solid = GLYPH_FILL[kind] ? new Path2D(GLYPH_FILL[kind]) : null;
  const glyphInk = hollow ? fill : ink;
  g.lineCap = "round";
  g.lineWidth = 2;
  g.save();
  g.translate(0, 0.9);
  g.strokeStyle = g.fillStyle = glyphInk === "#ffffff" ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.35)";
  g.stroke(glyph);
  if (solid) g.fill(solid);
  g.restore();
  g.strokeStyle = g.fillStyle = glyphInk;
  g.stroke(glyph);
  if (solid) g.fill(solid);
  if (mark) {
    // on the lower right corner; the top right belongs to the count chip
    const tri = new Path2D(SHAPE.sensor);
    g.translate(18.6, 17.4);
    g.scale(0.48, 0.48);
    g.save();
    g.shadowColor = "rgba(6, 16, 28, 0.5)";
    g.shadowBlur = 3;
    g.shadowOffsetY = 1;
    g.lineWidth = 6;
    g.strokeStyle = ring;
    g.stroke(tri);
    g.restore();
    g.fillStyle = fill;
    g.fill(tri);
  }
  g.restore();
  return g.getImageData(0, 0, c.width, c.height);
}

export const symbolId = (
  theme: string,
  kind: SymbolKind,
  level: Level | "sel",
  pole = 0,
) => `sym-${theme}-${kind}-${level}-${pole}`;

/**
 * An earthquake on the map (user, 17 Dec 2026: "วงกลม แค่วงเดียวพอ เเละมีสีเหมือนเดิม ขอบไม่ต้องหนา เเล้วเป็นคลื่น
 * ออกมา คล้ายอุทกเหนือ"): one solid disc in its magnitude-class colour with a thin dark edge and a soft drop
 * shadow, like อุทกเหนือ's station dots; a disc of the same colour pulses out of the latest one (.qsoft in console.css).
 * Size still tells the magnitude and age still fades it. 40px logical, drawn at 2x; id by class index.
 */
export const quakeDotId = (i: number) => `quake-dot-${i}`;
/**
 * Age fades the whole disc, its colour unchanged (user, 22 Dec 2026: "ให้เหมือนกันทั้งหมด", no special ring on old
 * events, fading little by little between 24 h and 30 days; it replaced three steps). Solid through the first
 * day, then evenly down to `min` at 30 days. The one curve for the map (AGE_OPACITY in map-view.tsx), the symbol
 * key and the criteria card.
 */
export const QUAKE_FADE = { fromDay: 1, toDay: 30, min: 0.35 } as const;
export function quakeFade(days: number): number {
  const { fromDay, toDay, min } = QUAKE_FADE;
  const k = Math.min(1, Math.max(0, (days - fromDay) / (toDay - fromDay)));
  return 1 - k * (1 - min);
}
function quakeDot(colour: string): ImageData {
  const px = 2, S = 40, cx = S / 2;
  const c = document.createElement("canvas");
  c.width = c.height = S * px;
  const g = c.getContext("2d")!;
  g.scale(px, px);
  g.save();
  g.shadowColor = "rgba(6, 16, 28, 0.45)";
  g.shadowBlur = 3;
  g.shadowOffsetY = 1.5;
  g.beginPath();
  g.arc(cx, cx, 15, 0, Math.PI * 2);
  g.fillStyle = colour;
  g.fill();
  g.restore();
  g.lineWidth = 1.3;
  g.strokeStyle = "rgba(42, 29, 8, 0.75)";
  g.stroke();
  return g.getImageData(0, 0, c.width, c.height);
}

/**
 * The other RID dams, with no instrument here (user, 22 Dec 2026: "สัญลักษณ์เขื่อนทำเป็นสัญลักษณ์เหมือนเดิม"): the
 * dam's own badge, in water blue. Never green: green is a level measured by an instrument. RID MIS files
 * every row as "เขื่อน / อ่างเก็บน้ำ", so all of them wear the one badge (a drop pin for an hour, until
 * the user pointed out that a drop says reservoir).
 */
export const RID_BLUE = "#1f6fc0";
export const RID_PIN = "sym-rid";

/** Register every symbol for one theme (idempotent). */
export function addSymbols(map: MLMap, theme: string, col: SymbolColours) {
  MAG_CLASSES.forEach((m, i) => {
    if (!map.hasImage(quakeDotId(i))) map.addImage(quakeDotId(i), quakeDot(m.colour), { pixelRatio: 2 });
  });
  if (!map.hasImage(RID_PIN)) map.addImage(RID_PIN, draw("dam", RID_BLUE, "#ffffff", 0), { pixelRatio: 2 });
  for (const kind of ["dam", "reservoir", "sensor"] as const)
    for (const lv of LEVELS)
      POLE.forEach((h, i) => {
        const id = symbolId(theme, kind, lv, i);
        if (!map.hasImage(id))
          // offline is a solid grey badge like the other levels (user, 17 Dec 2026: "ทำไมออฟไลน์ ไม่เป็นพื้นหลังเทา"):
          // the hollow version tried the same day melted into the light map
          map.addImage(id, draw(kind, col[lv], col.ring, h, lv === "watch" ? WATCH_INK : "#ffffff", false, true, kind !== "sensor"), { pixelRatio: 2 });
        // the risen copy of a picked badge: no pole, no contact shadow
        if (i === 0 && !map.hasImage(`${id}-lift`))
          map.addImage(`${id}-lift`, draw(kind, col[lv], col.ring, 0, lv === "watch" ? WATCH_INK : "#ffffff", false, false, kind !== "sensor"), { pixelRatio: 2 });
      });
  // the selected epicentre takes its magnitude class colour (index = class)
  MAG_CLASSES.forEach((m, i) => {
    const q = symbolId(theme, "quake", "sel", i);
    if (!map.hasImage(q))
      map.addImage(q, draw("quake", m.colour, col.ring, 0, i <= 3 ? DARK_INK : "#ffffff"), { pixelRatio: 2 });
  });
}

/**
 * The same raised badge the map draws, as an image URL for the symbol key (user, 17 Dec 2026:
 * "สัญลักษณ์ให้เหมือนในแผนที่ด้วย เป็น 3D"): sites in the normal level colour with no pole, the earthquake as
 * its disc, the other RID dams ("rid") as their blue pin. Browser only; cached per kind.
 */
const keyUrls = new Map<SymbolKind | "rid", string>();
export function symbolImageUrl(kind: SymbolKind | "rid"): string {
  const hit = keyUrls.get(kind);
  if (hit) return hit;
  const img = kind === "quake" ? quakeDot(MAG_CLASSES[2].colour) : kind === "rid" ? draw("dam", RID_BLUE, "#ffffff", 0) : draw(kind, LEVEL_FILL.normal, "#ffffff", 0, "#ffffff", false, true, kind !== "sensor");
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")!.putImageData(img, 0, 0);
  const url = c.toDataURL("image/png");
  keyUrls.set(kind, url);
  return url;
}
