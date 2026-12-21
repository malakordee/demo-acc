// Simulated per-event records for the event detail panel: three-axis acceleration at every
// instrument, the strong-motion parameters read from them (PGA, PGV, D5-95, Sa) and the event's
// provenance. Everything here is generated for the demo; nothing is a real recording.

import {
  INSTRUMENTS,
  SITE_BY_ID,
  distanceKm,
  pgaFor,
  type Instrument,
  type Quake,
  type Site,
} from "./ewim-data";

export type Axis = "Z" | "N" | "E";
export const AXES: Axis[] = ["Z", "N", "E"];
export type PgaDef = "max" | "rotd50";

export interface StationRecord {
  ins: Instrument;
  site: Site;
  distKm: number;
  deg: number;
  /** predicted P and S arrivals, seconds after origin */
  tp: number;
  ts: number;
  hz: number;
  /** time of the first sample, seconds after origin */
  t0: number;
  axes: Record<Axis, Float32Array> | null; // null = offline
  peak: Record<Axis, number>;
  /** larger horizontal (N or E) and an RotD50 estimate, g */
  pgaMax: number;
  pgaRot: number;
  pgaAxis: Axis;
  tPga: number;
  noise: number;
  snr: number;
  weak: boolean;
  /** D5-95 on the PGA axis, seconds after origin (the table and CSV) */
  d5: number;
  d95: number;
  /** D5-95 per axis, so the band drawn under a trace belongs to that trace */
  dur: Record<Axis, [number, number]>;
  pgvCms: number;
  /** corner period of the simulated spectrum (s) and a per-station wiggle phase */
  tc: number;
  phase: number;
  /** a telemetry gap in this record, seconds after origin (the samples there are flat) */
  gap?: [number, number];
}

/**
 * What makes each event its own (user, 17 Dec 2026: "mockup ข้อมูลทำให้สมจริง เเตกต่างกันไปในแต่ละ
 * เหตุการณ์"), drawn from the event id so it never changes between visits: the fault's strike and
 * mechanism (they set the radiation pattern, so which stations and which horizontal axis shake hardest),
 * the stress drop (frequency content and how impulsive the record is), whether it struck by day (more
 * cultural noise at the dams) and, from M5.5, an aftershock inside the record.
 */
export interface EventSource {
  strike: number; // degrees from north
  mech: "strike-slip" | "thrust" | "normal";
  stressDrop: number; // relative, 0.6–1.7
  day: boolean;
  aftershock: { t: number; mag: number } | null;
}
export const MECH_TEXT: Record<EventSource["mech"], string> = {
  "strike-slip": "รอยเลื่อนตามแนวระดับ",
  thrust: "รอยเลื่อนย้อน",
  normal: "รอยเลื่อนปกติ",
};
export function eventSource(q: Quake): EventSource {
  const r = rng(hash(`src|${q.id}`));
  const m = r();
  // the region's faults are mostly strike-slip (Mae Chan, Phayao, Sagaing); the Andaman–Sumatra arc thrusts
  const mech: EventSource["mech"] = q.lng < 97 || q.lat < 9 ? (m < 0.75 ? "thrust" : "strike-slip") : m < 0.72 ? "strike-slip" : m < 0.88 ? "normal" : "thrust";
  const hour = (new Date(q.time).getUTCHours() + 7) % 24;
  const asR = r();
  const made: EventSource = {
    strike: Math.round(r() * 180),
    mech,
    stressDrop: 0.6 + r() * 1.1,
    day: hour >= 7 && hour < 19,
    aftershock: q.mag >= 5.5 ? { t: 38 + asR * 55, mag: q.mag - 1.1 - r() * 0.9 } : null,
  };
  // a real event keeps its real source: the 2025 M7.7 broke the Sagaing fault, right-lateral strike-slip
  // running north–south, and its first large aftershock (M6.7) came 11 minutes later, past every record's end
  if (q.observed) return { ...made, strike: 0, mech: "strike-slip", aftershock: null };
  return made;
}

// 20 Hz near the event; stations past 250 km get 10 Hz (their shaking is low-frequency, and it halves the work)
const HZ = 20;
const PRE = 20; // seconds of noise before the origin

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Instrument noise floor in g (same rule as the 24 h readings). */
export function noiseFloor(ins: Instrument) {
  return 0.0004 + (ins.code.charCodeAt(ins.code.length - 1) % 7) * 0.00011;
}

function record(ins: Instrument, q: Quake): StationRecord {
  const site = SITE_BY_ID.get(ins.siteId)!;
  const r = rng(hash(`${ins.id}|${q.id}`));
  const src = eventSource(q);
  const distKm = distanceKm(q.lat, q.lng, ins.lat, ins.lng);
  const R = Math.hypot(distKm, q.depthKm);
  const tp = R / 6.9 + 0.6;
  const ts = R / 3.95 + 0.9;
  // daytime traffic and machinery at the dams lift the floor, most on the crest
  const noise = noiseFloor(ins) * (src.day ? (ins.amp > 1.2 ? 1.7 : 1.35) : 1);
  const sig = pgaFor(q, ins.lat, ins.lng, ins.amp);
  const tc = 0.22 + 0.07 * Math.max(0, q.mag - 4) + distKm / 2400 + (ins.amp - 1) * 0.25;
  const phase = r() * Math.PI * 2;
  const base = {
    ins,
    site,
    distKm,
    deg: distKm / 111.19,
    tp,
    ts,
    hz: distKm > 250 ? HZ / 2 : HZ,
    t0: -PRE,
    noise,
    tc,
    phase,
  };
  if (ins.offline)
    return {
      ...base,
      axes: null,
      peak: { Z: 0, N: 0, E: 0 },
      pgaMax: 0,
      pgaRot: 0,
      pgaAxis: "N",
      tPga: 0,
      snr: 0,
      weak: true,
      d5: 0,
      d95: 0,
      dur: { Z: [0, 0], N: [0, 0], E: [0, 0] },
      pgvCms: 0,
    };

  const far = distKm > 300;
  const end = ts + 70 + q.mag * 12 + (far ? distKm / 12 : 0);
  const n = Math.round((end + PRE) * base.hz);
  const nyq = base.hz * 0.4;
  // a higher stress drop gives a richer, sharper record; a bigger event a longer one
  const fS = Math.min(nyq, ((far ? 0.9 : 2.2) + r() * 1.6) * (0.75 + src.stressDrop * 0.35));
  const fP = Math.min(nyq, fS * 2.1);
  const sDecay = (3 + q.mag * 1.4 + distKm / 40) * (1.25 - src.stressDrop * 0.25);
  const pDecay = 2 + q.mag + distKm / 90;

  // Ground motion is built in the ray frame, then turned onto the sensor's N and E:
  //   Z (vertical): the P wave leads, SV and Rayleigh waves follow
  //   R (radial, along the path from the epicentre): P, SV and Rayleigh
  //   T (transverse, across the path): SH and Love waves only, which carry the strongest horizontal shaking
  // So Z shows a clear P and a softer S, and N and E differ by the station's direction from the epicentre.
  const az = Math.atan2(
    (ins.lng - q.lng) * Math.cos((q.lat * Math.PI) / 180),
    ins.lat - q.lat,
  ); // azimuth epicentre to station, from north
  const tL = R / 3.45 + 1; // Love wave onset
  const tR = R / 3.05 + 1.5; // Rayleigh wave onset
  // surface waves grow with distance and magnitude; near the event the body waves dominate
  // deep events make weak surface waves
  const surf =
    Math.min(1.3, Math.max(0, (distKm - 120) / 380)) * Math.min(1, Math.max(0.2, (q.mag - 5) / 2.5)) * (q.depthKm > 30 ? 0.45 : 1);
  // the fault's radiation pattern: SH peaks across the strike for a strike-slip event and dips along it;
  // a thrust or a normal fault sends more energy up the vertical (P and SV)
  const azDeg = (az: number) => ((az * 180) / Math.PI + 360) % 360;
  const azS = azDeg(
    Math.atan2((ins.lng - q.lng) * Math.cos((q.lat * Math.PI) / 180), ins.lat - q.lat),
  );
  const lobe = Math.abs(Math.sin((2 * (azS - src.strike) * Math.PI) / 180));
  const dipSlip = src.mech !== "strike-slip";
  const pZ = (0.5 + r() * 0.2) * (dipSlip ? 1.35 : 1); // P on the vertical, against S on the horizontals
  const pR = 0.4 + r() * 0.15;
  const svZ = (0.25 + r() * 0.1) * (dipSlip ? 1.5 : 1);
  const svR = 0.7 + r() * 0.2;
  const sh = 0.85 + r() * 0.3;
  const rad = dipSlip ? 0.6 + 0.35 * lobe + r() * 0.15 : 0.35 + 0.95 * lobe + r() * 0.15; // SH radiation against SV for this path
  const phP = r() * 6.28, phSV = r() * 6.28, phSH = r() * 6.28, phL = r() * 6.28, phRy = r() * 6.28;
  const fP2 = fP * (1.3 + r() * 0.4);
  const fS2 = fS * (1.5 + r() * 0.4);
  const Z = new Float32Array(n);
  const Rd = new Float32Array(n);
  const Tr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = -PRE + i / base.hz;
    let z = 0, rr = 0, tt = 0;
    if (t > tp) {
      const dt = t - tp;
      const e = Math.min(1, dt / 0.35) * Math.exp(-dt / pDecay);
      const w = Math.sin(6.283 * fP * t + phP) + 0.5 * Math.sin(6.283 * fP2 * t + phSV) + 0.9 * (r() - 0.5);
      z += pZ * e * w;
      rr += pR * e * w;
      tt += 0.22 * e * (r() - 0.5); // P coda scattered onto the transverse (weaker than on R, never absent)
    }
    if (t > ts) {
      const dt = t - ts;
      const e = Math.min(1, dt / 1.4) * Math.exp(-dt / sDecay);
      const sv = Math.sin(6.283 * fS * t + phSV) + 0.55 * Math.sin(6.283 * fS2 * t + phP) + 0.8 * (r() - 0.5);
      const shw = Math.sin(6.283 * fS * 0.92 * t + phSH) + 0.6 * Math.sin(6.283 * fS2 * 1.08 * t + phL) + 0.8 * (r() - 0.5);
      z += svZ * e * sv;
      rr += svR * e * sv;
      tt += sh * rad * e * shw;
    }
    if (surf > 0 && t > tL) {
      // Love: dispersed, long periods first, the period shortening with time
      const dt = t - tL;
      const f = 0.12 + Math.min(0.5, dt / 140);
      const e = Math.min(1, dt / 6) * Math.exp(-dt / (sDecay * 1.6));
      tt += surf * 0.9 * e * Math.sin(6.283 * f * dt + phL);
    }
    if (surf > 0 && t > tR) {
      // Rayleigh: elliptical, vertical leads radial by a quarter cycle
      const dt = t - tR;
      const f = 0.1 + Math.min(0.45, dt / 150);
      const e = Math.min(1, dt / 7) * Math.exp(-dt / (sDecay * 1.8));
      z += surf * 0.85 * e * Math.cos(6.283 * f * dt + phRy);
      rr += surf * 0.6 * e * Math.sin(6.283 * f * dt + phRy);
    }
    // the aftershock, a smaller copy of the body waves from the same place, arriving later
    if (src.aftershock) {
      const a = src.aftershock;
      // amplitude falls about 0.6 decades per magnitude unit at these distances, so it shows in the record
      const f = Math.pow(10, (a.mag - q.mag) * 0.6);
      const ta = a.t + tp;
      const tb = a.t + ts;
      if (t > ta) {
        const dt = t - ta;
        const e = Math.min(1, dt / 0.3) * Math.exp(-dt / (pDecay * 0.6));
        const w = Math.sin(6.283 * fP * 1.2 * t + phSV) + 0.9 * (r() - 0.5);
        z += f * pZ * e * w;
        rr += f * pR * e * w;
      }
      if (t > tb) {
        const dt = t - tb;
        const e = Math.min(1, dt / 1) * Math.exp(-dt / (sDecay * 0.55));
        const w = Math.sin(6.283 * fS * 1.15 * t + phSH) + 0.8 * (r() - 0.5);
        z += f * svZ * e * w;
        rr += f * svR * e * w;
        tt += f * sh * rad * e * w;
      }
    }
    Z[i] = z;
    Rd[i] = rr;
    Tr[i] = tt;
  }
  // radial and transverse onto north and east
  const ca = Math.cos(az), sa = Math.sin(az);
  const raw: Record<Axis, Float32Array> = { Z, N: new Float32Array(n), E: new Float32Array(n) };
  let hMax = 0;
  for (let i = 0; i < n; i++) {
    const nn = Rd[i] * ca - Tr[i] * sa;
    const ee = Rd[i] * sa + Tr[i] * ca;
    raw.N[i] = nn;
    raw.E[i] = ee;
    hMax = Math.max(hMax, Math.abs(nn), Math.abs(ee));
  }
  // one scale for all three axes, so the vertical keeps its true size against the horizontals
  const k = (sig * (0.9 + r() * 0.2)) / (hMax || 1);
  // horizontals are noisier than the vertical (tilt), and every axis carries a slow microseism
  const nAx: Record<Axis, number> = { Z: 0.7, N: 1, E: 1.05 };
  const fM = 0.16 + r() * 0.08;
  const axes = {} as Record<Axis, Float32Array>;
  const peak = {} as Record<Axis, number>;
  for (const ax of AXES) {
    const v = raw[ax];
    const phM = r() * 6.28;
    const nz = noise * nAx[ax];
    let pk = 0;
    for (let i = 0; i < n; i++) {
      const t = i / base.hz;
      v[i] = v[i] * k + (r() - 0.5) * 2 * nz * 0.55 + nz * 0.35 * Math.sin(6.283 * fM * t + phM);
      // read back the stored float32 so the peak search below finds the same value
      if (Math.abs(v[i]) > pk) pk = Math.abs(v[i]);
    }
    axes[ax] = v;
    peak[ax] = pk;
  }
  // the larger horizontal peak is the PGA the map shows for this instrument, to the digit (user, 21 Dec 2026:
  // "ข้อมูลม็อกอัพของสเปกตรัมกับแท็บอื่น ๆ ให้ตรงกับแผนที่"): a clear record is rescaled so noise and the random
  // spread of the synthesis no longer move it off the map's value; a weak one stays as its noise made it
  if (sig >= 3 * noise) {
    const f = sig / Math.max(peak.N, peak.E);
    for (const ax of AXES) {
      const v = axes[ax];
      for (let i = 0; i < n; i++) v[i] *= f;
      let pk = 0;
      for (let i = 0; i < n; i++) if (Math.abs(v[i]) > pk) pk = Math.abs(v[i]);
      peak[ax] = pk;
    }
  }
  // a telemetry gap on about one record in twelve, a few seconds after S: the logger held its last value
  let gap: [number, number] | undefined;
  if (r() < 0.085) {
    const g0 = ts + 4 + r() * 40;
    const g1 = g0 + 2 + r() * 7;
    const i0 = Math.round((g0 + PRE) * base.hz);
    const i1 = Math.min(n, Math.round((g1 + PRE) * base.hz));
    if (i0 < n) {
      gap = [g0, Math.min(g1, end)];
      for (const ax of AXES) {
        const v = axes[ax];
        const hold = v[i0 - 1] ?? 0;
        for (let i = i0; i < i1; i++) v[i] = hold;
      }
    }
  }
  const pgaAxis: Axis = peak.N >= peak.E ? "N" : "E";
  const pgaMax = peak[pgaAxis];
  const pgaRot = Math.sqrt(peak.N * peak.E) * 0.97;
  // time of the peak on the axis that carries the PGA
  const a = axes[pgaAxis];
  let iPk = 0;
  for (let i = 0; i < n; i++) if (Math.abs(a[i]) === pgaMax) iPk = i;
  // D5-95 from the Arias intensity, as a processing chain does it (user, 18 Dec 2026, checked against
  // poc-fdsn: the band should cover S and reach back almost to P). The pre-event noise power is taken
  // off every sample, so a long quiet tail no longer drags D95 out, and the integral starts a second
  // before P. Each axis gets its own window: on Z the P wave carries real energy, so its band starts
  // near P; on the horizontals it starts between P and S.
  const iPre = Math.max(1, Math.round((PRE - 1) * base.hz));
  const iFrom = Math.max(0, Math.round((tp - 1 + PRE) * base.hz));
  const dur = {} as Record<Axis, [number, number]>;
  for (const ax of AXES) {
    const v = axes[ax];
    let np = 0;
    for (let i = 0; i < iPre; i++) np += v[i] * v[i];
    np /= iPre;
    const e = new Float64Array(n);
    let total = 0;
    for (let i = iFrom; i < n; i++) {
      total += Math.max(0, v[i] * v[i] - np);
      e[i] = total;
    }
    let i5 = iFrom;
    let i95 = n - 1;
    for (let i = iFrom; i < n; i++) if (e[i] >= total * 0.05) { i5 = i; break; }
    for (let i = i5; i < n; i++) if (e[i] >= total * 0.95) { i95 = i; break; }
    dur[ax] = [-PRE + i5 / base.hz, -PRE + i95 / base.hz];
  }
  const snr = sig / noise;
  return {
    ...base,
    axes,
    peak,
    pgaMax,
    pgaRot,
    pgaAxis,
    tPga: -PRE + iPk / base.hz,
    snr,
    weak: snr < 3,
    d5: dur[pgaAxis][0],
    d95: dur[pgaAxis][1],
    dur,
    pgvCms: (pgaMax * 981) / (2 * Math.PI * fS),
    gap,
  };
}

const cache = new Map<string, StationRecord[]>();
/** Records of every instrument for an event, nearest first. Cached per event. */
export function eventRecords(q: Quake): StationRecord[] {
  let v = cache.get(q.id);
  if (!v) {
    v = INSTRUMENTS.map((i) => record(i, q)).sort((a, b) => a.distKm - b.distKm);
    cache.set(q.id, v);
    if (cache.size > 6) cache.delete(cache.keys().next().value!);
  }
  return v;
}

const one = new Map<string, StationRecord>();
/** One instrument's record for an event: the same record the event detail draws, taken from its cache
 *  when the event has been opened, else made alone (the brief and the site panel need three or one). */
export function stationRecord(ins: Instrument, q: Quake): StationRecord {
  const all = cache.get(q.id);
  const hit = all?.find((r) => r.ins.id === ins.id);
  if (hit) return hit;
  const key = `${ins.id}|${q.id}`;
  let v = one.get(key);
  if (!v) {
    v = record(ins, q);
    one.set(key, v);
    if (one.size > 24) one.delete(one.keys().next().value!);
  }
  return v;
}

const AXIS_LABEL: Record<Axis, string> = { Z: "แนวดิ่ง (Z)", N: "เหนือ–ใต้ (N)", E: "ตะวันออก–ตะวันตก (E)" };
/** The record resampled to `hz` over `seconds` from 8 s before P (never before the origin), in the shape the
 *  brief and the site panel draw. Every trace in the console comes from this one record. */
export function recordTrace(ins: Instrument, q: Quake, seconds = 60, hz = 20) {
  const r = stationRecord(ins, q);
  const start = Math.max(0, r.tp - 8);
  const n = Math.round(seconds * hz);
  return {
    start,
    tp: r.tp,
    ts: r.ts,
    hz,
    peak: r.pgaMax,
    axes: AXES.map((key) => {
      const src = r.axes?.[key];
      const values = new Array<number>(n);
      for (let i = 0; i < n; i++) {
        const j = Math.round((start + i / hz - r.t0) * r.hz);
        values[i] = src && j >= 0 && j < src.length ? src[j] : 0;
      }
      return { key, label: AXIS_LABEL[key], values, peak: r.peak[key] };
    }),
  };
}

export function pgaOf(r: StationRecord, def: PgaDef) {
  return def === "max" ? r.pgaMax : r.pgaRot;
}

/** 5%-damped pseudo-spectral acceleration (simulated spectral shape on the record's PGA). */
export const PERIODS = Array.from({ length: 50 }, (_, i) => 0.05 * Math.pow(200, i / 49));
export function sa(r: StationRecord, T: number, def: PgaDef = "max") {
  const p = pgaOf(r, def);
  if (!p) return 0;
  // tends to PGA at short periods, a plateau near 2.5 × PGA, then falls past the corner period
  const x = (T / 0.12) ** 2;
  const rise = 1 + 1.5 * (x / (1 + x));
  const fall = 1 / (1 + (T / r.tc) ** 1.25);
  const wig = 1 + 0.12 * Math.sin(Math.log(T) * 2.6 + r.phase) * Math.min(1, T / 0.15);
  // crest instruments add a resonance near the dam's own period
  const res = r.ins.amp > 1.2 ? 1 + 0.6 * Math.exp(-((Math.log(T / 0.32) / 0.35) ** 2)) : 1;
  return p * rise * (0.15 + 0.85 * fall) * wig * res;
}

// The display filter. It was a one-pole high and low pass (6 dB per octave), and with every trace scaled
// to its own peak the bands looked alike (user, 21 Dec 2026: "เปลี่ยนตัวกรองแล้วคลื่นไม่เห็นเปลี่ยนเลย").
// Now a 4th-order Butterworth high pass and low pass, each a cascade of two biquads, run forward and
// back (zero phase, as ObsPy's zerophase=True), after the mean is removed and the ends are tapered so
// the filter does not ring at the start of the record.
const BUTTER4_Q = [0.5411961, 1.3065630];
type Biquad = [number, number, number, number, number]; // b0 b1 b2 a1 a2, divided by a0
function biquad(kind: "lp" | "hp", f: number, hz: number, q: number): Biquad {
  const w = (2 * Math.PI * f) / hz;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  const b = kind === "lp" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  return [b[0] / a0, b[1] / a0, b[2] / a0, (-2 * c) / a0, (1 - al) / a0];
}
function runBiquad(x: Float64Array, [b0, b1, b2, a1, a2]: Biquad) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    x[i] = y0;
  }
}

/** Band pass for the display: lo in Hz (0 = none), hi in Hz (Infinity = high pass only, and it is kept
 *  under Nyquist). 4th-order Butterworth, zero phase. */
export function bandpass(v: ArrayLike<number>, hz: number, lo: number, hi: number) {
  const n = v.length;
  const x = new Float64Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += v[i];
  mean /= n || 1;
  // a cosine taper over 2 s at each end, or 5% of a short record
  const nt = Math.min(Math.round(2 * hz), Math.floor(n * 0.05));
  for (let i = 0; i < n; i++) {
    const k = i < nt ? i : n - 1 - i < nt ? n - 1 - i : -1;
    const w = k < 0 ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * k) / nt);
    x[i] = (v[i] - mean) * w;
  }
  const secs: Biquad[] = [];
  if (lo > 0) for (const q of BUTTER4_Q) secs.push(biquad("hp", lo, hz, q));
  const top = Math.min(hi, hz * 0.45);
  if (Number.isFinite(top)) for (const q of BUTTER4_Q) secs.push(biquad("lp", top, hz, q));
  for (const s of secs) runBiquad(x, s);
  x.reverse();
  for (const s of secs) runBiquad(x, s);
  x.reverse();
  return Float32Array.from(x);
}

const filtered = new WeakMap<StationRecord, Map<string, Float32Array>>();
/** One axis of a record through a display filter (lo 0 = the raw record less its mean). Cached, and the one
 *  path every filtered trace takes: the brief on the map and the event detail draw the same samples. */
export function filteredAxis(r: StationRecord, axis: Axis, lo: number, hi: number): Float32Array {
  let m = filtered.get(r);
  if (!m) filtered.set(r, (m = new Map()));
  const key = `${axis}|${lo}|${hi}`;
  let v = m.get(key);
  if (!v) {
    const src = r.axes?.[axis] ?? new Float32Array(0);
    if (lo > 0) v = bandpass(src, r.hz, lo, hi);
    else {
      let mean = 0;
      for (let i = 0; i < src.length; i++) mean += src[i];
      mean /= src.length || 1;
      v = src.map((y) => y - mean);
    }
    m.set(key, v);
  }
  return v;
}

// ---------- provenance of the event (simulated) ----------

export function provenance(q: Quake) {
  const d = new Date(q.time + 7 * 3600_000);
  const p2 = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}`;
  const h = hash(q.id);
  const id =
    q.source === "TMD"
      ? `tmd${stamp}`
      : q.source === "USGS"
        ? `us7000${(h % 46656).toString(36).padStart(3, "0")}${((h >> 8) % 1296).toString(36)}`
        : `${20261200 + (h % 99999)}`;
  return {
    magType: q.mag >= 5 ? "Mw" : "ML",
    eventId: id,
    updated: q.time + (18 + (h % 40)) * 60_000,
    sourceName:
      q.source === "TMD"
        ? "กรมอุตุนิยมวิทยา (TMD)"
        : q.source === "USGS"
          ? "USGS"
          : "EMSC",
  };
}
