// Simulated EWIM demo data.
// Site and instrument positions follow the RID strong-motion network as published on the old
// site (ewim.rid.go.th); every reading, status and event below is generated for the demo, except the real
// events in REAL_QUAKES, whose shaking follows PGA measured at real stations.
import { asset } from "./base-path";

export type Level = "normal" | "watch" | "alarm" | "offline";
export type SiteKind = "dam" | "network";

export interface Instrument {
  id: string;
  code: string;
  position: string; // สันเขื่อน, ไหล่เขื่อน ...
  siteId: string;
  lat: number;
  lng: number;
  amp: number; // site amplification
  offline: boolean;
}

export interface Site {
  id: string;
  name: string;
  kind: SiteKind;
  network?: string;
  province: string;
  office: string; // สำนักงานชลประทานที่
  lat: number;
  lng: number;
  heightM?: number;
  type?: string;
}

export interface Quake {
  id: string;
  place: string;
  lat: number;
  lng: number;
  depthKm: number;
  mag: number;
  time: number; // epoch ms
  source: "TMD" | "EMSC" | "USGS";
  /** a real event: PGA measured at real stations, which then sets the shaking at the dams (see pgaFor) */
  observed?: StationPga[];
}

/** a real station's peak ground acceleration for one event: the larger horizontal (N or E), in g */
export interface StationPga {
  code: string; // network.station
  lat: number;
  lng: number;
  pga: number;
}

/** Demo clock: 11 ธ.ค. 2569 10:00 น. (Asia/Bangkok). */
export const DEMO_NOW = Date.UTC(2026, 11, 11, 3, 0, 0);
const HOUR = 3600_000;
const DAY = 24 * HOUR;

// ---------- sites (37 dams + 16 network stations, 77 instruments) ----------

type DamRow = [id: string, name: string, province: string, office: number, lat: number, lng: number, heightM: number | null, type: string, instruments: [string, string][]];

const DAMS: DamRow[] = [
  ["huai-pa-rai", "อ่างเก็บน้ำห้วยป่าไร่", "กาญจนบุรี", 13, 14.696, 99.462, 22, "เขื่อนดิน", [["025", "สันเขื่อน"]]],
  ["hat-som-paen", "อ่างเก็บน้ำหาดส้มแป้น", "ระนอง", 14, 9.947, 98.701, 31, "เขื่อนดิน", [["027", "สันเขื่อน"], ["028", "ไหล่เขื่อน"]]],
  ["khlong-tron", "อ่างเก็บน้ำคลองตรอน", "อุตรดิตถ์", 3, 17.594, 100.547, 33, "เขื่อนดิน", [["019", "สันเขื่อน"]]],
  ["prong-khun-phet", "อ่างเก็บน้ำโปร่งขุนเพชร", "ชัยภูมิ", 6, 15.756, 101.667, 26, "เขื่อนดิน", [["DS04", "สันเขื่อน"], ["DS05", "ไหล่เขื่อน"]]],
  ["huai-khon-kaen", "อ่างเก็บน้ำห้วยขอนแก่น", "เพชรบูรณ์", 10, 16.825, 101.36, 24, "เขื่อนดิน", [["DS08", "สันเขื่อน"], ["DS09", "ไหล่เขื่อน"]]],
  ["khlong-chong-lom", "อ่างเก็บน้ำคลองช่องลม", "ประจวบคีรีขันธ์", 14, 11.566, 99.53, 21, "เขื่อนดิน", [["DS14", "สันเขื่อน"]]],
  ["huai-kraphroi", "อ่างเก็บน้ำห้วยกระพร้อย", "กาญจนบุรี", 13, 14.63, 99.412, 19, "เขื่อนดิน", [["DS10", "สันเขื่อน"], ["DS11", "ไหล่เขื่อน"]]],
  ["khlong-bueng", "อ่างเก็บน้ำคลองบึง", "ประจวบคีรีขันธ์", 14, 11.93, 99.708, 28, "เขื่อนดิน", [["023", "สันเขื่อน"], ["024", "ฐานเขื่อน"]]],
  ["pa-la-u", "อ่างเก็บน้ำป่าละอู", "ประจวบคีรีขันธ์", 14, 12.527, 99.508, 27, "เขื่อนดิน", [["032", "สันเขื่อน"]]],
  ["doi-ngu", "อ่างเก็บน้ำดอยงู", "เชียงราย", 2, 19.193, 99.491, 30, "เขื่อนดิน", [["001", "สันเขื่อน"], ["002", "ไหล่เขื่อน"]]],
  ["bang-niao-dam", "อ่างเก็บน้ำบางเหนียวดำ", "ภูเก็ต", 15, 7.97, 98.332, 35, "เขื่อนดิน", [["DS15", "สันเขื่อน"], ["DS16", "ไหล่เขื่อน"]]],
  ["mae-ab", "อ่างเก็บน้ำแม่อาบ", "ตาก", 2, 17.658, 99.129, 24, "เขื่อนดิน", [["007", "สันเขื่อน"], ["033", "ไหล่เขื่อน"], ["034", "ท้ายเขื่อน"]]],
  ["huai-khian", "อ่างเก็บน้ำห้วยเคียน", "น่าน", 2, 18.762, 100.443, 20, "เขื่อนดิน", [["029", "สันเขื่อน"]]],
  ["huai-tha-khoei", "อ่างเก็บน้ำห้วยท่าเคย", "ราชบุรี", 13, 13.288, 99.421, 17, "เขื่อนดิน", [["026", "สถานีวัดอากาศ"]]],
  ["mae-tha", "อ่างเก็บน้ำแม่ทะ", "ลำปาง", 2, 18.222, 99.581, 29, "เขื่อนดิน", [["DS01", "สันเขื่อน"], ["009", "ไหล่เขื่อน"]]],
  ["huai-nam-hi", "อ่างเก็บน้ำห้วยน้ำฮิ", "น่าน", 2, 18.59, 100.685, 23, "เขื่อนดิน", [["015", "สันเขื่อน"], ["016", "ฐานยันเขื่อน"]]],
  ["mae-tak", "อ่างเก็บน้ำแม่ต๊าก", "เชียงราย", 2, 19.797, 100.016, 27, "เขื่อนดิน", [["003", "สันเขื่อน"], ["004", "ฐานยันเขื่อนฝั่งซ้าย"]]],
  ["nam-chun", "อ่างเก็บน้ำน้ำจุน", "พะเยา", 2, 19.28, 100.15, 26, "เขื่อนดิน", [["012", "สันเขื่อน"], ["013", "ไหล่เขื่อน"]]],
  ["mae-riang", "อ่างเก็บน้ำแม่เรียง", "ตาก", 2, 17.822, 99.338, 22, "เขื่อนดิน", [["008", "สันเขื่อน"], ["MRIA", "ฐานยันเขื่อนฝั่งซ้าย"]]],
  ["kiew-lom", "เขื่อนกิ่วลม", "ลำปาง", 2, 18.523, 99.625, 27, "เขื่อนคอนกรีตแรงโน้มถ่วง", [["031", "สันเขื่อน"], ["KELA", "ไหล่เขื่อน"]]],
  ["mae-tam", "อ่างเก็บน้ำแม่ต๋ำ", "พะเยา", 2, 19.005, 99.941, 25, "เขื่อนดิน", [["014", "ฐานยันเขื่อน"]]],
  ["huai-mae-sot", "อ่างเก็บน้ำห้วยแม่สอดตอนบน", "ตาก", 4, 16.716, 98.642, 34, "เขื่อนดิน", [["DS02", "สันเขื่อน"], ["DS03", "ไหล่เขื่อน"]]],
  ["krasiao", "เขื่อนกระเสียว", "สุพรรณบุรี", 12, 14.837, 99.664, 32, "เขื่อนดิน", [["021", "สันเขื่อน"]]],
  ["kiew-kho-ma", "เขื่อนกิ่วคอหมา", "ลำปาง", 2, 18.807, 99.645, 54, "เขื่อนหินถมดาดหน้าคอนกรีต", [["005", "สันเขื่อน"], ["006", "ฐานยันเขื่อน"]]],
  ["mae-puem", "อ่างเก็บน้ำแม่ปืม", "พะเยา", 2, 19.357, 99.869, 24, "เขื่อนดิน", [["010", "สันเขื่อน"], ["011", "ฐานยันเขื่อนฝั่งซ้าย"]]],
  ["nam-phong", "อ่างเก็บน้ำน้ำพง", "น่าน", 2, 18.912, 100.964, 22, "เขื่อนดิน", [["017", "สันเขื่อน"], ["018", "ฐานยันเขื่อนฝั่งซ้าย"]]],
  ["pran-buri", "เขื่อนปราณบุรี", "ประจวบคีรีขันธ์", 14, 12.468, 99.793, 42, "เขื่อนดิน", [["DS12", "สันเขื่อน"], ["DS13", "ไหล่เขื่อน"]]],
  ["khlong-si-yat", "อ่างเก็บน้ำคลองสียัด", "ฉะเชิงเทรา", 9, 13.433, 101.648, 34, "เขื่อนดิน", [["020", "สันเขื่อน"]]],
  ["khun-dan", "เขื่อนขุนด่านปราการชล", "นครนายก", 9, 14.309, 101.32, 93, "เขื่อนคอนกรีตบดอัด (RCC)", [["DS06", "สันเขื่อน"], ["DS07", "ไหล่เขื่อน"]]],
  ["huai-lam-sai", "อ่างเก็บน้ำห้วยลำทราย", "กาญจนบุรี", 13, 13.877, 99.18, 18, "เขื่อนดิน", [["022", "สันเขื่อน"]]],
  ["huai-so", "อ่างเก็บน้ำห้วยซ้อ", "เชียงราย", 2, 20.018, 100.235, 21, "เขื่อนดิน", [["030", "สันเขื่อน"]]],
  // the rest of the kb register's EWIM instruments (user, 17 Dec 2026: "ใช้ 77 ตาม kb"; kb "EWIM: เครื่องวัดในภาคสนาม",
  // column "EWIM project" ✅). Codes are the kb's; positions and crest coordinates from the EWIM V1 database
  // (geosig_info, where these were still marked inactive); heights from RID MIS in the kb ("EWIM: แผนตั้งค่า
  // เครื่องวัดใหม่"). แม่พริก (ผาวิ่งชู้) has no height in any source, so none is shown.
  ["mae-chai", "อ่างเก็บน้ำแม่ใจ", "พะเยา", 2, 19.385, 99.739, 33.5, "เขื่อนดิน", [["MAJD", "สันเขื่อน"], ["MAJA", "ไหล่เขื่อน"]]],
  ["mae-thok", "อ่างเก็บน้ำแม่ทก", "ลำปาง", 2, 17.827, 99.357, 12, "เขื่อนดิน", [["MTOD", "สันเขื่อน"], ["MTOA", "ฐานยันเขื่อน"]]],
  ["mae-wa", "อ่างเก็บน้ำแม่วะ", "ลำปาง", 2, 18.053, 99.49, 24, "เขื่อนดิน", [["MAWD", "สันเขื่อน"], ["MAWA", "ฐานยันเขื่อนฝั่งซ้าย"]]],
  ["mae-phrik", "อ่างเก็บน้ำแม่พริก (ผาวิ่งชู้)", "ลำปาง", 2, 17.501, 99.069, null, "เขื่อนดิน", [["MAPD", "สันเขื่อน"]]],
  ["nam-haeng", "อ่างเก็บน้ำน้ำแหง", "น่าน", 2, 18.327, 100.681, 30, "เขื่อนดิน", [["NAMHD", "สันเขื่อน"]]],
  ["khwae-noi", "เขื่อนแควน้อยบำรุงแดน", "พิษณุโลก", 3, 17.184, 100.415, 75, "เขื่อนหินถมดาดหน้าคอนกรีต", [["KND", "สันเขื่อน"]]],
];

type NetRow = [code: string, network: string, name: string, province: string, office: number, lat: number, lng: number];

const NETWORK: NetRow[] = [
  ["Geo01", "โครงข่ายแม่สรวย", "สถานีแม่กวง", "เชียงใหม่", 1, 18.926, 99.136],
  ["Geo02", "โครงข่ายแม่สรวย", "สถานีแม่ทะลบ", "เชียงใหม่", 1, 19.706, 99.214],
  ["Geo03", "โครงข่ายแม่สรวย", "สถานีแม่สรวย", "เชียงราย", 2, 19.68, 99.537],
  // demo positions: no station closer than ~15 km to another site, so no two symbols sit on each other
  // (user, 14 Dec 2026; Geo04 stood 0.5 km from the แม่ต๊าก dam, Geo13 and Geo16 ~9 km from their dams)
  ["Geo04", "โครงข่ายแม่สรวย", "สถานีแม่ต๊าก", "เชียงราย", 2, 19.95, 99.86],
  // demo position ~16 km off: its real spot is 0.3 km from the แควน้อยบำรุงแดน dam (KND, added 17 Dec 2026)
  ["Geo05", "โครงข่ายแควน้อย", "สถานีแควน้อย", "พิษณุโลก", 3, 17.32, 100.36],
  ["Geo06", "โครงข่ายแควน้อย", "โครงการชลประทานเพชรบูรณ์", "เพชรบูรณ์", 3, 16.455, 101.092],
  ["Geo07", "โครงข่ายแควน้อย", "สถานีผาจุก", "อุตรดิตถ์", 3, 17.643, 100.267],
  ["Geo08", "โครงข่ายแควน้อย", "สถานีห้วยน้ำรี", "อุตรดิตถ์", 3, 17.887, 100.355],
  ["Geo09", "โครงข่ายลำปาว", "โครงการส่งน้ำฯ ห้วยหลวง", "อุดรธานี", 5, 17.377, 102.601],
  ["Geo10", "โครงข่ายลำปาว", "โครงการส่งน้ำฯ น้ำอูน", "สกลนคร", 5, 17.314, 103.737],
  ["Geo11", "โครงข่ายลำปาว", "โครงการส่งน้ำฯ ลำปาว", "กาฬสินธุ์", 6, 16.611, 103.434],
  ["Geo12", "โครงข่ายลำปาว", "โครงการชลประทานมุกดาหาร", "มุกดาหาร", 7, 16.527, 104.688],
  ["Geo13", "โครงข่ายลำรูใหญ่", "โครงการชลประทานระนอง", "ระนอง", 14, 10.15, 98.8],
  ["Geo14", "โครงข่ายลำรูใหญ่", "โครงการชลประทานพังงา", "พังงา", 15, 8.441, 98.531],
  ["Geo15", "โครงข่ายลำรูใหญ่", "โครงการชลประทานกระบี่", "กระบี่", 15, 8.057, 98.902],
  ["Geo16", "โครงข่ายลำรูใหญ่", "โครงการชลประทานภูเก็ต", "ภูเก็ต", 15, 7.82, 98.35],
];

const OFFLINE = new Set(["huai-pa-rai:025", "hat-som-paen:028", "khlong-chong-lom:DS14", "huai-tha-khoei:026", "huai-lam-sai:022", "pran-buri:DS13", "bang-niao-dam:DS16", "Geo12", "Geo10", "huai-khian:029"]);

function ampFor(position: string): number {
  if (position.startsWith("สันเขื่อน")) return 1.3;
  if (position.startsWith("ไหล่")) return 1.1;
  if (position.startsWith("ฐาน")) return 0.85;
  return 1;
}

export const SITES: Site[] = [];
export const INSTRUMENTS: Instrument[] = [];

for (const [id, name, province, office, lat, lng, heightM, type, ins] of DAMS) {
  SITES.push({ id, name, kind: "dam", province, office: `สชป.${office}`, lat, lng, heightM: heightM ?? undefined, type });
  ins.forEach(([code, position], i) => {
    const key = `${id}:${code}`;
    // spread instruments of one dam a few hundred metres apart (crest / abutment / toe)
    const dLat = (i - (ins.length - 1) / 2) * 0.0035;
    INSTRUMENTS.push({ id: key, code, position, siteId: id, lat: lat + dLat, lng: lng + i * 0.002, amp: ampFor(position), offline: OFFLINE.has(key) });
  });
}
for (const [code, network, name, province, office, lat, lng] of NETWORK) {
  const id = code.toLowerCase();
  SITES.push({ id, name, kind: "network", network, province, office: `สชป.${office}`, lat, lng });
  INSTRUMENTS.push({ id: code, code, position: "สถานีตรวจวัดแผ่นดินไหว", siteId: id, lat, lng, amp: 1, offline: OFFLINE.has(code) });
}

export const SITE_BY_ID = new Map(SITES.map((s) => [s.id, s]));
export const DAM_COUNT = SITES.filter((s) => s.kind === "dam").length;
export const NETWORK_STATION_COUNT = SITES.filter((s) => s.kind === "network").length;

// ---------- active faults ----------
// The real traces: กรมทรัพยากรธรณี 2562, 590 lines in 16 zones, from EWIM's th_plate.geojson (via demo-fdsn),
// simplified to ~60 m in public/data/fault-lines.geojson. Each zone has its own colour; none is brown, yellow
// or orange (those belong to the magnitude scale) or the status red.

export const FAULT_LINES_PATH = asset("/data/fault-lines.geojson");
export const FAULT_ATTRIBUTION = "รอยเลื่อน: กรมทรัพยากรธรณี 2562";

/** north to south, roughly, so the legend reads like the map */
export const FAULT_ZONES = [
  { zone: "แม่จัน", light: "#be123c" },
  { zone: "แม่อิง", light: "#0369a1" },
  { zone: "แม่ลาว", light: "#7c3aed" },
  { zone: "พะเยา", light: "#047857" },
  { zone: "ปัว", light: "#db2777" },
  { zone: "เวียงแหง", light: "#0e7490" },
  { zone: "แม่ฮ่องสอน", light: "#a21caf" },
  { zone: "แม่ทา", light: "#1d4ed8" },
  { zone: "เถิน", light: "#0f766e" },
  { zone: "อุตรดิตถ์", light: "#6d28d9" },
  { zone: "เพชรบูรณ์", light: "#3730a3" },
  { zone: "เมย", light: "#15803d" },
  { zone: "ศรีสวัสดิ์", light: "#b0185c" },
  { zone: "เจดีย์สามองค์", light: "#1e3a8a" },
  { zone: "ระนอง", light: "#4d7c0f" },
  { zone: "คลองมะรุ่ย", light: "#475569" },
].map((z) => ({ ...z, dark: lift(z.light, 0.45) }));

/** the same hue lifted toward white, for lines drawn on the dark map */
function lift(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}


// ---------- earthquakes ----------

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Region = { place: string; lat: number; lng: number; sLat: number; sLng: number; mMin: number; mMax: number; n: number; depth: [number, number]; source: Quake["source"] };

const REGIONS: Region[] = [
  { place: "ประเทศเมียนมา", lat: 20.4, lng: 96.1, sLat: 2.6, sLng: 0.35, mMin: 2.3, mMax: 4.7, n: 12, depth: [10, 10], source: "TMD" },
  { place: "พรมแดนประเทศเมียนมา - ประเทศจีน", lat: 23.4, lng: 98.0, sLat: 0.8, sLng: 0.4, mMin: 2.6, mMax: 4.4, n: 4, depth: [8, 15], source: "EMSC" },
  { place: "ประเทศลาว", lat: 20.4, lng: 101.3, sLat: 1.2, sLng: 1.0, mMin: 1.6, mMax: 3.9, n: 6, depth: [5, 12], source: "TMD" },
  { place: "ตอนเหนือของเกาะสุมาตรา ประเทศอินโดนีเซีย", lat: 4.3, lng: 96.9, sLat: 1.2, sLng: 1.1, mMin: 3.2, mMax: 5.3, n: 6, depth: [10, 35], source: "EMSC" },
  { place: "หมู่เกาะอันดามัน ประเทศอินเดีย", lat: 11.0, lng: 93.4, sLat: 1.6, sLng: 0.7, mMin: 3.6, mMax: 4.9, n: 3, depth: [10, 30], source: "USGS" },
  { place: "อ.แม่สรวย จ.เชียงราย", lat: 19.62, lng: 99.55, sLat: 0.12, sLng: 0.12, mMin: 1.4, mMax: 2.8, n: 3, depth: [3, 9], source: "TMD" },
  { place: "อ.ปาย จ.แม่ฮ่องสอน", lat: 19.35, lng: 98.42, sLat: 0.2, sLng: 0.2, mMin: 1.5, mMax: 3.0, n: 3, depth: [3, 10], source: "TMD" },
  { place: "อ.แม่สอด จ.ตาก", lat: 16.8, lng: 98.62, sLat: 0.2, sLng: 0.15, mMin: 1.6, mMax: 2.9, n: 2, depth: [5, 10], source: "TMD" },
  { place: "อ.ศรีสวัสดิ์ จ.กาญจนบุรี", lat: 14.95, lng: 99.05, sLat: 0.25, sLng: 0.2, mMin: 1.5, mMax: 3.1, n: 2, depth: [4, 10], source: "TMD" },
  { place: "อ.เชียงคำ จ.พะเยา", lat: 19.45, lng: 100.3, sLat: 0.15, sLng: 0.15, mMin: 1.3, mMax: 2.6, n: 2, depth: [3, 8], source: "TMD" },
  // more places and cases for the demo (user, 13 Dec 2026)
  { place: "ภาคกลางประเทศเมียนมา (รอยเลื่อนสะกาย)", lat: 21.6, lng: 95.95, sLat: 1.4, sLng: 0.25, mMin: 2.8, mMax: 5.4, n: 8, depth: [8, 15], source: "TMD" },
  { place: "มณฑลยูนนาน ประเทศจีน", lat: 24.5, lng: 100.6, sLat: 0.9, sLng: 1.0, mMin: 2.8, mMax: 4.6, n: 6, depth: [8, 20], source: "EMSC" },
  { place: "ภาคเหนือของประเทศเวียดนาม", lat: 21.4, lng: 103.4, sLat: 0.6, sLng: 0.6, mMin: 2.5, mMax: 4.6, n: 4, depth: [6, 15], source: "EMSC" },
  { place: "ทะเลอันดามัน", lat: 9.8, lng: 95.2, sLat: 1.2, sLng: 0.8, mMin: 3.5, mMax: 4.8, n: 5, depth: [10, 30], source: "USGS" },
  { place: "หมู่เกาะนิโคบาร์ ประเทศอินเดีย", lat: 7.4, lng: 93.8, sLat: 0.8, sLng: 0.5, mMin: 3.8, mMax: 4.8, n: 4, depth: [15, 40], source: "USGS" },
  { place: "อ.พร้าว จ.เชียงใหม่", lat: 19.33, lng: 99.2, sLat: 0.12, sLng: 0.12, mMin: 1.5, mMax: 3.3, n: 3, depth: [3, 10], source: "TMD" },
  { place: "อ.ท่าวังผา จ.น่าน", lat: 19.12, lng: 100.8, sLat: 0.15, sLng: 0.15, mMin: 1.4, mMax: 3.0, n: 2, depth: [4, 10], source: "TMD" },
  { place: "อ.เถิน จ.ลำปาง", lat: 17.6, lng: 99.2, sLat: 0.15, sLng: 0.15, mMin: 1.5, mMax: 3.2, n: 2, depth: [4, 10], source: "TMD" },
  { place: "อ.ทองผาภูมิ จ.กาญจนบุรี", lat: 14.75, lng: 98.62, sLat: 0.15, sLng: 0.15, mMin: 1.6, mMax: 3.4, n: 2, depth: [5, 12], source: "TMD" },
];

/** Large events for the demo: one red (≥ 8), then one each down the orange-to-yellow steps, so the
 *  biggest-first list opens on nearly every colour (user, 13 Dec 2026).
 *  All are more than a day old, so the 24-h station status is unchanged. */
const BIG: { id?: string; place: string; lat: number; lng: number; depthKm: number; mag: number; daysAgo: number; source: Quake["source"] }[] = [
  // two cases to show the shaking field over the north and the west (user, 13 Dec 2026)
  { id: "q-shan", place: "รัฐฉาน ประเทศเมียนมา (ใกล้ชายแดน จ.เชียงราย)", lat: 20.72, lng: 98.62, depthKm: 10, mag: 8.1, daysAgo: 2.4, source: "TMD" },
  { place: "อ.ศรีสวัสดิ์ จ.กาญจนบุรี", lat: 14.98, lng: 99.08, depthKm: 7, mag: 6.4, daysAgo: 1.6, source: "TMD" },
  { place: "ตอนเหนือของเกาะสุมาตรา ประเทศอินโดนีเซีย", lat: 2.95, lng: 95.92, depthKm: 30, mag: 4.6, daysAgo: 26.2, source: "USGS" },
  { place: "ภาคกลางประเทศเมียนมา (รอยเลื่อนสะกาย)", lat: 21.92, lng: 95.96, depthKm: 10, mag: 7.6, daysAgo: 12.3, source: "TMD" },
  { place: "ทะเลอันดามัน", lat: 10.42, lng: 94.88, depthKm: 20, mag: 4.4, daysAgo: 22.7, source: "USGS" },
  { place: "มณฑลยูนนาน ประเทศจีน", lat: 24.62, lng: 100.21, depthKm: 12, mag: 6.6, daysAgo: 9.1, source: "EMSC" },
  // 10.4 days ago, not 5.4: the 7-day list keeps to the Thai cases (user, 17 Dec 2026)
  { place: "ประเทศลาว", lat: 20.88, lng: 101.02, depthKm: 10, mag: 3.8, daysAgo: 10.4, source: "TMD" },
  { place: "ภาคตะวันออกของประเทศเมียนมา", lat: 20.15, lng: 98.9, depthKm: 10, mag: 3.6, daysAgo: 15.8, source: "TMD" },
  { place: "อ.พร้าว จ.เชียงใหม่", lat: 19.38, lng: 99.18, depthKm: 9, mag: 4.9, daysAgo: 3.2, source: "TMD" },
  { place: "อ.ศรีสวัสดิ์ จ.กาญจนบุรี", lat: 14.9, lng: 99.02, depthKm: 7, mag: 4.6, daysAgo: 7.6, source: "TMD" },
  { place: "ภาคเหนือของประเทศเวียดนาม", lat: 21.55, lng: 103.2, depthKm: 12, mag: 3.9, daysAgo: 17.5, source: "EMSC" },
  // the mockup shows exactly one alarm (user, 17 Dec 2026: "ให้ mockup มีเตือนภัย 1 ด้วย", then "ย้ายให้เหลือ 1"): a
  // shallow M5.5 on the พะเยา fault about 1.5 km from อ่างเก็บน้ำแม่ต๋ำ this morning. The dam's one instrument
  // stands on its abutment (ฐานยันเขื่อน), so the dam is judged on that reading as is (0.28 g) and dam and
  // sensor turn red together. It sat by เขื่อนกิ่วลม before, but กิ่วลม gained a second instrument (KELA, kb
  // register) 100 m from the first, and both went over 0.2 g: two alarms
  { id: "q-maetam", place: "อ.เมืองพะเยา จ.พะเยา", lat: 19.015, lng: 99.95, depthKm: 3, mag: 5.5, daysAgo: 0.21, source: "TMD" },
];

function makeQuakes(): Quake[] {
  const r = rng(20261211);
  const out: Quake[] = [];
  let k = 0;
  for (const g of REGIONS) {
    for (let i = 0; i < g.n; i++) {
      const u = r();
      // skew toward small magnitudes (Gutenberg–Richter-ish)
      const mag = Math.round((g.mMin + (g.mMax - g.mMin) * Math.pow(u, 2.2)) * 10) / 10;
      const t = DEMO_NOW - (6 * HOUR + r() * 29 * DAY);
      const depth = Math.round(g.depth[0] + r() * (g.depth[1] - g.depth[0]));
      out.push({
        id: `q${(++k).toString().padStart(3, "0")}`,
        place: g.place,
        lat: +(g.lat + (r() - 0.5) * 2 * g.sLat).toFixed(3),
        lng: +(g.lng + (r() - 0.5) * 2 * g.sLng).toFixed(3),
        depthKm: depth,
        mag,
        time: Math.round(t / 1000) * 1000,
        source: g.source,
      });
    }
  }
  BIG.forEach((b, i) => {
    out.push({ id: b.id ?? `q-big${i + 1}`, place: b.place, lat: b.lat, lng: b.lng, depthKm: b.depthKm, mag: b.mag, time: Math.round((DEMO_NOW - b.daysAgo * DAY) / 1000) * 1000, source: b.source });
  });
  // featured event: M5.6 on the แม่ลาว fault this morning. Its five aftershocks are gone: they piled up on
  // the map as one stack of symbols (user, 15 Dec 2026: "mockup อันเดียวพอ")
  const main: Quake = { id: "q-main", place: "อ.แม่ลาว จ.เชียงราย", lat: 19.725, lng: 99.712, depthKm: 8, mag: 5.6, time: DEMO_NOW - (1 * HOUR + 48 * 60_000), source: "TMD" };
  out.push(main);
  // fewer small far-off events (user, 13 Dec 2026): of the yellow ones (below M5) outside Thailand, the
  // farther half is dropped, so the map around Thailand is not crowded with distant dots
  const far = out
    .filter((q) => q.mag < 5 && !q.place.startsWith("อ.") && !q.id.startsWith("q-main") && !q.id.startsWith("q-af"))
    .map((q) => ({ q, d: distanceKm(15.8, 100.5, q.lat, q.lng) }))
    .sort((x, y) => y.d - x.d);
  const drop = new Set(far.slice(0, Math.floor(far.length / 2)).map((x) => x.q));
  // one event per spot (user, 15 Dec 2026: "mockup อันเดียวพอ"): every event now wears the same symbol, so
  // events a few km apart stacked into a pile; of any within SPOT_KM of each other only the largest stays
  const SPOT_KM = 15;
  const kept: Quake[] = [];
  for (const q of out.filter((x) => !drop.has(x)).sort((a, b) => b.mag - a.mag))
    if (!kept.some((k) => distanceKm(k.lat, k.lng, q.lat, q.lng) < SPOT_KM)) kept.push(q);
  // fewer events (user, 17 Dec 2026: "ข้อมูล mockup 30 วัน ยังเยอะอยู่ ปรับให้เท่า 7 วัน แล้ว 7 วันให้น้อยลงไปอีก"):
  // every featured case still standing (BIG, q-main; ids "q-…") stays, and of the generated background only
  // its four largest events older than 7 days do. 30 days then lists 14 (what 7 days used to) and 7 days only
  // the 5 cases in and next to Thailand.
  const background = kept
    .filter((q) => !q.id.startsWith("q-") && q.time < DEMO_NOW - 7 * DAY)
    .sort((a, b) => b.mag - a.mag)
    .slice(0, 4);
  // the real events join after the one-per-spot pass: the M7.7 sits 8 km from the simulated M7.6 on the
  // same fault, and either would otherwise push the other off the map
  return [...kept.filter((q) => q.id.startsWith("q-") || background.includes(q)), ...REAL_QUAKES].sort((a, b) => b.time - a.time);
}

// ---------- real events ----------
// From POC FDSN (poc.ma-la-kor.com/poc-fdsn) on 21 Dec 2026 (user: "อยากเอาเหตุการณ์นั้นมาใส่เป็นข้อมูลจริงในเดโม").
// Origin from EMSC (seismicportal.eu, 20250328_0000069); PGA from the TMD network (TM) records at EarthScope,
// as POC FDSN's "ตาราง PGA" shows them; station positions from EarthScope's station service.
// TM.NAYO stands at เขื่อนขุนด่านปราการชล and TM.PRAC at เขื่อนปราณบุรี. Left out: TM.CMAI and TM.SRDT (no data)
// and TM.NONG, TM.PBKT and TM.TMDB (< 0.00001 g, at the noise floor, so no measure of the shaking).

const REAL_QUAKES: Quake[] = [
  {
    id: "q-mandalay-2025",
    place: "ภาคกลางประเทศเมียนมา (รอยเลื่อนสะกาย ใกล้มัณฑะเลย์)",
    lat: 21.9915,
    lng: 95.9346,
    depthKm: 10,
    mag: 7.7,
    time: Date.UTC(2025, 2, 28, 6, 20, 54, 840), // 28 มี.ค. 2568 13:20:54 น.
    source: "EMSC",
    observed: [
      { code: "TM.MHIT", lat: 19.3148, lng: 97.9632, pga: 0.09284 },
      { code: "TM.PHRA", lat: 18.4989, lng: 100.229, pga: 0.05011 },
      { code: "TM.CMMT", lat: 18.814, lng: 98.9444, pga: 0.0211 },
      { code: "TM.CRAI", lat: 20.2289, lng: 100.3734, pga: 0.00325 },
      { code: "TM.NAYO", lat: 14.3152, lng: 101.3209, pga: 0.00264 },
      { code: "TM.CHBT", lat: 12.7441, lng: 102.3526, pga: 0.00233 },
      { code: "TM.PRAC", lat: 12.4726, lng: 99.7929, pga: 0.00229 },
      { code: "TM.LOEI", lat: 17.5093, lng: 101.6244, pga: 0.0022 },
      { code: "TM.UBPT", lat: 15.2773, lng: 105.4695, pga: 0.00151 },
      { code: "TM.SURA", lat: 9.1663, lng: 99.6295, pga: 0.00095 },
      { code: "TM.SRIT", lat: 8.5955, lng: 99.602, pga: 0.00069 },
      { code: "TM.PANO", lat: 17.1476, lng: 104.6122, pga: 0.00057 },
    ],
  },
];

export const QUAKES: Quake[] = makeQuakes();
export const MAIN_QUAKE_ID = "q-main";
/** the event the console opens on: the M8.1 in Shan State, Myanmar (user, 13 Dec 2026) */
export const DEFAULT_QUAKE_ID = "q-shan";

// ---------- physics (simplified, demo only) ----------

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR;
  const dLng = (lng2 - lng1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** ICOLD screening radius (km) by magnitude, as on the old site. */
export function icoldRadiusKm(mag: number): number {
  if (mag < 4) return 0;
  if (mag < 5) return 25;
  if (mag < 6) return 50;
  if (mag < 7) return 80;
  if (mag < 8) return 125;
  return 200;
}

/** Simple attenuation relation for the demo: PGA in g. */
export function pgaFor(q: Quake, lat: number, lng: number, amp = 1): number {
  if (!q.observed?.length) return Math.pow(10, simLogPga(q, lat, lng)) * amp;
  return Math.min(1.5, Math.pow(10, modelLogPga(q, lat, lng) + observedResidual(q, q.observed, lat, lng)) * amp);
}

function modelLogPga(q: Quake, lat: number, lng: number) {
  const epi = distanceKm(q.lat, q.lng, lat, lng);
  const R = Math.sqrt(epi * epi + q.depthKm * q.depthKm);
  return -1.72 + 0.32 * q.mag - Math.log10(Math.max(R, 3)) - 0.0017 * R;
}

/** The simulated events' model: the median PGA of BSSA14 (Boore, Stewart, Seyhan and Atkinson 2014,
 *  Earthquake Spectra 30(3); PGA coefficients as in OpenQuake's boore_2014), unspecified mechanism, rock at
 *  Vs30 760 m/s (user, 21 Dec 2026, after poc-fdsn showed a real M4.1 in Myanmar on only a few stations:
 *  "ปรับให้สมจริงขึ้นหน่อย", then "ลองหา reference แล้วก็ปรับให้มันสมจริงดู"). Two departures, both from evidence:
 *  - Rjb is the epicentral distance less a quarter of the surface rupture length of Wells and Coppersmith 1994
 *    (log10 L = 0.69 M - 3.22): a great event breaks a fault hundreds of km long, pointing no way in particular.
 *  - The anelastic term c3 runs from BSSA14's global -0.00809 per km up to M5 to -0.0024 at M7.5 and above.
 *    The real 2025 M7.7 records at TMD stations 365 to 1540 km out sit 100 to 10000 times above the global
 *    term (Thailand's crust attenuates far less); -0.0024 brings their mean residual to about zero. A small
 *    event's high-frequency shaking keeps the global decay.
 *  With the dams' noise floor (0.4 to 1.9 mg, near where dam accelerographs trigger) and S/N 3, an M4 is
 *  recorded out to some 30 km, an M5 to about 130 km. BSSA14 is fitted to 400 km; past that it is
 *  extrapolated. The real 2025 event itself keeps the old model, which its residuals were taken against. */
const BSSA14_PGA = {
  e0: 0.4473, e4: 1.431, e5: 0.05053, e6: -0.1662, Mh: 5.5,
  c1: -1.134, c2: 0.1917, c3: -0.008088, Mref: 4.5, Rref: 1, h: 4.5,
};
const C3_REGIONAL = -0.0024;
function simLogPga(q: Quake, lat: number, lng: number) {
  const k = BSSA14_PGA;
  const quarter = Math.pow(10, 0.69 * q.mag - 3.22) / 4;
  const rjb = Math.max(0, distanceKm(q.lat, q.lng, lat, lng) - quarter);
  const R = Math.sqrt(rjb * rjb + k.h * k.h);
  const dm = q.mag - k.Mh;
  const fe = k.e0 + (dm <= 0 ? k.e4 * dm + k.e5 * dm * dm : k.e6 * dm);
  const t = Math.min(1, Math.max(0, (q.mag - 5) / 2.5));
  const c3 = k.c3 + (C3_REGIONAL - k.c3) * t;
  const fp = (k.c1 + k.c2 * (q.mag - k.Mref)) * Math.log(R / k.Rref) + c3 * (R - k.Rref);
  return (fe + fp) / Math.LN10;
}

/** For a real event: how far the measured shaking sits above or below the model (log10), spread from the
 *  stations by inverse distance squared, so a site next to a station reads what that station read. The far
 *  field of the M7.7 ran 10 to 50 times above the model (long-period waves through the basins). Toward the
 *  epicentre, where no station stands, the correction fades out over 300 km and the model's near field holds. */
function observedResidual(q: Quake, obs: StationPga[], lat: number, lng: number) {
  let num = 0;
  let den = 0;
  for (const s of obs) {
    const d = distanceKm(s.lat, s.lng, lat, lng);
    if (d < 1) return Math.log10(s.pga) - modelLogPga(q, s.lat, s.lng);
    const w = 1 / (d * d);
    num += w * (Math.log10(s.pga) - modelLogPga(q, s.lat, s.lng));
    den += w;
  }
  const fade = Math.min(1, distanceKm(q.lat, q.lng, lat, lng) / 300);
  return (num / den) * fade;
}

export function levelFor(pga: number): Exclude<Level, "offline"> {
  if (pga > 0.2) return "alarm";
  if (pga >= 0.02) return "watch";
  return "normal";
}

export const LEVEL_TEXT: Record<Level, string> = {
  normal: "ปกติ",
  watch: "เฝ้าระวัง",
  alarm: "เตือนภัย",
  offline: "ออฟไลน์",
};

export const LEVEL_RULE: Record<Level, string> = {
  normal: "PGA ต่ำกว่า 0.02 g",
  watch: "PGA 0.02–0.2 g",
  alarm: "PGA สูงกว่า 0.2 g",
  offline: "ไม่มีข้อมูล",
};

const LEVEL_RANK: Record<Level, number> = { offline: 0, normal: 1, watch: 2, alarm: 3 };

export interface Reading {
  instrument: Instrument;
  pga: number; // peak over the window, g
  quake: Quake | null; // event that produced the peak
  level: Level;
}

/** Peak reading per instrument over the last `windowMs` (default 24 h), or from one event when `only` is
 *  given: the map's badges then show what that event did at each dam (user, 15 Dec 2026). */
export function readings(windowMs = DAY, only: Quake | null = null): Reading[] {
  const recent = only ? [only] : QUAKES.filter((q) => q.time > DEMO_NOW - windowMs);
  return INSTRUMENTS.map((ins) => {
    if (ins.offline) return { instrument: ins, pga: 0, quake: null, level: "offline" as const };
    let best = 0;
    let bq: Quake | null = null;
    for (const q of recent) {
      const p = pgaFor(q, ins.lat, ins.lng, ins.amp);
      if (p > best) {
        best = p;
        bq = q;
      }
    }
    // background noise floor so quiet instruments still read something
    const floor = 0.0004 + ((ins.code.charCodeAt(ins.code.length - 1) % 7) * 0.00011);
    const pga = Math.max(best, floor);
    return { instrument: ins, pga, quake: bq, level: levelFor(pga) };
  });
}

// ICOLD criteria are for shaking at the dam foundation, not the crest that amplifies it (user, 14 Dec 2026).
// A dam is assessed on its base instrument (ฐานเขื่อน / ฐานยันเขื่อน); a dam without a live one is assessed
// on its other readings scaled back to the foundation. Network stations stand on ground and are read as is.
const BASE_AMP = 0.85;
export function isBaseInstrument(ins: Pick<Instrument, "position">) {
  return ins.position.startsWith("ฐาน");
}
/** The PGA a site is judged by, from its live instruments' readings; null when none is live. */
export function assessedPga<T>(items: T[], ins: (t: T) => Pick<Instrument, "position" | "amp" | "siteId">, pga: (t: T) => number) {
  if (!items.length) return null;
  const base = items.filter((t) => isBaseInstrument(ins(t)));
  if (base.length) {
    const item = base.reduce((b, t) => (pga(t) > pga(b) ? t : b));
    return { item, pga: pga(item) };
  }
  const dam = SITE_KIND.get(ins(items[0]).siteId) === "dam";
  const at = (t: T) => (dam ? (pga(t) * BASE_AMP) / ins(t).amp : pga(t));
  const item = items.reduce((b, t) => (at(t) > at(b) ? t : b));
  return { item, pga: at(item) };
}
let siteKindCache: Map<string, SiteKind> | null = null;
const SITE_KIND = {
  get: (id: string) => (siteKindCache ??= new Map(SITES.map((s) => [s.id, s.kind]))).get(id),
};

export function worstLevel(levels: Level[]): Level {
  return levels.reduce<Level>((w, l) => (LEVEL_RANK[l] > LEVEL_RANK[w] ? l : w), "offline");
}

/** Sites affected by a quake: inside the ICOLD radius or with a reading at watch level or above. */
export function impactOf(q: Quake) {
  const radius = icoldRadiusKm(q.mag);
  return SITES.map((s) => {
    const ins = INSTRUMENTS.filter((i) => i.siteId === s.id);
    const live = ins.filter((i) => !i.offline);
    const pga = assessedPga(live, (i) => i, (i) => pgaFor(q, i.lat, i.lng, i.amp))?.pga ?? 0;
    const dist = distanceKm(q.lat, q.lng, s.lat, s.lng);
    return { site: s, dist, pga, level: live.length ? levelFor(pga) : ("offline" as Level), inRadius: radius > 0 && dist <= radius };
  })
    .filter((x) => x.inRadius || x.level === "watch" || x.level === "alarm")
    .sort((a, b) => b.pga - a.pga);
}

// ---------- synthetic 3-axis record for an instrument and event ----------

export function waveform(ins: Instrument, q: Quake, seconds = 60, hz = 20) {
  const r = rng(hashStr(ins.id + q.id));
  const epi = distanceKm(q.lat, q.lng, ins.lat, ins.lng);
  const R = Math.sqrt(epi * epi + q.depthKm * q.depthKm);
  const tp = R / 6.2;
  const ts = R / 3.6;
  const start = Math.max(0, tp - 8);
  const peak = pgaFor(q, ins.lat, ins.lng, ins.amp);
  const n = seconds * hz;
  const axes = [
    { key: "Z", label: "แนวดิ่ง (Z)", scale: 0.62 },
    { key: "N", label: "เหนือ–ใต้ (N)", scale: 1 },
    { key: "E", label: "ตะวันออก–ตะวันตก (E)", scale: 0.88 },
  ];
  return {
    start,
    tp,
    ts,
    hz,
    peak,
    axes: axes.map((ax) => {
      const v = new Array<number>(n);
      const f1 = 2 + r() * 3;
      const f2 = 5 + r() * 4;
      for (let i = 0; i < n; i++) {
        const t = start + i / hz;
        let a = (r() - 0.5) * 0.04;
        if (t > tp) {
          const e = Math.exp(-(t - tp) / 6) * 0.25;
          a += e * Math.sin(2 * Math.PI * f2 * t + r());
        }
        if (t > ts) {
          const rise = Math.min(1, (t - ts) / 1.2);
          const e = rise * Math.exp(-(t - ts) / (4 + q.mag));
          a += e * (Math.sin(2 * Math.PI * f1 * t) + 0.5 * (r() - 0.5));
        }
        v[i] = a;
      }
      const m = Math.max(...v.map(Math.abs)) || 1;
      const p = peak * ax.scale;
      return { ...ax, values: v.map((x) => (x / m) * p), peak: p };
    }),
  };
}

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------- formatting ----------

const fmtDate = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" });
const fmtTime = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false });

export function thaiDate(t: number) {
  return fmtDate.format(t);
}
export function thaiTime(t: number) {
  return `${fmtTime.format(t)} น.`;
}
export function thaiDateTime(t: number) {
  return `${thaiDate(t)} · ${thaiTime(t)}`;
}
export function ago(t: number) {
  const m = Math.round((DEMO_NOW - t) / 60_000);
  if (m < 60) return `${m} นาทีที่แล้ว`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ชม. ที่แล้ว`;
  return `${Math.floor(h / 24)} วันที่แล้ว`;
}
export function fmtG(g: number) {
  if (g >= 0.1) return `${g.toFixed(2)} g`;
  if (g >= 0.01) return `${g.toFixed(3)} g`;
  return `${g.toFixed(4)} g`;
}

// ---------- colour scales shared by the map and the console ----------

/** Magnitude classes: one colour per ICOLD radius step (yellow → orange-red as the event grows). */
export const MAG_CLASSES = [
  { min: -Infinity, label: "< 4.0", colour: "#f2ec3a" },
  { min: 4, label: "4.0–4.9", colour: "#f0d200" },
  { min: 5, label: "5.0–5.9", colour: "#f2b400" },
  { min: 6, label: "6.0–6.9", colour: "#d99a26" },
  { min: 7, label: "7.0–7.9", colour: "#fb8a00" },
  { min: 8, label: "≥ 8.0", colour: "#ff5a00" },
] as const;
export const MAG_STROKE = "#2a1d08";
export function magClass(mag: number): number {
  let i = 0;
  while (i + 1 < MAG_CLASSES.length && mag >= MAG_CLASSES[i + 1].min) i++;
  return i;
}

/** Station status fills (badges, dots, swatches). Text uses the theme's contrast-safe tokens instead. */
export const LEVEL_FILL: Record<Level, string> = {
  normal: "#1b7a3a",
  watch: "#f5c400",
  alarm: "#d92d20",
  offline: "#737373",
};

/**
 * Shaking field: estimated PGA (g) on a log scale, [value, colour, alpha].
 * Nothing is painted below 0.0017 g (USGS ShakeMap "not felt"); weak shaking is a faint green that
 * fades in; yellow lands on the ICOLD watch line (0.02 g) and red on the alarm line (0.2 g), so the
 * field reads with the same thresholds as the stations.
 */
export const SHAKE_STOPS: [number, string, number][] = [
  [0.0017, "#6cc46a", 0],
  [0.006, "#6cc46a", 0.55],
  [0.02, "#f0d23a", 1],
  [0.07, "#f08a2c", 1],
  [0.2, "#d6302a", 1],
];
/** Legend domain (log scale) and its labelled ticks. */
export const SHAKE_DOMAIN: [number, number] = [0.0017, 0.3];
export const SHAKE_TICKS: [number, string, string][] = [
  [0.002, "0.002", "เริ่มรู้สึก"],
  [0.02, "0.02", "เฝ้าระวัง"],
  [0.2, "0.2", "เตือนภัย"],
];

/** A site's level from its instruments' readings, judged at the foundation (see assessedPga). */
export function siteLevelOf(rs: Reading[]): Level {
  const a = assessedPga(rs.filter((r) => r.level !== "offline"), (r) => r.instrument, (r) => r.pga);
  return a ? levelFor(a.pga) : "offline";
}
