// Simulated demo data on two real lists, and nothing else (user, 22 Dec 2026: "จะใช้เฉพาะที่มาจาก MIS กับเครื่องวัดที่
// มาจากโครงการ ACC 61เครื่องนะ นอกนั้นตัดทิ้งทั้งหมด"): dams from RID MIS, instruments from the ACC project. The EWIM set
// (77 instruments, Geo01–Geo16) is gone. Every reading, status and event below is generated for the demo,
// except the real events in REAL_QUAKES, whose shaking follows PGA measured at real stations.
import { asset } from "./base-path";

export type Level = "normal" | "watch" | "alarm" | "offline";
/** RID's own size class (project_size_name in MIS) */
export type DamSize = "ใหญ่" | "กลาง" | "เล็ก";

export interface Instrument {
  id: string; // ACC-xx, the source list's running number: never shown
  code: string; // the station code shown (STATION_CODES)
  position: string; // สันเขื่อน, ไหล่เขื่อน ...
  siteId: string;
  lat: number;
  lng: number;
  amp: number; // site amplification
  offline: boolean;
}

export interface Site {
  id: string;
  /** as shown: เขื่อน or อ่างเก็บน้ำ by its size, then the name (damName) */
  name: string;
  /** the name alone, as MIS has it */
  misName: string;
  province: string;
  office: string; // สำนักงานชลประทานที่
  lat: number;
  lng: number;
  size: DamSize;
  heightM?: number;
  /** normal storage, million m³ */
  capacity?: number;
  /** completed, Buddhist year */
  year?: number;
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

// ---------- sites (42 dams, 61 instruments) ----------
// Which dam has which instrument: kb "ACC: รายการเครื่องวัด 61 เครื่อง (งบกลาง 98 ล้าน)" (doc/acc-61-98-QYBIx6h6Df), whose
// coordinates are the dams', not the instruments'. Everything about the dam itself, its position included: kb
// "รายชื่อเขื่อนและอ่างเก็บน้ำทั้งหมด (RID MIS)" (doc/rid-mis-RJRrxL8fYH), matched by name and province; 41 agree with the ACC
// list to within 100 m, and ห้วยแก้ว, whose ACC coordinate points at a namesake in the northeast, takes MIS's.
// The ACC list has no instrument codes, so its running number is the id (ACC-01 … ACC-61). MIS gives no units:
// height reads as metres and capacity as million m³.

/** What a dam is called, by its MIS size: ใหญ่ is a เขื่อน, กลาง and เล็ก an อ่างเก็บน้ำ (user, 22 Dec 2026: "ถ้าเป็นขนาดใหญ่
 *  ให้เขียนว่าเป็นเขื่อนทั้งหมด"). Only what is shown; the MIS names below stay as they are. */
export const damWord = (size: DamSize) => (size === "ใหญ่" ? "เขื่อน" : "อ่างเก็บน้ำ");
/** the word and the name; a type word already leading the name gives way to it */
export const damName = (name: string, size: DamSize) => damWord(size) + name.replace(/^(เขื่อน|อ่างเก็บน้ำ|อ่าง)\s*(?=.)/, "");

type DamRow = [name: string, province: string, office: number, size: DamSize, lat: number, lng: number, heightM: number | null, capacity: number | null, year: number | null, instruments: [no: number, position: string][]];

const DAMS: DamRow[] = [
  ["แม่งัดสมบูรณ์ชล", "เชียงใหม่", 1, "ใหญ่", 19.16136, 99.03987, 59, 265, 2528, [[1, "ฐานยันเขื่อน"]]],
  ["ห้วยแก้ว", "เชียงใหม่", 1, "เล็ก", 18.806004, 98.951195, 15, 0.36, 2505, [[2, "สันเขื่อน"]]],
  ["แม่สรวย", "เชียงราย", 2, "กลาง", 19.681044, 99.53665, 59.5, 73, 2545, [[3, "สันเขื่อน"], [4, "ฐานยันเขื่อน"]]],
  ["แควน้อยบำรุงแดน", "พิษณุโลก", 3, "ใหญ่", 17.184067, 100.41524, 75, 939, 2551, [[5, "ฐานแควน้อย"], [6, "ฐานสันตะเคียน"]]],
  ["คลองตรอน", "อุตรดิตถ์", 3, "กลาง", 17.593924, 100.547226, 48, 59, 2541, [[7, "ฐานเขื่อน"]]],
  ["แม่สอง", "แพร่", 4, "กลาง", 18.496582, 100.23092, 48, 65.8, 2547, [[8, "สันเขื่อน"], [9, "ฐานเขื่อน"]]],
  ["แม่มอก", "ลำปาง", 4, "ใหญ่", 17.31589, 99.42447, 25.1, 110, 2543, [[10, "สันเขื่อน"], [11, "ฐานเขื่อน"]]],
  ["แม่กองค่าย", "สุโขทัย", 4, "กลาง", 17.167828, 99.36748, 17.5, 13, 2554, [[12, "สันเขื่อน"], [13, "ฐานเขื่อน"]]],
  ["คลองน้ำไหล", "กำแพงเพชร", 4, "กลาง", 16.215923, 99.277725, 31.65, 38.5, 2550, [[14, "สันเขื่อน"], [15, "ฐานเขื่อน"]]],
  ["แม่ถาง", "แพร่", 4, "กลาง", 18.221104, 100.31933, 43, 30.62, 2538, [[16, "สันเขื่อน"], [17, "ฐานเขื่อน"]]],
  ["ห้วยแม่สอด", "ตาก", 4, "กลาง", 16.7083, 98.61603, 22.5, 5.5, 2519, [[18, "สันเขื่อน"], [19, "ฐานเขื่อน"]]],
  ["ห้วยท่าแพ", "สุโขทัย", 4, "กลาง", 17.482445, 99.627396, 28, 58, 2536, [[20, "สันเขื่อน"], [21, "ฐานเขื่อน"]]],
  ["ห้วยลึก", "ตาก", 4, "กลาง", 16.758408, 98.60319, 26, 5.8, 2530, [[22, "สันเขื่อน"], [23, "ฐานเขื่อน"]]],
  ["ห้วยหลวง", "อุดรธานี", 5, "ใหญ่", 17.374899, 102.59865, 13.5, 135.57, 2527, [[24, "สันเขื่อน"], [25, "ฐานเขื่อน"]]],
  ["น้ำอูน", "สกลนคร", 5, "ใหญ่", 17.30628, 103.752365, 29.5, 520, 2516, [[26, "สันเขื่อน"], [27, "ฐานเขื่อน"]]],
  ["ลำปาว", "กาฬสินธุ์", 6, "ใหญ่", 16.602844, 103.439926, 33, 1980, 2511, [[28, "สันเขื่อน"]]],
  ["ลำคันฉู", "ชัยภูมิ", 6, "กลาง", 15.493549, 101.54517, 26, 42.6, 2541, [[29, "สันเขื่อน"], [30, "ฐานเขื่อน"]]],
  ["ห้วยวังนอง", "ร้อยเอ็ด", 6, "กลาง", 16.432358, 104.23633, 18.2, 11.49, 2530, [[31, "สันเขื่อน"]]],
  ["ห้วยเดือนห้า", "อุบลราชธานี", 7, "กลาง", 14.644604, 105.43791, 24.2, 12, 2546, [[32, "สันเขื่อน"], [33, "ฐานเขื่อน"]]],
  ["ลำนางรอง", "บุรีรัมย์", 8, "ใหญ่", 14.301825, 102.7695, 23, 121.41, 2525, [[34, "สันเขื่อน"], [35, "ฐานเขื่อน"]]],
  ["มูลบน", "นครราชสีมา", 8, "ใหญ่", 14.481906, 102.15076, 32.7, 141, 2530, [[36, "สันเขื่อน"]]],
  ["ลำพระเพลิง", "นครราชสีมา", 8, "ใหญ่", 14.594679, 101.84053, 49, 155, 2510, [[37, "สันเขื่อน"]]],
  ["ขุนด่านปราการชล", "นครนายก", 9, "ใหญ่", 14.311818, 101.32108, 93, 224, 2547, [[38, "สันเขื่อน ช่องปิดเขาต่ำ"], [39, "ฐานเขื่อน ช่องปิดเขาต่ำ"]]],
  ["ประแสร์", "ระยอง", 9, "ใหญ่", 12.979682, 101.56837, 24, 295, 2548, [[40, "สันเขื่อน"], [41, "ฐานเขื่อน"]]],
  ["นฤบดินทรจินดา", "ปราจีนบุรี", 9, "ใหญ่", 14.078655, 102.02745, 32.75, 295, 2560, [[42, "สันเขื่อน"], [43, "ฐานเขื่อน"]]],
  ["บางพระ", "ชลบุรี", 9, "ใหญ่", 13.211143, 100.96202, 24, 117, 2518, [[44, "สันเขื่อน"]]],
  ["ป่าสักชลสิทธิ์", "ลพบุรี", 10, "ใหญ่", 14.856661, 101.07687, 36.5, 785, 2542, [[45, "สันเขื่อน"]]],
  ["กระเสียว", "สุพรรณบุรี", 12, "ใหญ่", 14.837243, 99.66455, 32.5, 299, 2524, [[46, "ฐานเขื่อน"]]],
  ["ทับเสลา", "อุทัยธานี", 12, "ใหญ่", 15.543823, 99.44775, 26.8, 160, 2531, [[47, "ฐานเขื่อน"]]],
  ["ห้วยสำนักไม้เต็ง", "ราชบุรี", 13, "กลาง", 13.502623, 99.610634, 16.3, 45.48, 2544, [[48, "สันเขื่อน"], [49, "ฐานเขื่อน"]]],
  ["ห้วยลำทราย", "กาญจนบุรี", 13, "กลาง", 13.876839, 99.17955, null, null, null, [[50, "ฐานเขื่อน"]]],
  ["ห้วยผาก", "เพชรบุรี", 14, "กลาง", 12.773913, 99.67203, 24.5, 27.5, 2552, [[51, "สันเขื่อน"]]],
  ["แม่ประจันต์", "เพชรบุรี", 14, "กลาง", 13.191821, 99.66877, 21.6, 42.2, 2548, [[52, "สันเขื่อน"]]],
  ["คลองจะกระ", "ประจวบคีรีขันธ์", 14, "กลาง", 11.541704, 99.49391, 26, 10.4, 2541, [[53, "สันเขื่อน"]]],
  ["ห้วยอ่างหิน", "ประจวบคีรีขันธ์", 14, "กลาง", 11.964933, 99.69911, 13, 2.8, 2531, [[54, "สันเขื่อน"]]],
  ["บ้านกระหร่างสาม", "เพชรบุรี", 14, "กลาง", 12.599614, 99.557686, 32, 6, 2531, [[55, "สันเขื่อน"]]],
  ["ห้วยวังเต็น", "ประจวบคีรีขันธ์", 14, "กลาง", 12.14691, 99.73444, 27.8, 11.4, 2548, [[56, "สันเขื่อน"]]],
  ["ห้วยน้ำใส", "นครศรีธรรมราช", 15, "กลาง", 7.889569, 99.809044, 40, 80, 2539, [[57, "สันเขื่อน"]]],
  ["คลองแห้ง", "กระบี่", 15, "กลาง", 8.236321, 98.98139, 30, 12.5, 2559, [[58, "สันเขื่อน"]]],
  ["ป่าพะยอม", "พัทลุง", 16, "กลาง", 7.759662, 99.82311, 30, 20.5, 2535, [[59, "สันเขื่อน"]]],
  ["คลองท่างิ้ว", "ตรัง", 16, "กลาง", 7.838256, 99.6929, 40, 18.5, 2543, [[60, "สันเขื่อน"]]],
  ["คลองสะเดา", "สงขลา", 16, "กลาง", 6.583822, 100.496315, 34.5, 56.74, 2541, [[61, "สันเขื่อน"]]],
];

/** simulated: the ACC instruments are not installed yet, so which ones are down is made up for the demo */
const OFFLINE = new Set([12, 25, 31, 39, 47, 53, 60]);

function ampFor(position: string): number {
  if (position.startsWith("สันเขื่อน")) return 1.3;
  if (position.startsWith("ไหล่")) return 1.1;
  if (position.startsWith("ฐาน")) return 0.85;
  return 1;
}

/** Simulated station codes, by the ACC list's running number, in the form the user gave (22 Dec 2026: "GS.KLTD") until
 *  RID issues the real ones; none is a code the EWIM register uses (kb "EWIM: เครื่องวัดในภาคสนาม", doc/ewim-uVWtxQTa06).
 *  GS. + the dam's short form, EWIM's own where it has one and the code stays free, + the place: D on the crest
 *  (สันเขื่อน), T at the base (ฐานเขื่อน), A on the abutment (ฐานยันเขื่อน). This is what every screen shows; ACC-xx
 *  stays the instrument's id (user, 22 Dec 2026). */
const STATION_CODES: Record<string, string> = {
  "ACC-01": "GS.MNGA", "ACC-02": "GS.HKWD", "ACC-03": "GS.MSUD", "ACC-04": "GS.MSUA", "ACC-05": "GS.KNT",
  "ACC-06": "GS.STKT", "ACC-07": "GS.KLTT", "ACC-08": "GS.MSGD", "ACC-09": "GS.MSGT", "ACC-10": "GS.MMKD",
  "ACC-11": "GS.MMKT", "ACC-12": "GS.MGKD", "ACC-13": "GS.MGKT", "ACC-14": "GS.KNLD", "ACC-15": "GS.KNLT",
  "ACC-16": "GS.MTHD", "ACC-17": "GS.MTHT", "ACC-18": "GS.HMSD", "ACC-19": "GS.HMST", "ACC-20": "GS.HTPD",
  "ACC-21": "GS.HTPT", "ACC-22": "GS.HLKD", "ACC-23": "GS.HLKT", "ACC-24": "GS.HLGD", "ACC-25": "GS.HLGT",
  "ACC-26": "GS.NUND", "ACC-27": "GS.NUNT", "ACC-28": "GS.LPOD", "ACC-29": "GS.LKCD", "ACC-30": "GS.LKCT",
  "ACC-31": "GS.HWND", "ACC-32": "GS.HDHD", "ACC-33": "GS.HDHT", "ACC-34": "GS.LNRD", "ACC-35": "GS.LNRT",
  "ACC-36": "GS.MBND", "ACC-37": "GS.LPPD", "ACC-38": "GS.KDPD", "ACC-39": "GS.KDPT", "ACC-40": "GS.PSRD",
  "ACC-41": "GS.PSRT", "ACC-42": "GS.NBDD", "ACC-43": "GS.NBDT", "ACC-44": "GS.BPRD", "ACC-45": "GS.PSKD",
  "ACC-46": "GS.KAST", "ACC-47": "GS.TSLT", "ACC-48": "GS.SMTD", "ACC-49": "GS.SMTT", "ACC-50": "GS.LSAT",
  "ACC-51": "GS.HPKD", "ACC-52": "GS.MPCD", "ACC-53": "GS.KJKD", "ACC-54": "GS.HAHD", "ACC-55": "GS.BKSD",
  "ACC-56": "GS.HWTD", "ACC-57": "GS.NSID", "ACC-58": "GS.KHGD", "ACC-59": "GS.PPYD", "ACC-60": "GS.KTND",
  "ACC-61": "GS.KSDD",
};

export const SITES: Site[] = [];
export const INSTRUMENTS: Instrument[] = [];

for (const [name, province, office, size, lat, lng, heightM, capacity, year, ins] of DAMS) {
  const acc = (no: number) => `ACC-${String(no).padStart(2, "0")}`;
  const id = acc(ins[0][0]).toLowerCase();
  SITES.push({ id, name: damName(name, size), misName: name, province, office: `สชป.${office}`, lat, lng, size, heightM: heightM ?? undefined, capacity: capacity ?? undefined, year: year ?? undefined });
  ins.forEach(([no, position], i) => {
    // the list has no position per instrument: those of one dam are spread a few hundred metres apart
    const dLat = (i - (ins.length - 1) / 2) * 0.0035;
    INSTRUMENTS.push({ id: acc(no), code: STATION_CODES[acc(no)], position, siteId: id, lat: lat + dLat, lng: lng + i * 0.002, amp: ampFor(position), offline: OFFLINE.has(no) });
  });
}

export const SITE_BY_ID = new Map(SITES.map((s) => [s.id, s]));
export const DAM_COUNT = SITES.length;
/** of them, how many are called เขื่อน and how many อ่างเก็บน้ำ (damWord) */
export const LARGE_COUNT = SITES.filter((s) => s.size === "ใหญ่").length;
export const RESERVOIR_COUNT = DAM_COUNT - LARGE_COUNT;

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
  // written to be the mockup's one alarm (user, 17 Dec 2026): a shallow M5.5 on the พะเยา fault beside
  // อ่างเก็บน้ำแม่ต๋ำ, whose EWIM instrument read over 0.2 g. The ACC set has none there: since 22 Dec
  // 2026 the alarm is q-sukhothai's, and this one shows what the heatmap's reading choice does (user, 22 Dec 2026:
  // "ถ้าเป็นฐานเขื่อนมันจะเขียว แต่ถ้าสันเขื่อนมันจะเหลือง"): M5.7 (was 5.5), moved 10 km north-west in the same district, so แม่สอง
  // and แม่สรวย read under 0.015 g at the base (green) and just over 0.02 g at their highest instrument (yellow)
  { id: "q-maetam", place: "อ.เมืองพะเยา จ.พะเยา", lat: 19.09, lng: 99.89, depthKm: 3, mag: 5.7, daysAgo: 0.21, source: "TMD" },
  // one event that shows the whole heatmap scale at once (user, 22 Dec 2026: "เพิ่มเหตุการณ์ mock up ที่มันเห็น heat map
  // ชัดเจนที", "เอาไปอยู่จุดที่มันมีเครื่องวัดเยอะๆเลย"): among the สุโขทัย–ลำปาง–ตาก dams, 6 measured ones within 100 km and
  // 3 within 50. แม่กองค่าย reads 0.30 g, the mockup's one alarm; แม่มอก 0.11 g and four more are on watch. Placed for the
  // instruments, not a fault: the nearest mapped trace is some 45 km off
  { id: "q-sukhothai", place: "อ.บ้านด่านลานหอย จ.สุโขทัย", lat: 17.09, lng: 99.41, depthKm: 8, mag: 6.7, daysAgo: 1.3, source: "TMD" },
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
  // its four largest events older than 7 days do. 30 days then lists 15 (14 is what 7 days used to) and 7 days only
  // the 6 cases in and next to Thailand.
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

const KEEP_OLD_MODEL = new Set(["q-shan"]);

/** Simple attenuation relation for the demo: PGA in g. */
export function pgaFor(q: Quake, lat: number, lng: number, amp = 1): number {
  // the demo's opening event keeps the shaking it was built with (user, 21 Dec 2026: "อาจจำลองไว้เหมือนเดิม"):
  // with the ACC set one dam is on watch (แม่สรวย, 0.023 g); every other simulated event follows the referenced model
  if (KEEP_OLD_MODEL.has(q.id)) return Math.pow(10, modelLogPga(q, lat, lng)) * amp;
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
 *  "ปรับให้สมจริงขึ้นหน่อย", then "ลองหา reference แล้วก็ปรับให้มันสมจริงดู"). BSSA14 as published, global
 *  anelastic term; the real 2025 records stay with their own event and calibrate nothing here ("เอาใช้ค่าจริง
 *  แค่ 7.7 พอ"). Rjb is the epicentral distance less a quarter of the surface rupture length of Wells and
 *  Coppersmith 1994 (log10 L = 0.69 M - 3.22): a great event breaks a fault hundreds of km long, pointing no way
 *  in particular. With the dams' noise floor (0.4 to 1.9 mg, near where dam accelerographs trigger) and S/N 3,
 *  an M4 is recorded out to some 30 km, an M5 to about 130 km. BSSA14 is fitted to 400 km; past that it is
 *  extrapolated. The real 2025 event keeps the old model, which its residuals were taken against. */
const BSSA14_PGA = {
  e0: 0.4473, e4: 1.431, e5: 0.05053, e6: -0.1662, Mh: 5.5,
  c1: -1.134, c2: 0.1917, c3: -0.008088, Mref: 4.5, Rref: 1, h: 4.5,
};
function simLogPga(q: Quake, lat: number, lng: number) {
  const k = BSSA14_PGA;
  const quarter = Math.pow(10, 0.69 * q.mag - 3.22) / 4;
  const rjb = Math.max(0, distanceKm(q.lat, q.lng, lat, lng) - quarter);
  const R = Math.sqrt(rjb * rjb + k.h * k.h);
  const dm = q.mag - k.Mh;
  const fe = k.e0 + (dm <= 0 ? k.e4 * dm + k.e5 * dm * dm : k.e6 * dm);
  const fp = (k.c1 + k.c2 * (q.mag - k.Mref)) * Math.log(R / k.Rref) + k.c3 * (R - k.Rref);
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
    const floor = 0.0004 + ((ins.id.charCodeAt(ins.id.length - 1) % 7) * 0.00011);
    const pga = Math.max(best, floor);
    return { instrument: ins, pga, quake: bq, level: levelFor(pga) };
  });
}

// ICOLD criteria are for shaking at the dam foundation, not the crest that amplifies it (user, 14 Dec 2026).
// A dam is assessed on its base instrument (ฐานเขื่อน / ฐานยันเขื่อน); a dam without a live one is assessed
// on its other readings scaled back to the foundation.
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
  const at = (t: T) => (pga(t) * BASE_AMP) / ins(t).amp;
  const item = items.reduce((b, t) => (at(t) > at(b) ? t : b));
  return { item, pga: at(item) };
}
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
 * Shaking surface: PGA (g) on a log scale, [value, colour]. Low to high it runs blue, light blue, green, yellow,
 * orange, red, the order USGS ShakeMap reads in (user, 22 Dec 2026: "ให้เขียวไปถึงฟ้าเลย"); the values are our own.
 * Yellow lands on the ICOLD watch line (0.02 g) and red on the alarm line (0.2 g), as on the pins. From 0.0017 g
 * ("not felt") down it stays blue.
 */
export const SHAKE_STOPS: [number, string][] = [
  [0.0017, "#5f8ff0"],
  [0.0035, "#3db8e8"],
  [0.008, "#4fc274"],
  [0.02, "#f0d23a"],
  [0.07, "#f08a2c"],
  [0.2, "#d6302a"],
];
/** Legend domain (log scale) and its labelled ticks. */
export const SHAKE_DOMAIN: [number, number] = [0.0017, 0.3];
export const SHAKE_TICKS: [number, string, string][] = [
  [0.002, "0.002", "เริ่มรู้สึก"],
  [0.02, "0.02", "เฝ้าระวัง"],
  [0.2, "0.2", "เตือนภัย"],
];

/** Which reading of each dam the heatmap takes (user, 22 Dec 2026: "ถ้ากดเปิดให้มีตัวเลือกเพิ่มว่าจะให้ใช้ค่าจากฐานเขื่อน
 *  หรือว่าจุดที่มีค่า PGA สูงสุด"): its base instrument, or whichever live instrument on it read highest. */
export type HeatFrom = "base" | "max";
/** Each dam's measured PGA for the heatmap. At the base, a dam without a live base instrument gives its highest
 *  reading instead (user, same day: "ถ้าเขื่อนนั้นๆไม่มีฐานเขื่อน ให้ใช้เป็น PGA ที่สูงสุดแทน"). */
export function heatDams(rs: Reading[], from: HeatFrom): { siteId: string; pga: number }[] {
  const by = new Map<string, number>();
  for (const r of rs) {
    if (r.level === "offline" || (from === "base" && LIVE_BASE.has(r.instrument.siteId) && !isBaseInstrument(r.instrument))) continue;
    by.set(r.instrument.siteId, Math.max(by.get(r.instrument.siteId) ?? 0, r.pga));
  }
  return [...by].map(([siteId, pga]) => ({ siteId, pga }));
}
const LIVE_BASE = new Set(INSTRUMENTS.filter((i) => !i.offline && isBaseInstrument(i)).map((i) => i.siteId));
/** how many dams the heatmap draws from, and how many of them have a live base instrument */
export const HEAT_DAMS = { all: new Set(INSTRUMENTS.filter((i) => !i.offline).map((i) => i.siteId)).size, base: LIVE_BASE.size };

/** A site's level from its instruments' readings, judged at the foundation (see assessedPga). */
export function siteLevelOf(rs: Reading[]): Level {
  const a = assessedPga(rs.filter((r) => r.level !== "offline"), (r) => r.instrument, (r) => r.pga);
  return a ? levelFor(a.pga) : "offline";
}
