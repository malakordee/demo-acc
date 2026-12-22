"use client";

import { useEffect, useRef, useState } from "react";
import { Map as MLMap, Marker, ScaleControl, Popup, prewarm, setWorkerUrl, type GeoJSONSource, type StyleSpecification, type MapLayerMouseEvent, type MapGeoJSONFeature } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import FOCUS from "@/lib/focus-region.json";
import PLACES from "@/lib/place-labels.json";
import PROVINCES from "@/lib/thai-provinces.json";
import { ago, assessedPga, heatDams, type HeatFrom, levelFor, FAULT_ATTRIBUTION, FAULT_LINES_PATH, FAULT_ZONES, LEVEL_FILL, LEVEL_TEXT, MAG_CLASSES, MAG_STROKE, QUAKES, SHAKE_STOPS, SITE_BY_ID, fmtG, icoldRadiusKm, readings as eventReadings, thaiDateTime, type Level, type Quake, type Reading } from "@/lib/ewim-data";
import { W as IMG_W, GLYPH, SHAPE, RID_BLUE, RID_PINS, WATCH_INK, quakeDotId, QUAKE_FADE, SYMBOL_TEXT, addSymbols, poleBucket, siteClass, symbolId, type SymbolColours } from "./site-icons";
import { asset } from "@/lib/base-path";
import { SUN_LIGHT, attachGlobeSpace } from "./globe-space";

export type BasemapId = "plain" | "satellite" | "terrain" | "streets";
export type HeatMode = "off" | "shake";
export interface LayerState {
  heat: HeatMode;
  faults: boolean;
  /** fault zones switched off in the legend */
  faultsHidden: string[];
  icold: boolean;
  columns: boolean;
  terrain: boolean;
  globe: boolean;
  focus: boolean;
  /** every other RID dam and reservoir (RID MIS), the ones with no instrument in this system */
  ridDams: boolean;
  /** which reading of each dam the heatmap takes */
  heatFrom: HeatFrom;
  /** their RID size classes switched off in the filter: 1 เล็ก, 2 กลาง, 3 ใหญ่ */
  ridHidden: number[];
}
export interface MapApi {
  zoomIn(): void;
  zoomOut(): void;
  resetView(): void;
  resetNorth(): void;
  /** frame the event again with the current padding (the full detail opened or closed) */
  frameQuake(q: Quake): void;
}

/** the map's theme (user, 13 Dec 2026): a light and a dark map; panes and cards stay light in both */
export type MapTheme = "light" | "dark";
type Theme = MapTheme;

// Map colours follow the console's order of share: white (Thailand, labels' halos) > grey (the basemap,
// the neighbours' shade, province lines, relief) > blue (Thailand's outline, sea names, selection) >
// blue (the ICOLD ring around the selected event). Data colours (magnitude, status, shaking, fault zones)
// keep their own scales.
const PALETTE = {
  // light map: the steel-tinted grey canvas with brown borders, as it was before the dark map
  light: {
    ...LEVEL_FILL,
    stroke: "#ffffff",
    qStroke: "#1c2229",
    shakeOpacity: 0.82,
    faultCasing: "rgba(255,255,255,0.9)",
    icold: "#1d5fa8",
    shadow: "#2a2f35",
    // lit slopes in a pale steel, not white, so the relief does not bleach the map up to the panes' white
    highlight: "#dde4ec",
    sky: "#000000",
    horizon: "#0a1626",
    fog: "#4f7fb5",
    outside: "#0f2844",
    outsideOpacity: 0.94,
    land: "#566170",
    landOpacity: 0.96,
    countryLine: "#e2d3bf",
    thai: "#6b4423",
    province: "#8a6a4c", regionProvince: "#cdb79c",
    provinceHalo: "#ffffff",
    border: "#5d656e",
    select: "#6b4423",
    label: { th: "#1c2229", intl: "#c9ced4", country: "#eef0f2", sea: "#9cc3ea", halo: "rgba(255,255,255,0.94)", haloOut: "rgba(12,15,19,0.85)" },
  },
  dark: {
    ...LEVEL_FILL,
    // the old dark-theme colours (user, 13 Dec 2026: "เปลี่ยนแผนที่เป็นสีเหมือนก่อนหน้าที่ใช้ธีมมืด
    // ... เอาเฉพาะแผนที่"); every pane, card and control around it stays light
    offline: "#8a8f96",
    stroke: "#0e151d",
    qStroke: "#e6eef8",
    shakeOpacity: 0.62,
    faultCasing: "rgba(6,10,15,0.85)",
    icold: "#7fb0e8",
    shadow: "#000000",
    highlight: "#7a8796",
    // space around the globe stays black (user, 13 Dec 2026)
    sky: "#000000",
    horizon: "#1b2738",
    fog: "#1b2738",
    outside: "#05090e",
    outsideOpacity: 0.5,
    // neighbours' land: a faint lift off the shaded water so land and sea stay apart
    land: "#2a323b",
    landOpacity: 0.45,
    countryLine: "#7d8894",
    thai: "#5f9ee6",
    province: "#9bb3cc", regionProvince: "#4f5a66",
    provinceHalo: "#05090e",
    border: "#5d656e",
    select: "#5f9ee6",
    label: { th: "#f1f4f7", intl: "#a9b2bc", country: "#9aa4ae", sea: "#86abd2", halo: "rgba(8,13,19,0.9)", haloOut: "rgba(8,13,19,0.9)" },
  },
} as const;

const DAY = 86_400_000;

// The map is about Thailand and the neighbours whose earthquakes reach it (the อุทกเหนือ approach):
//  · WATCH is the farthest view: Thailand and the countries whose earthquakes reach it (Myanmar, Laos,
//    Cambodia, Vietnam, Malaysia, the Andaman–Sumatra subduction zone);
//    minZoom is recomputed on resize so zooming out stops there (after the opening flight);
//  · maxBounds keeps panning around the region once the opening flight has landed;
//  · HOME is the default view: Thailand whole with the neighbours around it, slightly tilted. The map
//    opens on the whole globe and flies in to HOME (user's call, 12 Dec 2026); "มุมมองรวมประเทศไทย" returns there.
// centred on Thailand's own box (97.34–105.64°E, 5.61–20.46°N), so with the criteria panel closed on load the
// country sits in the middle of the open map between the event column and the controls (user, 21 Dec 2026:
// "ให้แผนที่ประเทศไทยอยู่ตรงกลางๆพื้นที่ว่าง"); the box was 94–108.5°E, a quarter degree west of it
const HOME: [[number, number], [number, number]] = [[94.24, 5.04], [108.74, 21.04]];
// an event is seen nearly from above, so the colours read as circles as they spread (user, 22 Dec 2026: "ให้เป็นมุมบน
// กว่านี้หน่อย ให้เห็นวง heat map"; was pitch 50, bearing −10)
const QUAKE_CAM = { pitch: 18, bearing: 0 };
const HOME_CAM = { pitch: 30, bearing: -6 };
const WATCH: [[number, number], [number, number]] = [[91.5, -2.5], [109.5, 26.5]];
const PAN_BOX: [[number, number], [number, number]] = [[80, -12], [121, 34]];

function raster(tiles: string[], attribution: string, maxzoom = 19) {
  return { type: "raster" as const, tiles, tileSize: 256, attribution, maxzoom };
}

/** zoom at which the globe's disc fills ~78% of the shorter side of the map */
const globeZoom = (el: HTMLElement) => Math.log2((0.78 * Math.min(el.clientWidth, el.clientHeight) * Math.PI) / 512);
type PaintKey = Parameters<MLMap["getPaintProperty"]>[1];
/** layers and paint properties that stay hidden on the opening globe and fade in with the zoom */
// dam and station badges, one symbol layer per ICOLD level, worst on top. MapLibre places symbol
// layers top-down across the whole view, but a sort key only orders badges inside one tile, so a green
// badge in a neighbouring tile used to take the spot of a yellow one (user, 13 Dec 2026). With a layer
// per level, alarm and watch badges are always placed before any green or offline one.
const SITE_ICON_LAYERS = ["site-icon-alarm", "site-icon-watch", "site-icon"] as const;
// every badge shows (user, 17 Dec 2026: "สัญลักษณ์ทุกอันบนแผนที่ให้แสดงทั้งหมด ไม่ต้องหายไปแล้ว ถ้าทับกันเองจริงๆ
// ให้แสดงเป็นตัวเลข พอซูม+ แล้วแสดงแยกออกมา"): the badges come from a clustered copy of the sites
// ("sites-c"), so the ones that would sit on top of each other merge into one badge with their number
// (site-cluster); the rest stand on their own, never pushed off by a neighbour. Zooming in splits them.
const NOT_CLUSTER = ["!", ["has", "point_count"]];
const SITE_ICON_FILTER: Record<(typeof SITE_ICON_LAYERS)[number], unknown[]> = {
  "site-icon-alarm": ["all", NOT_CLUSTER, ["==", ["get", "level"], "alarm"]],
  "site-icon-watch": ["all", NOT_CLUSTER, ["==", ["get", "level"], "watch"]],
  "site-icon": ["all", NOT_CLUSTER, ["!", ["in", ["get", "level"], ["literal", ["alarm", "watch"]]]]],
};
/** how close (px) two badges may stand before they merge: their 24px faces overlap by about half */
const CLUSTER_PX = 18;
const CLASS_BY_INDEX = ["small", "medium", "large", "sensor"] as const;
/** a merged badge shows its worst member: key = level rank × 10 + class index, the largest wins */
const CLUSTER_KEY = ["+", ["*", ["get", "rank"], 10], ["match", ["get", "cls"], "small", 0, "medium", 1, "large", 2, 3]];
const clusterIcon = (theme: Theme) =>
  ["concat", `sym-${theme}-`,
    ["match", ["%", ["get", "worst"], 10], 0, "small", 1, "medium", 2, "large", "sensor"], "-",
    ["match", ["floor", ["/", ["get", "worst"], 10]], 3, "alarm", 2, "watch", 1, "normal", "offline"], "-0"] as unknown as string;
/** The other RID dams (user, 22 Dec 2026): context, not readings. The dam's drop in water blue, never a status
 *  colour, so a dam without an instrument never looks measured. Merged into numbered discs zoomed out. */
const RID_LAYERS = ["rid-cluster", "rid-cluster-count", "rid-pin"] as const;
/** pin scale by RID size class (เล็ก 1, กลาง 2, ใหญ่ 3), and how it grows with the zoom like the site badges */
const RID_SCALE: Record<number, number> = { 1: 0.76, 2: 0.86, 3: 0.95 };
const RID_ZOOM: [number, number][] = [[4, 0.7], [7, 1], [10, 1.15]];
const RID_SIZE_TEXT: Record<number, string> = { 1: "ขนาดเล็ก", 2: "ขนาดกลาง", 3: "ขนาดใหญ่" };
type RidDam = { name: string; size: number; province: string; district?: string; year?: number; height?: number; cap?: number; twin?: string };
/** the merged badge's number: the sites it holds, or with statuses filtered the instruments, as the status bar counts */
/** A merged badge's number is the instruments of all it holds, in its worst level's colour, so every number on the
 *  measured pins means one thing at every zoom and the map adds up to the status bar (user, 22 Dec 2026: "กลัวจะไปซ้ำ
 *  กับการซูมออก"); how many dams it holds is in its tooltip. */
const clusterCount = (theme: Theme) =>
  ["concat", `cnt-${theme}-`, ["match", ["floor", ["/", ["get", "worst"], 10]], 3, "alarm", 2, "watch", 1, "normal", "offline"], "-", ["get", "nsum"]] as unknown as string;
const REVEAL: [string, PaintKey][] = [
  ...[0, 1, 2, 3, 4, 5, 6].map((i) => [`lbl-${i}`, "text-opacity"] as [string, PaintKey]),
  ["quake-dot", "circle-opacity"],
  ["quake-dot", "circle-stroke-opacity"],
  ["quake-sel", "circle-stroke-opacity"],
  ["quake-mark", "icon-opacity"],
  ["quake-epi", "icon-opacity"],
  ...SITE_ICON_LAYERS.map((id) => [id, "icon-opacity"] as [string, PaintKey]),
  ["site-cluster", "icon-opacity"],
  ["site-cluster-count", "icon-opacity"],
  ["rid-cluster", "circle-opacity"],
  ["rid-cluster", "circle-stroke-opacity"],
  ["rid-cluster-count", "text-opacity"],
  ["rid-pin", "icon-opacity"],
  ["faults", "line-opacity"],
  ["faults-casing", "line-opacity"],
  ["icold-fill", "fill-opacity"],
  ["icold-line", "line-opacity"],
  ["columns", "fill-extrusion-opacity"],
  ["shake", "raster-opacity"],
  ["provinces-halo", "line-opacity"],
  ["provinces", "line-opacity"],
  ["region-provinces", "line-opacity"],
  ["region-countries", "line-opacity"],
];
/** Wraps a paint value so it is 0 below z0 and its own value from z1 on. A value that is already a zoom
 *  curve keeps its stops past z1 (zoom may only appear once, at the top of an expression). */
function fadeIn(v: unknown, z0: number, z1: number): never {
  const curve = (pairs: [number, unknown][]) => ["interpolate", ["linear"], ["zoom"], z0, 0, ...pairs.flat()] as never;
  if (Array.isArray(v) && v[0] === "interpolate" && Array.isArray(v[2]) && v[2][0] === "zoom") {
    const stops: [number, number][] = [];
    for (let i = 3; i < v.length; i += 2) stops.push([v[i] as number, v[i + 1] as number]);
    const at = (z: number) => {
      if (z <= stops[0][0]) return stops[0][1];
      for (let i = 1; i < stops.length; i++) {
        const [za, a] = stops[i - 1], [zb, b] = stops[i];
        if (z <= zb) return a + ((b - a) * (z - za)) / (zb - za);
      }
      return stops[stops.length - 1][1];
    };
    return curve([[z1, at(z1)], ...stops.filter(([z]) => z > z1)]);
  }
  return curve([[z1, v ?? 1]]);
}
const smooth = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function baseStyle(theme: Theme): StyleSpecification {
  const esri = (path: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/${path}/MapServer/tile/{z}/{y}/{x}`;
  const esriAttr = "แผนที่ฐาน © Esri, HERE, Garmin, © OpenStreetMap contributors";
  return {
    version: 8,
    projection: { type: "globe" },
    // a low sun behind the opening globe lights its atmosphere from one side (see globe-space.ts)
    light: SUN_LIGHT,
    glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
    sources: {
      "b-light": raster([esri("Canvas/World_Light_Gray_Base")], esriAttr, 16),
      "b-dark": raster([esri("Canvas/World_Dark_Gray_Base")], esriAttr, 16),
      "b-streets": raster([esri("World_Street_Map")], esriAttr),
      "b-satellite": raster(["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], "ภาพ © Esri, Maxar, Earthstar Geographics"),
      "b-terrain": raster(["a", "b", "c"].map((s) => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`), "© OpenTopoMap (CC-BY-SA) © OpenStreetMap contributors", 17),
      dem: { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], tileSize: 256, encoding: "terrarium", maxzoom: 14, attribution: "ความสูง: Mapzen Terrain Tiles" },
      "dem-hill": { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], tileSize: 256, encoding: "terrarium", maxzoom: 14 },
    },
    layers: [
      // the globe shows this before any tile arrives, so it starts in the theme's colour
      { id: "bg", type: "background", paint: { "background-color": "#0f2844" } },
      // the light grey canvas, toned down to a cool blue-grey: at 0.92 it was near white and the white panes
      // melted into it (user, 21 Dec 2026: "แผนที่มันดูขาวกลืนกันกับ UI"); a little of the navy "bg" shows
      // through the raster so the grey leans steel blue, a clear step below the white cards
      { id: "b-light", type: "raster", source: "b-light", layout: { visibility: "none" }, paint: { "raster-brightness-max": 0.8, "raster-brightness-min": 0.08, "raster-contrast": 0.1, "raster-saturation": -0.4, "raster-opacity": 0.9 } },
      { id: "b-dark", type: "raster", source: "b-dark", layout: { visibility: "none" } },
      { id: "b-streets", type: "raster", source: "b-streets", layout: { visibility: "none" } },
      { id: "b-satellite", type: "raster", source: "b-satellite", layout: { visibility: "none" } },
      { id: "b-terrain", type: "raster", source: "b-terrain", layout: { visibility: "none" } },
      { id: "hillshade", type: "hillshade", source: "dem-hill", paint: { "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 4, 0, 4.7, 0.32, 7, 0.45] } },
    ],
  };
}

// ---------- place labels ----------
// Thailand: provinces in Thai, the strongest text on the map. Neighbours: country names in Thai, their
// cities in their own romanised names, quieter. Seas in blue italic. The Esri reference layer (English
// everywhere) is off; each label is drawn on a canvas so Thai vowels and tone marks stack correctly.
type LabelKind = "th" | "intl" | "country" | "sea";
type Place = { id: string; text: string; lng: number; lat: number; kind: LabelKind; tier: number };
const LABELS = PLACES.labels as Place[];
const LABEL_FONT: Record<LabelKind, (tier: number) => string> = {
  th: (t) => (t === 0 ? "700 16px" : t === 1 ? "700 14px" : "600 13px"),
  intl: (t) => (t === 1 ? "600 12.5px" : "500 12px"),
  country: () => "600 15px",
  sea: () => "italic 500 13px",
};
// [kind, tier ≤, minzoom, maxzoom]: zoomed out, only the main names; provinces fill in as you zoom
const LABEL_LAYERS: [LabelKind, number[], number, number][] = [
  ["sea", [0], 0, 9],
  ["country", [0], 0, 8.5],
  // islands and coasts named with their country (Andaman, Nicobar, Sumatra, southern Myanmar) only from z6
  ["country", [1], 6, 9],
  ["intl", [1], 4.5, 24],
  ["intl", [2], 6.8, 24],
  ["th", [0, 1], 0, 24],
  ["th", [2], 5.4, 24],
  ["th", [3], 6.4, 24],
];
/** where a blocked name may stand, in em from its point: each side close by, then again a little further out */
const LABEL_STEPS = ["center", [0, 0], ...[0.9, 1.8].flatMap((d) => {
  const k = d * 0.7;
  return ["bottom", [0, -d], "top", [0, d], "right", [-d, 0], "left", [d, 0], "bottom-right", [-k, -k], "bottom-left", [k, -k], "top-right", [-k, k], "top-left", [k, k]];
})] as unknown as [];
const labelLayout = (theme: Theme) => ({ "text-field": ["format", ["image", labelId(theme)], {}] as unknown as string });
const labelId = (theme: Theme) => ["concat", `lbl-${theme}-`, ["get", "id"]] as unknown as string;
const labelFC = {
  type: "FeatureCollection" as const,
  features: LABELS.map((l) => ({ type: "Feature" as const, properties: { id: l.id, kind: l.kind, tier: l.tier }, geometry: { type: "Point" as const, coordinates: [l.lng, l.lat] } })),
};
function drawLabel(l: Place, family: string, c: { ink: string; halo: string }): ImageData {
  const px = 2;
  const font = `${LABEL_FONT[l.kind](l.tier)} ${family}`;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const spacing = l.kind === "country" ? 2 : 0;
  const w = Math.ceil(probe.measureText(l.text).width + spacing * l.text.length) + 10;
  const size = parseFloat(LABEL_FONT[l.kind](l.tier).split(" ").find((t) => t.endsWith("px"))!);
  const h = Math.ceil(size * 1.9) + 6;
  const cv = document.createElement("canvas");
  cv.width = w * px;
  cv.height = h * px;
  const g = cv.getContext("2d")!;
  g.scale(px, px);
  g.font = font;
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 3.2;
  g.strokeStyle = c.halo;
  g.strokeText(l.text, w / 2, h / 2 + 1);
  g.fillStyle = c.ink;
  g.fillText(l.text, w / 2, h / 2 + 1);
  return g.getImageData(0, 0, cv.width, cv.height);
}
async function addLabelImages(map: MLMap) {
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  for (const theme of ["light", "dark"] as const) {
    const col = PALETTE[theme].label;
    for (const l of LABELS) {
      const id = `lbl-${theme}-${l.id}`;
      if (!map.hasImage(id)) map.addImage(id, drawLabel(l, family, { ink: col[l.kind], halo: l.kind === "th" ? col.halo : col.haloOut }), { pixelRatio: 2 });
    }
  }
}

// Outside Thailand everything gets one even shade: the neighbours stay readable for their quakes,
// Thailand alone is clear and outlined.
const OUTSIDE_THAI = {
  type: "Feature" as const,
  properties: {},
  geometry: {
    type: "Polygon" as const,
    coordinates: [
      // the whole world (the map opens on the globe), Thailand cut out
      [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]],
      ...(FOCUS.thailand.geometry as GeoJSON.MultiPolygon).coordinates.map((poly) => poly[0]),
    ],
  },
};

/** each zone in its own colour (the legend in the layers panel uses the same table) */
const faultColour = (theme: Theme) =>
  ["match", ["get", "zone"], ...FAULT_ZONES.flatMap((z) => [z.zone, z[theme]]), "#475569"] as unknown as string;

function circlePolygon(lng: number, lat: number, km: number, steps = 96): [number, number][] {
  const out: [number, number][] = [];
  const dLat = km / 110.574;
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    out.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return out;
}

const empty = { type: "FeatureCollection" as const, features: [] };

/** A steady 0–1 offset per event, so the ripples of neighbouring epicentres don't beat in step. */
function phaseOf(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

function quakeFC(quakes: Quake[], now: number) {
  return {
    type: "FeatureCollection" as const,
    features: quakes.map((q) => ({
      type: "Feature" as const,
      id: q.id,
      properties: { id: q.id, mag: q.mag, age: now - q.time, place: q.place, depth: q.depthKm, time: q.time, phase: phaseOf(q.id) },
      geometry: { type: "Point" as const, coordinates: [q.lng, q.lat] },
    })),
  };
}

const SYMBOL_COLOURS: Record<Theme, SymbolColours> = {
  light: { ...LEVEL_FILL, ring: "#ffffff" },
  dark: { ...LEVEL_FILL, ring: "#ffffff" },
};

// quake dots: colour by magnitude class. Age fades the disc and the plain circle under it
// along one curve, quakeFade in site-icons.ts, written here as a map expression
const MAG_COLOUR = ["step", ["get", "mag"], MAG_CLASSES[0].colour, ...MAG_CLASSES.slice(1).flatMap((m) => [m.min, m.colour])] as unknown as string;
const AGE_OPACITY = ["interpolate", ["linear"], ["get", "age"], QUAKE_FADE.fromDay * DAY, 1, QUAKE_FADE.toDay * DAY, QUAKE_FADE.min] as unknown as number;

// ---------- shaking surface ----------
// A colour over the whole of Thailand, estimated between the dams from the PGA each measured in the selected
// event (user, 22 Dec 2026: "ใช้จุดศูนย์กลางเป็นเขื่อนแทน", then "ให้สีแผ่ไปทั่วพื้นแผนที่ประเทศไทยเลย"; before that,
// one field spread from the epicentre). Only dams with a live instrument are data, all of them whatever the
// level filter hides, so the surface never shifts with the filter. It stops at Thailand's outline.
type Corners = [[number, number], [number, number], [number, number], [number, number]];
const THAI_RINGS = (FOCUS.thailand.geometry as GeoJSON.MultiPolygon).coordinates.flat();
const SHAKE_BOX = (() => {
  const lng = THAI_RINGS.flatMap((r) => r.map((c) => c[0])), lat = THAI_RINGS.flatMap((r) => r.map((c) => c[1]));
  return { w: Math.min(...lng), e: Math.max(...lng), s: Math.min(...lat), n: Math.max(...lat) };
})();
const SHAKE_CORNERS: Corners = [[SHAKE_BOX.w, SHAKE_BOX.n], [SHAKE_BOX.e, SHAKE_BOX.n], [SHAKE_BOX.e, SHAKE_BOX.s], [SHAKE_BOX.w, SHAKE_BOX.s]];
const SHAKE_W = 1100; // px of the image, about 0.8 km each: the outline's sharpness
const SHAKE_CELL = 8; // px per computed cell, about 6 km: the colour is smooth, so it is computed coarse
const SHAKE_NEAR_KM = 60; // a dam's own circle: at this distance 37% of it is left over the colour around
const SHAKE_WIDE_KM = 160; // the colour around: a loose mean of the dams about this near
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const SHAKE_RGB = SHAKE_STOPS.map(([v, c]) => {
  const n = parseInt(c.slice(1), 16);
  return [Math.log10(v), (n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
});
/** Colour of a log10 PGA, opaque: one strength over the whole country. */
function shakeRgba(v: number): number[] {
  const i = SHAKE_RGB.findIndex((s) => v <= s[0]);
  if (i < 1) return [...SHAKE_RGB[i ? SHAKE_RGB.length - 1 : 0].slice(1), 255];
  const a = SHAKE_RGB[i - 1], b = SHAKE_RGB[i], t = (v - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t, 255];
}
/** log10 PGA along one parallel, from the dams'. Two steps, each a weighted mean, so nowhere reads above the
 *  dams around it: a loose mean of the dams nearby, falling to the not-felt line far from all of them, then on
 *  top each dam's own circle, k = exp(-(r / SHAKE_NEAR_KM)²) of the way to its value (weight k / (1 - k), endless at
 *  the dam: every dam keeps exactly its own). A high dam fades alike on every side; nothing is carried on past it. */
function shakeSurface(dams: { lng: number; lat: number; pga: number }[]) {
  const floor = SHAKE_RGB[0][0];
  const pts = dams.map((d) => ({ ...d, v: Math.max(floor, Math.log10(d.pga)) }));
  return (lat: number) => {
    // true km from each dam, east and north of it, so a circle is a circle on the map
    const row = pts.map((p) => ({ lng: p.lng, v: p.v, kx: 111.2 * Math.cos(((lat + p.lat) * Math.PI) / 360), y2: ((lat - p.lat) * 111.2) ** 2 }));
    return (lng: number) => {
      let wide = floor * 0.15, ww = 0.15, near = 0, nw = 0;
      for (const p of row) {
        const r2 = ((lng - p.lng) * p.kx) ** 2 + p.y2;
        const g = Math.exp(-r2 / SHAKE_WIDE_KM ** 2);
        wide += g * p.v;
        ww += g;
        const t = r2 / SHAKE_NEAR_KM ** 2;
        if (t < 1e-6) return p.v;
        if (t > 12) continue;
        const k = 1 / (Math.exp(t) - 1);
        near += k * p.v;
        nw += k;
      }
      return (near + wide / ww) / (nw + 1);
    };
  };
}
// rows are spaced in Web-Mercator y so the surface lines up exactly with the map
const SHAKE_Y0 = mercY(SHAKE_BOX.n), SHAKE_Y1 = mercY(SHAKE_BOX.s);
const SHAKE_H = Math.round((SHAKE_W * (SHAKE_Y0 - SHAKE_Y1)) / (((SHAKE_BOX.e - SHAKE_BOX.w) * Math.PI) / 180));
const shakeX = (lng: number) => ((lng - SHAKE_BOX.w) / (SHAKE_BOX.e - SHAKE_BOX.w)) * SHAKE_W;
const shakeY = (lat: number) => ((SHAKE_Y0 - mercY(lat)) / (SHAKE_Y0 - SHAKE_Y1)) * SHAKE_H;
type ShakeField = { field: HTMLCanvasElement; from: [number, number][]; reach: number };
const shakeFields = new Map<string, ShakeField>(); // one small colour field per event and choice of reading, kept
/** The colours of one event, coarse, the dams they spread out from, and how far each must reach to fill the country. */
function shakeField(q: Quake, heatFrom: HeatFrom): ShakeField {
  const key = `${q.id}:${heatFrom}`;
  const had = shakeFields.get(key);
  if (had) return had;
  const dams = heatDams(eventReadings(DAY, q), heatFrom).flatMap(({ siteId, pga }) => {
    const s = SITE_BY_ID.get(siteId);
    return s ? [{ lng: s.lng, lat: s.lat, pga }] : [];
  });
  const at = shakeSurface(dams);
  const field = document.createElement("canvas");
  field.width = Math.ceil(SHAKE_W / SHAKE_CELL);
  field.height = Math.ceil(SHAKE_H / SHAKE_CELL);
  const g = field.getContext("2d")!;
  const img = g.createImageData(field.width, field.height);
  for (let y = 0; y < field.height; y++) {
    const row = at((Math.atan(Math.sinh(SHAKE_Y0 - (((y + 0.5) * SHAKE_CELL) / SHAKE_H) * (SHAKE_Y0 - SHAKE_Y1))) * 180) / Math.PI);
    for (let x = 0; x < field.width; x++)
      img.data.set(shakeRgba(row(SHAKE_BOX.w + (((x + 0.5) * SHAKE_CELL) / SHAKE_W) * (SHAKE_BOX.e - SHAKE_BOX.w))), (y * field.width + x) * 4);
  }
  g.putImageData(img, 0, 0);
  const from = dams.map((d): [number, number] => [shakeX(d.lng), shakeY(d.lat)]);
  // the farthest any point of the country's outline lies from its nearest dam
  let reach = 0;
  for (const ring of THAI_RINGS)
    for (const [lng, lat] of ring) {
      const x = shakeX(lng), y = shakeY(lat);
      reach = Math.max(reach, Math.min(...from.map((p) => Math.hypot(p[0] - x, p[1] - y))));
    }
  const made: ShakeField = { field, from, reach };
  shakeFields.set(key, made);
  return made;
}
let thaiPath: Path2D | null = null;
let shakeMask: HTMLCanvasElement | null = null; // the spreading fronts, at half the size
let shakeRim: HTMLCanvasElement | null = null; // and their bright edge
const MASK = 2;
/** Draws the surface on the canvas the map shows, spread k (0–1) of the way over the country from every measured dam at once. */
function drawShake(canvas: HTMLCanvasElement, { field, from, reach }: ShakeField, k: number) {
  if (!thaiPath) {
    thaiPath = new Path2D();
    for (const ring of THAI_RINGS) {
      ring.forEach(([lng, lat], i) => (i ? thaiPath!.lineTo(shakeX(lng), shakeY(lat)) : thaiPath!.moveTo(shakeX(lng), shakeY(lat))));
      thaiPath.closePath();
    }
  }
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, SHAKE_W, SHAKE_H);
  g.save();
  g.clip(thaiPath, "evenodd");
  g.imageSmoothingQuality = "high";
  g.drawImage(field, 0, 0, field.width * SHAKE_CELL, field.height * SHAKE_CELL);
  if (k < 1) {
    // a circle grows from each dam and they run together: solid up to 90% of its reach, gone at the edge
    if (!shakeMask || !shakeRim) {
      shakeMask = document.createElement("canvas");
      shakeRim = document.createElement("canvas");
      shakeMask.width = shakeRim.width = Math.ceil(SHAKE_W / MASK);
      shakeMask.height = shakeRim.height = Math.ceil(SHAKE_H / MASK);
    }
    const m = shakeMask.getContext("2d")!;
    m.clearRect(0, 0, shakeMask.width, shakeMask.height);
    const r = Math.max(0.5, ((reach + 8) / 0.9 / MASK) * k);
    for (const [px, py] of from) {
      const x = px / MASK, y = py / MASK;
      const front = m.createRadialGradient(x, y, 0, x, y, r);
      front.addColorStop(0, "rgba(0,0,0,1)");
      front.addColorStop(0.9, "rgba(0,0,0,1)");
      front.addColorStop(1, "rgba(0,0,0,0)");
      m.fillStyle = front;
      m.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "destination-in";
    g.drawImage(shakeMask, 0, 0, shakeMask.width * MASK, shakeMask.height * MASK);
    // a white edge runs with the front, only while it spreads, and fades out over the last third
    const discs = (c: CanvasRenderingContext2D, radius: number) => {
      c.beginPath();
      for (const [px, py] of from) {
        c.moveTo(px / MASK + radius, py / MASK);
        c.arc(px / MASK, py / MASK, radius, 0, Math.PI * 2);
      }
      c.fill();
    };
    const e = shakeRim.getContext("2d")!;
    e.globalCompositeOperation = "source-over";
    e.clearRect(0, 0, shakeRim.width, shakeRim.height);
    e.fillStyle = "#fff";
    discs(e, r * 0.96);
    e.globalCompositeOperation = "destination-out";
    discs(e, Math.max(0, r * 0.96 - 1.6));
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 0.95 * Math.min(1, (1 - k) * 3);
    g.drawImage(shakeRim, 0, 0, shakeRim.width * MASK, shakeRim.height * MASK);
  }
  g.restore();
}
const SHAKE_SPREAD_MS = 2600;
// the circles are there from the first frame and keep an even pace: an eased start read as a wait
const spreadAt = (p: number) => 0.06 + 0.94 * p ** 1.15;
const LEVEL_RANK: Record<Level, number> = { offline: 0, normal: 1, watch: 2, alarm: 3 };
const TERRAIN_ZOOM = 8; // 3D terrain from here in
const SITE_ZOOM = 10.5; // below this one symbol per site; above it the individual instruments
// selection (user, 13 Dec 2026): no ring. The picked dam or instrument rises off the map on a cone of
// light, with a bright spot on the ground under it.
const SEL_LIFT = 40; // px the picked dam badge rises (26 until 21 Dec 2026; taller, so the beam under it reads)
const SEL_LIFT_DOT = 42; // px a picked instrument dot rises
// the picked dam badge grows as it rises (user, 21 Dec 2026: "ตัวสัญลักษณ์หลักเล็กกว่าตัวเซ็นเซอร์ย่อยในครึ่งวงกลม
// ปรับให้สัญลักษณ์ใหญ่ขึ้น"): ~34-38px, above the fan's 28px instruments, so it reads as the one in charge
const SEL_SCALE = 1.4;
/** an icon-size scaled by k: a zoom curve can only be the outermost expression, so k goes into each stop */
function scaleSize(size: unknown, k: number): never {
  if (Array.isArray(size) && size[0] === "interpolate")
    return [...size.slice(0, 3), ...size.slice(3).map((v, i) => (i % 2 ? ["*", k, v] : v))] as never;
  return (typeof size === "number" ? size * k : ["*", k, size]) as never;
}
/** the light under a picked symbol, as a hologram beam (user, 21 Dec 2026: "แก้ให้มันเป็นเหมือนแสงโฮโลแกรม
 *  มีแอนิเมชันขึ้นมาสวยๆเด่นๆกว่านี้" ... "ออกแบบสีดีไซน์ให้มันเหมาะกับสิ่งแวดล้อมรอบ"). Still the upright cone of
 *  15 Dec ("กรวยหงาย"): it leaves a point on the ground and opens up to the risen symbol, which sits in its
 *  mouth. What makes it a hologram: an emitter disc on the ground that sends a ring outward, an interlaced
 *  volume (fine dark rows that drift up), motes rising in it (the scan bands that climbed it are gone, user
 *  21 Dec 2026: "แสงวิ่งขึ้นมันดูแปลกๆเอาออก"), a spark
 *  running round the rim of the mouth, and a faint flicker. On pick it projects upward from the ground with a
 *  bright leading edge, together with the symbol's rise.
 *  Colour stands apart from the map, not with it (user, 21 Dec 2026: "ไม่ได้สีเหมือนกันกับแผนที่ ... ไม่ให้มันกลืนไป
 *  กับแผนที่"). A hot magenta was tried for both and dropped the same day: the light map's beam is brown
 *  ("ธีมสว่าง ... เปลี่ยนสีกรวยเป็นสีน้ำตาล"), copper to earth brown, warm against the pale grey; the dark map's
 *  is the bright cyan it had before ("มืดก็เป็นสีฟ้าเหมือนเดิม"), with near-white motes on the navy. */
type BeamFill = [ground: string, groundA: number, mouth: string, mouthA: number];
type Holo = { soft: BeamFill; core: BeamFill; edge: number; halo: number; scan: string; scanA: number; glow: string; spot: string };
const SEL_BEAM: Record<MapTheme, Holo> = {
  // the light map's beam is brown (user, 21 Dec 2026: "ธีมสว่าง ... เปลี่ยนสีกรวยเป็นสีน้ำตาล"): copper where it leaves
  // the ground, deepening to earth brown at the mouth, as the light map's brown borders
  light: { soft: ["178,96,30", 0.55, "115,68,36", 0.12], core: ["236,158,78", 0.9, "150,92,48", 0.32], edge: 0.9, halo: 0.36, scan: "88,46,14", scanA: 0.85, glow: "172,94,32", spot: "#c9782a" },
  // the dark map's beam stays the bright cyan it had (user, 21 Dec 2026: "มืดก็เป็นสีฟ้าเหมือนเดิม")
  dark: { soft: ["40,200,255", 0.52, "120,140,255", 0.12], core: ["190,245,255", 0.9, "140,170,255", 0.32], edge: 0.7, halo: 0.4, scan: "225,252,255", scanA: 0.95, glow: "70,215,255", spot: "#a2ecff" },
};
// the clock the beam images read: when the current pick was made, and whether motion is off
const holo = { start: 0, still: false };
// image geometry in CSS px: the mouth is a little narrower and flatter than the badge (user, 17 Dec 2026:
// "รัศมีวงรีด้านบนให้เล็กลงนิดนึง"); the ground sits PAD px above the image foot, so the emitter's ring has room
// below it, and the layer offsets the image down by PAD to keep the ground on the point
const HB = { W: 56, H: 52, PAD: 4, MOUTH: 31, LIP: 3, px: 2 } as const; // ground to mouth: SEL_LIFT + 3
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);
function drawBeam(g: CanvasRenderingContext2D, theme: MapTheme, t: number) {
  const { W, H, PAD, MOUTH, LIP } = HB;
  const c = SEL_BEAM[theme];
  const G = H - PAD - 2; // the ground
  const cx = W / 2;
  const span = G - LIP;
  const p = ease(t / 0.7); // projection, ground to mouth
  const top = G - span * p;
  const half = (y: number, apex = 5, mouth: number = MOUTH) => apex / 2 + ((G - y) / span) * (mouth - apex) / 2;
  const trap = (apex: number, mouth: number, y1 = top) => {
    g.beginPath();
    g.moveTo(cx - apex / 2, G);
    g.lineTo(cx + apex / 2, G);
    g.lineTo(cx + half(y1, apex, mouth), y1);
    g.lineTo(cx - half(y1, apex, mouth), y1);
    g.closePath();
  };
  const up = (a0: number, a1: number, rgb = c.glow) => {
    const gr = g.createLinearGradient(0, G, 0, LIP);
    gr.addColorStop(0, `rgba(${rgb},${a0})`);
    gr.addColorStop(1, `rgba(${rgb},${a1})`);
    return gr;
  };
  g.clearRect(0, 0, W, H);
  g.lineCap = "round";
  // a faint flicker, and now and then a short dip, as a projected image does
  const dip = Math.sin(t * 13.7) * Math.sin(t * 3.1) > 0.9 ? 0.8 : 1;
  g.globalAlpha = (0.94 + 0.06 * Math.sin(t * 9.3)) * dip;
  // the volume: light across the whole cone, brightest at its two walls and down the middle, so it reads as a
  // projected shell of light and not a solid glass
  // a wide soft halo first, so the beam lifts off busy relief on either map
  g.filter = "blur(3px)";
  g.fillStyle = up(c.halo, c.halo * 0.15);
  trap(9, MOUTH + 6);
  g.fill();
  const [vLow, vGround, vHigh, vMouth] = c.soft;
  const vol = g.createLinearGradient(0, G, 0, LIP);
  vol.addColorStop(0, `rgba(${vLow},${vGround})`);
  vol.addColorStop(1, `rgba(${vHigh},${vMouth})`);
  g.filter = "blur(1px)";
  g.fillStyle = vol;
  trap(5, MOUTH);
  g.fill();
  // hollow it: the middle of the shell lets the map through, so only the walls and the core carry the light
  g.globalCompositeOperation = "destination-out";
  g.filter = "blur(1.6px)";
  g.fillStyle = "rgba(0,0,0,0.6)";
  trap(0.5, MOUTH - 11);
  g.fill();
  g.globalCompositeOperation = "source-over";
  // the walls glow: a wide soft stroke under a crisp one
  for (const [w, blur, k] of [[2.4, 1.2, 0.55], [0.8, 0, 1]] as const) {
    g.filter = blur ? `blur(${blur}px)` : "none";
    g.strokeStyle = up(c.edge * 0.5 * k, c.edge * k);
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(cx - 2.5, G);
    g.lineTo(cx - half(top), top);
    g.moveTo(cx + 2.5, G);
    g.lineTo(cx + half(top), top);
    g.stroke();
  }
  // the core: a narrow column of light up the middle, strongest off the ground
  const [kLow, kGround, kHigh, kMouth] = c.core;
  const core = g.createLinearGradient(0, G, 0, LIP);
  core.addColorStop(0, `rgba(${kLow},${kGround})`);
  core.addColorStop(0.7, `rgba(${kHigh},${kMouth})`);
  core.addColorStop(1, `rgba(${kHigh},0)`);
  g.filter = "blur(1.6px)";
  g.fillStyle = core;
  trap(3, 9);
  g.fill();
  g.filter = "none";
  // interlace: fine rows lifted out of the light, drifting slowly up
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "rgba(0,0,0,0.2)";
  for (let y = G - ((t * 5) % 2); y > top; y -= 2) g.fillRect(0, y, W, 0.6);
  g.globalCompositeOperation = "source-over";
  // motes rising inside the cone
  for (let k = 0; k < 7; k++) {
    const f = (t / 2.4 + k * 0.29) % 1;
    const y = G - f * span;
    if (y < top) continue;
    const x = cx + Math.sin(k * 2.4 + f * 2.5) * half(y) * 0.72;
    g.fillStyle = `rgba(${c.scan},${c.scanA * Math.sin(f * Math.PI) * 0.9})`;
    g.beginPath();
    g.arc(x, y, 0.6, 0, Math.PI * 2);
    g.fill();
  }
  // the projection's leading edge: a bright line at the top while it climbs
  if (p < 1) {
    const hw = half(top) + 1.5;
    g.filter = "blur(1px)";
    g.fillStyle = `rgba(${c.glow},${0.9 * (1 - p) + 0.3})`;
    g.fillRect(cx - hw, top - 1.5, hw * 2, 3);
    g.filter = "none";
    g.fillStyle = `rgba(${c.scan},${(1 - p) * 0.7 + 0.3})`;
    g.fillRect(cx - hw + 1, top - 0.5, hw * 2 - 2, 1);
  }
  // the emitter on the ground: a small bright disc, and a ring it sends outward every 1.6 s
  g.globalAlpha = 1;
  const disc = g.createRadialGradient(cx, G, 0, cx, G, 7);
  disc.addColorStop(0, `rgba(${c.scan},0.95)`);
  disc.addColorStop(0.35, `rgba(${c.glow},0.6)`);
  disc.addColorStop(1, `rgba(${c.glow},0)`);
  g.fillStyle = disc;
  g.beginPath();
  g.ellipse(cx, G, 7.5, 2.8, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = `rgba(${c.glow},${c.edge})`;
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(cx, G, 5.5, 1.8, 0, 0, Math.PI * 2);
  g.stroke();
  const r = (t / 1.6) % 1;
  g.strokeStyle = `rgba(${c.glow},${(1 - r) * 0.9})`;
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(cx, G, 5.5 + r * 12, 1.8 + r * 3.4, 0, 0, Math.PI * 2);
  g.stroke();
  if (p < 0.99) return;
  // the mouth the symbol sits in: a thin glowing rim, seen either side of the symbol, with two sparks running round it
  const ry = 2.3, my = LIP + 0.6;
  g.filter = "blur(0.8px)";
  g.strokeStyle = `rgba(${c.glow},${c.edge * 0.6})`;
  g.lineWidth = 1.8;
  g.beginPath();
  g.ellipse(cx, my, MOUTH / 2, ry, 0, 0, Math.PI * 2);
  g.stroke();
  g.filter = "none";
  g.strokeStyle = `rgba(${c.glow},${c.edge * 0.9})`;
  g.lineWidth = 0.6;
  g.stroke();
  const a0 = t * 2.4;
  g.strokeStyle = `rgba(${c.scan},${c.scanA})`;
  g.lineWidth = 1.2;
  for (const off of [0, Math.PI]) {
    g.beginPath();
    g.ellipse(cx, my, MOUTH / 2, ry, 0, a0 + off, a0 + off + 0.8);
    g.stroke();
  }
}
/** the beam as a MapLibre image that redraws itself (about 30 fps) while it is on show; the pick's own float
 *  tick keeps the map repainting, so the image needs no loop of its own. Under reduced motion it is drawn once,
 *  whole, and never changes. */
function selBeam(theme: MapTheme) {
  const { W, H, px } = HB;
  const cv = document.createElement("canvas");
  cv.width = W * px;
  cv.height = H * px;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.scale(px, px);
  let last = 0;
  const paint = (t: number) => {
    drawBeam(g, theme, t);
    return g.getImageData(0, 0, W * px, H * px).data;
  };
  return {
    width: W * px,
    height: H * px,
    data: paint(1.1) as Uint8ClampedArray,
    render() {
      const now = performance.now();
      if (holo.still || now - last < 30) return false;
      last = now;
      this.data = paint((now - holo.start) / 1000);
      return true;
    },
  };
}
/** a small navy disc with a white number: how many instruments a badge stands for */
const FOCUS_RINGS = 2;
const FOCUS_MS = 1400; // one pulse
const FOCUS_PULSES = 3; // then the rings settle

/** One feature per site: its worst level and its peak PGA. While statuses are filtered, the badge takes the
 *  worst level among its shown instruments, as the status bar counts them: a dam judged normal at its
 *  foundation but with a crest instrument at watch is a watch badge when watch is picked (user, 14 Dec 2026). */
/** "จากเหตุการณ์ขนาด 5.6 อ.แม่ลาว จ.เชียงราย · 1 ชม. ที่แล้ว": where a reading's peak came from, so a yellow
 *  badge with no event selected says why it is yellow (user, 15 Dec 2026) */
function sourceOf(q: Quake | null) {
  return q ? `จากเหตุการณ์ขนาด ${q.mag.toFixed(1)} ${q.place} · ${ago(q.time)}` : "";
}

function siteFC(rs: Reading[], byInstrument = false) {
  const group = new Map<string, Reading[]>();
  for (const r of rs) group.set(r.instrument.siteId, [...(group.get(r.instrument.siteId) ?? []), r]);
  // judged at the dam foundation, not the crest (see assessedPga); offline only when every instrument is
  const by = new Map<string, { level: Level; pga: number; n: number; src: string }>();
  for (const [id, list] of group) {
    // the event behind the site's strongest live reading, named in the tooltip of a watch or alarm badge
    const top = list.filter((r) => r.level !== "offline").reduce<Reading | null>((a, b) => (!a || b.pga > a.pga ? b : a), null);
    const src = sourceOf(top?.quake ?? null);
    if (byInstrument) {
      const worst = list.reduce((a, b) => (LEVEL_RANK[b.level] > LEVEL_RANK[a.level] ? b : a));
      by.set(id, { level: worst.level, pga: Math.max(0, ...list.filter((r) => r.level !== "offline").map((r) => r.pga)), n: list.length, src });
      continue;
    }
    const a = assessedPga(list.filter((r) => r.level !== "offline"), (r) => r.instrument, (r) => r.pga);
    by.set(id, { level: a ? levelFor(a.pga) : "offline", pga: a?.pga ?? 0, n: list.length, src });
  }
  return {
    type: "FeatureCollection" as const,
    features: [...by].flatMap(([id, v]) => {
      const s = SITE_BY_ID.get(id);
      if (!s) return [];
      return [
        {
          type: "Feature" as const,
          properties: { siteId: id, cls: siteClass(s), level: v.level, pga: v.pga, n: v.n, src: v.src, rank: LEVEL_RANK[v.level], pole: poleBucket(v.pga, v.level) },
          geometry: { type: "Point" as const, coordinates: [s.lng, s.lat] },
        },
      ];
    }),
  };
}

// the pin's pole is the PGA column: its height bucket comes from the site's peak PGA; with the layer off, a short neck only
const POLE_ZOOM = 7; // zoomed out: badges only; zoomed in: badges stand on their PGA poles
const WAVES = 3;
const WAVE_MS = 3200;
// the pulse of the latest event when none is selected, one disc every 1.8s like อุทกเหนือ (.qsoft in console.css)
const SOFT_RINGS = 1;
const SOFT_MS = 1800;
// seismic waves: white rings on a thin dark halo. The shaking field under them runs blue → red, so any
// warm or cool ring colour disappears somewhere in it; white-over-dark reads on every part of the scale.
const WAVE_COLOUR: Record<Theme, string> = { light: "#ffffff", dark: "#ffffff" };
const WAVE_HALO = "#1a1208";
const WAVE_IN = 0.18; // share of each ring's life spent fading in, so it never pops on

// every other epicentre ripples too (user, 13 Dec 2026): rings in its magnitude colour, sized by magnitude,
// faded by age, each event on its own phase. One expression per layer per frame, so the cost does not
// grow with the number of events.
const RIPPLES = 2;
// rings start at the badge's edge (M4+ carry a badge the size of a dam symbol) or the dot's edge below
const RIPPLE_BASE = ["step", ["get", "mag"], ["interpolate", ["linear"], ["get", "mag"], 1, 4, 3, 6], 4, 13];
const RIPPLE_SPAN = ["interpolate", ["linear"], ["get", "mag"], 1, 12, 3, 18, 4, 40, 6, 62];
const rippleK = (t: number) => ["%", ["+", t, ["get", "phase"]], 1];
const rippleRadius = (k: unknown) => ["let", "k", k, ["+", RIPPLE_BASE, ["*", ["var", "k"], RIPPLE_SPAN]]] as unknown as number;
const rippleOpacity = (k: unknown, on: boolean) =>
  (on
    ? ["let", "k", k, ["let", "a", ["min", 1, ["/", ["var", "k"], WAVE_IN]],
        ["*", 1, ["var", "a"], ["var", "a"], ["-", 3, ["*", 2, ["var", "a"]]], ["^", ["-", 1, ["var", "k"]], 1.6], AGE_OPACITY]]]
    : 0) as unknown as number;

// from this magnitude up (the ICOLD inspection threshold) a quake dot also carries the small seismogram badge
const QUAKE_MARK_MIN = 4;
/** other events (not the selected one) are off the map while an event is selected (user, 14 Dec 2026);
 *  with no event selected every event is on the map (`showAllQuakes`, user 15 Dec 2026) */
const NO_OTHER_QUAKES = ["==", ["get", "id"], "__none__"] as never;

/** Province outlines are closed rings, so each ring also makes a polygon for the hover wash. */
const PROVINCE_AREAS: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: (PROVINCES as GeoJSON.FeatureCollection<GeoJSON.MultiLineString, { name: string }>).features.map((f) => ({
    type: "Feature" as const,
    properties: { name: f.properties.name },
    geometry: { type: "MultiPolygon" as const, coordinates: f.geometry.coordinates.map((ring) => [ring]) },
  })),
};

// Every earthquake is one solid disc in its magnitude-class colour (user, 17 Dec 2026: "วงกลม แค่วงเดียวพอ
// เเละมีสีเหมือนเดิม"), sized by magnitude; the latest one pulses in the same colour (.qsoft). The theme stays in the
// signature because the theme effect resets the icon through it. Age fades quake-mark through AGE_OPACITY;
// the selected event (quake-epi) always draws solid, however old.
const quakeIcon = (_theme: Theme) =>
  ["step", ["get", "mag"], quakeDotId(0), ...MAG_CLASSES.slice(1).flatMap((m, i) => [m.min, quakeDotId(i + 1)])] as unknown as string;
/** Disc size by magnitude (USGS steps roughly 6–26px), scaled a little with zoom. */
const QUAKE_SIZE_STOPS: [number, number][] = [[1.5, 0.4], [3, 0.52], [4, 0.64], [5, 0.78], [6, 0.92], [7, 1.08], [8, 1.26]];
const QUAKE_SIZE_BY_MAG = ["interpolate", ["linear"], ["get", "mag"], ...QUAKE_SIZE_STOPS.flat()];
/** The same scale in JS, for the pulse under each disc. */
function quakeSizeAt(mag: number) {
  const s = QUAKE_SIZE_STOPS;
  if (mag <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++)
    if (mag <= s[i][0]) return s[i - 1][1] + ((mag - s[i - 1][0]) / (s[i][0] - s[i - 1][0])) * (s[i][1] - s[i - 1][1]);
  return s[s.length - 1][1];
}
const QUAKE_SIZE = ["interpolate", ["linear"], ["zoom"], 4, ["*", 0.9, QUAKE_SIZE_BY_MAG], 9, ["*", 1.1, QUAKE_SIZE_BY_MAG]] as unknown as number;
const siteIcon = (theme: Theme, poles: boolean) => {
  const img = (pole: unknown) => ["concat", `sym-${theme}-`, ["get", "cls"], "-", ["get", "level"], "-", pole, "-n", ["get", "n"]];
  // poles are off for now: badges only (keep poleBucket data for when they return)
  void poles;
  void POLE_ZOOM;
  return img("0") as unknown as string;
};
// the picked badge as it rises: the same badge with no contact shadow (site-icons.ts), so no shadow floats with it
const liftIcon = (theme: Theme) => ["concat", `sym-${theme}-`, ["get", "cls"], "-", ["get", "level"], "-0-n", ["get", "n"], "-lift"] as unknown as string;

function readingFC(rs: Reading[]) {
  return {
    type: "FeatureCollection" as const,
    features: rs.map((r) => ({
      type: "Feature" as const,
      properties: { id: r.instrument.id, siteId: r.instrument.siteId, level: r.level, pga: r.pga, code: r.instrument.code, position: r.instrument.position, src: sourceOf(r.quake) },
      geometry: { type: "Point" as const, coordinates: [r.instrument.lng, r.instrument.lat] },
    })),
  };
}

function columnFC(rs: Reading[]) {
  const h = 0.0055;
  return {
    type: "FeatureCollection" as const,
    features: rs
      .filter((r) => r.level !== "offline")
      .map((r) => {
        const { lng, lat } = r.instrument;
        const height = Math.min(42000, Math.max(400, Math.log10(r.pga / 0.0003) * 7000));
        return {
          type: "Feature" as const,
          properties: { level: r.level, height },
          geometry: { type: "Polygon" as const, coordinates: [[[lng - h, lat - h], [lng + h, lat - h], [lng + h, lat + h], [lng - h, lat + h], [lng - h, lat - h]]] },
        };
      }),
  };
}

let workersReady = false;


type Pad = { top: number; left: number; right: number; bottom: number };
// The rail, drawer, top bar and dock cover the canvas edges. Given to the map as its own padding, the
// camera centre (what drag-rotate, pitch and keyboard zoom turn around) sits in the middle of the map
// that is still visible, not behind the drawer. Every fitBounds then only adds a 40px margin on top.
// A canvas too small for it (e.g. a very short window) gets none, or nothing could fit.
/** What a selected event is framed on: its ICOLD ring (30 km at least) with room around it. */
function quakeFrame(q: Quake): [[number, number], [number, number]] {
  const outer = circlePolygon(q.lng, q.lat, Math.max(icoldRadiusKm(q.mag), 30) * 1.9, 16);
  const lngs = outer.map((c) => c[0]);
  const lats = outer.map((c) => c[1]);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}
const mapPad = (p: Pad, c: HTMLElement): Pad => (c.clientWidth > p.left + p.right + 120 && c.clientHeight > p.top + p.bottom + 120 ? p : { top: 0, left: 0, right: 0, bottom: 0 });
/** Puts a picked event on the same line as the navbar capsule and the brief under it, not in the middle of the map right
 *  of the event list (user, 22 Dec 2026: "แผนที่มันไปทางขวามากไป"). A pane on the right already brings it that far left; with
 *  the full detail open the event stays in the map that is left beside it. */
function quakeCamera(map: MLMap, q: Quake) {
  const w = map.getContainer().clientWidth;
  const { left = 0, right = 0 } = map.getPadding();
  const dx = left > w / 2 ? 0 : Math.min(0, w / 2 + 40 - (left + w - right) / 2);
  // not fitBounds, which would apply the offset twice
  return { ...map.cameraForBounds(quakeFrame(q), { padding: 40, maxZoom: 10, offset: [dx, 0], ...QUAKE_CAM }), ...QUAKE_CAM };
}
/**
 * The opening view, and where "มุมมองรวมประเทศไทย" and closing an event return to: Thailand fitted to the
 * open map at no tilt, then tilted, with the country's centre on the navbar capsule's line (40px right of the
 * screen's middle) and a little above the middle of the open map, rather than in the middle of the map left
 * of the controls (user, 21 Dec 2026: "ยังอยู่ขวาเยอะไป ... ให้อยู่ประมาณรูปตัวอย่าง"). Fitted at no tilt so
 * the zoom is the same whether it starts from the flat globe or from a tilted event view ("ซูมออกเยอะไป").
 */
function homeCamera(map: MLMap) {
  const c = map.getContainer();
  const p = map.getPadding();
  const l = p.left ?? 0;
  const r = p.right ?? 0;
  const dx = c.clientWidth / 2 + 40 - (l + (c.clientWidth - l - r) / 2);
  return { ...map.cameraForBounds(HOME, { padding: 40, pitch: 0, bearing: 0, offset: [Math.min(0, dx), -16] }), ...HOME_CAM };
}

export function MapView(props: {
  theme: Theme;
  basemap: BasemapId;
  layers: LayerState;
  quakes: Quake[];
  readings: Reading[];
  now: number;
  selectedQuake: Quake | null;
  /** no event is selected: every event's symbol is on the map */
  showAllQuakes: boolean;
  selectedSiteId: string | null;
  /** the instrument shown in the dam pane: ringed in the picked dam's fan */
  selectedInsId?: string | null;
  padding: { top: number; left: number; right: number; bottom: number };
  reducedMotion: boolean;
  onSelectQuake(id: string): void;
  /** a dam, and the instrument on it when one was pressed */
  onSelectSite(id: string, insId?: string): void;
  onReady(api: MapApi): void;
  /** the opening flight has landed (or the user took over): the panels may come in now */
  onLanded?(): void;
  /** one status picked from the status bar: its points pulse so they can be found at a glance */
  focusLevel?: Level | null;
  /** some statuses are hidden (status bar or layers panel): badges then show their instruments' own levels */
  levelFiltered?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const fitViewRef = useRef<() => void>(() => {});
  /** keeps the picked dam's instrument fan open on the map (set up with the map) */
  const pinFanRef = useRef<(siteId: string | null, rebuild?: boolean) => void>(() => {});
  const latest = useRef(props);
  const terrainSync = useRef<() => void>(() => {});
  latest.current = props;
  /** the opening flight from the globe to HOME; camera fences and terrain wait for it */
  const intro = useRef<"run" | "done">("run");

  // create once
  useEffect(() => {
    if (!box.current) return;
    // Keep the worker pool alive across remounts (React dev mounts effects twice; tearing the pool
    // down while the second map loads its style leaves that map waiting forever).
    if (!workersReady) {
      setWorkerUrl(new URL(asset("/maplibre/maplibre-gl-worker.mjs"), window.location.origin).href);
      prewarm();
      workersReady = true;
    }
    const map = new MLMap({
      container: box.current,
      style: baseStyle(latest.current.theme),
      center: [100.5, 13],
      zoom: globeZoom(box.current),
      pitch: 0,
      bearing: 0,
      maxPitch: 80,
      renderWorldCopies: false,
      attributionControl: false,
      // MSAA on the full canvas cost every frame and the circles and lines carry their own edge smoothing
      canvasContextAttributes: { antialias: false },
    });
    mapRef.current = map;
    // 3D terrain only where it shows: zoomed in. In the overview the relief comes from the hillshade, and
    // terrain there only made every frame draw the map twice (render to texture, then drape), which with
    // the ripples running meant the whole console stuttered (user, 13 Dec 2026)
    let terrainOn = false;
    const syncTerrain = () => {
      const want = intro.current === "done" && latest.current.layers.terrain && map.getZoom() >= TERRAIN_ZOOM;
      if (want === terrainOn) return;
      terrainOn = want;
      map.setTerrain(want ? { source: "dem", exaggeration: 1.6 } : null);
    };
    terrainSync.current = syncTerrain;
    map.on("zoomend", syncTerrain);
    // hidden from the first frame: the style and its land arrive after creation, and until then the globe
    // is only an empty disc of water colour (user, 13 Dec 2026); the opening fades it in once land is drawn
    // no transition here: set together with opacity 0 it faded the empty disc OUT over 0.45 s, a blue
    // flash before the globe (user, 14 Dec 2026); the fade-in transition is set when the flight starts
    if (!latest.current.reducedMotion) map.getCanvasContainer().style.opacity = "0";
    map.setPadding(mapPad(props.padding, box.current));
    map.addControl(new ScaleControl({ maxWidth: 62, unit: "metric" }), "bottom-left");
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __ewimMap?: MLMap }).__ewimMap = map;
      map.on("error", (e) => console.warn("[map]", e.error?.message ?? e));
    }
    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 12, className: "map-tip" });

    map.on("load", () => {
      // no (i) credits button on the map (user, 13 Dec 2026): the basemap and data credits are listed
      // in the footer of the "แผนที่" tool panel instead
      const p = PALETTE[latest.current.theme];
      // Opening or closing a panel changes the padding. setPadding on its own moves the camera centre, so
      // the whole map jumped sideways by half the panel's width in one frame (user, 15 Dec 2026:
      // "แผนที่เลื่อนไว เเล้วเหมือนกระตุก"). The ground now stays still: the new centre is whatever is
      // already under the middle of the newly visible area. Mid-flight (a fit, or the user dragging), the
      // padding waits until the camera stops, so the move in progress is not cut short.
      const applyPad = () => {
        const next = mapPad(latest.current.padding, map.getContainer());
        const cur = map.getPadding();
        if (cur.top === next.top && cur.left === next.left && cur.right === next.right && cur.bottom === next.bottom) return;
        if (intro.current !== "done") return void map.setPadding(next);
        if (map.isMoving()) return void map.once("moveend", applyPad);
        const c = map.getContainer();
        const mid = map.unproject([next.left + (c.clientWidth - next.left - next.right) / 2, next.top + (c.clientHeight - next.top - next.bottom) / 2]);
        // on a tilted map the perspective shifts with the padding, so a few pixels remain: glide them
        map.easeTo({ center: mid, padding: next, duration: latest.current.reducedMotion ? 0 : 420, easing: (t) => 1 - Math.pow(1 - t, 3) });
      };
      const fitView = () => {
        applyPad();
        // farthest zoom-out: the watch area fits the visible map (the padding keeps it clear of the panels);
        // not while the opening flight is still coming in from the globe
        if (intro.current !== "done") return;
        const cam = map.cameraForBounds(WATCH);
        // +0.4: the pitched camera sees past the box toward the horizon
        // and never tighter than HOME, so the default view is always reachable without a snap
        const home = map.cameraForBounds(HOME, { padding: 40 });
        // never above the current zoom: raising the floor past it made the map snap in as a panel opened
        if (cam?.zoom !== undefined) map.setMinZoom(Math.min(map.getZoom(), Math.max(2, Math.min(cam.zoom + 0.4, (home?.zoom ?? 99) - 0.25))));
      };
      fitView();
      fitViewRef.current = fitView;
      map.on("resize", fitView);

      // Right-drag (or Ctrl + drag) turns the map around a point at the top-middle of the screen, the
      // user's choice. MapLibre's own drag-rotate can only turn around the camera centre, and moving the
      // centre for the gesture changes the camera distance (the view zooms in and out), so the gesture is
      // ours: each frame eases bearing and pitch with `around`, which keeps the ground under the pivot
      // still and the zoom unchanged. Steeper views put the pivot lower so it never lands on the sky.
      // Touch rotation (two fingers) keeps MapLibre's handler.
      map.dragRotate.disable();
      const canvasBox = map.getCanvasContainer();
      canvasBox.addEventListener("contextmenu", (e) => e.preventDefault());
      let turn: { id: number; x: number; y: number; bearing: number; pitch: number; around: ReturnType<MLMap["unproject"]> } | null = null;
      let target: { bearing: number; pitch: number } | null = null;
      let frame = 0;
      const pivotPoint = (): [number, number] => {
        const c = map.getContainer();
        const { top = 0, bottom = 0 } = map.getPadding();
        const pitch = map.getPitch();
        const k = pitch < 45 ? 0.14 : pitch < 60 ? 0.24 : 0.36;
        return [c.clientWidth / 2, Math.round(top + Math.max(40, (c.clientHeight - top - bottom) * k))];
      };
      const applyTurn = () => {
        frame = 0;
        if (!turn || !target) return;
        map.easeTo({ bearing: target.bearing, pitch: target.pitch, around: turn.around, duration: 0 });
      };
      canvasBox.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" || !(e.button === 2 || (e.button === 0 && e.ctrlKey))) return;
        e.preventDefault();
        map.stop();
        turn = { id: e.pointerId, x: e.clientX, y: e.clientY, bearing: map.getBearing(), pitch: map.getPitch(), around: map.unproject(pivotPoint()) };
        try {
          canvasBox.setPointerCapture(e.pointerId); // keep turning when the pointer leaves the map
        } catch {}
        canvasBox.style.cursor = "grabbing";
      });
      canvasBox.addEventListener("pointermove", (e) => {
        if (!turn || e.pointerId !== turn.id) return;
        target = {
          bearing: turn.bearing + (e.clientX - turn.x) * 0.8,
          pitch: Math.min(map.getMaxPitch(), Math.max(0, turn.pitch - (e.clientY - turn.y) * 0.5)),
        };
        if (!frame) frame = requestAnimationFrame(applyTurn);
      });
      const endTurn = (e: PointerEvent) => {
        if (!turn || e.pointerId !== turn.id) return;
        if (frame) cancelAnimationFrame(frame);
        applyTurn();
        turn = null;
        target = null;
        canvasBox.style.cursor = "";
      };
      canvasBox.addEventListener("pointerup", endTurn);
      canvasBox.addEventListener("pointercancel", endTurn);

      // shade everything outside Thailand evenly, outline Thailand
      map.addSource("focus-mask", { type: "geojson", data: OUTSIDE_THAI });
      map.addSource("focus-thai", { type: "geojson", data: FOCUS.thailand as GeoJSON.Feature });
      // no antialias: the mask is one world-wide polygon, and its outline along the antimeridian drew a thin
      // line down the globe (user, 14 Dec 2026); its only other edge, Thailand's, sits under the outline
      map.addLayer({ id: "focus-mask", type: "fill", source: "focus-mask", paint: { "fill-color": p.outside, "fill-opacity": p.outsideOpacity, "fill-antialias": false } });
      // land of every other country on top of the water shade (Natural Earth countries from the MapLibre demo tiles)
      map.addSource("world", { type: "vector", tiles: ["https://demotiles.maplibre.org/tiles/{z}/{x}/{y}.pbf"], minzoom: 0, maxzoom: 6, attribution: "ประเทศ: Natural Earth" });
      // the globe's continents from a small local file (Natural Earth 1:110m land, 76 KB), so the opening
      // globe shows the Earth from its first frame instead of an empty disc while the remote tiles load
      // (user, 13 Dec 2026); it hands over to the detailed country tiles as the flight comes in
      map.addSource("world-lo", { type: "geojson", data: asset("/data/world-land-110m.geojson"), attribution: "แผ่นดิน: Natural Earth" });
      map.addLayer({ id: "land-lo", type: "fill", source: "world-lo", maxzoom: 4.6, paint: { "fill-color": p.land, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 3.4, p.landOpacity, 4.5, 0] } });
      map.addLayer({ id: "land-outside", type: "fill", source: "world", "source-layer": "countries", filter: ["!=", ["get", "ADM0_A3"], "THA"], paint: { "fill-color": p.land, "fill-opacity": p.landOpacity } });
      // neighbours' country and province borders (Natural Earth 1:10m): neutral grey and thinner than
      // Thailand's blue lines, so they orient without competing; provinces only appear as you zoom in
      map.addSource("region-borders", { type: "geojson", data: asset("/data/region-borders.geojson"), attribution: "เขตแดน: Natural Earth" });
      // neighbours' province lines (user, 13 Dec 2026): light on the dark outside shade, thinner than the country borders
      map.addLayer({ id: "region-provinces", type: "line", source: "region-borders", filter: ["==", ["get", "kind"], "province"], minzoom: 4, layout: { "line-join": "round" }, paint: { "line-color": p.regionProvince, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.7, 7, 1.2, 10, 1.6], "line-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0, 4.6, 0.6, 7, 0.8, 10, 0.85] } });
      map.addLayer({ id: "region-countries", type: "line", source: "region-borders", filter: ["==", ["get", "kind"], "country"], layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": p.countryLine, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1, 8, 1.4, 11, 1.8], "line-opacity": 0.8 } });
      // relief everywhere, the neighbours too (user, 13 Dec 2026): the hillshade sits over the water shade and the
      // land, so every country reads its mountains the way Thailand does; the shaking field goes on top of it
      map.moveLayer("hillshade", "region-provinces");
      // Thailand's ground is a pale steel blue-grey, not white (user, 13 Dec 2026: zoomed in with a panel
      // open the page read all white). The white cards and panes now sit one clear step above the map.
      map.addLayer({ id: "thai-tint", type: "fill", source: "focus-thai", paint: { "fill-color": "#b9c9dc", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.42, 9, 0.34, 12, 0.2] } }, "hillshade");
      map.addLayer({ id: "focus-thai-halo", type: "line", source: "focus-thai", paint: { "line-color": p.thai, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 6, 9, 11], "line-opacity": 0.18, "line-blur": 3 } });
      // province borders: thin and quiet, under the national outline; firmer as you zoom in
      map.addSource("provinces", { type: "geojson", data: PROVINCES as GeoJSON.FeatureCollection });
// province areas (closed rings of the outline data) carry the hover: the province under the pointer gets a
      // pale blue wash and a blue outline (user, 13 Dec 2026)
      map.addSource("province-areas", { type: "geojson", data: PROVINCE_AREAS });
      map.addLayer({ id: "province-hit", type: "fill", source: "province-areas", minzoom: 5, paint: { "fill-color": "#000", "fill-opacity": 0 } });
      map.addLayer({ id: "province-hover-fill", type: "fill", source: "province-areas", minzoom: 5, filter: ["==", ["get", "name"], ""], paint: { "fill-color": p.select, "fill-opacity": 0.09 } });
      // borders read clearly on their own: darker, a touch wider, more opaque than before
      // a soft light casing under each border (user, 13 Dec 2026) keeps the grey line from sinking into the
      // shaking heatmap's yellows and greens; it reads as a thin edge, not a second line
      map.addLayer({ id: "provinces-halo", type: "line", source: "provinces", layout: { "line-join": "round" }, paint: { "line-color": p.provinceHalo, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 2, 7, 3, 10, 4.2], "line-blur": ["interpolate", ["linear"], ["zoom"], 4, 0.6, 10, 1.2], "line-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.3, 7, 0.5, 10, 0.55] } });
      map.addLayer({ id: "provinces", type: "line", source: "provinces", layout: { "line-join": "round" }, paint: { "line-color": p.province, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.7, 7, 1.2, 10, 1.9], "line-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.55, 7, 0.85, 10, 0.92] } });
      map.addLayer({ id: "province-hover-line", type: "line", source: "province-areas", minzoom: 5, filter: ["==", ["get", "name"], ""], layout: { "line-join": "round" }, paint: { "line-color": p.select, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2, 9, 3.2], "line-opacity": 0.95 } });
      map.addLayer({ id: "focus-thai", type: "line", source: "focus-thai", paint: { "line-color": p.thai, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.4, 9, 2.4], "line-opacity": 0.85 } });

      // The globe opens clean: no names, symbols, faults or overlays. They fade in with the zoom as the
      // flight comes in (user, 13 Dec 2026), and land at their normal strength. The names are added late
      // (after the fonts load), so they are faded as they arrive.
      let fadeZ: [number, number] = [99, 100];
      const revealed: [string, PaintKey, unknown][] = [];
      const revealLayer = (id: string, prop: PaintKey) => {
        if (intro.current === "done" || !map.getLayer(id) || revealed.some(([a, b]) => a === id && b === prop)) return;
        const v = map.getPaintProperty(id, prop);
        revealed.push([id, prop, v]);
        map.setPaintProperty(id, prop, fadeIn(v, fadeZ[0], fadeZ[1]));
      };
      const reveal = (z0: number, z1: number) => {
        fadeZ = [z0, z1];
        for (const [id, prop, v] of revealed) map.setPaintProperty(id, prop, fadeIn(v, z0, z1));
        for (const [id, prop] of REVEAL) revealLayer(id, prop);
      };
      const unreveal = () => {
        for (const [id, prop, v] of revealed.splice(0)) map.setPaintProperty(id, prop, v as never);
      };
      reveal(99, 100);

      map.addSource("places", { type: "geojson", data: labelFC });
      addLabelImages(map).then(() => {
        if (!mapRef.current) return;
        const lt = latest.current;
        LABEL_LAYERS.forEach(([kind, tiers, minzoom, maxzoom], i) =>
          map.addLayer(
            {
              id: `lbl-${i}`,
              type: "symbol",
              source: "places",
              minzoom,
              maxzoom,
              filter: ["all", ["==", ["get", "kind"], kind], ["in", ["get", "tier"], ["literal", tiers]]],
              layout: {
                ...labelLayout(lt.theme),
                // a blocked name moves round its point before it gives up; the main Thai cities never do
                "text-variable-anchor-offset": LABEL_STEPS,
                "text-allow-overlap": kind === "th" && tiers.includes(1),
                "text-padding": 1,
                "symbol-sort-key": ["get", "tier"],
                "text-pitch-alignment": "viewport",
                "text-rotation-alignment": "viewport",
                visibility: lt.basemap === "plain" || lt.basemap === "satellite" ? "visible" : "none",
              },
            },
            // above the fault lines and the ICOLD ring, under every marker, the blue dams included; markers are
            // placed first, so names step around them (user, 22 Dec 2026: "จัดเลเยอร์ให้มันดูเหมาะสม")
            "rid-cluster",
          ),
        );
        LABEL_LAYERS.forEach((_, i) => revealLayer(`lbl-${i}`, "text-opacity"));
      });

      map.addSource("faults", { type: "geojson", data: FAULT_LINES_PATH, attribution: FAULT_ATTRIBUTION });
      map.addSource("quakes", { type: "geojson", data: empty });
      map.addSource("readings", { type: "geojson", data: empty });
      map.addSource("sites", { type: "geojson", data: empty });
      map.addSource("sites-c", {
        type: "geojson",
        data: empty,
        cluster: true,
        clusterRadius: CLUSTER_PX,
        // past this zoom every badge stands on its own (the instruments take over at SITE_ZOOM)
        clusterMaxZoom: Math.floor(SITE_ZOOM) - 1,
        clusterProperties: { worst: ["max", CLUSTER_KEY], nsum: ["+", ["get", "n"]] } as never,
      });
      for (const t of ["light", "dark"] as const) addSymbols(map, t, SYMBOL_COLOURS[t]);
      map.addSource("columns", { type: "geojson", data: empty });
      map.addSource("icold", { type: "geojson", data: empty });

      // a canvas, not an image file: encoding and decoding a PNG held the colours back 1.3–3 s (measured 22 Dec 2026)
      const shakeCanvas = document.createElement("canvas");
      shakeCanvas.width = SHAKE_W;
      shakeCanvas.height = SHAKE_H;
      map.addSource("shake", { type: "canvas", canvas: shakeCanvas, animate: false, coordinates: SHAKE_CORNERS } as never);
      map.addLayer(
        {
          id: "shake",
          type: "raster",
          source: "shake",
          layout: { visibility: "none" },
          paint: { "raster-opacity": p.shakeOpacity, "raster-resampling": "linear", "raster-fade-duration": 0 },
        },
        // over the hillshade and the outside shade (it used to sit under both and came out washed),
        // under every border, name and marker
        "region-provinces",
      );
      // fault traces: a thin contrasting casing under a solid line in the zone's colour
      const faultLine = { "line-cap": "round", "line-join": "round" } as const;
      // symbols lead, faults are context (user, 13 Dec 2026): zoomed out the lines are thinner and fainter,
      // and they come up to full strength only at district scale
      map.addLayer({ id: "faults-casing", type: "line", source: "faults", layout: faultLine, paint: { "line-color": p.faultCasing, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 2, 9, 5.2], "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.35, 8, 0.8] } });
      map.addLayer({ id: "faults", type: "line", source: "faults", layout: faultLine, paint: { "line-color": faultColour(latest.current.theme), "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.9, 9, 2.8], "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 8, 1] } });
      map.addLayer({ id: "faults-hit", type: "line", source: "faults", paint: { "line-color": "#000", "line-width": 8, "line-opacity": 0 } });
      map.addLayer({ id: "icold-fill", type: "fill", source: "icold", paint: { "fill-color": p.icold, "fill-opacity": 0.1 } }, "shake"); // under the shaking colours, or its blue tints half a dam's circle
      map.addLayer({ id: "icold-line", type: "line", source: "icold", paint: { "line-color": p.icold, "line-width": 1.4, "line-opacity": 0.6 } });
      map.addLayer({
        id: "columns",
        type: "fill-extrusion",
        source: "columns",
        // regional view only: at dam scale a column taller than the terrain hides the site
        maxzoom: 9,
        paint: {
          "fill-extrusion-color": ["match", ["get", "level"], "alarm", p.alarm, "watch", p.watch, p.normal],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.85,
        },
      });
      map.addLayer({
        id: "quake-dot",
        type: "circle",
        source: "quakes",
        filter: NO_OTHER_QUAKES,
        // larger (redder) events draw last, so they sit on top of the yellow ones
        layout: { "circle-sort-key": ["get", "mag"] },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "mag"], 1, 3, 3, 5.5, 4, 8, 5, 12, 6, 17],
          "circle-color": MAG_COLOUR,
          "circle-opacity": AGE_OPACITY,
          "circle-stroke-color": MAG_STROKE,
          "circle-stroke-opacity": AGE_OPACITY,
          "circle-stroke-width": ["step", ["get", "mag"], 1.2, 4, 1.8],
          "circle-pitch-alignment": "map",
        },
      });
      map.addLayer({
        id: "quake-sel",
        type: "circle",
        source: "quakes",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "mag"], 1, 8, 3, 11, 4, 14, 5, 19, 6, 25],
          "circle-color": "rgba(0,0,0,0)",
          "circle-stroke-color": p.qStroke,
          "circle-stroke-width": 2.2,
          "circle-pitch-alignment": "map",
        },
      });
      for (let i = 0; i < WAVES; i++) {
        map.addLayer({
          id: `quake-wave-halo-${i}`,
          type: "circle",
          source: "quakes",
          filter: ["==", ["get", "id"], ""],
          paint: {
            "circle-radius": 14,
            "circle-opacity": 0,
            "circle-stroke-color": WAVE_HALO,
            "circle-stroke-width": 4.6,
            "circle-stroke-opacity": 0,
            "circle-blur": 0.15,
            "circle-pitch-alignment": "map",
          },
        });
        map.addLayer({
          id: `quake-wave-${i}`,
          type: "circle",
          source: "quakes",
          filter: ["==", ["get", "id"], ""],
          paint: {
            "circle-radius": 14,
            "circle-color": WAVE_COLOUR[latest.current.theme],
            "circle-opacity": 0,
            "circle-stroke-color": WAVE_COLOUR[latest.current.theme],
            "circle-stroke-width": 2,
            "circle-stroke-opacity": 0,
            "circle-pitch-alignment": "map",
          },
        });
      }
      for (let i = 0; i < RIPPLES; i++) {
        // a thin dark halo under each ring so the yellow rings read on the pale basemap
        map.addLayer({
          id: `quake-ripple-halo-${i}`,
          type: "circle",
          source: "quakes",
          filter: ["==", ["get", "id"], ""],
          paint: {
            "circle-radius": 6,
            "circle-opacity": 0,
            "circle-stroke-color": WAVE_HALO,
            "circle-stroke-width": 5,
            "circle-stroke-opacity": 0,
            "circle-blur": 0.15,
            "circle-pitch-alignment": "map",
          },
        });
        map.addLayer({
          id: `quake-ripple-${i}`,
          type: "circle",
          source: "quakes",
          filter: ["==", ["get", "id"], ""],
          paint: {
            "circle-radius": 6,
            "circle-opacity": 0,
            "circle-stroke-color": MAG_COLOUR,
            "circle-stroke-width": 2.6,
            "circle-stroke-opacity": 0,
            "circle-pitch-alignment": "map",
          },
        });
      }
      map.addLayer({
        id: "ins-dot",
        type: "circle",
        source: "readings",
        minzoom: SITE_ZOOM,
        // alarm over watch over normal over offline
        layout: { "circle-sort-key": ["match", ["get", "level"], "alarm", 3, "watch", 2, "normal", 1, 0] },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 4.2, 8, 6, 12, 8],
          "circle-color": ["match", ["get", "level"], "alarm", p.alarm, "watch", p.watch, "offline", "rgba(0,0,0,0)", p.normal],
          "circle-stroke-color": ["match", ["get", "level"], "offline", p.offline, p.stroke],
          "circle-stroke-width": ["match", ["get", "level"], "offline", 2, 1.4],
        },
      });

      // focus pulse (user, 13 Dec 2026): rings in the status colour spread from every point of the status
      // picked in the status bar, then settle into a soft still ring that marks them while the focus lasts
      const levelColour = ["match", ["get", "level"], "alarm", LEVEL_FILL.alarm, "watch", LEVEL_FILL.watch, "offline", LEVEL_FILL.offline, LEVEL_FILL.normal] as unknown as string;
      for (let i = 0; i < FOCUS_RINGS; i++)
        for (const [src, z] of [["sites", { maxzoom: SITE_ZOOM }], ["readings", { minzoom: SITE_ZOOM }]] as const) {
          // a dark casing under each ring, so a yellow (watch) ring still shows on the yellow shaking field
          map.addLayer({
            id: `focus-${src}-halo-${i}`,
            type: "circle",
            source: src,
            ...z,
            layout: { visibility: "none" },
            paint: { "circle-radius": 12, "circle-opacity": 0, "circle-stroke-color": WAVE_HALO, "circle-stroke-width": 5, "circle-stroke-opacity": 0, "circle-blur": 0.1, "circle-pitch-alignment": "viewport" },
          });
          map.addLayer({
            id: `focus-${src}-${i}`,
            type: "circle",
            source: src,
            ...z,
            layout: { visibility: "none" },
            paint: { "circle-radius": 12, "circle-color": levelColour, "circle-opacity": 0, "circle-stroke-color": levelColour, "circle-stroke-width": 2.6, "circle-stroke-opacity": 0, "circle-pitch-alignment": "viewport" },
          });
        }
      // focus v2 (user, 13 Dec 2026): no rings. The map dims under the markers and each point of the
      // picked status sits on a soft glow in its colour; ring 0 of each source is reused as that glow.
      map.addLayer(
        {
          id: "focus-dim",
          type: "fill",
          source: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]] } } },
          layout: { visibility: "none" },
          paint: { "fill-color": "#0b1a2c", "fill-opacity": 0 },
        },
        "quake-dot",
      );
      // the other RID dams lie under every reading and event, and under the status-focus dim. The source is
      // empty until the layer is first switched on (350 kB)
      map.addSource("rid-dams", { type: "geojson", data: empty, cluster: true, clusterRadius: 34, clusterMaxZoom: 8 });
      map.addLayer({
        id: "rid-cluster",
        type: "circle",
        source: "rid-dams",
        filter: ["has", "point_count"],
        layout: { visibility: "none" },
        paint: { "circle-radius": ["interpolate", ["linear"], ["get", "point_count"], 2, 10, 20, 13, 100, 17.5], "circle-opacity": 0.82, "circle-stroke-width": 1, "circle-stroke-opacity": 0.8, "circle-color": RID_BLUE, "circle-stroke-color": "#ffffff" },
      }, "focus-dim");
      map.addLayer({
        id: "rid-cluster-count",
        type: "symbol",
        source: "rid-dams",
        filter: ["has", "point_count"],
        layout: { visibility: "none", "text-field": ["to-string", ["get", "point_count"]], "text-size": 14, "text-allow-overlap": true, "text-padding": 4 },
        // a hair of the same colour round the digits: the map font has one light weight
        paint: { "text-color": "#ffffff", "text-halo-color": "#ffffff", "text-halo-width": 0.5 },
      }, "focus-dim");
      map.addLayer({
        id: "rid-pin",
        type: "symbol",
        source: "rid-dams",
        filter: NOT_CLUSTER as never,
        layout: {
          visibility: "none",
          "icon-image": ["match", ["get", "size"], 3, RID_PINS[3], 2, RID_PINS[2], RID_PINS[1]] as never,
          "icon-size": ["interpolate", ["linear"], ["zoom"], ...RID_ZOOM.flatMap(([z, k]) => [z, ["match", ["get", "size"], 3, RID_SCALE[3] * k, 2, RID_SCALE[2] * k, RID_SCALE[1] * k]])] as never,
          "icon-allow-overlap": true,
          "icon-pitch-alignment": "viewport",
          "icon-anchor": "bottom",
          "icon-offset": [0, 4],
          "symbol-sort-key": ["get", "size"],
        },
      }, "focus-dim");
      map.moveLayer("focus-readings-0", "ins-dot");
      map.moveLayer("focus-readings-1", "ins-dot");
      for (const id of SITE_ICON_LAYERS) map.addLayer({
        id,
        type: "symbol",
        source: "sites-c",
        maxzoom: SITE_ZOOM,
        filter: SITE_ICON_FILTER[id] as never,
        layout: {
          "icon-image": siteIcon(latest.current.theme, latest.current.layers.columns),
          "icon-size": ["interpolate", ["linear"], ["zoom"], 4, ["*", 0.7, ["match", ["get", "cls"], "sensor", 1.04, 1]], 7, ["*", 1, ["match", ["get", "cls"], "sensor", 1.04, 1]], 10, ["*", 1.15, ["match", ["get", "cls"], "sensor", 1.04, 1]]],
          // no badge hides any more (user, 17 Dec 2026): the ones that would overlap are merged by the
          // clustered source into site-cluster, so every badge left on its own may stand where it is
          "icon-allow-overlap": true,
          "icon-ignore-placement": false,
          // no padding: the image is already the badge plus its shadow, so badges that do not touch both show
          "icon-padding": 0,
          "icon-pitch-alignment": "viewport",
          "icon-anchor": "bottom",
          "icon-offset": [0, 4],
          "symbol-sort-key": ["-", 0, ["get", "rank"]],
        },
      });
      map.addLayer({
        id: "quake-mark",
        type: "symbol",
        source: "quakes",
        filter: NO_OTHER_QUAKES,
        layout: {
          "icon-image": quakeIcon(latest.current.theme),
          // the same symbol and size as the selected event's quake-epi (user, 15 Dec 2026); size = magnitude
          "icon-size": QUAKE_SIZE,
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-pitch-alignment": "viewport",
          "symbol-sort-key": ["get", "mag"],
        },
        paint: { "icon-opacity": AGE_OPACITY },
      });
      map.addLayer({
        id: "quake-epi",
        type: "symbol",
        source: "quakes",
        filter: ["==", ["get", "id"], ""],
        layout: {
          "icon-image": quakeIcon(latest.current.theme),
          "icon-size": QUAKE_SIZE,
          "icon-anchor": "center",
          "icon-allow-overlap": true,
          // never pushes a dam out: the dams it shakes are the ones most likely to be at watch or alarm
          "icon-ignore-placement": true,
          "icon-padding": 4,
          "icon-pitch-alignment": "viewport",
        },
      });

      // dam and station symbols sit above the quake badges; the selected epicentre stays on top of all.
      // Within the layer the worst ICOLD level is placed first (symbol-sort-key -rank), so when badges
      // collide zoomed out, red and orange keep their spot and green gives way.
      for (const id of [...SITE_ICON_LAYERS].reverse()) map.moveLayer(id, "quake-epi");
      // a merged badge: the worst member's symbol, the number of its instruments where a lone badge has it
      map.addLayer({
        id: "site-cluster",
        type: "symbol",
        source: "sites-c",
        maxzoom: SITE_ZOOM,
        filter: ["has", "point_count"],
        layout: {
          "icon-image": clusterIcon(latest.current.theme),
          "icon-size": map.getLayoutProperty("site-icon", "icon-size"),
          "icon-allow-overlap": true,
          "icon-pitch-alignment": "viewport",
          "icon-anchor": "bottom",
          "icon-offset": [0, 4],
        },
      }, "quake-epi");
      map.addLayer({
        id: "site-cluster-count",
        type: "symbol",
        source: "sites-c",
        maxzoom: SITE_ZOOM,
        filter: ["has", "point_count"],
        layout: {
          "icon-image": clusterCount(latest.current.theme),
          "icon-size": map.getLayoutProperty("site-icon", "icon-size"),
          "icon-anchor": "left",
          "icon-offset": [5.2, -31.5],
          "icon-allow-overlap": true,
          "icon-pitch-alignment": "viewport",
        },
      }, "quake-epi");

      // selection: a bright spot on the ground, the light cone, then the risen symbol itself (all above the
      // badges, under the selected epicentre). The picked feature leaves its normal layer while it is risen.
      // The soft ground glow and the spreading ripple under the cone are gone (user, 17 Dec 2026: "กรวยไม่ต้องมี
      // วงกลมหลายชั้นซ้อนกัน"): one spot where the light meets the ground.
      for (const t of ["light", "dark"] as const) if (!map.hasImage(`sel-beam-${t}`)) map.addImage(`sel-beam-${t}`, selBeam(t), { pixelRatio: 2 });
      const none = ["==", ["get", "siteId"], ""] as never;
      for (const [src, z, r1] of [["sites", { maxzoom: SITE_ZOOM }, 1], ["readings", { minzoom: SITE_ZOOM }, 0.85]] as const) {
        // a bright spot where the light meets the ground
        map.addLayer({ id: `sel-core-${src}`, type: "circle", source: src, ...z, filter: none, paint: { "circle-radius": src === "sites" ? 6 : 5, "circle-color": SEL_BEAM[latest.current.theme].spot, "circle-opacity": 0.9, "circle-blur": 0.6, "circle-pitch-alignment": "map" } }, "quake-epi");
        map.addLayer({ id: `sel-beam-${src}`, type: "symbol", source: src, ...z, filter: none, layout: { "icon-image": `sel-beam-${latest.current.theme}`, "icon-anchor": "bottom", "icon-offset": [0, HB.PAD], "icon-size": r1, "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-pitch-alignment": "viewport" }, paint: { "icon-opacity": 0 } }, "quake-epi");
      }
      map.addLayer({
        id: "sel-lift-readings",
        type: "circle",
        source: "readings",
        minzoom: SITE_ZOOM,
        filter: none,
        paint: { ...(map.getLayer("ins-dot") ? Object.fromEntries((["circle-radius", "circle-color", "circle-stroke-color", "circle-stroke-width"] as const).map((k) => [k, map.getPaintProperty("ins-dot", k)])) : {}), "circle-translate": [0, 0], "circle-translate-anchor": "viewport" },
      }, "quake-epi");
      map.addLayer({
        id: "sel-lift-sites",
        type: "symbol",
        source: "sites",
        maxzoom: SITE_ZOOM,
        filter: none,
        layout: { ...Object.fromEntries((["icon-image", "icon-size", "icon-pitch-alignment", "icon-anchor", "icon-offset"] as const).map((k) => [k, map.getLayoutProperty("site-icon", k)])), "icon-image": liftIcon(latest.current.theme), "icon-size": scaleSize(map.getLayoutProperty("site-icon", "icon-size"), SEL_SCALE), "icon-allow-overlap": true, "icon-ignore-placement": true },
        paint: { "icon-translate": [0, 0], "icon-translate-anchor": "viewport" },
      }, "quake-epi");

      // popup card: a coloured badge (magnitude or ICOLD level), a title, detail lines, an optional hint
      const tipCard = (badge: string, title: string, lines: string[], hint?: string, src?: string) =>
        `<div class="mt">${badge}<div class="mt__body"><strong>${title}</strong>${lines.map((l) => `<span>${l}</span>`).join("")}${src ? `<small class="mt__src">${src}</small>` : ""}</div></div>${hint ? `<em class="mt__go">${hint}</em>` : ""}`;
      // only a watch or alarm level needs its cause named; a normal one is the noise floor
      const srcFor = (level: string, src?: string) => (level === "watch" || level === "alarm" ? src : undefined);
      const levelBadge = (level: keyof typeof LEVEL_TEXT) =>
        `<span class="mt__lv" style="--lv:${LEVEL_FILL[level]}" aria-hidden="true"></span>`;
      const magBadge = (mag: number) => {
        let c: string = MAG_CLASSES[0].colour;
        for (const m of MAG_CLASSES) if (mag >= m.min) c = m.colour;
        return `<span class="mt__mag" style="--mag:${c}"><small>ขนาด</small>${mag.toFixed(1)}</span>`;
      };
      // One hover handler for every tip (user, 13 Dec 2026: the tip flickered). The tip is pinned to the point
      // it describes, its card is only rewritten when the pointer reaches a different feature, and it waits
      // ~120ms before closing, so crossing between stacked symbol layers never closes and replays it.
      let tipKey = "";
      let tipOff = 0;
      // the tip opens beside the symbol, never over it (user, 13 Dec 2026): the offset for each side the card
      // can open on is worked out from the symbol's drawn box at the current zoom (box = width, top and
      // bottom in px relative to the anchor point, y down)
      type Box = { w: number; top: number; bottom: number };
      const zi = (stops: [number, number][]) => {
        const z = map.getZoom();
        if (z <= stops[0][0]) return stops[0][1];
        for (let i = 1; i < stops.length; i++)
          if (z <= stops[i][0]) {
            const [z0, v0] = stops[i - 1], [z1, v1] = stops[i];
            return v0 + ((v1 - v0) * (z - z0)) / (z1 - z0);
          }
        return stops[stops.length - 1][1];
      };
      const siteBox = (cls: string, pole: number): Box => {
        const k = zi([[4, 0.7], [7, 1], [10, 1.15]]) * (cls === "sensor" ? 0.9 : 0.95);
        // badges stand without poles for now (siteIcon draws pole 0), so the box must not add a pole either:
        // it did while the columns layer was on and looked for the badge 50px above it (user, 14 Dec 2026)
        void pole;
        const h = 40;
        return { w: IMG_W * k, top: (4 - h) * k, bottom: 4 * k };
      };
      // the picked badge as drawn: grown by SEL_SCALE and risen SEL_LIFT off its point. Measured from the
      // point it was a badge on the ground, so the tip opened over the risen badge and covered it (user,
      // 21 Dec 2026: "พอเอาเมาส์โฮเวอร์แล้วตอนนี้ป๊อปอัพบังสัญลักษณ์อยู่"), and the badge itself barely answered
      const liftBox = (cls: string): Box => {
        const b = siteBox(cls, 0);
        return { w: b.w * SEL_SCALE, top: b.top * SEL_SCALE - SEL_LIFT, bottom: b.bottom * SEL_SCALE - SEL_LIFT };
      };
      const quakeBox = (): Box => {
        const k = zi([[4, 0.64], [7, 0.92], [10, 1.06]]);
        return { w: IMG_W * k, top: -16 * k, bottom: 24 * k };
      };
      const ridBox = (size: number): Box => {
        const k = zi(RID_ZOOM) * RID_SCALE[size];
        return { w: IMG_W * k, top: -36 * k, bottom: 4 * k };
      };
      const dotBox = (r: number): Box => ({ w: 2 * r, top: -r, bottom: r });
      const GAP = 6;
      const offsets = (b: Box) => {
        const midY = (b.top + b.bottom) / 2;
        const side = b.w / 2 + GAP;
        return {
          bottom: [0, b.top - GAP], "bottom-left": [0, b.top - GAP], "bottom-right": [0, b.top - GAP],
          top: [0, b.bottom + GAP], "top-left": [0, b.bottom + GAP], "top-right": [0, b.bottom + GAP],
          left: [side, midY], right: [-side, midY], center: [0, b.top - GAP],
        } as Record<string, [number, number]>;
      };
      const show = (key: string, at: [number, number] | { lng: number; lat: number }, html: string, box: Box = dotBox(4)) => {
        window.clearTimeout(tipOff);
        map.getCanvas().style.cursor = "pointer";
        if (key === tipKey && popup.isOpen()) return;
        tipKey = key;
        popup.setOffset(offsets(box) as never);
        popup.setLngLat(at).setHTML(html);
        if (!popup.isOpen()) popup.addTo(map);
      };
      const out = () => {
        if (!tipKey && !popup.isOpen()) return;
        window.clearTimeout(tipOff);
        tipOff = window.setTimeout(() => {
          tipKey = "";
          map.getCanvas().style.cursor = "";
          popup.remove();
        }, 40); // just enough to hop between touching symbols without a flicker
      };
      const pointOf = (f: { geometry: GeoJSON.Geometry }, e: MapLayerMouseEvent | { lngLat: { lng: number; lat: number } }) =>
        f.geometry.type === "Point" ? (f.geometry.coordinates as [number, number]) : e.lngLat;
      const HOVER = ["sel-lift-sites", "sel-lift-readings", "ins-dot", ...SITE_ICON_LAYERS, "site-cluster", "quake-mark", "quake-dot", "rid-pin", "rid-cluster"];
      // hover work runs at most once per frame on the latest pointer position: the mouse fires far more
      // often than the screen redraws, and each pass queries the rendered symbols (it made the pointer stutter)
      let hoverEv: MapLayerMouseEvent | null = null;
      let hoverRaf = 0;
      map.on("mousemove", (ev) => {
        hoverEv = ev as MapLayerMouseEvent;
        if (!hoverRaf) hoverRaf = requestAnimationFrame(() => {
          hoverRaf = 0;
          const e = hoverEv;
          hoverEv = null;
          if (e) hover(e);
        });
      });
      // ---------- instrument fan (user, 17 Dec 2026: "เขื่อนนึงมีหลาย sensor เวลา hover ที่เขื่อน ให้มีสถานีเป็น
      // animation ออกมารอบๆ ให้รู้ว่ามีกี่ตัว เเล้วกดดูรายละเอียดได้") ----------
      // Hovering a dam or reservoir badge fans its instruments out below it (the tooltip sits above), each a
      // small station triangle in its own level colour on a faded donut band. A press opens the dam,
      // as an instrument dot does when zoomed in. The fan stays while the pointer is on it; half a second after it
      // leaves both, the instruments slide back into the badge and the band shrinks away (user, 17 Dec 2026:
      // "พอไม่ hover เมาส์ 1 วิ ให้มี animation หุบเข้าไปด้วย", then "พอเอาเมาส์ออกเเล้ว ปิดใน 0.5วิ"). Moving the map still removes it at once, and
      // pointing back at the badge while it folds opens it again.
      let fanMarker: Marker | null = null;
      let fanSite = "";
      let fanOff = 0;
      let fanFolding = false;
      const closeFan = () => {
        window.clearTimeout(fanOff);
        fanSite = "";
        fanFolding = false;
        fanMarker?.remove();
        fanMarker = null;
      };
      const foldFan = () => {
        const el = fanMarker?.getElement();
        // with reduced motion the same class plays a plain fade instead (console.css), so it never just blinks out
        if (!el) return closeFan();
        fanFolding = true;
        el.classList.add("is-folding");
        // the band's fold is the last thing to end (console.css, .fan.is-folding: it is gone at
        // (n-1)*60 + 550ms): remove the fan when it really ends, so a slow first frame never cuts the fold
        // short, with a timer behind it in case the animation never runs
        const band = el.querySelector(".fan__band");
        const done = (ev: Event) => {
          if ((ev as AnimationEvent).animationName !== "fan-band-fold" && (ev as AnimationEvent).animationName !== "fan-fade") return;
          band?.removeEventListener("animationend", done);
          if (fanFolding && fanMarker?.getElement() === el) closeFan();
        };
        band?.addEventListener("animationend", done);
        const n = Number(el.style.getPropertyValue("--n")) || 1;
        fanOff = window.setTimeout(closeFan, (n - 1) * 60 + 1500);
      };
      const unfoldFan = () => {
        if (!fanFolding) return;
        fanFolding = false;
        fanMarker?.getElement().classList.remove("is-folding");
      };
      const laterCloseFan = () => {
        if (!fanSite || fanFolding) return;
        window.clearTimeout(fanOff);
        fanOff = window.setTimeout(foldFan, 500);
      };
      /** the fan's element for a site: its instruments on the band, unplaced; null when it has none */
      const buildFan = (siteId: string): HTMLElement | null => {
        const rs = latest.current.readings.filter((r) => r.instrument.siteId === siteId);
        if (!rs.length) return null;
        const n = rs.length;
        const R = n > 4 ? 56 : 52;
        // a lower arc (58° apart) while it fits under the badge; past five, a full ring
        const step = n > 5 ? 360 / n : n > 3 ? 46 : 58;
        const start = n > 5 ? -90 : 90 - ((n - 1) * step) / 2;
        const S = 2 * (R + 24);
        const el = document.createElement("div");
        el.className = "fan";
        el.style.setProperty("--n", String(rs.length));
        el.setAttribute("role", "group");
        el.setAttribute("aria-label", `เครื่องวัด ${n} เครื่องที่${SITE_BY_ID.get(siteId)?.name ?? "เขื่อนนี้"}`);
        rs.forEach((r, i) => {
          const a = ((start + i * step) * Math.PI) / 180;
          const x = Math.round(Math.cos(a) * R);
          const y = Math.round(Math.sin(a) * R);
          const b = document.createElement("button");
          b.type = "button";
          b.className = "fan__ins";
          b.dataset.ins = r.instrument.id;
          b.style.setProperty("--x", `${x}px`);
          b.style.setProperty("--y", `${y}px`);
          b.style.setProperty("--i", String(i));
          const fill = LEVEL_FILL[r.level];
          const ink = r.level === "watch" ? WATCH_INK : "#ffffff";
          const val = r.level === "offline" ? "ไม่มีข้อมูล" : fmtG(r.pga);
          b.setAttribute("aria-label", `${r.instrument.code} ${r.instrument.position} ${LEVEL_TEXT[r.level]} ${val} กดเพื่อดูรายละเอียดเขื่อน`);
          b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${SHAPE.sensor}" fill="${fill}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><path d="${GLYPH.sensor}" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="fan__lbl"><b>${r.instrument.code}</b> · ${r.instrument.position}<br><i class="mt__lvtx mt__lvtx--${r.level}">${LEVEL_TEXT[r.level]}</i> · ${val}</span>`;
          b.addEventListener("click", (ev) => {
            ev.stopPropagation();
            closeFan();
            latest.current.onSelectSite(siteId, r.instrument.id);
          });
          el.append(b);
        });
        // a faded donut band behind the instruments (user, 17 Dec 2026: "ให้มีโดนัทพื้นหลัง จาง เลือกสีให้เหมาะสม
        // เเล้วไม่ต้องมีเส้นเชื่อม"; back to it after trying a cone: "ปรับเป็นแบบเดิมดีกว่า"): an arc at radius R, 32px
        // wide with round ends, so it holds the instruments and its ends round off past the outer ones; a full
        // ring past five. Pale on the light map, navy on the dark one, each with a hairline edge in the other tone.
        const c = S / 2;
        const pt = (deg: number) => {
          const t = (deg * Math.PI) / 180;
          return `${(c + Math.cos(t) * R).toFixed(1)} ${(c + Math.sin(t) * R).toFixed(1)}`;
        };
        // the lower arc always spans at least 150°, so it reads as half a donut under the badge, not a pill
        const a0 = Math.min(start, 15);
        const a1 = Math.max(start + (n - 1) * step, 165);
        const arc = n > 5 ? `M${pt(0)}A${R} ${R} 0 1 1 ${pt(180)}A${R} ${R} 0 1 1 ${pt(360)}` : `M${pt(a0)}A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(a1)}`;
        el.classList.add(latest.current.theme === "dark" ? "fan--dark" : "fan--light");
        el.insertAdjacentHTML("afterbegin", `<svg class="fan__band" width="${S}" height="${S}" style="left:${-c}px;top:${-c}px" aria-hidden="true"><path class="fan__edge" d="${arc}"/><path class="fan__fill" d="${arc}"/></svg>`);
        // the instruments start at the badge's centre, under the pointer: until they have spread out they
        // take no pointer (console.css), or the pointer resting on the badge would count as leaving the map
        // for the fan and then leaving the fan, and the fan would fold with the pointer still on the badge
        window.setTimeout(() => el.classList.add("is-live"), 380 + (n - 1) * 40);
        // off the fan to anywhere but the map below it: the pointer has left the map, so the tip and the
        // province highlight go (the canvas's own leave skips a move onto a fan)
        el.addEventListener("mouseleave", (e) => {
          if ((e.relatedTarget as Element | null) === map.getCanvas()) return;
          out();
          setProv("");
        });
        return el;
      };
      const openFan = (siteId: string, at: [number, number] | { lng: number; lat: number }) => {
        window.clearTimeout(fanOff);
        if (fanSite === siteId) return unfoldFan();
        closeFan();
        const el = buildFan(siteId);
        if (!el) return;
        fanSite = siteId;
        el.addEventListener("mouseenter", () => {
          if (fanFolding) return;
          window.clearTimeout(fanOff);
        });
        el.addEventListener("mouseleave", laterCloseFan);
        // centred on the badge: the image is anchored at its foot (offset 4, 40 tall, badge centre at 16), so
        // the badge centre sits 20 icon-px above the point
        const s = zi([[4, 0.7], [7, 1], [10, 1.15]]);
        fanMarker = new Marker({ element: el, anchor: "center", offset: [0, -20 * s] }).setLngLat(at).addTo(map);
      };
      map.on("movestart", closeFan);

      // ---------- the picked dam's fan, kept open (user, 17 Dec 2026: "เลือก สถานีเเล้ว ที่แผนที่ให้เเสดง sensor
      // ของเขื่อนนั้นๆด้วย") ----------
      // While a dam or reservoir is picked its instruments stay fanned out under it, under the foot of its
      // light cone, with no fold on leave and no close when the map moves: it is a marker and
      // travels with the map. From SITE_ZOOM in the instruments are on the map as their own dots, so the fan
      // steps aside. A new reading or theme rebuilds it in place without replaying the fan-out; dropping
      // the pick folds it away.
      let pinMarker: Marker | null = null;
      let pinSite = "";
      // centred on the ground point, not the risen badge (user, 21 Dec 2026: "ตัวครึ่งวงกลม" sat on the point the
      // light rises from; move it down): the band's inner edge then runs 36px under the bright spot and its ends
      // stay beside it, so the spot and the foot of the cone stay clear and the band cradles the light from below
      const pinOffset = (): [number, number] => [0, 0];
      const placePin = () => {
        if (!pinMarker) return;
        pinMarker.setOffset(pinOffset());
        pinMarker.getElement().style.visibility = map.getZoom() < SITE_ZOOM ? "" : "hidden";
      };
      map.on("zoom", placePin);
      pinFanRef.current = (siteId, rebuild = false) => {
        if (siteId === pinSite && !rebuild) return;
        const old = pinMarker;
        pinMarker = null;
        if (old) {
          if (siteId) old.remove();
          else {
            // the pick was dropped: fold it like a hover fan, then take it off
            const el = old.getElement();
            el.classList.remove("is-static");
            el.classList.add("is-folding");
            window.setTimeout(() => old.remove(), Number(el.style.getPropertyValue("--n")) * 60 + 700);
          }
        }
        pinSite = "";
        const site = siteId ? SITE_BY_ID.get(siteId) : undefined;
        if (!siteId || !site) return;
        const el = buildFan(siteId);
        if (!el) return;
        el.classList.add("fan--pinned");
        if (rebuild && old) el.classList.add("is-static", "is-live");
        pinSite = siteId;
        if (fanSite === siteId) closeFan();
        pinMarker = new Marker({ element: el, anchor: "center", offset: pinOffset() }).setLngLat([site.lng, site.lat]).addTo(map);
        placePin();
      };

      const hover = (e: MapLayerMouseEvent) => {
        // the pointer is on the fan: keep it (and the dam's tooltip) as they are
        if ((e.originalEvent?.target as Element | null)?.closest?.(".fan")) return;
        laterCloseFan();
        const layers = HOVER.filter((l) => map.getLayer(l));
        // a symbol's hit box is its whole image (40px wide, with the ground shadow under it, and the pole
        // when columns are on), larger than the 32px badge you see; only the badge counts, so the tooltip goes
        // as soon as the pointer leaves it. Every feature under the pointer is tried, top first: the image box
        // of a neighbour (its shadow, its pole) often lies over another badge, and taking only the first hit
        // left that badge with no tooltip (user, 14 Dec 2026)
        const onBadge = (g: MapGeoJSONFeature) => {
          const id = g.layer.id;
          if (g.geometry.type !== "Point" || id === "ins-dot" || id === "quake-dot" || id === "sel-lift-readings" || id === "rid-cluster") return true;
          const c = map.project(g.geometry.coordinates as [number, number]);
          const dx = e.point.x - c.x;
          const dy = e.point.y - c.y;
          const pr = g.properties as { cls: string; pole: number };
          const bx = id === "quake-mark" ? quakeBox() : id === "rid-pin" ? ridBox(Number((g.properties as { size: number }).size)) : id === "sel-lift-sites" ? liftBox(pr.cls) : siteBox(pr.cls, Number(pr.pole) || 0);
          const half = (16 * bx.w) / IMG_W + 2;
          const top = id === "quake-mark" ? -half : bx.top - 2;
          return Math.abs(dx) <= half && dy >= top && dy <= top + 2 * half;
        };
        const f = layers.length ? map.queryRenderedFeatures(e.point, { layers }).find(onBadge) : undefined;
        if (f) {
          const lid = f.layer.id;
          if (lid === "ins-dot" || lid === "sel-lift-readings") {
            const pr = f.properties as { id: string; siteId: string; code: string; level: keyof typeof LEVEL_TEXT; pga: number; position: string; src?: string };
            const site = SITE_BY_ID.get(pr.siteId);
            const val = pr.level === "offline" ? "ไม่มีข้อมูล" : `PGA ${fmtG(pr.pga)}`;
            show(`ins:${pr.id ?? pr.code}`, pointOf(f, e), tipCard(levelBadge(pr.level), site?.name ?? "", [`${pr.code} · ${pr.position}`, `<b class="mt__lvtx mt__lvtx--${pr.level}">${LEVEL_TEXT[pr.level]}</b> · ${val}`], undefined, srcFor(pr.level, pr.src)), dotBox(zi([[4, 4.2], [8, 6], [12, 8]]) + 1.4));
          } else if (lid === "quake-mark" || lid === "quake-dot") {
            const pr = f.properties as { id: string; mag: number; place: string; depth: number; time: number };
            show(`q:${pr.id}`, pointOf(f, e), tipCard(magBadge(pr.mag), pr.place, [`${thaiDateTime(pr.time)}`, `ลึก ${pr.depth} กม.`], "กดเพื่อดูเหตุการณ์นี้"), lid === "quake-mark" ? quakeBox() : dotBox(8));
          } else if (lid === "rid-pin") {
            const pr = f.properties as RidDam;
            const at = `${pr.district ? `อ.${pr.district} ` : ""}จ.${pr.province}`;
            const facts = [pr.height != null && `สูง ${pr.height} ม.`, pr.cap != null && `ความจุ ${pr.cap.toLocaleString("th-TH", { maximumFractionDigits: 3 })} ล้าน ลบ.ม.`].filter(Boolean).join(" · ");
            show(`rid:${f.id ?? ""}${pr.name}:${pointOf(f, e)}`, pointOf(f, e), tipCard(`<span class="mt__rid" aria-hidden="true"></span>`, pr.twin ? `${pr.name} / ${pr.twin}` : pr.name, [`เขื่อน/อ่างเก็บน้ำ${RID_SIZE_TEXT[pr.size]}`, at, ...(pr.twin || !facts ? [] : [facts]), ...(pr.twin || pr.year == null ? [] : [`สร้างเสร็จ พ.ศ. ${pr.year}`]), "ไม่มีเครื่องวัดในระบบนี้"]), ridBox(pr.size));
          } else if (lid === "rid-cluster") {
            const pr = f.properties as { cluster_id: number; point_count: number };
            show(`ridc:${pr.cluster_id}`, pointOf(f, e), tipCard(`<span class="mt__rid" aria-hidden="true"></span>`, `เขื่อน/อ่างเก็บน้ำ ${pr.point_count} แห่ง`, ["ไม่มีเครื่องวัดในระบบนี้"], "กดหรือซูมเข้าเพื่อดูแยกทีละแห่ง"), dotBox(16));
          } else if (lid === "site-cluster") {
            const pr = f.properties as { point_count: number; nsum: number; worst: number };
            const cls = CLASS_BY_INDEX[pr.worst % 10] ?? "large";
            const lv = (["offline", "normal", "watch", "alarm"] as const)[Math.floor(pr.worst / 10)] ?? "normal";
            show(`cl:${(f.properties as { cluster_id: number }).cluster_id}`, pointOf(f, e), tipCard(levelBadge(lv), `${pr.point_count} จุดตรวจวัดอยู่ใกล้กัน`, [`${pr.nsum} เครื่องวัด · ระดับสูงสุด <b class="mt__lvtx mt__lvtx--${lv}">${LEVEL_TEXT[lv]}</b>`], "กดหรือซูมเข้าเพื่อดูแยกทีละจุด"), siteBox(cls, 0));
          } else {
            const pr = f.properties as { siteId: string; cls: keyof typeof SYMBOL_TEXT; level: keyof typeof LEVEL_TEXT; pga: number; n: number; pole: number; src?: string };
            const site = SITE_BY_ID.get(pr.siteId);
            const val = pr.level === "offline" ? "ไม่มีข้อมูล" : `PGA สูงสุด ${fmtG(pr.pga)}`;
            show(`site:${pr.siteId}`, pointOf(f, e), tipCard(levelBadge(pr.level), site?.name ?? "", [`ขนาด${site?.size ?? ""} · ${pr.n} เครื่องวัด`, `<b class="mt__lvtx mt__lvtx--${pr.level}">${LEVEL_TEXT[pr.level]}</b> · ${val}`], "กดเพื่อดูรายละเอียดเขื่อน", srcFor(pr.level, pr.src)), lid === "sel-lift-sites" ? liftBox(pr.cls) : siteBox(pr.cls, Number(pr.pole) || 0));
            if (pr.cls !== "sensor" && pr.siteId !== pinSite) openFan(pr.siteId, pointOf(f, e));
          }
          return;
        }
        const ff = map.getLayer("faults-hit") ? map.queryRenderedFeatures(e.point, { layers: ["faults-hit"] })[0] : undefined;
        if (ff) {
          const fp = ff.properties as { name: string; zone: string; km?: number | null; mce?: number | null };
          const bits = [`รอยเลื่อน${fp.name}`];
          if (fp.km != null) bits.push(`ยาว ${fp.km} กม.`);
          if (fp.mce != null) bits.push(`MCE ${fp.mce}`);
          show(`fault:${fp.zone}:${fp.name}`, e.lngLat, tipCard(`<span class="mt__fault" aria-hidden="true"></span>`, `กลุ่มรอยเลื่อน${fp.zone}`, [bits.join(" · ")]));
          return;
        }
        out();
      };
      // the pointer going up onto a fan (its instruments float over the canvas) has not left the map: the
      // tip, the province highlight and the fan stay as they are. Leaving for one and coming back across the
      // band below made them all blink (user, 18 Dec 2026: "hover ที่สัญลักษณ์ sensor เเล้วเเผนที่กระพริบ")
      const ontoFan = (e: MouseEvent | undefined) => !!(e?.relatedTarget as Element | null)?.closest?.(".fan");
      map.getCanvas().addEventListener("mouseleave", (e) => {
        if (ontoFan(e)) return;
        cancelAnimationFrame(hoverRaf);
        hoverRaf = 0;
        out();
        // off the map altogether
        laterCloseFan();
      });
      let hoverProv = "";
      const setProv = (name: string) => {
        if (name === hoverProv) return;
        hoverProv = name;
        for (const id of ["province-hover-fill", "province-hover-line"]) map.setFilter(id, ["==", ["get", "name"], name]);
      };
      let provRaf = 0;
      let provName = "";
      map.on("mousemove", "province-hit", (e) => {
        provName = (e.features?.[0]?.properties as { name?: string } | undefined)?.name ?? "";
        if (!provRaf) provRaf = requestAnimationFrame(() => {
          provRaf = 0;
          setProv(provName);
        });
      });
      // the fans are markers inside the map's container, so a move off one back onto the canvas bubbles up as
      // the map's own mouseout: a pointer still inside the container has not left the provinces
      map.on("mouseleave", "province-hit", (e) => {
        const to = (e.originalEvent as MouseEvent | undefined)?.relatedTarget as Node | null | undefined;
        if (to && map.getCanvasContainer().contains(to)) return;
        cancelAnimationFrame(provRaf);
        provRaf = 0;
        setProv("");
      });
      // a merged badge opens up: the camera zooms in just far enough for its badges to stand apart
      map.on("click", "site-cluster", async (e) => {
        const f = e.features?.[0];
        if (!f || f.geometry.type !== "Point") return;
        const id = Number((f.properties as { cluster_id: number }).cluster_id);
        const z = await (map.getSource("sites-c") as GeoJSONSource).getClusterExpansionZoom(id);
        map.easeTo({ center: f.geometry.coordinates as [number, number], zoom: Math.min(z + 0.2, SITE_ZOOM - 0.1), duration: latest.current.reducedMotion ? 0 : 700 });
      });
      map.on("click", "rid-cluster", async (e) => {
        const f = e.features?.[0];
        // a badge or an event lying over the disc takes the press
        const top = map.queryRenderedFeatures(e.point, { layers: HOVER.filter((l) => map.getLayer(l)) })[0];
        if (!f || f.geometry.type !== "Point" || top?.layer.id !== "rid-cluster") return;
        const z = await (map.getSource("rid-dams") as GeoJSONSource).getClusterExpansionZoom(Number((f.properties as { cluster_id: number }).cluster_id));
        map.easeTo({ center: f.geometry.coordinates as [number, number], zoom: z + 0.2, duration: latest.current.reducedMotion ? 0 : 700 });
      });
      for (const id of SITE_ICON_LAYERS) map.on("click", id, (e) => {
        const f = e.features?.[0];
        if (f) latest.current.onSelectSite((f.properties as { siteId: string }).siteId);
      });
      map.on("click", "ins-dot", (e) => {
        const f = e.features?.[0];
        const pr = f?.properties as { siteId: string; id?: string } | undefined;
        if (pr) latest.current.onSelectSite(pr.siteId, pr.id);
      });
      for (const id of ["quake-dot", "quake-mark"])
        map.on("click", id, (e) => {
          const f = e.features?.[0];
          if (f) latest.current.onSelectQuake((f.properties as { id: string }).id);
        });

      latest.current.onReady({
        zoomIn: () => map.zoomIn({ duration: 300 }),
        zoomOut: () => map.zoomOut({ duration: 300 }),
        resetNorth: () => map.easeTo({ bearing: 0, pitch: 0, duration: latest.current.reducedMotion ? 0 : 800 }),
        // the padding of the view being returned to first (the brief has just closed), so Thailand is fitted to
        // the open map at the opening view's zoom, not shrunk above a brief that is about to go (user,
        // 21 Dec 2026: "กดรายละเอียดแล้วปิด ซูมออกเยอะไป เอาให้มันพอดี แสดงแผนที่ประเทศไทยตรงกลางพอดี")
        resetView: () => {
          map.setPadding(mapPad(latest.current.padding, map.getContainer()));
          map.easeTo({ ...homeCamera(map), duration: latest.current.reducedMotion ? 0 : 1600 });
        },
        frameQuake: (q) => {
          map.setPadding(mapPad(latest.current.padding, map.getContainer()));
          map.easeTo({ ...quakeCamera(map, q), duration: latest.current.reducedMotion ? 0 : 1200 });
        },
      });
      setReady(true);

      // Opening flight: the whole globe first, then one smooth flight in to HOME. It waits until the
      // globe's basemap tiles have drawn (at most 4 s), holds a beat, and flies with the 3D terrain off so DEM tiles do not
      // stall it. Any landing (or a drag/zoom that cuts it short) puts the fences and the terrain on.
      let spaceOff = () => {};
      const land = () => {
        if (intro.current === "done") return;
        intro.current = "done";
        spaceOff();
        unreveal();
        latest.current.onLanded?.();
        map.setMaxBounds(PAN_BOX);
        fitView();
        map.getCanvasContainer().style.opacity = "1";
        // the elevation tiles (hillshade and 3D terrain) are the heaviest load; they wait until the flight
        // has landed and the panels have come in, then the relief eases in (user, 13 Dec 2026: no stutter)
        setTimeout(() => {
          if (!mapRef.current) return;
          const ex = map.getPaintProperty("hillshade", "hillshade-exaggeration");
          map.setPaintProperty("hillshade", "hillshade-exaggeration", 0);
          map.setLayoutProperty("hillshade", "visibility", "visible");
          requestAnimationFrame(() => {
            map.setPaintProperty("hillshade", "hillshade-exaggeration-transition" as never, { duration: 700, delay: 0 } as never);
            map.setPaintProperty("hillshade", "hillshade-exaggeration", ex as never);
          });
          syncTerrain();
        }, latest.current.reducedMotion ? 0 : 750);
      };
      const home = () => homeCamera(map);
      if (latest.current.reducedMotion) {
        map.jumpTo(home());
        land();
      } else {
        // the opening: hillshade off and the globe hidden until its land and names are ready, so nothing
        // pops in or stalls; then the globe fades in as the flight starts
        map.setLayoutProperty("hillshade", "visibility", "none");
        const cv = map.getCanvasContainer();
        cv.style.opacity = "0";
        // stars, the sunrise line and the sun's glare round the opening globe; gone on landing
        spaceOff = attachGlobeSpace(map);
        {
          const gz = map.getZoom();
          const hz = home().zoom ?? gz + 3;
          reveal(gz + (hz - gz) * 0.45, gz + (hz - gz) * 0.9);
        }
        let started = false;
        const fly = () => {
          if (started || intro.current === "done") return;
          started = true;
          cv.style.transition = "opacity 0.45s ease-out";
          cv.style.opacity = "1";
          setTimeout(() => {
            if (intro.current === "done") return;
            map.once("moveend", land);
            // a straight ease (no zoom-out arc like flyTo) asks for far fewer tile levels on the way in
            map.easeTo({ ...home(), duration: 2800, easing: smooth, essential: true });
          }, 250);
        };
        // "idle" never comes while the epicentre waves animate, so watch the basemap's own tiles instead
        const baseSrc = () => {
          const { basemap, theme } = latest.current;
          return basemap === "plain" ? (theme === "dark" ? "b-dark" : "b-light") : `b-${basemap}`;
        };
        const t0 = performance.now();
        const wait = () => {
          if (started) return;
          // the local continents must be drawn (never an empty disc); the remote tiles get a short grace
          const lo = map.isSourceLoaded("world-lo");
          const all = lo && map.isSourceLoaded(baseSrc()) && map.isSourceLoaded("world") && map.getLayer("lbl-0");
          if (all || (lo && performance.now() - t0 > 1500) || performance.now() - t0 > 5000) fly();
          else setTimeout(wait, 50);
        };
        setTimeout(wait, 50);
        // a drag, wheel or key before the flight starts ends the opening where the user took over
        map.on("movestart", (e) => {
          if (intro.current !== "done" && (e as { originalEvent?: Event }).originalEvent) land();
        });
      }
    });

    return () => {
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const { theme, basemap, layers, quakes, readings, now, selectedQuake, showAllQuakes, selectedSiteId, selectedInsId, reducedMotion } = props;

  // the covered edges change at the layout breakpoints
  const { top, left, right, bottom } = props.padding;
  useEffect(() => {
    if (ready) fitViewRef.current();
  }, [ready, top, left, right, bottom]);

  // basemap + theme
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const active = basemap === "plain" ? (theme === "dark" ? "b-dark" : "b-light") : `b-${basemap}`;
    for (const id of ["b-light", "b-dark", "b-streets", "b-satellite", "b-terrain"]) map.setLayoutProperty(id, "visibility", id === active ? "visible" : "none");
    // our own labels (Thai inside Thailand) replace the English reference layer; streets and
    // OpenTopoMap carry their own baked-in names, so ours step aside there
    LABEL_LAYERS.forEach((_, i) => {
      if (!map.getLayer(`lbl-${i}`)) return;
      map.setLayoutProperty(`lbl-${i}`, "text-field", labelLayout(theme)["text-field"]);
      map.setLayoutProperty(`lbl-${i}`, "visibility", basemap === "plain" || basemap === "satellite" ? "visible" : "none");
    });
    const p = PALETTE[theme];
    // the pale steel Thailand tint belongs to the light map; the dark map shows Thailand by its own unshaded ground
    map.setLayoutProperty("thai-tint", "visibility", theme === "light" && basemap === "plain" ? "visible" : "none");
    map.setPaintProperty("provinces-halo", "line-color", p.provinceHalo);
    map.setPaintProperty("hillshade", "hillshade-shadow-color", p.shadow);
    map.setPaintProperty("hillshade", "hillshade-highlight-color", p.highlight);
    // relief fades out as the view widens: at globe and country scale the coarse DEM shades whole
    // mountain ranges near-black, which turns the light grey map dark on a phone's wider opening view
    map.setPaintProperty("hillshade", "hillshade-exaggeration", basemap === "satellite" ? 0.15 : ["interpolate", ["linear"], ["zoom"], 4, 0, 4.7, 0.32, 7, 0.45]);
    map.setPaintProperty("faults", "line-color", faultColour(theme));
    map.setPaintProperty("faults-casing", "line-color", p.faultCasing);
    map.setPaintProperty("icold-fill", "fill-color", p.icold);
    map.setPaintProperty("icold-line", "line-color", p.icold);
    if (intro.current === "done") map.setPaintProperty("shake", "raster-opacity", p.shakeOpacity);
    map.setPaintProperty("quake-sel", "circle-stroke-color", p.qStroke);
    for (let i = 0; i < WAVES; i++) {
      map.setPaintProperty(`quake-wave-${i}`, "circle-color", WAVE_COLOUR[theme]);
      map.setPaintProperty(`quake-wave-${i}`, "circle-stroke-color", WAVE_COLOUR[theme]);
    }
    map.setPaintProperty("ins-dot", "circle-color", ["match", ["get", "level"], "alarm", p.alarm, "watch", p.watch, "offline", "rgba(0,0,0,0)", p.normal]);
    map.setPaintProperty("ins-dot", "circle-stroke-color", ["match", ["get", "level"], "offline", p.offline, p.stroke]);
    // idempotent; a page left open through a code change asks for new image names it never drew, and its pins vanish
    addSymbols(map, theme, SYMBOL_COLOURS[theme]);
    for (const id of SITE_ICON_LAYERS) map.setLayoutProperty(id, "icon-image", siteIcon(theme, latest.current.layers.columns));
    map.setLayoutProperty("sel-lift-sites", "icon-image", liftIcon(theme));
    map.setLayoutProperty("site-cluster", "icon-image", clusterIcon(theme));
    map.setLayoutProperty("site-cluster-count", "icon-image", clusterCount(theme));
    map.setLayoutProperty("quake-epi", "icon-image", quakeIcon(theme));
    map.setLayoutProperty("quake-mark", "icon-image", quakeIcon(theme));
    for (const src of ["sites", "readings"]) {
      map.setLayoutProperty(`sel-beam-${src}`, "icon-image", `sel-beam-${theme}`);
      map.setPaintProperty(`sel-core-${src}`, "circle-color", SEL_BEAM[theme].spot);
    }
    map.setPaintProperty("columns", "fill-extrusion-color", ["match", ["get", "level"], "alarm", p.alarm, "watch", p.watch, p.normal]);
    map.setPaintProperty("focus-mask", "fill-color", p.outside);
    map.setPaintProperty("focus-mask", "fill-opacity", p.outsideOpacity);
    map.setPaintProperty("focus-thai-halo", "line-color", p.thai);
    map.setPaintProperty("focus-thai", "line-color", p.thai);
    map.setPaintProperty("provinces", "line-color", p.province);
    for (const id of ["province-hover-fill", "province-hover-line"]) map.setPaintProperty(id, id.endsWith("fill") ? "fill-color" : "line-color", p.select);
    map.setPaintProperty("region-provinces", "line-color", p.regionProvince);
    map.setPaintProperty("region-countries", "line-color", p.countryLine);
    map.setPaintProperty("land-outside", "fill-color", p.land);
    map.setPaintProperty("land-outside", "fill-opacity", p.landOpacity);
    map.setSky({ "sky-color": p.sky, "horizon-color": p.horizon, "fog-color": p.fog, "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.4, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 3, 1, 6, 0.4, 9, 0] });
  }, [ready, theme, basemap]);

  // layer toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const vis = (id: string, on: boolean) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    vis("faults", layers.faults);
    vis("faults-casing", layers.faults);
    vis("faults-hit", layers.faults);
    const shown = layers.faultsHidden.length ? (["!", ["in", ["get", "zone"], ["literal", layers.faultsHidden]]] as never) : null;
    for (const id of ["faults", "faults-casing", "faults-hit"]) map.setFilter(id, shown);
    vis("icold-fill", layers.icold);
    vis("icold-line", layers.icold);
    // the 3D pins carry the PGA as their pole; the per-instrument extrusions stay off
    vis("columns", false);
    for (const id of SITE_ICON_LAYERS) map.setLayoutProperty(id, "icon-image", siteIcon(theme, layers.columns));
    vis("focus-mask", layers.focus);
    vis("land-outside", layers.focus);
    vis("land-lo", layers.focus);
    terrainSync.current();
    map.setProjection({ type: layers.globe ? "globe" : "mercator" });
  }, [ready, layers]);

  // the other RID dams: fetched once, on the first switch-on. The size filter goes into the source's data, not a
  // layer filter, so the merged discs count only the sizes on show
  const [ridAll, setRidAll] = useState<GeoJSON.FeatureCollection | null>(null);
  useEffect(() => {
    if (!ready || !layers.ridDams || ridAll) return;
    const stop = new AbortController();
    fetch(asset("/data/rid-dams.geojson"), { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`rid-dams: ${r.status}`))))
      .then(setRidAll)
      .catch((e) => {
        if (!stop.signal.aborted) console.warn(e);
      });
    return () => stop.abort();
  }, [ready, layers.ridDams, ridAll]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !ridAll) return;
    (map.getSource("rid-dams") as GeoJSONSource).setData({ ...ridAll, features: ridAll.features.filter((f) => !layers.ridHidden.includes(f.properties?.size)) });
  }, [ready, ridAll, layers.ridHidden]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of RID_LAYERS) map.setLayoutProperty(id, "visibility", layers.ridDams ? "visible" : "none");
  }, [ready, layers.ridDams]);

  // data
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("quakes") as GeoJSONSource).setData(quakeFC(quakes, now));
  }, [ready, quakes, now]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("readings") as GeoJSONSource).setData(readingFC(readings));
    const sites = siteFC(readings, !!props.levelFiltered);
    (map.getSource("sites") as GeoJSONSource).setData(sites);
    (map.getSource("sites-c") as GeoJSONSource).setData(sites);
    (map.getSource("columns") as GeoJSONSource).setData(columnFC(readings));
  }, [ready, readings, props.levelFiltered]);

  // focus on the points of one status: dim the map, glow under each point, frame them all
  const focusLevel = props.focusLevel ?? null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const rings = Array.from({ length: FOCUS_RINGS }, (_, i) => ["sites", "readings"].flatMap((s) => [`focus-${s}-${i}`, `focus-${s}-halo-${i}`])).flat();
    for (const id of rings) map.setLayoutProperty(id, "visibility", "none");
    map.setLayoutProperty("focus-dim", "visibility", focusLevel ? "visible" : "none");
    if (!focusLevel) return;
    // the symbols alone mark the picked status (user, 13 Dec 2026): no glow or coloured plate under them,
    // only the map dims a little so they stand out
    const paint = (k: number) => map.setPaintProperty("focus-dim", "fill-opacity", 0.32 * k);
    // frame every point of the status (the visible readings are exactly those)
    const pts = latest.current.readings.map((r) => SITE_BY_ID.get(r.instrument.siteId)).filter((x): x is NonNullable<typeof x> => !!x);
    if (pts.length && intro.current === "done") {
      const lngs = pts.map((p) => p.lng), lats = pts.map((p) => p.lat);
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 70, pitch: 0, bearing: 0, maxZoom: 8, duration: reducedMotion ? 0 : 1200 });
    }
    if (reducedMotion) {
      paint(1);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 600);
      paint(1 - Math.pow(1 - k, 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, focusLevel, reducedMotion]);

  // selected event: ICOLD ring grows from the epicentre, camera frames it
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter("quake-sel", ["==", ["get", "id"], ""]);
    // while an event is selected only it is on the map (user, 14 Dec 2026: "ไม่เอาเหตุการณ์อื่น"); the
    // other-event layers stay in the style (they anchor the layer order) but draw nothing. With no event
    // selected every event in the list is back (user, 15 Dec 2026), all with one symbol: the epicentre
    // badge (quake-mark draws the same icon as quake-epi). No plain dots, no magnitude-coloured ripples.
    const ripples = Array.from({ length: RIPPLES }, (_, i) => [`quake-ripple-${i}`, `quake-ripple-halo-${i}`]).flat();
    for (const l of ["quake-dot", ...ripples]) map.setFilter(l, NO_OTHER_QUAKES);
    map.setFilter("quake-mark", showAllQuakes ? ["has", "id"] : NO_OTHER_QUAKES);
    map.setFilter("quake-epi", ["==", ["get", "id"], selectedQuake?.id ?? ""]);
    for (let i = 0; i < WAVES; i++) {
      map.setFilter(`quake-wave-${i}`, ["==", ["get", "id"], selectedQuake?.id ?? ""]);
      map.setFilter(`quake-wave-halo-${i}`, ["==", ["get", "id"], selectedQuake?.id ?? ""]);
    }
    const src = map.getSource("icold") as GeoJSONSource;
    if (!selectedQuake) {
      src.setData(empty);
      return;
    }
    const q = selectedQuake;
    const R = icoldRadiusKm(q.mag);
    const ring = (km: number) => ({ type: "FeatureCollection" as const, features: km > 0 ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [circlePolygon(q.lng, q.lat, km)] } }] : [] });

    // the opening flight owns the camera until it lands; the selected event is framed when picked
    if (!latest.current.selectedSiteId && intro.current === "done") {
      // the event brief opens in the same render: take its padding now, before the fit, or the fit used
      // the old bottom and the later still-ground padding change left the epicentre low (user, 15 Dec 2026)
      map.setPadding(mapPad(latest.current.padding, map.getContainer()));
      map.easeTo({ ...quakeCamera(map, q), duration: reducedMotion ? 0 : 1600 });
    }
    if (reducedMotion || R === 0) {
      src.setData(ring(R));
      return;
    }
    let raf = 0;
    const t0 = performance.now() + 500;
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 1100));
      const e = 1 - Math.pow(1 - k, 4);
      src.setData(ring(Math.max(0.5, R * e)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, selectedQuake, showAllQuakes, reducedMotion]);

  // The waves on the epicentres are HTML markers animated in CSS
  // (user, 13 Dec 2026: "กระตุก"). Driving them through layer paint meant redrawing the whole WebGL globe
  // 25-30 times a second for ever; now the map draws only when the camera moves. White rings on a dark
  // casing; under reduced motion the rings stand still.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const markers: Marker[] = [];
    const ring = (el: HTMLElement, delayMs: number) => {
      const r = document.createElement("span");
      r.style.animationDelay = `${delayMs}ms`;
      el.append(r);
    };
    const place = (q: Quake, el: HTMLElement) =>
      markers.push(new Marker({ element: el, pitchAlignment: "map", rotationAlignment: "map" }).setLngLat([q.lng, q.lat]).addTo(map));
    // the selected event sends white waves; with none selected only the latest event pulses, however old it is
    // (user, 22 Dec 2026: "เปลี่ยนเป็นเฉพาะเหตุการณ์ล่าสุดพอ"; it replaced every event of the last 24 h). Latest of
    // all events, not of the filtered list: with that one filtered out, nothing pulses
    const latest = showAllQuakes ? quakes.find((q) => q.id === QUAKES[0].id) : undefined;
    if (selectedQuake) {
      const el = document.createElement("div");
      el.className = "qwave";
      el.setAttribute("aria-hidden", "true");
      for (let i = 0; i < WAVES; i++) ring(el, -(i / WAVES) * WAVE_MS);
      place(selectedQuake, el);
    } else if (latest) {
      // a pulse like อุทกเหนือ's station dots (user, 17 Dec 2026: "เป็นคลื่นออกมา คล้ายอุทกเหนือ"): a disc in the
      // magnitude colour, 12px past the dot each side, swelling from 0.4x to 1.6x and fading
      let colour: string = MAG_CLASSES[0].colour;
      for (const m of MAG_CLASSES) if (latest.mag >= m.min) colour = m.colour;
      const el = document.createElement("div");
      el.className = "qsoft";
      el.setAttribute("aria-hidden", "true");
      el.style.setProperty("--c", colour);
      el.style.setProperty("--d", `${Math.round(30 * quakeSizeAt(latest.mag) + 24)}px`);
      // the phase also sets the frame reduced motion holds still
      const ph = phaseOf(latest.id);
      for (let i = 0; i < SOFT_RINGS; i++) ring(el, -((ph + i / SOFT_RINGS) % 1) * SOFT_MS);
      place(latest, el);
    }
    return () => markers.forEach((m) => m.remove());
  }, [ready, selectedQuake, showAllQuakes, quakes]);

  // shaking surface of the selected event: the last event's colours go on the press, the camera finishes its flight,
  // then the colours spread out from every measured dam until they fill the country (user, 22 Dec 2026: "ให้ซูมเข้ามา
  // ให้เสร็จก่อน ... แล้วค่อยแผ่ฮีทแมป", "แผ่ออกมาจากตัวเขื่อนนั้นๆ ให้เห็นชัดว่าค่อยๆออกมา"). They are worked out before
  // the flight, so nothing is waited for when it lands. A change of reading on the same event, or reduced motion,
  // shows them whole at once
  const shakeOn = layers.heat === "shake";
  const shakeShown = useRef<string | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (!shakeOn || !selectedQuake) {
      map.setLayoutProperty("shake", "visibility", "none");
      shakeShown.current = null;
      return;
    }
    const src = map.getSource("shake") as unknown as { getCanvas(): HTMLCanvasElement; play(): void; pause(): void };
    const canvas = src.getCanvas();
    const surface = shakeField(selectedQuake, layers.heatFrom);
    const spread = shakeShown.current !== selectedQuake.id && !reducedMotion;
    let raf = 0;
    let t0 = 0;
    const step = (t: number) => {
      t0 ||= t;
      const p = spread ? Math.min(1, (t - t0) / SHAKE_SPREAD_MS) : 1;
      if (spread) drawShake(canvas, surface, spreadAt(p));
      if (p < 1) raf = requestAnimationFrame(step);
      // the whole surface is on the map: stop copying the canvas every frame
      else map.once("render", () => src.pause());
      map.triggerRepaint();
    };
    const start = () => {
      shakeShown.current = selectedQuake.id;
      drawShake(canvas, surface, spread ? spreadAt(0) : 1);
      map.setLayoutProperty("shake", "visibility", "visible");
      src.play();
      raf = requestAnimationFrame(step);
    };
    // a drag in the middle of the flight takes over: the colours then start once the map rests
    // (a flight can be followed at once by a small correction for the brief's height, so it must stay at rest a moment)
    let rest = 0;
    const landed = () => {
      window.clearTimeout(rest);
      rest = window.setTimeout(() => {
        if (map.isMoving()) return;
        go();
      }, 120);
    };
    // the flight's last half second is a slow creep: the colours start in it, once the event all but stands still
    // on screen (user, 22 Dec 2026: "ให้เริ่มเลื่อนเร็วขึ้นนิดนึง")
    const flown = performance.now();
    let seen: { t: number; x: number; y: number; zoom: number } | null = null;
    const slowing = () => {
      const t = performance.now();
      if (seen && t - seen.t < 50) return;
      const { x, y } = map.project([selectedQuake.lng, selectedQuake.lat]);
      const zoom = map.getZoom();
      const dt = seen ? (t - seen.t) / 1000 : 0;
      const still = !!seen && Math.hypot(x - seen.x, y - seen.y) / dt < 60 && Math.abs(zoom - seen.zoom) / dt < 0.35;
      seen = { t, x, y, zoom };
      if (still && t - flown > 800) go();
    };
    const unwatch = () => {
      map.off("moveend", landed);
      map.off("move", slowing);
      window.clearTimeout(rest);
    };
    const go = () => {
      unwatch();
      start();
    };
    if (spread && map.isMoving()) {
      shakeShown.current = null;
      map.setLayoutProperty("shake", "visibility", "none");
      map.on("moveend", landed);
      map.on("move", slowing);
    } else start();
    return () => {
      unwatch();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, shakeOn, selectedQuake, layers.heatFrom]);

  // the picked dam's instruments, fanned out under it; rebuilt in place when the readings or theme change
  const pinIn = useRef({ readings, theme });
  useEffect(() => {
    if (!ready) return;
    pinFanRef.current(selectedSiteId ?? null);
  }, [ready, selectedSiteId]);
  useEffect(() => {
    if (!ready || (pinIn.current.readings === readings && pinIn.current.theme === theme)) return;
    pinIn.current = { readings, theme };
    if (selectedSiteId) pinFanRef.current(selectedSiteId, true);
  }, [ready, readings, theme, selectedSiteId]);

  // the instrument the dam pane shows wears a ring in the picked dam's fan (user, 17 Dec 2026: "กดเลือกแล้ว
  // รายละเอียด เปลี่ยนตามด้วย"); runs after the fan is built or rebuilt
  useEffect(() => {
    for (const b of document.querySelectorAll<HTMLElement>(".fan--pinned .fan__ins"))
      b.classList.toggle("is-sel", !!selectedInsId && b.dataset.ins === selectedInsId);
  }, [ready, selectedSiteId, selectedInsId, readings, theme]);

  // selected site
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const id = selectedSiteId ?? "";
    const is = ["==", ["get", "siteId"], id] as never;
    const not = ["!=", ["get", "siteId"], id] as never;
    for (const src of ["sites", "readings"]) for (const k of ["core", "beam", "lift"]) map.setFilter(`sel-${k}-${src}`, is);
    for (const l of SITE_ICON_LAYERS) map.setFilter(l, ["all", SITE_ICON_FILTER[l], not] as never);
    map.setFilter("ins-dot", id ? not : null);
    // rise: the symbol lifts with a small overshoot while the cone fades in, then floats gently; reduced
    // motion shows the risen state still
    let raf = 0;
    const t0 = performance.now();
    const set = (lift: number, beam: number) => {
      // only the layers drawn at this zoom are painted: dam badges below SITE_ZOOM, instrument dots above
      const zoomedIn = map.getZoom() >= SITE_ZOOM;
      if (zoomedIn) map.setPaintProperty("sel-lift-readings", "circle-translate", [0, -SEL_LIFT_DOT * lift]);
      else map.setPaintProperty("sel-lift-sites", "icon-translate", [0, -SEL_LIFT * lift]);
      for (const src of [zoomedIn ? "readings" : "sites"]) {
        map.setPaintProperty(`sel-beam-${src}`, "icon-opacity", beam);
      }
    };
    const back = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
    // the hologram images run on the same clock: the beam projects up from the ground as the symbol rises
    holo.start = t0;
    holo.still = reducedMotion;
    if (id && reducedMotion) set(1, 1);
    else if (id) {
      let last = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        const t = (now - t0) / 1000;
        // the rise runs every frame; the float after it is slow, so 30 fps and nothing while the camera moves
        if (t > 0.6 && (document.hidden || now - last < 33 || map.isMoving())) return;
        last = now;
        const rise = Math.min(1, t / 0.55);
        const float = t > 0.55 ? Math.sin((t - 0.55) * 2.4) * 0.08 : 0;
        set(back(rise) + float, Math.min(1, t / 0.2));
      };
      raf = requestAnimationFrame(tick);
    }
    const stop = () => cancelAnimationFrame(raf);
    if (!selectedSiteId) return stop;
    const s = SITE_BY_ID.get(selectedSiteId);
    if (!s) return stop;
    // a short glide, not a dive (user, 13 Dec 2026): zoom 12 at a steep tilt pulled in many new tiles and
    // stuttered. Go to zoom 9 (or stay, if already closer), keep the bearing, tilt gently; easeTo has no
    // zoom-out arc, so fewer tile levels load on the way
    const zoom = Math.min(Math.max(map.getZoom(), 9), 10);
    map.easeTo({ center: [s.lng, s.lat], zoom, pitch: 40, duration: reducedMotion ? 0 : 900, essential: true });
    return stop;
  }, [ready, selectedSiteId, reducedMotion]);

  return <div ref={box} className="map-canvas" role="region" aria-label="แผนที่สามมิติ แสดงเหตุการณ์แผ่นดินไหวและเครื่องวัดที่เขื่อน" />;
}
