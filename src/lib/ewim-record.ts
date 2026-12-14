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
  d5: number;
  d95: number;
  pgvCms: number;
  /** corner period of the simulated spectrum (s) and a per-station wiggle phase */
  tc: number;
  phase: number;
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
  const distKm = distanceKm(q.lat, q.lng, ins.lat, ins.lng);
  const R = Math.hypot(distKm, q.depthKm);
  const tp = R / 6.9 + 0.6;
  const ts = R / 3.95 + 0.9;
  const noise = noiseFloor(ins);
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
      pgvCms: 0,
    };

  const far = distKm > 300;
  const end = ts + 70 + q.mag * 12 + (far ? distKm / 12 : 0);
  const n = Math.round((end + PRE) * base.hz);
  const nyq = base.hz * 0.4;
  const fS = Math.min(nyq, (far ? 0.9 : 2.2) + r() * 1.6);
  const fP = Math.min(nyq, fS * 2.1);
  const sDecay = 3 + q.mag * 1.4 + distKm / 40;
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
  const surf = Math.min(1.3, Math.max(0, (distKm - 120) / 380)) * Math.min(1, Math.max(0.2, (q.mag - 5) / 2.5));
  const pZ = 0.5 + r() * 0.2; // P on the vertical, against S on the horizontals
  const pR = 0.3 + r() * 0.15;
  const svZ = 0.25 + r() * 0.1;
  const svR = 0.7 + r() * 0.2;
  const sh = 0.85 + r() * 0.3;
  const rad = 0.75 + r() * 0.4; // SH radiation against SV for this path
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
      tt += 0.06 * e * (r() - 0.5); // P scattered onto the transverse: barely there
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
  const pgaAxis: Axis = peak.N >= peak.E ? "N" : "E";
  const pgaMax = peak[pgaAxis];
  const pgaRot = Math.sqrt(peak.N * peak.E) * 0.97;
  // time of the peak and D5-95 (Arias intensity) on the axis that carries the PGA
  const a = axes[pgaAxis];
  let iPk = 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(a[i]) === pgaMax) iPk = i;
    total += a[i] * a[i];
  }
  let acc = 0;
  let i5 = 0;
  let i95 = n - 1;
  let got5 = false;
  for (let i = 0; i < n; i++) {
    acc += a[i] * a[i];
    if (!got5 && acc >= total * 0.05) {
      i5 = i;
      got5 = true;
    }
    if (acc >= total * 0.95) {
      i95 = i;
      break;
    }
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
    d5: -PRE + i5 / base.hz,
    d95: -PRE + i95 / base.hz,
    pgvCms: (pgaMax * 981) / (2 * Math.PI * fS),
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

/** One-pole high and low pass over a trace, for the record-section display filter. */
export function bandpass(v: Float32Array, hz: number, lo: number, hi: number) {
  const out = new Float32Array(v.length);
  const dt = 1 / hz;
  const rcH = 1 / (2 * Math.PI * lo);
  const aH = rcH / (rcH + dt);
  const rcL = 1 / (2 * Math.PI * hi);
  const aL = dt / (rcL + dt);
  let yh = 0;
  let xPrev = v[0];
  let yl = 0;
  for (let i = 0; i < v.length; i++) {
    yh = aH * (yh + v[i] - xPrev);
    xPrev = v[i];
    yl = yl + aL * (yh - yl);
    out[i] = yl;
  }
  return out;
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
