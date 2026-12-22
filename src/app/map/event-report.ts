/*
 * The event report, exported from the event detail as PDF or Word (user, 21 Dec 2026: "ปุ่ม Word และ PDF ...
 * ลองให้ทำรีพอร์ตออกมา ประมาณนี้", on RID's earthquake_report.pdf; then "ใส่สรุปรายละเอียดให้มันดูดีกว่านี้
 * หน่อย แล้วก็จัดเรียงจัดหน้า ... ให้มันดูเป็นทางการหน่อย").
 *
 * One A4 document in the shape of a Thai government report: the department's 123rd-anniversary banner and the
 * report number (user, 21 Dec 2026), the title, then the map first ("ขยับข้อที่เป็นรูปจุดเกิดแผ่นดินไหวขึ้นมาบนสุด"), then
 * numbered sections (the event, the verdict for the dams, the map, the narrative in the old report's own
 * wording, the dams the event reached, the criteria). Both files are built from one model:
 *   PDF  - the report as HTML in a hidden frame, printed by the browser (vector text, correct Thai shaping;
 *          the browser's "Save as PDF" names the file after the document's title)
 *   Word - a real .docx (the docx package) in Leelawadee UI, which ships with Windows and Office (TH Sarabun
 *          New is missing on many machines, and Word then mixes two substitute faces in a line)
 * The map is drawn here as SVG from the site's own geodata (Natural Earth land and borders, the DMR faults),
 * so it is the same in both files and needs no map tiles.
 */
import {
  DEMO_NOW,
  LEVEL_FILL,
  LEVEL_RULE,
  LEVEL_TEXT,
  MAG_CLASSES,
  MAG_STROKE,
  SITES,
  fmtG,
  icoldRadiusKm,
  magClass,
  worstLevel,
  type Level,
  type Quake,
} from "@/lib/ewim-data";
import { MECH_TEXT, eventSource } from "@/lib/ewim-record";
import { asset } from "@/lib/base-path";
import PLACES from "@/lib/place-labels.json";

// ---------------------------------------------------------------- model

export interface ReportDam {
  name: string;
  province: string;
  dist: number;
  inRadius: boolean;
  pga: number | null;
  level: Level;
  live: number;
  total: number;
  lat: number;
  lng: number;
}

export interface ReportModel {
  q: Quake;
  dams: ReportDam[];
  damsTotal: number;
  felt: number;
  instruments: number;
  pgaDef: string;
}

const SOURCE_TEXT: Record<Quake["source"], string> = {
  TMD: "กองเฝ้าระวังแผ่นดินไหว กรมอุตุนิยมวิทยา",
  EMSC: "ศูนย์แผ่นดินไหวยุโรป–เมดิเตอร์เรเนียน (EMSC)",
  USGS: "สำนักงานสำรวจทางธรณีวิทยาสหรัฐอเมริกา (USGS)",
};

const ICOLD_STEPS: [string, string][] = [
  ["ต่ำกว่า 4.0", "ไม่ต้องตรวจสอบ"],
  ["4.0–4.9", "25 กม."],
  ["5.0–5.9", "50 กม."],
  ["6.0–6.9", "80 กม."],
  ["7.0–7.9", "125 กม."],
  ["8.0 ขึ้นไป", "200 กม."],
];

const fmtLongDate = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "long", year: "numeric" });
const fmtClock = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false });
const fmtUtc = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hour12: false });
const longDate = (t: number) => fmtLongDate.format(t);
const clock = (t: number) => `${fmtClock.format(t)} น.`;

/** a number that reads the same on every report: the event's Bangkok date and time */
function reportNo(q: Quake) {
  const d = new Date(q.time + 7 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `EWIM ${d.getUTCFullYear() + 543}/${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}`;
}

/** everything both files say, worded once */
function facts(m: ReportModel) {
  const { q } = m;
  const src = eventSource(q);
  const R = icoldRadiusKm(q.mag);
  const inR = m.dams.filter((d) => d.inRadius);
  const watch = m.dams.filter((d) => d.level === "watch").length;
  const alarm = m.dams.filter((d) => d.level === "alarm").length;
  const measured = m.dams.filter((d) => d.pga !== null);
  const top = measured[0] ?? null;
  const verdict: Level = worstLevel(measured.map((d) => d.level)) === "offline" ? "normal" : worstLevel(measured.map((d) => d.level));
  const lat = `${Math.abs(q.lat).toFixed(3)} องศา${q.lat >= 0 ? "เหนือ" : "ใต้"}`;
  const lng = `${Math.abs(q.lng).toFixed(3)} องศา${q.lng >= 0 ? "ตะวันออก" : "ตะวันตก"}`;
  const names = (ds: ReportDam[]) => {
    const n = ds.map((d) => d.name);
    return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(" ")} และ${n[n.length - 1]}`;
  };

  // the narrative keeps the old report's own sentences, so readers of the current reports recognise it
  const narrative = [
    `ตามที่ได้เกิดเหตุการณ์แผ่นดินไหวบริเวณพื้นที่ ${q.place} ที่ละติจูด ${lat} ลองจิจูด ${lng} เมื่อวันที่ ${longDate(q.time)} เวลา ${clock(q.time)} ขนาด ${q.mag.toFixed(1)} ที่ความลึก ${q.depthKm} กิโลเมตร โดยได้รับรายงานจาก${SOURCE_TEXT[q.source]}`,
  ];
  if (R === 0) {
    narrative.push(
      `แผ่นดินไหวขนาดต่ำกว่า 4.0 อยู่นอกเกณฑ์ที่ต้องตรวจสอบเขื่อนในรัศมี ตามองค์การเขื่อนใหญ่ระหว่างประเทศ (ICOLD)`,
    );
  } else if (inR.length === 0) {
    narrative.push(`ไม่พบเขื่อนในรัศมีที่อาจจะได้รับผลกระทบจากแผ่นดินไหว ตามองค์การเขื่อนใหญ่ระหว่างประเทศ (ICOLD) ซึ่งกำหนดรัศมีตรวจสอบ ${R} กิโลเมตร สำหรับแผ่นดินไหวขนาดนี้`);
  } else {
    narrative.push(
      `พบเขื่อนในรัศมีที่อาจจะได้รับผลกระทบจากแผ่นดินไหว ตามองค์การเขื่อนใหญ่ระหว่างประเทศ (ICOLD) รัศมี ${R} กิโลเมตร จำนวน ${inR.length} แห่ง ได้แก่ ${names(inR)}`,
    );
  }
  if (top && top.pga !== null) {
    narrative.push(
      `เครื่องวัดแรงสั่นสะเทือนบันทึกเหตุการณ์ได้ชัดเจน ${m.felt} จาก ${m.instruments} เครื่อง ค่าความเร่งสูงสุดของพื้นดิน (PGA) ที่เขื่อนสูงสุดคือ ${fmtG(top.pga)} ที่${top.name} จังหวัด${top.province} ห่างจากศูนย์กลาง ${Math.round(top.dist)} กิโลเมตร อยู่ในระดับ${LEVEL_TEXT[top.level]} (${LEVEL_RULE[top.level]})` +
        (watch + alarm === 0 ? " ไม่มีเขื่อนใดมีค่าเกินเกณฑ์เฝ้าระวัง" : ` มีเขื่อนระดับเฝ้าระวัง ${watch} แห่ง และระดับเตือนภัย ${alarm} แห่ง`),
    );
  } else {
    narrative.push(`ไม่มีเครื่องวัดที่เขื่อนบันทึกเหตุการณ์ได้ชัดเจน (อัตราส่วนสัญญาณต่อสัญญาณรบกวนต่ำกว่า 3)`);
  }

  const event: [string, string][] = [
    ["วันและเวลา", `${longDate(q.time)} เวลา ${clock(q.time)} (UTC ${fmtUtc.format(q.time)})`],
    ["บริเวณ", q.place],
    ["พิกัดศูนย์กลาง", `ละติจูด ${lat} ลองจิจูด ${lng}`],
    ["ขนาด", `${q.mag.toFixed(1)}`],
    ["ความลึก", `${q.depthKm} กิโลเมตร`],
    ["กลไกการเกิด", `${MECH_TEXT[src.mech]} แนวระดับ ${src.strike}°`],
    ["แหล่งข้อมูล", SOURCE_TEXT[q.source]],
  ];
  const summary: [string, string][] = [
    ["รัศมีตรวจสอบ ICOLD", R > 0 ? `${R} กิโลเมตร` : "ไม่ต้องตรวจสอบ"],
    ["เขื่อนในรัศมี", `${inR.length} แห่ง จาก ${m.damsTotal} แห่ง`],
    ["เครื่องวัดที่บันทึกได้ชัด", `${m.felt} จาก ${m.instruments} เครื่อง`],
    ["PGA สูงสุดที่เขื่อน", top && top.pga !== null ? `${fmtG(top.pga)} ${top.name}` : "ไม่มีข้อมูล"],
    ["เขื่อนระดับเฝ้าระวัง", `${watch} แห่ง`],
    ["เขื่อนระดับเตือนภัย", `${alarm} แห่ง`],
  ];
  return { q, src, R, inR, watch, alarm, top, verdict, narrative, event, summary, no: reportNo(q) };
}
type Facts = ReturnType<typeof facts>;

const VERDICT_TEXT: Record<Level, string> = {
  normal: "ไม่มีเขื่อนที่ค่าความเร่งสูงสุดของพื้นดิน (PGA) ถึงเกณฑ์เฝ้าระวัง 0.02 g",
  watch: "มีเขื่อนที่ค่าความเร่งสูงสุดของพื้นดิน (PGA) อยู่ในช่วง 0.02–0.2 g",
  alarm: "มีเขื่อนที่ค่าความเร่งสูงสุดของพื้นดิน (PGA) เกิน 0.2 g",
  offline: "ไม่มีข้อมูล",
};

// the two offices under the rule at the foot of every page, as in RID's earthquake_report.pdf (user, 22 Dec 2026)
const FOOTER_UNITS = ["สำนักบริหารจัดการน้ำและอุทกวิทยา", "สำนักสำรวจด้านวิศวกรรมและธรณีวิทยา"];

// ---------------------------------------------------------------- map

type Lines = { type: string; coordinates: number[][][] | number[][][][] };
interface Geo {
  land: number[][][][];
  borders: { kind: string; lines: number[][][] }[];
  faults: number[][][];
}
let geoCache: Promise<Geo> | null = null;
function loadGeo(): Promise<Geo> {
  geoCache ??= Promise.all(
    ["/data/world-land-110m.geojson", "/data/region-borders.geojson", "/data/fault-lines.geojson"].map((p) =>
      fetch(asset(p)).then((r) => r.json()),
    ),
  ).then(([land, borders, faults]) => ({
    land: land.features.flatMap((f: { geometry: Lines }) => f.geometry.coordinates as number[][][][]),
    borders: borders.features.map((f: { properties: { kind: string }; geometry: Lines }) => ({
      kind: f.properties.kind,
      lines: f.geometry.coordinates as number[][][],
    })),
    faults: faults.features.flatMap((f: { geometry: Lines }) => f.geometry.coordinates as number[][][]),
  }));
  return geoCache;
}

const MAP_W = 1000;
const MAP_H = 560;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** the report's map: the epicentre, the ICOLD circle and the dams it reached, on land, borders and faults */
async function mapSvg(m: ReportModel, f: Facts, font: string): Promise<string> {
  const geo = await loadGeo();
  const { q, R } = f;
  // frame the ICOLD circle (at least 130 km round the epicentre) and the dams that matter, with a margin;
  // the frame centres on all of them, so dams at the circle's edge are never cut by the map's edge
  const cos = Math.cos((q.lat * Math.PI) / 180);
  const kmX = (lng: number) => (lng - q.lng) * 111.32 * cos;
  const kmY = (lat: number) => (lat - q.lat) * 110.57;
  const r0 = Math.max(R, 130);
  const pts: [number, number][] = [[-r0, -r0], [r0, r0]];
  for (const d of m.dams.filter((d) => d.inRadius || d.level === "watch" || d.level === "alarm").slice(0, 8)) pts.push([kmX(d.lng), kmY(d.lat)]);
  const x0 = Math.min(...pts.map((p) => p[0]));
  const x1 = Math.max(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1]));
  const y1 = Math.max(...pts.map((p) => p[1]));
  const k = Math.max(Math.min(MAP_W / ((x1 - x0) * 1.16), MAP_H / ((y1 - y0) * 1.2)), MAP_W / 1400); // px per km, never wider than 1400 km
  const midX = (x0 + x1) / 2;
  const midY = (y0 + y1) / 2;
  const X = (lng: number) => MAP_W / 2 + (kmX(lng) - midX) * k;
  const Y = (lat: number) => MAP_H / 2 - (kmY(lat) - midY) * k;
  const inView = (lng: number, lat: number, pad = 0) => {
    const x = X(lng);
    const y = Y(lat);
    return x > -pad && x < MAP_W + pad && y > -pad && y < MAP_H + pad;
  };
  const path = (line: number[][]) => {
    let d = "";
    let on = false;
    for (const [lng, lat] of line) {
      d += `${on ? "L" : "M"}${X(lng).toFixed(1)} ${Y(lat).toFixed(1)}`;
      on = true;
    }
    return d;
  };
  const near = (line: number[][]) => line.some(([lng, lat]) => inView(lng, lat, 400));

  const land = geo.land.map((poly) => poly.filter(near).map((ring) => path(ring) + "Z").join("")).join("");
  const country = geo.borders.filter((b) => b.kind === "country").flatMap((b) => b.lines.filter(near).map(path)).join("");
  const province = geo.borders.filter((b) => b.kind === "province").flatMap((b) => b.lines.filter(near).map(path)).join("");
  const faults = geo.faults.filter(near).map(path).join("");

  // place names for orientation, largest first, never over another label or the epicentre
  const ex = X(q.lng);
  const ey = Y(q.lat);
  const taken: [number, number, number, number][] = [[ex - 10, ey - 10, ex + 10, ey + 10]];
  if (R > 0) taken.push([ex - 80, ey - R * k - 26, ex + 80, ey - R * k - 2]);
  const free = (b: [number, number, number, number]) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  const labels: string[] = [];

  // the key goes in whichever right-hand corner holds fewer dams (the scale bar and the north arrow keep the left)
  const lgW = 222;
  const lgH = 34 + 24 * (R > 0 ? 7 : 6) - 6;
  const damsInView = SITES.filter((s) => s.kind === "dam" && inView(s.lng, s.lat, -6));
  const inBox = (x0: number, y0: number) => damsInView.filter((s) => X(s.lng) > x0 - 120 && Y(s.lat) > y0 - 10 && Y(s.lat) < y0 + lgH + 10).length;
  const lgX = MAP_W - lgW - 14;
  const lgY = inBox(lgX, 14) < inBox(lgX, MAP_H - lgH - 14) ? 14 : MAP_H - lgH - 14;
  taken.push([lgX - 6, lgY - 6, MAP_W, lgY + lgH + 6]);

  // the dams: every dam in view as a small grey ring, those the event reached in their level colour
  const reached = new Map(m.dams.map((d) => [d.name, d]));
  const dots: string[] = [];
  const damNames: string[] = [];
  const named = new Set(m.dams.filter((d) => d.inRadius || d.level === "watch" || d.level === "alarm").slice(0, 8).map((d) => d.name));
  for (const s of damsInView) {
    const d = reached.get(s.name);
    const x = X(s.lng);
    const y = Y(s.lat);
    if (!d || d.pga === null) dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#fff" stroke="#6b7280" stroke-width="1.6"/>`);
    else dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${LEVEL_FILL[d.level]}" stroke="#fff" stroke-width="1.8"/>`);
    taken.push([x - 7, y - 7, x + 7, y + 7]);
    if (named.has(s.name)) {
      const label = s.name.replace(/^อ่างเก็บน้ำ\s*/, "อ่างฯ ");
      const w = label.length * 8.2 + 8;
      // right, left, then above or below, wherever the label clears the rest
      const spots: [number, number][] = [[x + 9, y], [x - 9 - w, y], [x - w / 2, y - 22], [x - w / 2, y + 22], [x + 9, y - 22], [x + 9, y + 22], [x - 9 - w, y - 22], [x - 9 - w, y + 22]];
      const at = spots
        .map(([bx, by]) => [bx, by - 10, bx + w, by + 10] as [number, number, number, number])
        .find((b) => b[0] > 2 && b[2] < MAP_W - 2 && b[1] > 2 && b[3] < MAP_H - 2 && free(b));
      if (at) {
        taken.push(at);
        damNames.push(`<text x="${(at[0] + 4).toFixed(1)}" y="${(at[1] + 15).toFixed(1)}" class="dam">${esc(label)}</text>`);
      }
    }
  }
  for (const p of [...PLACES.labels].filter((p) => /[\u0E00-\u0E7F]/.test(p.text)).sort((a, b) => a.tier - b.tier)) {
    if (!inView(p.lng, p.lat, -20)) continue;
    const x = X(p.lng);
    const y = Y(p.lat);
    const w = p.text.length * 7.4;
    const b: [number, number, number, number] = [x - w / 2 - 3, y - 9, x + w / 2 + 3, y + 7];
    if (!free(b) || labels.length > 14) continue;
    taken.push(b);
    labels.push(`<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" class="place" text-anchor="middle">${esc(p.text)}</text>`);
  }

  // a scale bar of a round length about a fifth of the width
  const km = [10, 20, 25, 50, 100, 200].reduce((a, b) => (Math.abs(b * k - 160) < Math.abs(a * k - 160) ? b : a));
  const bar = km * k;
  const cx = +X(q.lng).toFixed(1);
  const cy = +Y(q.lat).toFixed(1);
  const magC = MAG_CLASSES[magClass(q.mag)].colour;

  const legendRows: string[] = [];
  let ly = 34;
  const row = (sym: string, text: string) => {
    legendRows.push(`<g transform="translate(16 ${ly})">${sym}<text x="26" y="5" class="lg">${esc(text)}</text></g>`);
    ly += 24;
  };
  row(`<circle r="8" fill="${magC}" stroke="${MAG_STROKE}" stroke-width="1.4"/>`, `ศูนย์กลาง ขนาด ${q.mag.toFixed(1)}`);
  if (R > 0) row(`<circle r="8" fill="rgb(217 45 32 / .08)" stroke="#c2281c" stroke-width="1.4" stroke-dasharray="3 2"/>`, `รัศมีตรวจสอบ ICOLD ${R} กม.`);
  for (const lv of ["normal", "watch", "alarm"] as const) row(`<circle r="6" fill="${LEVEL_FILL[lv]}" stroke="#fff" stroke-width="1.6"/>`, `เขื่อน ระดับ${LEVEL_TEXT[lv]}`);
  row(`<circle r="4.5" fill="#fff" stroke="#6b7280" stroke-width="1.6"/>`, "เขื่อนอื่น / ไม่มีค่าวัดชัด");
  row(`<path d="M-9 0h18" stroke="#b4536a" stroke-width="1.6"/>`, "รอยเลื่อนมีพลัง");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" font-family="${esc(font)}">
<style>
text{font-family:${esc(font)}}
.place{font-size:14px;fill:#5b6170;paint-order:stroke;stroke:#f7f4ec;stroke-width:3px;stroke-linejoin:round}
.dam{font-size:15px;font-weight:700;fill:#0b2a4a;paint-order:stroke;stroke:#fff;stroke-width:3.5px;stroke-linejoin:round}
.lg{font-size:14px;fill:#1f2937}
.lgh{font-size:13px;font-weight:700;fill:#0b2a4a}
.ring{font-size:14px;font-weight:700;fill:#a5231a;paint-order:stroke;stroke:#fff;stroke-width:3.5px}
.small{font-size:12px;fill:#4b5563}
</style>
<defs><clipPath id="frame"><rect width="${MAP_W}" height="${MAP_H}"/></clipPath></defs>
<g clip-path="url(#frame)">
<rect width="${MAP_W}" height="${MAP_H}" fill="#d9e8f2"/>
<path d="${land}" fill="#f7f4ec" fill-rule="evenodd"/>
<path d="${province}" fill="none" stroke="#cfc6b4" stroke-width="0.8"/>
<path d="${faults}" fill="none" stroke="#b4536a" stroke-width="1.3" stroke-opacity="0.75"/>
<path d="${country}" fill="none" stroke="#8b8270" stroke-width="1.6" stroke-dasharray="7 3 2 3"/>
${R > 0 ? `<circle cx="${cx}" cy="${cy}" r="${(R * k).toFixed(1)}" fill="rgb(217 45 32 / .07)" stroke="#c2281c" stroke-width="2" stroke-dasharray="8 5"/>
<text x="${cx}" y="${(cy - R * k - 8).toFixed(1)}" text-anchor="middle" class="ring">รัศมี ICOLD ${R} กม.</text>` : ""}
${labels.join("")}
<circle cx="${cx}" cy="${cy}" r="21" fill="none" stroke="${magC}" stroke-width="2.5" stroke-opacity=".55"/>
<circle cx="${cx}" cy="${cy}" r="12" fill="${magC}" stroke="${MAG_STROKE}" stroke-width="1.8"/>
${dots.join("")}
${damNames.join("")}
<g transform="translate(${lgX} ${lgY})">
<rect width="${lgW}" height="${lgH}" rx="6" fill="#fff" fill-opacity=".94" stroke="#9aa3b2"/>
<text x="14" y="20" class="lgh">สัญลักษณ์</text>
${legendRows.join("")}
</g>
<g transform="translate(18 ${MAP_H - 44})">
<rect x="-6" y="-8" width="${(bar + 74).toFixed(1)}" height="38" rx="5" fill="#fff" fill-opacity=".9"/>
<path d="M0 8h${bar.toFixed(1)}" stroke="#1f2937" stroke-width="4"/>
<path d="M0 8h${(bar / 2).toFixed(1)}" stroke="#fff" stroke-width="2"/>
<text x="0" y="26" class="small">0</text><text x="${bar.toFixed(1)}" y="26" class="small" text-anchor="middle">${km} กม.</text>
</g>
<g transform="translate(34 40)">
<circle r="20" fill="#fff" fill-opacity=".9" stroke="#9aa3b2"/>
<path d="M0 -14 L7 8 L0 3 L-7 8 Z" fill="#0b2a4a"/>
<text y="17" text-anchor="middle" class="small" font-weight="700">N</text>
</g>
</g>
<rect x="0.75" y="0.75" width="${MAP_W - 1.5}" height="${MAP_H - 1.5}" fill="none" stroke="#6b7280" stroke-width="1.5"/>
</svg>`;
}

// ---------------------------------------------------------------- fonts and images

/** the page's own Sarabun (next/font), as @font-face rules with the files inlined, for the frame and the map */
async function sarabunFaces(): Promise<{ family: string; css: string }> {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-sarabun").trim() || "Sarabun";
  const name = family.split(",")[0].replace(/['"]/g, "").trim();
  const rules: CSSFontFaceRule[] = [];
  for (const sheet of [...document.styleSheets]) {
    let list: CSSRuleList;
    try {
      list = sheet.cssRules;
    } catch {
      continue;
    }
    for (const r of [...list]) if (r instanceof CSSFontFaceRule && r.style.getPropertyValue("font-family").replace(/['"]/g, "").trim() === name) rules.push(r);
  }
  const css = await Promise.all(
    rules.map(async (r) => {
      const src = r.style.getPropertyValue("src");
      const url = /url\(["']?([^"')]+)["']?\)/.exec(src)?.[1];
      if (!url) return r.cssText;
      try {
        const data = await toDataUrl(new URL(url, r.parentStyleSheet?.href ?? location.href).href);
        return r.cssText.replace(src, `url(${data}) format("woff2")`);
      } catch {
        return r.cssText;
      }
    }),
  );
  return { family: `${family}, Tahoma, sans-serif`, css: css.join("\n") };
}

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result as string);
    fr.onerror = rej;
    fr.readAsDataURL(blob);
  });
}

/** the map as a PNG at twice its size, for Word */
async function svgToPng(svg: string, fontCss: string): Promise<Uint8Array> {
  const withFont = svg.replace("<style>", `<style>${fontCss}\n`);
  const url = URL.createObjectURL(new Blob([withFont], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // give the inlined faces a moment to lay out the Thai labels before the raster is taken
    await new Promise((r) => setTimeout(r, 60));
    const c = document.createElement("canvas");
    c.width = MAP_W * 2;
    c.height = MAP_H * 2;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

function fileName(f: Facts) {
  const d = new Date(f.q.time + 7 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `รายงานแผ่นดินไหว_${d.getUTCFullYear() + 543}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}_${p(d.getUTCHours())}${p(d.getUTCMinutes())}_M${f.q.mag.toFixed(1)}`;
}

// ---------------------------------------------------------------- PDF (print)

function reportHtml(m: ReportModel, f: Facts, svg: string, logo: string, font: { family: string; css: string }) {
  const lvl = (l: Level) => `<span class="lv lv--${l}"><i></i>${LEVEL_TEXT[l]}</span>`;
  const kv = (rows: [string, string][]) => rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  const damRows = m.dams
    .map(
      (d, i) => `<tr${d.inRadius ? ' class="in"' : ""}>
<td class="c">${i + 1}</td><td>${esc(d.name)}</td><td>${esc(d.province)}</td>
<td class="r">${Math.round(d.dist)}</td><td class="c">${d.inRadius ? "ใน" : "นอก"}</td>
<td class="r">${d.pga === null ? "–" : d.pga.toFixed(4)}</td><td>${lvl(d.level)}</td><td class="c">${d.live}/${d.total}</td></tr>`,
    )
    .join("");
  return `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>${esc(fileName(f))}</title>
<style>
${font.css}
@page{size:A4;margin:16mm 18mm 24mm;
  @bottom-left{content:"${FOOTER_UNITS.join("\\A ")}";white-space:pre;width:120mm;margin-top:3mm;border-top:.8pt solid #111827;padding-top:1.5mm;vertical-align:top;font:9.5pt/1.55 ${font.family};color:#374151}
  @bottom-right{content:"\\A หน้า " counter(page) " จาก " counter(pages);white-space:pre;margin-top:3mm;border-top:.8pt solid #111827;padding-top:1.5mm;vertical-align:top;font:9.5pt/1.55 ${font.family};color:#374151}}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html{font-family:${font.family};font-size:11pt;line-height:1.5;color:#111827}
body{margin:0}
.banner{display:block;width:100%;height:auto;border-radius:1.5mm}
.lh{display:flex;justify-content:space-between;align-items:flex-end;gap:5mm;margin-top:2.5mm;padding-bottom:2mm;border-bottom:2.2pt solid #0b2a4a}
.lh .sys{font-size:10pt;color:#374151;line-height:1.35}
.lh .sys b{display:block;font-size:12.5pt;color:#0b2a4a}
.lh .meta{text-align:right;font-size:9.5pt;color:#374151;line-height:1.45}
.lh .meta b{color:#111827}
.rule2{height:0;border-top:.6pt solid #0b2a4a;margin-top:.8mm}
h1{margin:5mm 0 0;text-align:center;font-size:19pt;font-weight:800;color:#0b2a4a;letter-spacing:.01em}
.sub{margin:.5mm 0 0;text-align:center;font-size:11.5pt;color:#374151}
h2{margin:6mm 0 2mm;font-size:13pt;font-weight:700;color:#0b2a4a;break-after:avoid}
h2 span{display:inline-block;min-width:7mm}
table{width:100%;border-collapse:collapse}
.kv th{width:30%;text-align:left;font-weight:600;color:#374151;padding:1.3mm 2.5mm;border-bottom:.5pt solid #d1d5db;vertical-align:top;background:#f3f6f9}
.kv td{padding:1.3mm 2.5mm;border-bottom:.5pt solid #d1d5db;font-weight:600}
.kv{border-top:1pt solid #0b2a4a;break-inside:avoid}
.verdict{display:grid;grid-template-columns:auto 1fr;gap:4mm;align-items:center;margin:0 0 3mm;padding:3mm 4mm;border:1pt solid #0b2a4a;border-radius:2mm}
.verdict .big{font-size:15pt;font-weight:800}
.verdict p{margin:0;font-size:11pt}
.lv{display:inline-flex;align-items:center;gap:1.5mm;font-weight:700}
.lv i{display:inline-block;width:2.8mm;height:2.8mm;border-radius:50%;border:.5pt solid rgb(0 0 0 / .25)}
.lv--normal i{background:${LEVEL_FILL.normal}}.lv--watch i{background:${LEVEL_FILL.watch}}.lv--alarm i{background:${LEVEL_FILL.alarm}}.lv--offline i{background:${LEVEL_FILL.offline}}
.lv--normal{color:#14612d}.lv--watch{color:#7a5a00}.lv--alarm{color:#a5231a}.lv--offline{color:#4b5563}
figure{margin:0;break-inside:avoid}
figure svg{display:block;width:100%;height:auto}
figcaption{margin-top:1.5mm;font-size:9.5pt;color:#4b5563}
figcaption b{color:#111827}
.nar p{margin:0 0 2mm;text-indent:12mm;text-align:justify}
.grid th{background:#0b2a4a;color:#fff;font-weight:600;font-size:10pt;padding:1.4mm 2mm;text-align:left}
.grid td{padding:1.2mm 2mm;border-bottom:.5pt solid #d1d5db;font-size:10.5pt}
.grid tr.in td{background:#fdf1ef}
.grid .r{text-align:right;font-variant-numeric:tabular-nums}.grid .c{text-align:center}
.grid thead{display:table-header-group}
.grid tr{break-inside:avoid}
.cap{margin:0 0 1.5mm;font-size:9.5pt;color:#4b5563}
.cap b{color:#111827}
.crit{display:grid;grid-template-columns:1fr 1.25fr;gap:5mm;break-inside:avoid}
.note{margin-top:2mm;font-size:9.5pt;color:#4b5563}
.sign{margin-top:9mm;display:flex;justify-content:flex-end;break-inside:avoid}
.sign div{width:70mm;text-align:center;font-size:10.5pt;color:#374151}
.sign .line{margin:12mm 0 1.5mm;border-top:.6pt dotted #374151}
</style></head><body>
<img class="banner" src="${logo}" alt="123 ปี กรมชลประทาน">
<header class="lh">
<div class="sys"><b>กรมชลประทาน</b>ระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหว<br>สำหรับงานด้านความปลอดภัยเขื่อน (EWIM)</div>
<div class="meta">รายงานเลขที่ <b>${esc(f.no)}</b><br>ออกรายงาน ${esc(longDate(DEMO_NOW))}<br>เวลา ${esc(clock(DEMO_NOW))}</div>
</header>
<div class="rule2"></div>
<h1>รายงานเหตุการณ์แผ่นดินไหว</h1>
<p class="sub">${esc(f.q.place)} · ขนาด ${f.q.mag.toFixed(1)} · ${esc(longDate(f.q.time))} เวลา ${esc(clock(f.q.time))}</p>

<h2><span>1.</span>แผนที่ตำแหน่งศูนย์กลางและเขื่อน</h2>
<figure>${svg}<figcaption><b>รูปที่ 1</b> ตำแหน่งศูนย์กลางแผ่นดินไหว รัศมีตรวจสอบตามเกณฑ์ ICOLD และระดับผลกระทบของเขื่อน · แผนที่ฐาน Natural Earth · รอยเลื่อน กรมทรัพยากรธรณี 2562</figcaption></figure>

<h2><span>2.</span>สรุปผลกระทบต่อเขื่อน</h2>
<div class="verdict">${lvl(f.verdict).replace('class="lv', 'class="big lv')}<p>${esc(VERDICT_TEXT[f.verdict])}</p></div>
<table class="kv">${kv(f.summary)}</table>

<h2><span>3.</span>ข้อมูลเหตุการณ์</h2>
<table class="kv">${kv(f.event)}</table>

<h2><span>4.</span>รายละเอียดเหตุการณ์</h2>
<div class="nar">${f.narrative.map((p) => `<p>${esc(p)}</p>`).join("")}</div>

<h2><span>5.</span>เขื่อนที่ได้รับผลกระทบ</h2>
<p class="cap"><b>ตารางที่ 1</b> เขื่อนที่มีค่าวัดชัดหรืออยู่ในรัศมี ICOLD เรียงตาม PGA · PGA ${esc(m.pgaDef)} ณ ฐานเขื่อน หน่วย g · แถวสีอ่อนคือเขื่อนในรัศมี</p>
${
  m.dams.length
    ? `<table class="grid"><thead><tr><th class="c">ลำดับ</th><th>เขื่อน / อ่างเก็บน้ำ</th><th>จังหวัด</th><th class="r">ระยะ (กม.)</th><th class="c">รัศมี</th><th class="r">PGA (g)</th><th>ระดับ</th><th class="c">เครื่องวัด</th></tr></thead><tbody>${damRows}</tbody></table>`
    : `<p>ไม่มีเขื่อนที่มีค่าวัดชัดหรืออยู่ในรัศมี ICOLD</p>`
}

<h2><span>6.</span>เกณฑ์การประเมิน</h2>
<div class="crit">
<div><p class="cap"><b>ตารางที่ 2</b> รัศมีตรวจสอบตามขนาดแผ่นดินไหว (ICOLD)</p>
<table class="grid"><thead><tr><th>ขนาด</th><th class="r">รัศมีตรวจสอบ</th></tr></thead><tbody>${ICOLD_STEPS.map(([a, b]) => `<tr><td>${a}</td><td class="r">${b}</td></tr>`).join("")}</tbody></table></div>
<div><p class="cap"><b>ตารางที่ 3</b> ระดับผลกระทบตามค่า PGA (ICOLD 1988)</p>
<table class="grid"><thead><tr><th>ระดับ</th><th>เกณฑ์</th></tr></thead><tbody>${(["normal", "watch", "alarm"] as const).map((l) => `<tr><td>${lvl(l)}</td><td>${LEVEL_RULE[l]}</td></tr>`).join("")}</tbody></table>
<p class="note">PGA จากช่วง P − 1 วินาที ถึง S + 120 วินาทีของแต่ละสถานี เวลา P และ S เป็นค่าคาดการณ์จากแบบจำลองความเร็ว (ใกล้เคียง IASP91)</p></div>
</div>

<div class="sign"><div>ผู้จัดทำรายงาน<div class="line"></div>(......................................................)<br>ตำแหน่ง ......................................................</div></div>
</body></html>`;
}

export async function exportPdf(m: ReportModel) {
  const f = facts(m);
  const [font, logo] = await Promise.all([sarabunFaces(), toDataUrl(asset("/img/rid-123-banner.jpg"))]);
  const svg = await mapSvg(m, f, font.family);
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(reportHtml(m, f, svg, logo, font));
  doc.close();
  await doc.fonts.ready;
  await new Promise((r) => setTimeout(r, 80));
  const w = frame.contentWindow!;
  // the browser's PDF names the file after the page title, so the top document carries it while printing
  const title = document.title;
  document.title = fileName(f);
  w.addEventListener("afterprint", () => {
    document.title = title;
    setTimeout(() => frame.remove(), 500);
  });
  w.focus();
  w.print();
}

// ---------------------------------------------------------------- Word (.docx)

export async function exportWord(m: ReportModel) {
  const f = facts(m);
  const d = await import("docx");
  const [font, logoUrl] = await Promise.all([sarabunFaces(), toDataUrl(asset("/img/rid-123-banner.jpg"))]);
  const svg = await mapSvg(m, f, font.family);
  const [png, logo] = await Promise.all([
    svgToPng(svg, font.css),
    fetch(logoUrl).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)),
  ]);

  const FONT = "Leelawadee UI";
  const NAVY = "0B2A4A";
  const pt = (n: number) => n * 2; // half-points
  const run = (text: string, o: { bold?: boolean; size?: number; color?: string } = {}) =>
    new d.TextRun({
      text,
      font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT },
      bold: o.bold,
      boldComplexScript: o.bold,
      size: pt(o.size ?? 10.5),
      sizeComplexScript: pt(o.size ?? 10.5),
      color: o.color,
    });
  const para = (children: InstanceType<typeof d.TextRun>[] | string, o: { align?: (typeof d.AlignmentType)[keyof typeof d.AlignmentType]; after?: number; before?: number; indent?: number } = {}) =>
    new d.Paragraph({
      children: typeof children === "string" ? [run(children)] : children,
      alignment: o.align,
      spacing: { after: o.after ?? 60, before: o.before ?? 0 },
      indent: o.indent ? { firstLine: o.indent } : undefined,
    });
  const heading = (n: string, text: string) =>
    new d.Paragraph({ children: [run(`${n}  ${text}`, { bold: true, size: 12.5, color: NAVY })], spacing: { before: 240, after: 100 }, keepNext: true });
  const none = { style: d.BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const noBorders = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
  const hair = { style: d.BorderStyle.SINGLE, size: 4, color: "C9CED6" };
  const cell = (children: InstanceType<typeof d.Paragraph>[], o: { width?: number; fill?: string; borders?: object } = {}) =>
    new d.TableCell({
      children,
      width: o.width ? { size: o.width, type: d.WidthType.PERCENTAGE } : undefined,
      shading: o.fill ? { type: d.ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
      margins: { top: 40, bottom: 40, left: 100, right: 100 },
      verticalAlign: d.VerticalAlign.CENTER,
      borders: o.borders as never,
    });
  const kvTable = (rows: [string, string][]) =>
    new d.Table({
      width: { size: 100, type: d.WidthType.PERCENTAGE },
      borders: { top: { style: d.BorderStyle.SINGLE, size: 8, color: NAVY }, bottom: hair, left: none, right: none, insideHorizontal: hair, insideVertical: none },
      rows: rows.map(
        ([k, v]) =>
          new d.TableRow({
            children: [
              cell([para([run(k, { bold: true, color: "374151" })], { after: 0 })], { width: 34, fill: "F3F6F9" }),
              cell([para([run(v, { bold: true })], { after: 0 })], { width: 66 }),
            ],
          }),
      ),
    });
  const gridTable = (head: string[], rows: string[][], widths: number[], shade: (i: number) => string | undefined = () => undefined) =>
    new d.Table({
      width: { size: 100, type: d.WidthType.PERCENTAGE },
      borders: { top: none, bottom: hair, left: none, right: none, insideHorizontal: hair, insideVertical: none },
      rows: [
        new d.TableRow({
          tableHeader: true,
          children: head.map((h, i) => cell([para([run(h, { bold: true, size: 9, color: "FFFFFF" })], { after: 0 })], { width: widths[i], fill: NAVY })),
        }),
        ...rows.map(
          (r, ri) =>
            new d.TableRow({
              cantSplit: true,
              children: r.map((v, i) => cell([para([run(v, { size: 9.5 })], { after: 0 })], { width: widths[i], fill: shade(ri) })),
            }),
        ),
      ],
    });

  // the department's 123rd-anniversary banner across the top (user, 21 Dec 2026), then the system and the
  // report number under it
  const banner = new d.Paragraph({
    spacing: { after: 80 },
    children: [new d.ImageRun({ type: "jpg", data: logo, transformation: { width: 642, height: Math.round((642 * 277) / 1106) } })],
  });
  const letterhead = new d.Table({
    width: { size: 100, type: d.WidthType.PERCENTAGE },
    borders: { ...noBorders, bottom: { style: d.BorderStyle.DOUBLE, size: 6, color: NAVY } },
    rows: [
      new d.TableRow({
        children: [
          cell(
            [
              para([run("กรมชลประทาน", { bold: true, size: 12.5, color: NAVY })], { after: 0 }),
              para([run("ระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหว สำหรับงานด้านความปลอดภัยเขื่อน (EWIM)", { size: 9, color: "374151" })], { after: 0 }),
            ],
            { width: 64 },
          ),
          cell(
            [
              para([run("รายงานเลขที่ ", { size: 9, color: "374151" }), run(f.no, { size: 9, bold: true })], { align: d.AlignmentType.RIGHT, after: 0 }),
              para([run(`ออกรายงาน ${longDate(DEMO_NOW)} ${clock(DEMO_NOW)}`, { size: 9, color: "374151" })], { align: d.AlignmentType.RIGHT, after: 0 }),
            ],
            { width: 36 },
          ),
        ],
      }),
    ],
  });

  const verdictColor: Record<Level, string> = { normal: "14612D", watch: "7A5A00", alarm: "A5231A", offline: "4B5563" };
  const verdict = new d.Table({
    width: { size: 100, type: d.WidthType.PERCENTAGE },
    borders: {
      top: { style: d.BorderStyle.SINGLE, size: 8, color: NAVY },
      bottom: { style: d.BorderStyle.SINGLE, size: 8, color: NAVY },
      left: { style: d.BorderStyle.SINGLE, size: 8, color: NAVY },
      right: { style: d.BorderStyle.SINGLE, size: 8, color: NAVY },
      insideHorizontal: none,
      insideVertical: none,
    },
    rows: [
      new d.TableRow({
        children: [
          cell([para([run(`ระดับ${LEVEL_TEXT[f.verdict]}`, { bold: true, size: 15, color: verdictColor[f.verdict] })], { after: 0 })], { width: 26 }),
          cell([para(VERDICT_TEXT[f.verdict], { after: 0 })], { width: 74 }),
        ],
      }),
    ],
  });

  const doc = new d.Document({
    creator: "EWIM",
    title: `รายงานเหตุการณ์แผ่นดินไหว ${f.no}`,
    styles: { default: { document: { run: { font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT }, size: 21, sizeComplexScript: 21 } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1080, right: 1080 } } },
        footers: {
          default: new d.Footer({
            children: [
              new d.Paragraph({
                border: { top: { style: d.BorderStyle.SINGLE, size: 6, color: "111827", space: 4 } },
                spacing: { after: 0 },
                children: [run(FOOTER_UNITS[0], { size: 9, color: "374151" })],
              }),
              new d.Paragraph({
                tabStops: [{ type: d.TabStopType.RIGHT, position: 9746 }],
                spacing: { after: 0 },
                children: [
                  run(FOOTER_UNITS[1], { size: 9, color: "374151" }),
                  new d.TextRun({ children: ["\tหน้า ", d.PageNumber.CURRENT, " จาก ", d.PageNumber.TOTAL_PAGES], font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT }, size: 18, sizeComplexScript: 18, color: "374151" }),
                ],
              }),
            ],
          }),
        },
        children: [
          banner,
          letterhead,
          para([run("รายงานเหตุการณ์แผ่นดินไหว", { bold: true, size: 19, color: NAVY })], { align: d.AlignmentType.CENTER, before: 160, after: 0 }),
          para([run(`${f.q.place} · ขนาด ${f.q.mag.toFixed(1)} · ${longDate(f.q.time)} เวลา ${clock(f.q.time)}`, { color: "374151" })], { align: d.AlignmentType.CENTER, after: 120 }),

          heading("1.", "แผนที่ตำแหน่งศูนย์กลางและเขื่อน"),
          new d.Paragraph({ keepNext: true, children: [new d.ImageRun({ type: "png", data: png, transformation: { width: 640, height: Math.round((640 * MAP_H) / MAP_W) } })] }),
          para([run("รูปที่ 1 ", { bold: true, size: 9 }), run("ตำแหน่งศูนย์กลางแผ่นดินไหว รัศมีตรวจสอบตามเกณฑ์ ICOLD และระดับผลกระทบของเขื่อน · แผนที่ฐาน Natural Earth · รอยเลื่อน กรมทรัพยากรธรณี 2562", { size: 9, color: "4B5563" })]),

          heading("2.", "สรุปผลกระทบต่อเขื่อน"),
          verdict,
          para("", { after: 60 }),
          kvTable(f.summary),

          heading("3.", "ข้อมูลเหตุการณ์"),
          kvTable(f.event),

          heading("4.", "รายละเอียดเหตุการณ์"),
          ...f.narrative.map((p) => para(p, { indent: 720, after: 80 })),

          heading("5.", "เขื่อนที่ได้รับผลกระทบ"),
          para([run("ตารางที่ 1 ", { bold: true, size: 9 }), run(`เขื่อนที่มีค่าวัดชัดหรืออยู่ในรัศมี ICOLD เรียงตาม PGA · PGA ${m.pgaDef} ณ ฐานเขื่อน หน่วย g · แถวสีอ่อนคือเขื่อนในรัศมี`, { size: 9, color: "4B5563" })]),
          m.dams.length
            ? gridTable(
                ["ลำดับ", "เขื่อน / อ่างเก็บน้ำ", "จังหวัด", "กม.", "รัศมี", "PGA (g)", "ระดับ", "เครื่องวัด"],
                m.dams.map((x, i) => [String(i + 1), x.name, x.province, String(Math.round(x.dist)), x.inRadius ? "ใน" : "นอก", x.pga === null ? "–" : x.pga.toFixed(4), LEVEL_TEXT[x.level], `${x.live}/${x.total}`]),
                [8, 30, 14, 10, 8, 10, 11, 9],
                (i) => (m.dams[i].inRadius ? "FDF1EF" : undefined),
              )
            : para("ไม่มีเขื่อนที่มีค่าวัดชัดหรืออยู่ในรัศมี ICOLD"),

          heading("6.", "เกณฑ์การประเมิน"),
          para([run("ตารางที่ 2 ", { bold: true, size: 9 }), run("รัศมีตรวจสอบตามขนาดแผ่นดินไหว (ICOLD)", { size: 9, color: "4B5563" })]),
          gridTable(["ขนาด", "รัศมีตรวจสอบ"], ICOLD_STEPS.map(([a, b]) => [a, b]), [50, 50]),
          para("", { after: 60 }),
          para([run("ตารางที่ 3 ", { bold: true, size: 9 }), run("ระดับผลกระทบตามค่า PGA (ICOLD 1988)", { size: 9, color: "4B5563" })]),
          gridTable(["ระดับ", "เกณฑ์"], (["normal", "watch", "alarm"] as const).map((l) => [LEVEL_TEXT[l], LEVEL_RULE[l]]), [50, 50]),
          para([run("PGA จากช่วง P − 1 วินาที ถึง S + 120 วินาทีของแต่ละสถานี เวลา P และ S เป็นค่าคาดการณ์จากแบบจำลองความเร็ว (ใกล้เคียง IASP91)", { size: 9, color: "4B5563" })], { before: 60 }),

          para("ผู้จัดทำรายงาน", { align: d.AlignmentType.RIGHT, before: 480, after: 360 }),
          para("(......................................................)", { align: d.AlignmentType.RIGHT, after: 0 }),
          para("ตำแหน่ง ......................................................", { align: d.AlignmentType.RIGHT }),
        ],
      },
    ],
  });
  const blob = await d.Packer.toBlob(doc);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${fileName(f)}.docx`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** the dam rows the report needs, from the detail's own table rows */
export function reportDams(rows: { id: string; name: string; province: string; dist: number; inRadius: boolean; pga: number | null; level: Level; live: number; total: number }[]): ReportDam[] {
  return rows.map((r) => {
    const s = SITES.find((x) => x.id === r.id)!;
    return { ...r, lat: s.lat, lng: s.lng };
  });
}

