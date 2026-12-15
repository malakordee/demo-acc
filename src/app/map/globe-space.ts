import type { Map as MLMap } from "maplibre-gl";

// The opening globe sits in space lit by a low sun (user, 15 Dec 2026: "ให้มีเส้นขอบฟ้า เหมือนแสงจากพระอาทิตย์
// ให้ดูอลังการ"). Behind the map canvas, inside its container so it fades in and out with the globe:
// a field of stars, a sunrise line hugging the limb on the sun's side, and a soft sun just past the limb.
// MapLibre's own atmosphere (lit by the same sun, see SUN_LIGHT) draws the blue scattering over the edge.

/** where the sun sits, as a screen direction from the globe's centre (up and to the left) */
const SUN_DIR = (() => {
  const x = -0.64,
    y = -0.77,
    l = Math.hypot(x, y);
  return { x: x / l, y: y / l };
})();
/** the same sun for MapLibre's atmosphere: viewport-anchored, so it stays put while the globe turns */
export const SUN_LIGHT = { anchor: "viewport" as const, position: [1.5, 230, 38] as [number, number, number] };

const LIMB_DIRS = 24;
/**
 * The globe's outline as drawn. In perspective, and once the camera tilts or the centre moves off the middle
 * of the view (a zoom about the pointer, the flight's 30° pitch), the disc is neither centred on the map's
 * centre nor round (user, 15 Dec 2026: "ซูมโลกแล้ว ขอบแสงยังไม่ติดกับโลก"). So it is measured: from the
 * centre, walk great circles out in 24 bearings and keep, on each, the farthest projected point, which is
 * the limb; the outline is the box round those points, an ellipse.
 */
function limbEllipse(map: MLMap): { cx: number; cy: number; rx: number; ry: number } {
  const c = map.getCenter();
  const p = map.project(c);
  const φ1 = (c.lat * Math.PI) / 180,
    λ1 = (c.lng * Math.PI) / 180;
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (let k = 0; k < LIMB_DIRS; k++) {
    const θ = (k / LIMB_DIRS) * Math.PI * 2;
    let best = -1,
      bx = p.x,
      by = p.y;
    for (let deg = 1; deg <= 100; deg += 1.5) {
      const d = (deg * Math.PI) / 180;
      const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(θ));
      const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2));
      const q = map.project([(λ2 * 180) / Math.PI, (φ2 * 180) / Math.PI]);
      const r = Math.hypot(q.x - p.x, q.y - p.y);
      if (!Number.isFinite(r) || r < best) break;
      best = r;
      bx = q.x;
      by = q.y;
    }
    x0 = Math.min(x0, bx);
    x1 = Math.max(x1, bx);
    y0 = Math.min(y0, by);
    y1 = Math.max(y1, by);
  }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 };
}
/** the glow outside the limb, as a share of the limb's radius (the same on both axes of the ellipse) */
const BAND = 0.085;

/** a fixed seed, so the sky is the same on every visit */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function drawStars(cv: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const g = cv.getContext("2d");
  if (!g) return;
  g.scale(dpr, dpr);
  const r = rng(20261215);
  const n = Math.round((w * h) / 3200);
  for (let i = 0; i < n; i++) {
    const x = r() * w,
      y = r() * h;
    // most stars are faint pin-pricks; a few are brighter, a very few warm or blue
    const b = Math.pow(r(), 3.2);
    const size = 0.35 + b * 1.25;
    const a = 0.18 + b * 0.7;
    const t = r();
    const tint = t < 0.06 ? "255,214,170" : t < 0.14 ? "180,205,255" : "235,240,255";
    g.fillStyle = `rgba(${tint},${a.toFixed(3)})`;
    g.beginPath();
    g.arc(x, y, size, 0, Math.PI * 2);
    g.fill();
    if (b > 0.55) {
      // the brightest few get a soft halo
      const halo = g.createRadialGradient(x, y, 0, x, y, size * 5);
      halo.addColorStop(0, `rgba(${tint},${(a * 0.35).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${tint},0)`);
      g.fillStyle = halo;
      g.fillRect(x - size * 5, y - size * 5, size * 10, size * 10);
    }
  }
}

const css = (el: HTMLElement, s: Partial<CSSStyleDeclaration>) => Object.assign(el.style, s);

/**
 * Puts the space backdrop behind the map canvas and keeps it on the globe as the camera moves.
 * Returns a function that fades it out and removes it (call it when the opening flight lands).
 */
export function attachGlobeSpace(map: MLMap): () => void {
  const host = map.getCanvasContainer();
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  css(root, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden", transition: "opacity 0.6s ease-out" });

  const stars = document.createElement("canvas");
  css(stars, { position: "absolute", inset: "0", width: "100%", height: "100%" });

  // the sunrise line: a thin warm band just outside the limb, brightest under the sun and fading round the
  // disc to a faint blue rim on the night side (the globe itself covers everything inside the limb)
  const rim = document.createElement("div");
  css(rim, { position: "absolute", borderRadius: "50%", willChange: "transform" });

  // the sun's glare, kept low (user, 15 Dec 2026: "ไม่ต้องพระอาทิตย์เด่นขนาดนี้"): a small warm core half
  // hidden by the limb and a soft corona; the sunrise line carries the light, not the sun
  const sun = document.createElement("div");
  css(sun, { position: "absolute", width: "0", height: "0" });
  const bloom = document.createElement("div");
  css(bloom, {
    position: "absolute",
    width: "520px",
    height: "520px",
    left: "-260px",
    top: "-260px",
    background:
      "radial-gradient(circle, rgba(255,246,226,0.75) 0, rgba(255,226,170,0.45) 1.6%, rgba(255,196,120,0.16) 6%, rgba(255,170,96,0.05) 16%, rgba(190,215,255,0.025) 30%, rgba(80,120,220,0) 50%)",
  });
  sun.append(bloom);

  root.append(stars, rim, sun);
  host.insertBefore(root, host.firstChild);

  const sunAngle = (Math.atan2(SUN_DIR.x, -SUN_DIR.y) * 180) / Math.PI; // CSS conic angle: 0 = up, clockwise
  let w = 0,
    h = 0;
  const place = () => {
    const c = map.getCanvas();
    const cw = c.clientWidth,
      ch = c.clientHeight;
    if (cw !== w || ch !== h) {
      w = cw;
      h = ch;
      drawStars(stars, w, h);
    }
    const { cx, cy, rx, ry } = limbEllipse(map);
    // the stops sit at fixed shares of each semi-axis, so the ellipse's own stretch keeps them on the limb
    const at = (f: number) => `${((1 + BAND * f) / (1 + BAND)) * 100}%`;
    css(rim, {
      width: `${rx * (1 + BAND) * 2}px`,
      height: `${ry * (1 + BAND) * 2}px`,
      left: `${cx - rx * (1 + BAND)}px`,
      top: `${cy - ry * (1 + BAND)}px`,
      background: `radial-gradient(ellipse closest-side, rgba(0,0,0,0) ${at(-0.12)}, rgba(255,252,240,1) ${at(0)}, rgba(255,214,140,0.95) ${at(0.08)}, rgba(255,168,84,0.55) ${at(0.2)}, rgba(255,140,70,0.18) ${at(0.38)}, rgba(110,165,255,0.16) ${at(0.6)}, rgba(70,120,240,0) 100%)`,
      maskImage: `conic-gradient(from ${sunAngle - 180}deg, rgba(0,0,0,0.08) 0deg, rgba(0,0,0,0.14) 60deg, rgba(0,0,0,0.55) 105deg, #000 145deg, #000 215deg, rgba(0,0,0,0.55) 255deg, rgba(0,0,0,0.14) 300deg, rgba(0,0,0,0.08) 360deg)`,
    });
    // the sun sits a little past the limb, so the globe's edge cuts into its glare like a sunrise
    css(sun, { left: `${cx + SUN_DIR.x * rx * 1.015}px`, top: `${cy + SUN_DIR.y * ry * 1.015}px` });
    // once the globe fills the view the backdrop has nothing left to show
    root.style.visibility = Math.min(rx, ry) > Math.hypot(w, h) ? "hidden" : "visible";
  };
  place();
  // "render" comes once per drawn frame, after the globe is drawn, so the rim lands on the same frame as
  // the limb ("move" came a frame early and the rim trailed the globe when it was dragged)
  map.on("render", place);
  map.on("resize", place);

  let gone = false;
  return () => {
    if (gone) return;
    gone = true;
    // it keeps following the globe while it fades: a drag that ends the opening moves the globe at once
    // (user, 15 Dec 2026: the rim stayed behind as the globe moved)
    root.style.opacity = "0";
    setTimeout(() => {
      map.off("render", place);
      map.off("resize", place);
      root.remove();
    }, 700);
  };
}
