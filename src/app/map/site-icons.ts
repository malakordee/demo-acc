// Map symbols. Each kind has its own silhouette (17 Dec 2026): a dam a drop and the station
// a triangle, both standing on their point; the earthquake a disc in its magnitude colour.
// The white glyph on a dam is a 3x3 grid filled by its size class (user, 22 Dec 2026: "รูปหยดน้ำแล้วไอคอนให้เป็น
// สี่เหลี่ยม 9 ช่อง ... บ่งบอกตามขนาดของเขื่อน", after RID's Data Pooling site); on a station, a seismogram.
// On the map each site stands as a 3D pin: a shaded badge on top of a shaded pole whose height is the
// site's peak PGA (the old PGA column), with a soft contact shadow where the pole meets the ground.
// The fill carries the ICOLD level (sites) or the magnitude class (epicentre). The glyph is white, or dark
// ink on the light yellow fills, where white would not read.
import type { Map as MLMap } from "maplibre-gl";
import { INSTRUMENTS, LEVEL_FILL, MAG_CLASSES, type DamSize, type Level, type Site } from "@/lib/ewim-data";

/** a dam by its size class, an instrument, an earthquake */
export type DamKind = "large" | "medium" | "small";
export type SymbolKind = DamKind | "sensor" | "quake";
export type SiteClass = Exclude<SymbolKind, "quake">;

export const SYMBOL_TEXT: Record<SymbolKind, string> = {
  quake: "จุดศูนย์กลางแผ่นดินไหว",
  large: "เขื่อน/อ่างเก็บน้ำขนาดใหญ่",
  medium: "เขื่อน/อ่างเก็บน้ำขนาดกลาง",
  small: "เขื่อน/อ่างเก็บน้ำขนาดเล็ก",
  sensor: "สถานีตรวจวัดแผ่นดินไหว",
};

/**
 * Outline of each symbol in a 32-unit box (direction A, user 17 Dec 2026: "ลองทำจริงในแผนที่").
 * One silhouette per kind, after the conventions in use: a dam a
 * drop and the station a triangle (USGS ShakeMap draws stations as triangles). The drop and the
 * triangle stand on their point ("กลับด้าน 3 เหลี่ยมและหยดน้ำ"), so they read as pins on the spot.
 * The quake circle is only the legend's; on the map an earthquake is a neutral target (quakeMark).
 */
const CIRCLE = "M16 3a13 13 0 1 0 0 26a13 13 0 1 0 0-26z";
const DROP_DOWN = "M16 28.8C16 28.8 5.5 17.4 5.5 11.6a10.5 10.5 0 0 1 21 0C26.5 17.4 16 28.8 16 28.8z";
// 86% of the first triangle (user, 17 Dec 2026: "สามเหลี่ยมดูใหญ่ไป ปรับให้เท่ากับอันอื่น"): about as wide as
// the drop, its point still on the foot
const TRI_DOWN =
  "M6.37 7.85H25.63Q27.01 7.85 27.44 9.06Q27.7 9.74 27.27 10.35L17.72 26.94Q17.12 27.98 16 27.98Q14.88 27.98 14.28 26.94L4.73 10.35Q4.3 9.74 4.56 9.06Q4.99 7.85 6.37 7.85z";
export const SHAPE: Record<SymbolKind, string> = { large: DROP_DOWN, medium: DROP_DOWN, small: DROP_DOWN, sensor: TRI_DOWN, quake: CIRCLE };

/** The size grid on a dam: how many cells a side are filled, from the lower left corner (9, 4 or 1). */
export const GRID_SIDE: Record<DamKind, number> = { large: 3, medium: 2, small: 1 };
const isDam = (kind: SymbolKind): kind is DamKind => kind in GRID_SIDE;
/** its cells in the 32-unit box, centred on the drop's head */
function gridPath(side: number, on: boolean): string {
  const CELL = 3.5, STEP = 4.5, X = 16 - 6.25, Y = 11.7 - 6.25;
  let d = "";
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      if ((c < side && r > 2 - side) === on) d += `M${X + c * STEP} ${Y + r * STEP}h${CELL}v${CELL}h-${CELL}z`;
  return d;
}

/** What each symbol carries, same box: a dam its filled cells, a station a seismogram, the legend's quake a trace. */
export const GLYPH: Record<SymbolKind, string> = {
  large: gridPath(3, true),
  medium: gridPath(2, true),
  small: gridPath(1, true),
  // the seismogram alone (user, 17 Dec 2026: "จัดขีดล่างออก เหลือเเต่เส้นคลื่น"), set on the triangle's
  // optical centre (y ≈ 12, a third down from its top edge) where it is widest
  sensor: "M9.46 13.87h2.06l1.38-3.1 1.98 6.19 1.98-5.5 1.46 3.61 1.03-1.2h3.27",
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

/** The pin of a size class; every site is a dam (the ACC set has no network stations). */
export const DAM_KIND: Record<DamSize, DamKind> = { ใหญ่: "large", กลาง: "medium", เล็ก: "small" };
export function siteClass(s: Site): SiteClass {
  return DAM_KIND[s.size];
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

/** How many instruments a dam has, on its pin: a disc (a pill from two digits, growing
 *  to the right) in the level's colour (user, 22 Dec 2026: "กลมๆที่อยู่ที่สัญลักษณ์เขื่อน ลองเปลี่ยนเป็นตัวเลขให้ที"; it
 *  replaced one dot per instrument, tried the same day). */
const COUNT_R = 6.8;
const COUNT_PAD = { side: 7, top: 6 };
function drawCount(g: CanvasRenderingContext2D, cx: number, cy: number, label: string, fill: string, ring: string, ink: string) {
  const more = (label.length - 1) * 5.5;
  g.save();
  g.beginPath();
  g.roundRect(cx - COUNT_R, cy - COUNT_R, COUNT_R * 2 + more, COUNT_R * 2, COUNT_R);
  g.shadowColor = "rgba(6, 16, 28, 0.5)";
  g.shadowBlur = 3;
  g.shadowOffsetY = 1;
  g.lineWidth = 3;
  g.strokeStyle = ring;
  g.stroke();
  g.shadowColor = "transparent";
  g.fillStyle = fill;
  g.fill();
  g.fillStyle = ink;
  g.font = "700 11px Sarabun, system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillText(label, cx + more / 2, cy + 3.8);
  g.restore();
}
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
  // how many instruments the dam has, on its pin (user, 22 Dec 2026: drawCount)
  count: number | null = null,
): ImageData {
  const px = 2;
  const neck = pole > 0 ? pole : 0;
  const H = BADGE + neck + FOOT;
  const c = document.createElement("canvas");
  // a pin with its number needs room for it past the drop's shoulder: on both sides, so the point stays centred
  const side = count === null ? 0 : COUNT_PAD.side, top = count === null ? 0 : COUNT_PAD.top;
  c.width = (W + side * 2) * px;
  c.height = (H + top) * px;
  const g = c.getContext("2d")!;
  g.scale(px, px);
  g.translate(side, top);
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
  bg.addColorStop(0, shade(face, hollow ? 0 : isDam(kind) ? 0.08 : 0.28));
  bg.addColorStop(0.55, face);
  bg.addColorStop(1, shade(face, hollow ? -0.12 : -0.3));
  g.fillStyle = bg;
  g.fill(shape);
  g.restore();
  g.save();
  g.clip(shape);
  // gloss on the upper half
  const gl = g.createLinearGradient(0, 3, 0, 17);
  // quieter on a dam: a bright top washed out the difference between its full and empty cells
  gl.addColorStop(0, `rgba(255,255,255,${isDam(kind) ? 0.12 : 0.38})`);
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
  const glyphInk = hollow ? fill : ink;
  if (isDam(kind)) {
    // the empty cells stay faintly there, so four or one reads as a part of nine
    g.fillStyle = glyphInk;
    g.save();
    g.globalAlpha = 0.2;
    g.fill(new Path2D(gridPath(GRID_SIDE[kind], false)));
    g.restore();
    g.fill(glyph);
  } else {
    g.lineCap = "round";
    g.lineWidth = 2;
    g.save();
    g.translate(0, 0.9);
    g.strokeStyle = glyphInk === "#ffffff" ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.35)";
    g.stroke(glyph);
    g.restore();
    g.strokeStyle = glyphInk;
    g.stroke(glyph);
  }
  if (count !== null) drawCount(g, 30.5, 4.5, String(count), fill, ring, ink);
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
 * same drop with its size grid, in water blue. Never green: green is a level measured by an instrument.
 */
export const RID_BLUE = "#1f6fc0";
/** The same water blue held back, for these pins at rest: a dam with no instrument must not stand out like one that
 *  has some (user, 22 Dec 2026: "ทำให้ไม่ต้องเด่นเท่าเขื่อนที่มีเครื่องวัด"). Opaque, so it reads on every heatmap colour. */
const RID_QUIET = "#4f7ba8";
/** A flat drop: a thin soft rim, no bevel, gloss or ground shadow. Same box as draw(). Without a kind, no size grid:
 *  zoomed out the cells are too small to read. */
function drawQuiet(kind: DamKind | null): ImageData {
  const px = 2, H = BADGE + FOOT;
  const c = document.createElement("canvas");
  c.width = W * px;
  c.height = H * px;
  const g = c.getContext("2d")!;
  g.scale(px, px);
  g.translate((W - BADGE) / 2, 0);
  const shape = new Path2D(SHAPE.large);
  g.fillStyle = RID_QUIET;
  g.fill(shape);
  g.lineJoin = "round";
  g.lineWidth = 1.6;
  g.strokeStyle = "rgba(255,255,255,0.72)";
  g.stroke(shape);
  if (kind) {
    g.fillStyle = "rgba(255,255,255,0.2)";
    g.fill(new Path2D(gridPath(GRID_SIDE[kind], false)));
    g.fillStyle = "rgba(255,255,255,0.88)";
    g.fill(new Path2D(GLYPH[kind]));
  }
  return g.getImageData(0, 0, c.width, c.height);
}
/** by MIS size value: 3 large, 2 medium, 1 small */
export const RID_PINS: Record<number, string> = { 1: "sym-rid-small", 2: "sym-rid-medium", 3: "sym-rid-large" };
export const RID_PLAIN = "sym-rid-plain";

/** the most instruments on one dam: a pin image is drawn for every number up to it */
const MAX_PER_DAM = Math.max(...Object.values(INSTRUMENTS.reduce<Record<string, number>>((n, i) => ({ ...n, [i.siteId]: (n[i.siteId] ?? 0) + 1 }), {})));

/** The same picture at half the pixels, smoothly reduced. The map shrinks an image with no smoothing of its own, and
 *  a zoomed-out pin's size grid broke into dashes on an ordinary screen. */
function half(img: ImageData): ImageData {
  const from = document.createElement("canvas");
  from.width = img.width;
  from.height = img.height;
  from.getContext("2d")!.putImageData(img, 0, 0);
  const to = document.createElement("canvas");
  to.width = Math.round(img.width / 2);
  to.height = Math.round(img.height / 2);
  const g = to.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(from, 0, 0, to.width, to.height);
  return g.getImageData(0, 0, to.width, to.height);
}

/** Register every symbol for one theme (idempotent). */
export function addSymbols(map: MLMap, theme: string, col: SymbolColours) {
  MAG_CLASSES.forEach((m, i) => {
    if (!map.hasImage(quakeDotId(i))) map.addImage(quakeDotId(i), quakeDot(m.colour), { pixelRatio: 2 });
  });
  for (const kind of ["large", "medium", "small", null] as const) {
    const id = kind ? `sym-rid-${kind}` : RID_PLAIN;
    if (map.hasImage(id)) continue;
    const pin = drawQuiet(kind);
    map.addImage(id, pin, { pixelRatio: 2 });
    map.addImage(`${id}-far`, half(pin), { pixelRatio: 1 });
    // under the pointer it comes up to full strength
    if (kind) map.addImage(`${id}-hot`, draw(kind, RID_BLUE, "#ffffff", 0), { pixelRatio: 2 });
  }
  for (const kind of ["large", "medium", "small", "sensor"] as const)
    for (const lv of LEVELS)
      POLE.forEach((h, i) => {
        const id = symbolId(theme, kind, lv, i);
        if (!map.hasImage(id))
          // offline is a solid grey badge like the other levels (user, 17 Dec 2026: "ทำไมออฟไลน์ ไม่เป็นพื้นหลังเทา"):
          // the hollow version tried the same day melted into the light map
          map.addImage(id, draw(kind, col[lv], col.ring, h, lv === "watch" ? WATCH_INK : "#ffffff", false, true), { pixelRatio: 2 });
        // the risen copy of a picked badge: no pole, no contact shadow
        if (i === 0 && !map.hasImage(`${id}-lift`))
          map.addImage(`${id}-lift`, draw(kind, col[lv], col.ring, 0, lv === "watch" ? WATCH_INK : "#ffffff", false, false), { pixelRatio: 2 });
        // a dam on its own: the same badge with its number of instruments (id + "-n2")
        if (i === 0 && kind !== "sensor")
          for (let n = 1; n <= MAX_PER_DAM; n++)
            for (const lift of [false, true]) {
              const nid = `${id}-n${n}${lift ? "-lift" : ""}`;
              if (!map.hasImage(nid)) map.addImage(nid, draw(kind, col[lv], col.ring, 0, lv === "watch" ? WATCH_INK : "#ffffff", false, !lift, n), { pixelRatio: 2 });
            }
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
 * "สัญลักษณ์ให้เหมือนในแผนที่ด้วย เป็น 3D"): a measured dam in blue like one without an instrument, but at
 * full strength and with its number (user, 22 Dec 2026: "เปลี่ยนเป็นสีฟ้าเหมือนไม่มีเครื่องวัด"), the earthquake as
 * its disc, the other RID dams ("rid") as their blue pin. Browser only; cached per kind.
 */
const keyUrls = new Map<SymbolKind | "rid", string>();
export function symbolImageUrl(kind: SymbolKind | "rid"): string {
  const hit = keyUrls.get(kind);
  if (hit) return hit;
  const img = kind === "quake" ? quakeDot(MAG_CLASSES[2].colour) : kind === "rid" ? drawQuiet("large") : draw(kind, kind === "sensor" ? LEVEL_FILL.normal : RID_BLUE, "#ffffff", 0, "#ffffff", false, true, kind === "sensor" ? null : 2);
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")!.putImageData(img, 0, 0);
  const url = c.toDataURL("image/png");
  keyUrls.set(kind, url);
  return url;
}
