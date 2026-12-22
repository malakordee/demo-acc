"use client";

import Image from "next/image";
import Link from "next/link";
import { createPortal, flushSync } from "react-dom";
import {
  Fragment,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  DAM_COUNT,
  FAULT_ZONES,
  DEMO_NOW,
  INSTRUMENTS,
  LEVEL_RULE,
  LEVEL_TEXT,
  MAG_CLASSES,
  SHAKE_DOMAIN,
  SHAKE_STOPS,
  SHAKE_TICKS,
  magClass,
  DEFAULT_QUAKE_ID,
  QUAKES,
  SITES,
  SITE_BY_ID,
  damWord,
  LARGE_COUNT,
  RESERVOIR_COUNT,
  ago,
  distanceKm,
  fmtG,
  icoldRadiusKm,
  levelFor,
  pgaFor,
  readings as computeReadings,
  thaiDate,
  thaiDateTime,
  thaiTime,
  worstLevel,
  assessedPga,
  siteLevelOf,
  HEAT_DAMS,
  type HeatFrom,
  type Instrument,
  type Level,
  type Quake,
  type Reading,
  type Site,
} from "@/lib/ewim-data";
import { GLYPH, QUAKE_FADE, SHAPE, SYMBOL_TEXT, quakeFade, symbolImageUrl, type SymbolKind } from "./site-icons";
import { Icon, LevelGlyph, type IconName } from "./icons";
import {
  MapView,
  type BasemapId,
  type HeatMode,
  type LayerState,
  type MapApi,
  type MapTheme,
} from "./map-view";
import { Waveform } from "./waveform";
import { Dropdown, EventDetail, FILTERS, PgaBar, RecordSection, type FilterId } from "./event-detail";
import { eventRecords, recordTrace } from "@/lib/ewim-record";
import "./console.css";
import "./console-dark.css";
import { asset } from "@/lib/base-path";

/** the map has a light and a dark theme (user, 13 Dec 2026); panes and cards stay light in both.
 *  Light is the default (user, 14 Dec 2026); the key moved to "-2" so a stored "dark" from before no longer wins. */
const THEME_KEY = "ewim-map-theme-2";
/** Up to this width the left pane and the right tool panel cannot both fit beside each other
 *  (audit, 15 Dec 2026: they overlapped at 761–900px), so opening one closes the other. */
const NARROW = 900;
type Range = "24h" | "7d" | "30d";
/** the event list opens on the last 30 days, the whole mockup (user, 17 Dec 2026: "ให้ mockup ปัจจุบันคือ 30 วัน ถ้า 7 วัน
 *  ให้น้อยลงกว่านี้ แล้ว default เป็น 30 วัน"); "ล้างตัวกรอง" returns here */
const DEFAULT_RANGE: Range = "30d";
type Tab = "ledger" | "events";

const RANGE_MS: Record<Range, number> = {
  "24h": 86_400_000,
  "7d": 7 * 86_400_000,
  "30d": 30 * 86_400_000,
};
const RANGE_TEXT: Record<Range, string> = {
  "24h": "24 ชม.",
  "7d": "7 วัน",
  "30d": "30 วัน",
};
/** a picked day span (Bangkok calendar days, yyyy-mm-dd, both ends included); overrides the preset range */
type Days = { from: string; to: string };
const DAY_MS = 86_400_000;
const dayStart = (d: string) => Date.parse(`${d}T00:00:00+07:00`);
const dayKey = (t: number) =>
  new Date(t + 7 * 3_600_000).toISOString().slice(0, 10);
const fmtDayShort = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
});
function daysText(d: Days) {
  if (d.from === d.to) return thaiDate(dayStart(d.from));
  // a span across years names both years, or "28 มี.ค. – 1 ธ.ค. 2569" reads as one year
  if (d.from.slice(0, 4) !== d.to.slice(0, 4))
    return `${thaiDate(dayStart(d.from))} – ${thaiDate(dayStart(d.to))}`;
  return `${fmtDayShort.format(dayStart(d.from))} – ${thaiDate(dayStart(d.to))}`;
}
/** the list chip has little room: inside this year the span drops the year ("6 ต.ค.–1 ธ.ค."); the full
 *  text stays in the chip's title and label */
function daysChip(d: Days) {
  const thisYear = dayKey(DEMO_NOW).slice(0, 4);
  // outside it, each end carries a two-digit Buddhist year ("28 มี.ค. 68–1 ธ.ค. 69")
  const yy = (k: string) =>
    d.from.slice(0, 4) === thisYear && d.to.slice(0, 4) === thisYear
      ? ""
      : ` ${String((Number(k.slice(0, 4)) + 543) % 100).padStart(2, "0")}`;
  const end = (k: string) => `${fmtDayShort.format(dayStart(k))}${yy(k)}`;
  return d.from === d.to ? end(d.from) : `${end(d.from)}–${end(d.to)}`;
}
const LEVELS: Level[] = ["alarm", "watch", "normal", "offline"];
const LEVEL_ORDER: Record<Level, number> = {
  alarm: 0,
  watch: 1,
  normal: 2,
  offline: 3,
};
const BASEMAPS: { id: BasemapId; label: string }[] = [
  { id: "plain", label: "แผนที่เรียบ" },
  { id: "terrain", label: "ภูมิประเทศ" },
  { id: "satellite", label: "ดาวเทียม" },
  { id: "streets", label: "ถนน" },
];
const HEAT: { id: HeatMode; label: string }[] = [
  { id: "shake", label: "ความรุนแรงการสั่น" },
  { id: "off", label: "ปิด" },
];
const HEAT_FROM: { id: HeatFrom; label: string }[] = [
  { id: "base", label: "ฐานเขื่อน" },
  { id: "max", label: "จุดที่ PGA สูงสุด" },
];
const TOGGLES: {
  key: keyof Omit<LayerState, "heat" | "terrain" | "globe" | "faultsHidden" | "ridHidden" | "heatFrom">;
  label: string;
  hint: string;
}[] = [
  // the count is what scripts/build-rid-dams.ts wrote: the MIS list less the dams already on the map
  { key: "ridDams", label: "เขื่อนและอ่างเก็บน้ำอื่น", hint: "ไม่มีเครื่องวัด · ข้อมูล RID MIS" },
  { key: "faults", label: "รอยเลื่อนมีพลัง", hint: "16 กลุ่ม · กรมทรัพยากรธรณี 2562" },
  { key: "icold", label: "รัศมี ICOLD", hint: "รอบเหตุการณ์ที่เลือก" },
  {
    key: "focus",
    label: "เงานอกพื้นที่ติดตาม",
    hint: "ทุกประเทศนอกไทยใต้เงาเดียวกัน ให้ไทยเด่น",
  },
];
const MAX_COLUMNS = 6;

/** Peak PGA felt at a site (its live instruments) from one event. */
function sitePga(
  site: Site,
  q: Quake,
  live: Map<string, Instrument[]>,
) {
  // judged at the foundation, like the map (see assessedPga)
  return assessedPga(live.get(site.id) ?? [], (i) => i, (i) => pgaFor(q, i.lat, i.lng, i.amp))?.pga ?? null;
}

export function Console() {
  const [basemap, setBasemap] = useState<BasemapId>("plain");
  const [layers, setLayers] = useState<LayerState>({
    heat: "shake",
    heatFrom: "base",
    faults: true,
    faultsHidden: [],
    icold: true,
    columns: true,
    terrain: true,
    globe: true,
    focus: true,
    // large and medium on, small off (user, 22 Dec 2026: "default เป็นเลือกใหญ่และกลางเอาไว้")
    ridDams: true,
    ridHidden: [1],
  });
  // the tool panel starts closed: the criteria panel no longer opens on first load (user, 21 Dec 2026)
  const [tool, setTool] = useState<ToolId | null>(null);
  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  const [minMag, setMinMag] = useState(0);
  const [days, setDays] = useState<Days | null>(null);
  const [hidden, setHidden] = useState<Set<Level>>(new Set());
  // nothing is selected when the map opens, and the selection can be cleared (user, 15 Dec 2026)
  const [quakeId, setQuakeId] = useState<string | null>(null);
  // the card's selected state. It follows quakeId at once: holding the map's flight and the brief back
  // until the card had stretched (tried 15 Dec 2026) read as a slow, late zoom ("ซูมแผนที่ช้า delay
  // เกินไป ทำให้เหมือนตอนเเรก"), so the selection's work runs on the press again
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [left, setLeft] = useState<LeftView | null>("events");
  const [sheet, setSheet] = useState<Tab | null>(null);
  const [theme, setTheme] = useState<MapTheme>("light");
  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);
  const pickTheme = useCallback((t: MapTheme) => {
    const apply = () => {
      setTheme(t);
      try {
        localStorage.setItem(THEME_KEY, t);
      } catch {}
    };
    // day to night as one cross-fade of the whole console (view transition), not a hard cut of every
    // pane at once (user, 18 Dec 2026: "ตรวจทั้งระบบ เเล้วดูว่าใส่ animation จุดไหนได้บ้าง"); reduced motion,
    // or a browser without view transitions, switches at once
    type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
    if (doc.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const vt = doc.startViewTransition(() => flushSync(apply));
      // a transition cut short (the window resized mid-fade, another one started) still lands the theme;
      // its rejected promises are expected, not errors
      for (const p of [vt.ready, vt.finished, vt.updateCallbackDone]) p.catch(() => {});
    } else apply();
  }, []);
  // wide event detail over the map (sections 1–7 of the poc-fdsn + EWIM merge, user 13 Dec 2026)
  const [evOpen, setEvOpen] = useState(false);
  // the list of every instrument, opened from the navbar (user, 22 Dec 2026)
  const [insOpen, setInsOpen] = useState(false);
  // a press on the map controls' mouse button brings the mouse hint back out
  const [hintReq, setHintReq] = useState(0);
  // the detail needs the map's right side for the event, so the tool panel steps aside
  useEffect(() => {
    if (evOpen) setTool(null);
  }, [evOpen]);
  // and the map frames the event again in what is left of it: on the right while the detail is open,
  // back above the brief once it closes (user, 15 Dec 2026)
  const framedOpen = useRef(evOpen);
  useEffect(() => {
    if (framedOpen.current === evOpen) return;
    framedOpen.current = evOpen;
    if (!quakeId || siteId) return;
    const q = QUAKES.find((x) => x.id === quakeId);
    // after the render that set the new padding, and after the tool panel has stepped aside
    const t = window.setTimeout(() => q && api.current?.frameQuake(q), 60);
    return () => window.clearTimeout(t);
  }, [evOpen, quakeId, siteId]);
  // however the detail closes (close button, Esc), focus goes back to the event's card;
  // closing by opening a dam leaves focus with the dam panel
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !evOpen && !siteId)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(".qcard.is-sel")?.focus(),
      );
    wasOpen.current = evOpen;
  }, [evOpen, siteId]);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [vw, setVw] = useState(1440);
  const api = useRef<MapApi | null>(null);

  useEffect(() => {
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(rm.matches);
    const size = () => setVw(window.innerWidth);
    sync();
    size();
    rm.addEventListener("change", sync);
    window.addEventListener("resize", size);
    return () => {
      rm.removeEventListener("change", sync);
      window.removeEventListener("resize", size);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // the instrument list is a native modal: its Esc closes it alone, not the pane behind it as well
      if (insOpen) return;
      const typing =
        e.target instanceof HTMLElement &&
        e.target.closest("input, select, textarea");
      if (e.key === "Escape") {
        if (evOpen) setEvOpen(false);
        else if (sheet) setSheet(null);
        else if (tool) setTool(null);
        else if (siteId) setSiteId(null);
      } else if (
        !typing &&
        (e.key === "f" || e.key === "F") &&
        !e.metaKey &&
        !e.ctrlKey
      )
        toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [evOpen, sheet, tool, siteId, insOpen, toggleFullscreen]);

  // with an event selected, every badge and count shows what that event did; with none, the 24 h peak.
  // (An all-green map with nothing selected was tried and dropped, 15 Dec 2026: it read as "checked and
  // safe" an hour after a 5.6 put five instruments on watch. The tooltip names the source event instead.)
  const allReadings = useMemo(
    () => computeReadings(DAY_MS, quakeId ? (QUAKES.find((q) => q.id === quakeId) ?? null) : null),
    [quakeId],
  );
  const scopeText = quakeId ? "จากเหตุการณ์ที่เลือก" : "ใน 24 ชม.";
  const siteLevel = useMemo(() => {
    const m = new Map<string, Level>();
    for (const s of SITES)
      m.set(
        s.id,
        siteLevelOf(allReadings.filter((r) => r.instrument.siteId === s.id)),
      );
    return m;
  }, [allReadings]);
  // a status picked in the bar is shown alone (user, 13 Dec 2026): events, shaking, faults and the
  // ICOLD ring step aside so only those instruments are left on the map
  const solo = soloLevel(hidden);
  const soloLayers = useMemo(() => ({ ...layers, heat: "off" as const, faults: false, icold: false }), [layers]);
  const visibleReadings = useMemo(
    () => allReadings.filter((r) => !hidden.has(r.level)),
    [allReadings, hidden],
  );
  const quakes = useMemo(
    () =>
      QUAKES.filter((q) => {
        if (q.mag < minMag) return false;
        if (days)
          return (
            q.time >= dayStart(days.from) && q.time < dayStart(days.to) + DAY_MS
          );
        return q.time > DEMO_NOW - RANGE_MS[range];
      }),
    [range, minMag, days],
  );
  const quake = quakeId ? (QUAKES.find((q) => q.id === quakeId) ?? null) : null;
  // a dam's waveform still needs an event when none is selected
  const contextQuake = quake ?? QUAKES.find((q) => q.id === DEFAULT_QUAKE_ID) ?? QUAKES[0];

  const selectQuake = useCallback((id: string) => {
    // picking the already selected event (its epicentre on the map) opens the detail
    if (id === pickedId) setEvOpen(true);
    setPickedId(id);
    setQuakeId(id);
    setSiteId(null);
    setSheet(null);
    setLeft("events");
    // a status shown alone (top bar or layers panel) goes back to every status, so the event's whole
    // picture shows (user, 17 Dec 2026: "เวลา Filter เเล้วกดที่ลิสเหตุการณ์เเล้ว ให้ Filter กลับมาเป็น ทั้งหมด
    // อัตโนมัติ"); with a status alone the map also hid the event's own marks
    setHidden((h) => (h.size ? new Set() : h));
  }, [pickedId]);
  // the brief's round ✕ (the card's own ✕ was removed, user 15 Dec 2026): no event, the map goes back to the whole of Thailand and focus
  // lands on the card that was selected
  const clearQuake = useCallback(() => {
    const was = pickedId;
    setPickedId(null);
    setQuakeId(null);
    setEvOpen(false);
    setBriefFolded(false);
    // once the brief has gone and the map holds the padding without it (two frames: the render, then the
    // map's own padding update), so the fit uses the whole open map
    requestAnimationFrame(() => requestAnimationFrame(() => api.current?.resetView()));
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`.qcard[data-id="${was}"]`)?.focus(),
    );
  }, [pickedId]);
  // the instrument the dam pane shows: set by a press on one in the map's fan or dots, and by the pane's
  // own list, so the map and the pane always point at the same one
  const [insId, setInsId] = useState<string | null>(null);
  const selectSite = useCallback((id: string, ins?: string) => {
    setEvOpen(false);
    setSiteId(id);
    setInsId(ins ?? null);
    setSheet(null);
  }, []);

  // the panels come in only once the opening flight has landed (user, 13 Dec 2026)
  // set on the element directly, not through state: landing must not re-render the whole console on
  // the frame the flight ends (that stalled for ~0.2 s)
  const consoleRef = useRef<HTMLDivElement>(null);
  const onLanded = useCallback(
    () => consoleRef.current?.setAttribute("data-intro", "done"),
    [],
  );

  const briefOpen = !!quake && !evOpen && !siteId && !solo;
  // one axis for the navbar capsule and the event brief (user, 15 Dec 2026, marked between two red
  // lines): with the right-hand pane open, the middle of the map between the event column's right
  // edge and that pane; with it closed, the middle of the screen. The capsule slides toward it (as
  // --hub-dx) but stops short of the logo and the theme switch; the brief centres on where the
  // capsule lands (as --eb-axis). Layout offsets, not rects, so running transitions don't skew it
  useEffect(() => {
    const host = consoleRef.current;
    if (!host) return;
    const sync = () => {
      const nav = host.querySelector<HTMLElement>(".nav");
      const hub = host.querySelector<HTMLElement>(".navhub");
      const col = host.querySelector<HTMLElement>(".lcol");
      const pane = host.querySelector<HTMLElement>("#tool-panel");
      if (!nav || !hub || !col || host.clientWidth <= 760) {
        host.style.removeProperty("--hub-dx");
        host.style.removeProperty("--eb-axis");
        host.style.removeProperty("--eb-half");
        host.style.removeProperty("--eb-at");
        host.style.removeProperty("--eb-fl");
        host.style.removeProperty("--eb-fw");
        host.removeAttribute("data-filter-clash");
        return;
      }
      // the capsule stays in the middle of the screen whether the right-hand pane is open or not (user,
      // 21 Dec 2026: "แท็บข้างบน พอเลื่อนแล้วมันดูแปลกๆ ให้ฟิกไว้ตรงกลางเหมือนเดิม"), and the brief centres on
      // the same line ("ให้อยู่กึ่งกลางของกันและกัน", "ถ้าเปิดเมนูมามันก็จะเบี้ยวอีก"), as wide as the room
      // between the event column and the pane, or the map controls, allows on both sides of it
      const colR = col.offsetLeft + col.offsetWidth;
      const ctl = host.querySelector<HTMLElement>(".mapctl");
      const key = Number(host.dataset.symkey) || Infinity;
      const right = pane
        ? pane.offsetLeft
        : ctl
          ? ctl.getBoundingClientRect().left - host.getBoundingClientRect().left
          : host.clientWidth;
      // a little right of the screen's middle (user, 21 Dec 2026: "แท็บด้านบนกับรายละเอียดด้านล่าง ทั้งคู่ขยับ
      // ขวาอีกนิดนึง"), toward the map's open middle past the event column
      const axis = host.clientWidth / 2 + 40;
      const half = hub.offsetWidth / 2;
      const home = nav.offsetLeft + hub.offsetLeft + half;
      const brand = host.querySelector<HTMLElement>(".nav .brand");
      const end = host.querySelector<HTMLElement>(".nav__end");
      const lo = brand ? nav.offsetLeft + brand.offsetLeft + brand.offsetWidth + 16 + half : -Infinity;
      const hi = end ? nav.offsetLeft + end.offsetLeft - 16 - half : Infinity;
      const at = Math.round(Math.min(Math.max(axis, lo), Math.max(lo, hi)));
      host.style.setProperty("--hub-dx", `${at - Math.round(home)}px`);
      host.style.setProperty("--eb-axis", `${at}px`);
      // how far the brief may reach either side of that line and keep 20px clear of the column and of the
      // pane or controls; CSS caps it at 940px wide
      let mid = at;
      let reach = Math.min(at - colR, right - at) - 20;
      // with a tool pane or the symbol key open on the right it moves a little left, off the shared line, so it and
      // its ✕ (which overhangs the corner) stand clear (user, 22 Dec 2026: "เปิดเมนูทางขวาไปด้วย ให้ขยับกล่องไปทางซ้าย
      // อีกนิดนึง"); it goes back when that closes
      if (pane || key < Infinity) {
        const from = colR + 20;
        const to = Math.min(right, key) - 36;
        reach = Math.min(470, (to - from) / 2);
        mid = to - reach;
      }
      host.style.setProperty("--eb-at", `${Math.round(mid)}px`);
      host.style.setProperty("--eb-half", `${Math.max(0, Math.round(reach))}px`);
      // where the brief goes while the event list's filter is open (user, 22 Dec 2026: "เวลาเปิดกดฟิลเตอร์ข้างบน
      // ... ให้กล่องรายละเอียดอันนี้หลบไปทางขวา"): 20px clear of the popover, up to the map controls. It may run in
      // under the right-hand pane, which then ends above it ("ถ้ามีเมนูขวาเปิดอยู่ก็ให้หลบย่อขึ้นไปข้างบน").
      // On screens too tight for 560px beside the popover it keeps 560px against the controls
      const pop = host.querySelector<HTMLElement>("#ev-filter");
      if (pop) {
        const ctlL = ctl ? ctl.getBoundingClientRect().left - host.getBoundingClientRect().left : host.clientWidth;
        const from = col.offsetLeft + pop.offsetLeft + pop.offsetWidth + 20;
        const to = ctlL - 20;
        const w = Math.max(560, Math.min(940, to - from));
        const l = Math.min(Math.max(from, at - w / 2), to - w);
        host.style.setProperty("--eb-fl", `${Math.round(l)}px`);
        host.style.setProperty("--eb-fw", `${Math.round(w)}px`);
        host.toggleAttribute("data-filter-clash", !!pane && l + w + 16 > pane.offsetLeft);
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(host);
    window.addEventListener("ewim:symkey", sync);
    return () => {
      ro.disconnect();
      window.removeEventListener("ewim:symkey", sync);
    };
  }, [vw, tool, left, siteId, evOpen, briefOpen]);
  // the brief reports its real height, so a selected event is framed in the middle of the map that is
  // left between the navbar and the brief (user, 15 Dec 2026: the epicentre sat too low)
  const [briefH, setBriefH] = useState(320);
  // the brief folded down to a strip on the screen's bottom edge (user, 22 Dec 2026: "ให้สามารถกดแล้วพับลงไปด้านล่างได้").
  // It stays folded while other events are picked, since it was folded to see the map; closing the event ends that, so
  // the next one opens in full
  const [briefFolded, setBriefFolded] = useState(false);
  // keep the camera's framing clear of the floating parts
  const padding = useMemo(
    () =>
      vw <= 760
        ? { top: 120, left: 0, right: 0, bottom: briefOpen && briefFolded ? briefH + 10 + 16 : 300 }
        : {
            top: 84,
            left: evOpen
              ? Math.min(vw * 0.62, 1120) + 40
              : siteId || left
                ? vw <= 1180
                  ? 380
                  : 420
                : 24,
            // the tool panel (340px) and its rail (78px) from the right edge, plus a gap
            right: tool ? 460 : 96,
            // the status bar moved into the navbar; only the event brief sits over the bottom now
            bottom: briefOpen ? briefH + 24 + 16 : 40,
          },
    [vw, tool, left, siteId, evOpen, briefOpen, briefH, briefFolded],
  );

  return (
    <div
      className="console"
      // the whole console follows the theme, not just the map (user, 16 Dec 2026): console-dark.css
      data-theme={theme}
      ref={consoleRef}
      data-intro="fly"
      suppressHydrationWarning
    >
      <div className="stage">
        <MapView
          theme={theme}
          basemap={basemap}
          layers={solo ? soloLayers : layers}
          quakes={solo ? NO_QUAKES : quakes}
          readings={visibleReadings}
          focusLevel={solo}
          levelFiltered={hidden.size > 0}
          now={DEMO_NOW}
          selectedQuake={siteId || solo ? null : quake}
          showAllQuakes={!quake}
          selectedSiteId={siteId}
          selectedInsId={siteId ? insId : null}
          padding={padding}
          reducedMotion={reducedMotion}
          onSelectQuake={selectQuake}
          onSelectSite={selectSite}
          onReady={(a) => (api.current = a)}
          onLanded={onLanded}
        />
      </div>
      <div className="scrim" aria-hidden="true" />

      <h1 className="sr-only">แผนที่เหตุการณ์แผ่นดินไหวและสถานะเขื่อน</h1>
      <header className="nav">
        <Link href="/" className="brand" aria-label="กลับหน้าต้อนรับ">
          <Image src={asset("/rid-logo.png")} alt="" width={52} height={55} priority />
          <span className="brand__text">
            <strong>ระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหว</strong>
            <span>สำหรับงานด้านความปลอดภัยเขื่อน</span>
          </span>
        </Link>
        <NavHub
          readings={allReadings}
          hidden={hidden}
          setHidden={setHidden}
          scopeText={scopeText}
          reducedMotion={reducedMotion}
          onPick={selectSite}
          listOpen={insOpen}
          onOpenList={() => setInsOpen(true)}
        />
        <div className="nav__end">
          <div className="themeseg" role="group" aria-label="ธีมแผนที่">
            {(
              [
                ["light", "sun", "สว่าง"],
                ["dark", "moon", "มืด"],
              ] as const
            ).map(([t, icon, label]) => (
              <button key={t} type="button" className="themeseg__btn" aria-pressed={theme === t} onClick={() => pickTheme(t)} title={`แผนที่ธีม${label}`}>
                <Icon name={icon} />
                <span className="themeseg__label">{label}</span>
              </button>
            ))}
          </div>
          {/* the "ตารางผลกระทบ" button is off for now (user, 16 Dec 2026: "เอาอันนี้ออกก่อน"); the sheet
              itself stays in the code, ready to come back */}
        </div>
      </header>

      <MapHint away={briefOpen || evOpen || !!siteId} hidden={evOpen} reopen={hintReq} briefFolded={briefFolded} />

      <div className="lcol" inert={evOpen}>
        {/* the เหตุการณ์ / เครื่องวัด tab bar is off for now (user, 16 Dec 2026: "เอาเครื่องวัดออกก่อน"):
            the column always shows the event list; GaugeStack stays in the code, ready to come back */}
        {siteId ? (
          <aside className="evcol evcol--site" aria-label="รายละเอียดเขื่อน">
            <SitePanel
              key={siteId}
              siteId={siteId}
              readings={allReadings.filter(
                (r) => r.instrument.siteId === siteId,
              )}
              contextQuake={contextQuake}
              scopeText={scopeText}
              insId={insId}
              onPickIns={setInsId}
              onBack={() => setSiteId(null)}
            />
          </aside>
        ) : left === "events" && !(tool && vw <= NARROW && vw > 760) ? (
          <EventStack
            key="events"
            quakes={quakes}
            range={range}
            selected={quake}
            pickedId={pickedId}
            reducedMotion={reducedMotion}
            onSelectQuake={selectQuake}
            onSelectSite={selectSite}
            setRange={setRange}
            days={days}
            setDays={setDays}
            minMag={minMag}
            setMinMag={setMinMag}
          />
        ) : left === "gauges" ? (
          <GaugeStack
            key="gauges"
            readings={allReadings}
            hidden={hidden}
            setHidden={setHidden}
            scopeText={scopeText}
          />
        ) : null}
      </div>

      {evOpen && quake && (
        <EventDetail
          q={quake}
          onClose={() => setEvOpen(false)}
          onSelectSite={selectSite}
        />
      )}

      {briefOpen && quake && (
        <EventBrief
          onHeight={setBriefH}
          folded={briefFolded}
          onFold={setBriefFolded}
          q={quake}
          reducedMotion={reducedMotion}
          onOpen={() => setEvOpen(true)}
          onClose={clearQuake}
          onSelectSite={selectSite}
        />
      )}


      <nav className="rail-tools" aria-label="เครื่องมือแผนที่">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            className="rtile"
            aria-pressed={tool === t.id}
            aria-controls="tool-panel"
            onClick={() => {
              const next = tool === t.id ? null : t.id;
              setTool(next);
              // a narrow screen has room for one side pane: the event list steps aside while a tool
              // pane is open and comes back when it closes
              if (next && vw <= NARROW && vw > 760) setSiteId(null);
            }}
          >
            <Icon name={t.icon} />
            {/* two lines, broken between its two words */}
            <span>{t.id === "layers" ? <>แสดงผล<br />แผนที่</> : t.label}</span>
          </button>
        ))}
      </nav>
      {tool && (
        <ToolPanel
          key={tool}
          tool={tool}
          basemap={basemap}
          setBasemap={setBasemap}
          layers={layers}
          setLayers={setLayers}
          onClose={() => setTool(null)}
        />
      )}

      <div className="mapctl" role="group" aria-label="มุมมองแผนที่">
        <SymbolDock />
        <div className="mapctl__zoom">
          <MapBtn
            icon="plus"
            label="ซูมเข้า"
            onClick={() => api.current?.zoomIn()}
          />
          <MapBtn
            icon="minus"
            label="ซูมออก"
            onClick={() => api.current?.zoomOut()}
          />
        </div>
        <MapBtn
          icon="compass"
          label="หันทิศเหนือ (มองจากด้านบน)"
          onClick={() => api.current?.resetNorth()}
        />
        <MapBtn
          icon="reset"
          label="มุมมองรวมประเทศไทย"
          onClick={() => api.current?.resetView()}
        />
        {/* the mouse hint folds into this button and comes back out of it (user, 17 Dec 2026: "ถ้าไม่กดอะไร ให้หาย
            ไปพร้อมสัญลักษณ์ เพิ่มไอคอนเมนูไว้บนปุ่ม Fullscreen") */}
        <MapBtn icon="mouse" label="วิธีใช้เมาส์บนแผนที่" className="mapctl__hint" onClick={() => setHintReq((n) => n + 1)} />
        <MapBtn icon="expand" label="เต็มจอ (กด F)" onClick={toggleFullscreen} />
      </div>

      {sheet && (
        <div
          className="sheet-wrap"
          onClick={(e) => e.target === e.currentTarget && setSheet(null)}
        >
          <section
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="ตารางผลกระทบและรายการเหตุการณ์"
          >
            <div className="sheet__head">
              <div className="ledger__tabs" role="tablist" aria-label="มุมมอง">
                <button
                  role="tab"
                  id="tab-ledger"
                  aria-selected={sheet === "ledger"}
                  aria-controls="panel-ledger"
                  onClick={() => setSheet("ledger")}
                >
                  ผลกระทบรายเขื่อน
                </button>
                <button
                  role="tab"
                  id="tab-events"
                  aria-selected={sheet === "events"}
                  aria-controls="panel-events"
                  onClick={() => setSheet("events")}
                >
                  รายการเหตุการณ์ <span className="num">{quakes.length}</span>
                </button>
              </div>
              <button
                className="pill pill--icon"
                onClick={() => setSheet(null)}
                aria-label="ปิด"
                autoFocus
              >
                <Icon name="close" />
              </button>
            </div>
            {sheet === "ledger" ? (
              <Matrix
                quakes={quakes}
                selected={quake}
                siteLevel={siteLevel}
                hidden={hidden}
                setHidden={setHidden}
                onSelectQuake={selectQuake}
                onSelectSite={selectSite}
              />
            ) : (
              <EventsTable
                quakes={quakes}
                range={range}
                selectedId={quake?.id ?? ""}
                onSelect={selectQuake}
              />
            )}
          </section>
        </div>
      )}

      {insOpen && (
        <InstrumentList
          readings={allReadings}
          scopeText={scopeText}
          onClose={() => setInsOpen(false)}
          onSelectSite={selectSite}
        />
      )}
    </div>
  );
}

function MapBtn({
  icon,
  label,
  onClick,
  className,
}: {
  icon: IconName;
  label: string;
  onClick(): void;
  className?: string;
}) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={className}>
      <Icon name={icon} />
    </button>
  );
}

// ---------------------------------------------------------------- bottom: instrument status bar (อุทกเหนือ stats bar)

const LEVEL_EN: Record<Level, string> = {
  normal: "Normal",
  watch: "Alert",
  alarm: "Alarm",
  offline: "Offline",
};
const NO_QUAKES: Quake[] = [];
const BAR_LEVELS: Level[] = ["normal", "watch", "alarm", "offline"];
/** the one status left on the map when all the others are hidden, else null */
function soloLevel(hidden: Set<Level>): Level | null {
  const shown = BAR_LEVELS.filter((l) => !hidden.has(l));
  return shown.length === 1 ? shown[0] : null;
}

/** A count that runs from its last value to the new one (an event picked or cleared changes every
 *  count at once) and gives a small bump when it lands, so the change is noticed without a flash. */
function Tally({ n, still }: { n: number; still: boolean }) {
  const [v, setV] = useState(n);
  const from = useRef(n);
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const a = from.current;
    if (still || a === n) {
      from.current = n;
      setV(n);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 520);
      const x = a + (n - a) * (1 - Math.pow(1 - k, 3));
      from.current = x;
      setV(x);
      if (k < 1) raf = requestAnimationFrame(tick);
      else
        el.current?.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }],
          { duration: 360, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
        );
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, still]);
  return (
    <span ref={el} className="tally">
      {Math.round(v)}
    </span>
  );
}

/** The navbar's centre (user, 15 Dec 2026): search and the instrument status share one white capsule.
 *  While the search is in use it widens and the status chips fold to a dot and a number. */
function NavHub(props: {
  readings: Reading[];
  hidden: Set<Level>;
  setHidden(fn: (h: Set<Level>) => Set<Level>): void;
  scopeText: string;
  reducedMotion: boolean;
  onPick(id: string): void;
  listOpen: boolean;
  onOpenList(): void;
}) {
  const [searching, setSearching] = useState(false);
  return (
    <div className={`navhub${searching ? " is-searching" : ""}`}>
      <SiteSearch onPick={props.onPick} onActive={setSearching} />
      <StatsBar {...props} />
    </div>
  );
}

function StatsBar({
  readings,
  hidden,
  setHidden,
  scopeText,
  reducedMotion,
  listOpen,
  onOpenList,
}: {
  readings: Reading[];
  hidden: Set<Level>;
  setHidden(fn: (h: Set<Level>) => Set<Level>): void;
  scopeText: string;
  reducedMotion: boolean;
  listOpen: boolean;
  onOpenList(): void;
}) {
  const stats = useMemo(() => {
    const c = {} as Record<Level, { ins: number; sites: Set<string> }>;
    for (const l of BAR_LEVELS) c[l] = { ins: 0, sites: new Set() };
    for (const r of readings) {
      c[r.level].ins++;
      c[r.level].sites.add(r.instrument.siteId);
    }
    return { c };
  }, [readings]);
  // a status pressed here is shown alone on the map; pressing it again brings every status back
  const solo = soloLevel(hidden);
  return (
    <>
    {/* names what the chips count and opens the list of them all (user, 22 Dec 2026: the เครื่องวัด caption became
        this button) */}
    <button
      type="button"
      className="hstats__open"
      aria-haspopup="dialog"
      aria-expanded={listOpen}
      aria-label="รายการเครื่องวัด"
      title={`เปิดรายการเครื่องวัดทั้งหมด ${INSTRUMENTS.length} เครื่อง`}
      onClick={onOpenList}
    >
      <Icon name="table" />
      <span className="hstats__cap">รายการเครื่องวัด</span>
    </button>
    <div
      className={`hstats${solo ? " has-solo" : ""}`}
      role="group"
      aria-label={`สถานะเครื่องวัด${scopeText} กดสถานะเพื่อแสดงเฉพาะสถานะนั้นบนแผนที่`}
    >
      {/* a segmented choice in the อุทกเหนือ style (user, 15 Dec 2026): "ทั้งหมด" leads and is picked when
          the map opens; picking it shows every status, the same as no status picked */}
      <button
        type="button"
        className="hstats__lv hstats__all"
        data-lv="all"
        aria-pressed={!solo}
        aria-label={`ทั้งหมด ${INSTRUMENTS.length} เครื่อง`}
        title={`เครื่องวัดทั้งหมด ${INSTRUMENTS.length} เครื่อง · ${LARGE_COUNT} เขื่อน ${RESERVOIR_COUNT} อ่างเก็บน้ำ · กดเพื่อแสดงทุกสถานะ`}
        onClick={() => setHidden(() => new Set())}
      >
        <span className="hstats__lbl">ทั้งหมด</span>
        <strong className="num">{INSTRUMENTS.length}</strong>
      </button>
      {BAR_LEVELS.map((l, i) => {
        const n = stats.c[l].ins;
        return (
          <button
            key={l}
            type="button"
            className={`hstats__lv${n > 0 ? " is-on" : ""}`}
            data-lv={l}
            style={{ "--i": i } as CSSProperties}
            aria-pressed={solo === l}
            aria-label={`${LEVEL_TEXT[l]} ${n} เครื่อง`}
            title={`${LEVEL_TEXT[l]} (${LEVEL_EN[l]}): ${LEVEL_RULE[l]} · ${n} เครื่อง ${stats.c[l].sites.size} แห่ง · ${solo === l ? "กดอีกครั้งเพื่อแสดงทุกสถานะ" : "กดเพื่อแสดงเฉพาะสถานะนี้บนแผนที่"}`}
            onClick={() =>
              setHidden(() =>
                solo === l
                  ? new Set()
                  : new Set(BAR_LEVELS.filter((x) => x !== l)),
              )
            }
          >
            <i className="hstats__dot" aria-hidden="true" />
            <span className="hstats__lbl">{LEVEL_TEXT[l]}</span>
            <strong className="num">
              <Tally n={n} still={reducedMotion} />
            </strong>
          </button>
        );
      })}
    </div>
    </>
  );
}

type InsKey = "list" | "code" | "site" | "pos" | "prov" | "office" | "pga" | "level";
type InsSort = { key: InsKey; dir: "asc" | "desc" };
const INS_COLS: { key: InsKey; label: string }[] = [
  { key: "code", label: "รหัสสถานี" },
  { key: "site", label: "ติดตั้งที่" },
  { key: "pos", label: "ตำแหน่ง" },
  { key: "prov", label: "จังหวัด" },
  { key: "office", label: "สำนักงาน" },
  { key: "pga", label: "PGA สูงสุด" },
  { key: "level", label: "สถานะ" },
];
/** the order the list opens in, the source list's own, which keeps the instruments of one dam together: no column
 *  head stands for it, so on phones it is a choice of the order menu */
const INS_ORDERS = [{ key: "list" as InsKey, label: "ลำดับ" }, ...INS_COLS];
const thai = new Intl.Collator("th", { numeric: true });
/** what a column sorts by; null = nothing to compare, which stays last in both directions */
function insValue(r: Reading, key: InsKey): string | number | null {
  const s = SITE_BY_ID.get(r.instrument.siteId)!;
  switch (key) {
    case "list":
      return r.instrument.id;
    case "code":
      return r.instrument.code;
    case "site":
      return s.name;
    case "pos":
      return r.instrument.position;
    case "prov":
      return s.province;
    case "office":
      return s.office;
    case "pga":
      return r.level === "offline" ? null : r.pga;
    case "level":
      // by severity; an offline instrument has none
      return r.level === "offline" ? null : -LEVEL_ORDER[r.level];
  }
}
function sortReadings(rs: Reading[], { key, dir }: InsSort) {
  const sign = dir === "asc" ? 1 : -1;
  return [...rs].sort((a, b) => {
    const x = insValue(a, key);
    const y = insValue(b, key);
    if (x === null || y === null) {
      if (x !== y) return x === null ? 1 : -1;
    } else {
      const d = typeof x === "number" ? x - (y as number) : thai.compare(x, y as string);
      if (d) return d * sign;
    }
    return thai.compare(a.instrument.id, b.instrument.id);
  });
}
const ALL = "all";
const opts = (values: string[], label = (v: string) => v) => [
  { value: ALL, label: "ทั้งหมด" },
  ...values.map((v) => ({ value: v, label: label(v) })),
];
/** the filters' choices, only what the instruments really have */
const INS_PROVS = opts([...new Set(SITES.map((s) => s.province))].sort(thai.compare));
const INS_OFFICES = opts([...new Set(SITES.map((s) => s.office))].sort(thai.compare));
const INS_LEVELS = opts(LEVELS, (l) => LEVEL_TEXT[l as Level]);
/** crest or base: the list's finer names (ฐานยันเขื่อน, สันเขื่อน ช่องปิดเขาต่ำ) all begin with one of the two */
const INS_POS = [
  { value: ALL, label: "ทั้งหมด" },
  { value: "สัน", label: "สันเขื่อน" },
  { value: "ฐาน", label: "ฐานเขื่อน" },
];
/** the dam in section with the instrument's place drawn on it: its crest or its base */
function PosGlyph({ position }: { position: string }) {
  return (
    <svg className="insl__posg" viewBox="0 0 20 14" aria-hidden="true">
      <path d="M7 2.5h6l5 9H2z" />
      <path className="is-at" d={position.startsWith("สัน") ? "M6.5 2.5h7" : "M2 11.5h16"} />
    </svg>
  );
}
const NO_INS_FILTER = { q: "", level: ALL, pos: ALL, prov: ALL, office: ALL };

/** Every instrument in one large modal (user, 22 Dec 2026), each by its station code. It lists all of them whatever status the bar shows alone on the map; PGA and level are the ones
 *  the bar counts. Instruments' own coordinates are left out: the source list has only the dams'. */
function InstrumentList({
  readings,
  scopeText,
  onClose,
  onSelectSite,
}: {
  readings: Reading[];
  scopeText: string;
  onClose(): void;
  onSelectSite(id: string, ins?: string): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const [f, setF] = useState(NO_INS_FILTER);
  const [sort, setSort] = useState<InsSort>({ key: "list", dir: "asc" });
  const filtered = Object.values(f).some((v) => v.trim() !== "" && v !== ALL);
  const { rows, counts } = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const n: Record<Level, number> = { normal: 0, watch: 0, alarm: 0, offline: 0 };
    const rows = sortReadings(
      readings.filter((r) => {
        const s = SITE_BY_ID.get(r.instrument.siteId)!;
        const rest =
          (!q || [r.instrument.code, s.name].some((v) => v.toLowerCase().includes(q))) &&
          (f.pos === ALL || r.instrument.position.startsWith(f.pos)) &&
          (f.prov === ALL || s.province === f.prov) &&
          (f.office === ALL || s.office === f.office);
        // counted before the status filter, so each status keeps its number while one is picked
        if (rest) n[r.level]++;
        return rest && (f.level === ALL || r.level === f.level);
      }),
      sort,
    );
    return { rows, counts: n };
  }, [readings, f, sort]);
  // a new order or a new filter starts from its first row
  useEffect(() => {
    scroll.current?.scrollTo({ top: 0 });
  }, [f, sort]);
  // PGA and status open on their strongest, the rest on their first; the same column again turns it round
  const firstDir = (key: InsKey) => (key === "pga" || key === "level" ? "desc" : "asc");
  const sortBy = (key: InsKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: firstDir(key) }));
  const clear = () => {
    setF(NO_INS_FILTER);
    search.current?.focus();
  };
  // a native modal: the page behind goes inert, Tab stays inside, Esc closes, focus returns to the button
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  // the backdrop closes it only when the press began there, not when a text selection ends on it
  const onBackdrop = useRef(false);
  const open = (r: Reading) => {
    ref.current?.close();
    onSelectSite(r.instrument.siteId, r.instrument.id);
  };
  return (
    <dialog
      ref={ref}
      className="insl"
      aria-labelledby="insl-title"
      onClose={onClose}
      onPointerDown={(e) => (onBackdrop.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (onBackdrop.current && e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="insl__box">
        <header className="insl__head">
          <span className="insl__mark" aria-hidden="true">
            <Icon name="wave" />
          </span>
          <div>
            <h2 id="insl-title">รายการเครื่องวัด</h2>
            <p className="num">
              <span>
                <Icon name="dam" className="insl__kind insl__kind--dam" />
                {LARGE_COUNT} เขื่อน
              </span>
              <span>
                <Icon name="water" className="insl__kind insl__kind--water" />
                {RESERVOIR_COUNT} อ่างเก็บน้ำ
              </span>
              <span>ค่า PGA {scopeText}</span>
            </p>
          </div>
          <button type="button" className="insl__close" aria-label="ปิด" onClick={() => ref.current?.close()}>
            <Icon name="close" />
          </button>
        </header>
        <div className="insl__card insl__card--filters">
          <div className="insl__filters" role="search" aria-label="กรองรายการเครื่องวัด">
            <label className="insl__search">
              <Icon name="search" />
              <input
                ref={search}
                type="text"
                enterKeyHint="search"
                autoComplete="off"
                value={f.q}
                placeholder="ค้นหารหัสสถานีหรือชื่อ"
                aria-label="ค้นหารหัสสถานี หรือชื่อเขื่อนและอ่างเก็บน้ำ"
                onChange={(e) => setF({ ...f, q: e.target.value })}
                onKeyDown={(e) => {
                  // Esc empties the field first, then closes the list
                  if (e.key === "Escape" && f.q) {
                    e.preventDefault();
                    setF({ ...f, q: "" });
                  }
                }}
              />
            </label>
            <Dropdown label="สถานะ" value={f.level} on={f.level !== ALL} options={INS_LEVELS} onChange={(level) => setF({ ...f, level })} />
            <Dropdown label="ตำแหน่ง" value={f.pos} on={f.pos !== ALL} options={INS_POS} onChange={(pos) => setF({ ...f, pos })} align="end" />
            <Dropdown label="จังหวัด" value={f.prov} on={f.prov !== ALL} options={INS_PROVS} onChange={(prov) => setF({ ...f, prov })} />
            <Dropdown label="สำนักงาน" value={f.office} on={f.office !== ALL} options={INS_OFFICES} onChange={(office) => setF({ ...f, office })} align="end" />
          </div>
          <div className="insl__bar">
            <p className="num" role="status">
              {filtered ? `พบ ${rows.length} จาก ${readings.length}` : `ทั้งหมด ${readings.length}`}
              <span className={filtered ? "insl__unit" : undefined}> เครื่อง</span>
            </p>
            {filtered && (
              <button type="button" className="insl__clear" onClick={clear}>
                ล้างตัวกรอง
              </button>
            )}
            <div className="insl__sum" role="group" aria-label="จำนวนตามสถานะ กดเพื่อกรอง">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  className={`evt__lv--${l}`}
                  aria-pressed={f.level === l}
                  onClick={() => setF({ ...f, level: f.level === l ? ALL : l })}
                >
                  <LevelGlyph level={l} size={10} />
                  {LEVEL_TEXT[l]}
                  <b className="num">{counts[l]}</b>
                </button>
              ))}
            </div>
            {/* phones show no column heads, so the order is picked here */}
            <div className="insl__order">
              <Dropdown
                label="เรียงตาม"
                value={sort.key}
                options={INS_ORDERS.map((c) => ({ value: c.key, label: c.label }))}
                onChange={(key) => setSort({ key, dir: firstDir(key) })}
                align="end"
              />
              <button
                type="button"
                aria-label={sort.dir === "asc" ? "เรียงจากน้อยไปมาก กดเพื่อกลับลำดับ" : "เรียงจากมากไปน้อย กดเพื่อกลับลำดับ"}
                onClick={() => sortBy(sort.key)}
              >
                <Icon name={sort.dir === "asc" ? "chevronUp" : "chevronDown"} />
              </button>
            </div>
          </div>
        </div>
        <div className="insl__card insl__card--table">
          <div className="insl__scroll" ref={scroll}>
            <table className="insl__tbl">
              <caption className="sr-only">เครื่องวัดทั้งหมด ค่า PGA {scopeText}</caption>
              <thead>
                <tr>
                  {INS_COLS.map(({ key, label }) => {
                    const on = sort.key === key;
                    return (
                      <th
                        key={key}
                        scope="col"
                        className={`insl__h--${key}`}
                        aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                      >
                        <button type="button" onClick={() => sortBy(key)}>
                          {label}
                          <Icon name={on ? (sort.dir === "asc" ? "chevronUp" : "chevronDown") : "sort"} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const s = SITE_BY_ID.get(r.instrument.siteId)!;
                  return (
                    <tr key={r.instrument.id} onClick={() => open(r)}>
                      <td className="insl__code">
                        <button
                          type="button"
                          aria-label={`${r.instrument.code} เปิด${s.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            open(r);
                          }}
                        >
                          {r.instrument.code}
                        </button>
                      </td>
                      <td className="insl__site">
                        <span>
                          <Icon name={s.size === "ใหญ่" ? "dam" : "water"} className={`insl__kind insl__kind--${s.size === "ใหญ่" ? "dam" : "water"}`} />
                          {s.name}
                        </span>
                      </td>
                      <td className="insl__pos">
                        <span>
                          <PosGlyph position={r.instrument.position} />
                          {r.instrument.position}
                        </span>
                      </td>
                      <td className="insl__prov">{s.province}</td>
                      <td className="insl__office">{s.office}</td>
                      <td className="insl__pga r num">
                        {r.level === "offline" ? (
                          <span className="muted">ไม่มีข้อมูล</span>
                        ) : (
                          <span className="evt__pga">
                            <PgaBar pga={r.pga} level={r.level} />
                            <b>{fmtG(r.pga)}</b>
                          </span>
                        )}
                      </td>
                      <td className="insl__lv">
                        <span className={`evt__lv evt__lv--${r.level}`}>
                          <LevelGlyph level={r.level} size={11} />
                          {LEVEL_TEXT[r.level]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 && (
              <div className="insl__empty">
                <p>ไม่พบเครื่องวัดที่ตรงกับตัวกรอง</p>
                <button type="button" className="btn-ghost" onClick={clear}>
                  ล้างตัวกรอง
                </button>
              </div>
            )}
          </div>
        </div>
        <p className="insl__foot">รหัสสถานี ค่า PGA และสถานะเป็นข้อมูลจำลอง</p>
      </div>
    </dialog>
  );
}

// ---------------------------------------------------------------- right: tool rail (อุทกเหนือ rail tiles) and its panel

type ToolId = "map" | "layers" | "criteria";
const TOOLS: { id: ToolId; label: string; icon: IconName }[] = [
  { id: "map", label: "แผนที่", icon: "map" },
  { id: "layers", label: "แสดงผลแผนที่", icon: "layers" },
  { id: "criteria", label: "เกณฑ์", icon: "info" },
];
const PANEL_LEVELS: Level[] = ["normal", "watch", "alarm", "offline"];
/** Position of a PGA value on the legend bar, in % (log scale over SHAKE_DOMAIN). */
const shakePos = (g: number) => {
  const [lo, hi] = SHAKE_DOMAIN.map(Math.log10);
  return ((Math.log10(g) - lo) / (hi - lo)) * 100;
};
const SHAKE_GRADIENT = `linear-gradient(90deg, ${SHAKE_STOPS.map(([v, c]) => `${c} ${shakePos(v).toFixed(1)}%`).join(", ")})`;

/** Colour key of the shaking surface (log scale, 0.0017–0.3 g; below that, blue). */
function ShakeKey() {
  return (
    <figure className="shake-key">
      <div
        className="shake-key__bar"
        style={{ background: SHAKE_GRADIENT }}
        aria-hidden="true"
      />
      <div className="shake-key__ticks num" aria-hidden="true">
        {SHAKE_TICKS.map(([t, value, label]) => (
          <span
            key={t}
            style={{ "--x": `${shakePos(t)}%` } as React.CSSProperties}
          >
            <b>{value}</b>
            {label}
          </span>
        ))}
      </div>
      <figcaption>
        ความเร่งสูงสุดของพื้นดิน (g) จากเหตุการณ์ที่เลือก
        สีระหว่างเขื่อนเป็นค่าประมาณจาก PGA ที่วัดได้ที่เขื่อน
        น้ำเงินคือไม่เกิน 0.0017 g (ไม่รู้สึก) · แสดงเฉพาะในประเทศไทย · ค่าจำลอง
      </figcaption>
    </figure>
  );
}

const TOOL_HEAD: Record<ToolId, { title: string; sub: string; src: string }> = {
  map: {
    title: "แผนที่ฐานและมุมมอง",
    sub: "Basemap & view · มุมมอง 3 มิติ",
    src: "© Esri, HERE, Garmin, Maxar · © OpenStreetMap contributors · OpenTopoMap · Mapzen · Natural Earth",
  },
  layers: {
    title: "แสดงผลแผนที่",
    sub: "Map display · ข้อมูลที่วาดทับแผนที่",
    src: "แบบจำลองการลดทอนแรงสั่น · จำลอง",
  },
  criteria: {
    title: "เกณฑ์การประเมิน",
    sub: "Assessment criteria · ICOLD",
    src: "เกณฑ์ ICOLD · ข้อมูลจำลอง",
  },
};

/** One white section card inside a tool panel. */
function TCard({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="tcard" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  );
}

function ToolPanel(props: {
  tool: ToolId;
  basemap: BasemapId;
  setBasemap(b: BasemapId): void;
  layers: LayerState;
  setLayers(fn: (l: LayerState) => LayerState): void;
  onClose(): void;
}) {
  const { tool, basemap, setBasemap, layers, setLayers, onClose } = props;
  const head = TOOL_HEAD[tool];
  const icon = TOOLS.find((t) => t.id === tool)!.icon;
  return (
    <section className="tpanel" id="tool-panel" aria-labelledby="tpanel-title">
      <header className="tpanel__head">
        <span className="tpanel__icon" aria-hidden="true">
          <Icon name={icon} />
        </span>
        <div className="tpanel__ttl">
          <h2 id="tpanel-title">{head.title}</h2>
          <p>{head.sub}</p>
        </div>
        <button
          className="tpanel__close"
          onClick={onClose}
          aria-label="ปิดแผงเครื่องมือ"
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="tpanel__body">
        {tool === "map" && (
          <>
            <TCard title="แผนที่ฐาน" id="bm-title">
              <div
                className="bmgrid"
                role="radiogroup"
                aria-labelledby="bm-title"
              >
                {BASEMAPS.map((b) => (
                  <button
                    key={b.id}
                    role="radio"
                    aria-checked={basemap === b.id}
                    onClick={() => setBasemap(b.id)}
                    className={`bm bm--${b.id}`}
                  >
                    <i aria-hidden="true" />
                    {b.label}
                  </button>
                ))}
              </div>
            </TCard>
            <TCard title="มุมมอง">
              <Switch
                on={layers.terrain}
                label="ภูมิประเทศ 3 มิติ"
                hint="ความสูงจริง ขยาย 1.6 เท่า"
                onChange={() =>
                  setLayers((l) => ({ ...l, terrain: !l.terrain }))
                }
              />
              <Switch
                on={layers.globe}
                label="ลูกโลก"
                hint="มุมมองทรงกลมเมื่อซูมออก"
                onChange={() => setLayers((l) => ({ ...l, globe: !l.globe }))}
              />
              <Switch
                on={layers.focus}
                label="เงานอกพื้นที่ติดตาม"
                hint="ทุกประเทศนอกไทยใต้เงาเดียวกัน ให้ไทยเด่น"
                onChange={() => setLayers((l) => ({ ...l, focus: !l.focus }))}
              />
            </TCard>
          </>
        )}
        {tool === "layers" && (
          <>
            <TCard title="Heatmap" id="heat-title">
              <div
                className="bmseg bmseg--2"
                role="radiogroup"
                aria-labelledby="heat-title"
              >
                {HEAT.map((h) => (
                  <button
                    key={h.id}
                    role="radio"
                    aria-checked={layers.heat === h.id}
                    onClick={() => setLayers((l) => ({ ...l, heat: h.id }))}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
              {layers.heat === "shake" && (
                <>
                  <div className="heat-from">
                    <span id="heat-from">ใช้ค่าจาก</span>
                    <div className="bmseg bmseg--2" role="radiogroup" aria-labelledby="heat-from">
                      {HEAT_FROM.map((h) => (
                        <button
                          key={h.id}
                          role="radio"
                          aria-checked={layers.heatFrom === h.id}
                          onClick={() => setLayers((l) => ({ ...l, heatFrom: h.id }))}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                    <p className="num">
                      {layers.heatFrom === "base"
                        ? `ค่าที่ฐาน ${HEAT_DAMS.base} แห่ง อีก ${HEAT_DAMS.all - HEAT_DAMS.base} แห่งไม่มีข้อมูลที่ฐาน ใช้ค่าสูงสุดแทน`
                        : `ค่าสูงสุดของแต่ละแห่ง ${HEAT_DAMS.all} แห่ง`}
                    </p>
                  </div>
                  <ShakeKey />
                </>
              )}
            </TCard>
            <TCard title="ข้อมูลบนแผนที่">
              {TOGGLES.filter((t) => t.key !== "focus").map((t) => (
                <Fragment key={t.key}>
                  <Switch
                    on={layers[t.key]}
                    label={t.label}
                    hint={t.hint}
                    onChange={() =>
                      setLayers((l) => ({ ...l, [t.key]: !l[t.key] }))
                    }
                  />
                  {t.key === "ridDams" && layers.ridDams && (
                    <RidKey
                      hidden={layers.ridHidden}
                      onToggle={(size) =>
                        setLayers((l) => ({
                          ...l,
                          ridHidden: l.ridHidden.includes(size)
                            ? l.ridHidden.filter((x) => x !== size)
                            : [...l.ridHidden, size],
                        }))
                      }
                    />
                  )}
                  {t.key === "faults" && layers.faults && (
                    <FaultKey
                      hidden={layers.faultsHidden}
                      onToggle={(zone) =>
                        setLayers((l) => ({
                          ...l,
                          faultsHidden: l.faultsHidden.includes(zone)
                            ? l.faultsHidden.filter((z) => z !== zone)
                            : [...l.faultsHidden, zone],
                        }))
                      }
                    />
                  )}
                </Fragment>
              ))}
            </TCard>
          </>
        )}
        {tool === "criteria" && (
          <>
            <TCard title="ระดับผลกระทบ ICOLD (ค่า PGA ที่เขื่อน)">
              <ul className="crit">
                {PANEL_LEVELS.map((l) => (
                  <li key={l} className={`crit__row crit__row--${l}`}>
                    <LevelGlyph level={l} />
                    <span>
                      {LEVEL_TEXT[l]} <small>{LEVEL_EN[l]}</small>
                    </span>
                    <span className="num">{LEVEL_RULE[l]}</span>
                  </li>
                ))}
              </ul>
            </TCard>
            <TCard title="ขนาดแผ่นดินไหวและรัศมีตรวจสอบ" id="mag-title">
              <div className="radius-head" aria-hidden="true">
                <span>ขนาด (Magnitude)</span>
                <span>รัศมี ICOLD</span>
              </div>
              <ul className="radius-list" aria-labelledby="mag-title">
                {MAG_CLASSES.map((m, i) => {
                  const km = icoldRadiusKm(i === 0 ? 3 : m.min);
                  // the map's disc at its size for this class (QUAKE_SIZE_STOPS in map-view.tsx, ×0.75)
                  const px = Math.round(30 * 0.75 * [0.52, 0.64, 0.78, 0.92, 1.08, 1.26][i]);
                  return (
                    <li key={m.label}>
                      <span className="radius__mark" aria-hidden="true">
                        <QuakeDot size={px} colour={m.colour} />
                      </span>
                      <span className="num">M {m.label}</span>
                      <span className="num">
                        {km ? `${km} กม.` : "ไม่ต้องตรวจ"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="age-key age-key--panel">
                <AgeFade size={14} />
              </div>
            </TCard>
            <TCard title="Heatmap ความรุนแรงการสั่น">
              <ShakeKey />
            </TCard>
            {/* the "สัญลักษณ์บนแผนที่" card moved to its own button above the map controls
                (user, 17 Dec 2026): SymbolDock */}
          </>
        )}
      </div>
      <footer className="tpanel__foot">
        ข้อมูลอ้างอิงจาก <b>{head.src}</b>
      </footer>
    </section>
  );
}

/** The map's earthquake disc (quakeDot in site-icons.ts): its magnitude colour, a thin dark edge. */
function QuakeDot({ size, colour, fade = 1, className }: { size?: number; colour: string; fade?: number; className?: string }) {
  return (
    <svg className={className} viewBox="4 4 32 32" width={size} height={size} style={{ flex: "none", opacity: fade }} aria-hidden="true">
      <circle cx="20" cy="20" r="15" fill={colour} stroke="rgba(42,29,8,0.75)" strokeWidth="1.3" />
    </svg>
  );
}

/** How age fades an event (user, 22 Dec 2026): one disc in one colour, repeated from 24 h (solid) to 30 days
 *  (faintest) along the map's own curve, with only the two ends named. */
const AGE_DOTS = 7;
function AgeFade({ size }: { size: number }) {
  const { fromDay, toDay } = QUAKE_FADE;
  return (
    <div className="agefade" role="group" aria-label="ความเข้มของจุดตามเวลา">
      <span className="agefade__dots" aria-hidden="true">
        {Array.from({ length: AGE_DOTS }, (_, i) => (
          <QuakeDot key={i} size={size} colour={MAG_CLASSES[2].colour} fade={quakeFade(fromDay + ((toDay - fromDay) * i) / (AGE_DOTS - 1))} />
        ))}
      </span>
      <span className="agefade__ends">
        <span>{RANGE_TEXT["24h"]} เข้มสุด</span>
        <span>{RANGE_TEXT["30d"]} จางสุด</span>
      </span>
    </div>
  );
}

function MapSymbol({ kind }: { kind: SymbolKind }) {
  // the very badge the map draws, raised and shaded (user, 17 Dec 2026: "สัญลักษณ์ให้เหมือนในแผนที่ด้วย เป็น 3D");
  // the canvas exists only in the browser, so the first (server) paint keeps the flat drawing
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => setUrl(symbolImageUrl(kind)), [kind]);
  if (url) return <img className={`sym sym--img sym--${kind}`} src={url} alt="" aria-hidden="true" draggable={false} />;
  // an earthquake is one disc in its magnitude colour (user, 17 Dec 2026)
  if (kind === "quake") return <QuakeDot className="sym sym--target" colour={MAG_CLASSES[2].colour} />;
  return (
    <svg className={`sym sym--${kind}`} viewBox="0 0 32 32" aria-hidden="true">
      <path d={SHAPE[kind]} />
      <path d={GLYPH[kind]} className="sym__glyph" />
    </svg>
  );
}

/** The other RID dams' blue pin, as the map draws it (the canvas exists only in the browser). */
function RidPin() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => setUrl(symbolImageUrl("rid")), []);
  return url ? <img className="sym sym--img" src={url} alt="" aria-hidden="true" draggable={false} /> : null;
}

/** The other RID dams by RID's own size class (project_size_name in MIS): size value, name, how many, and
 *  how many cells a side its grid icon fills.
 *  The counts are what scripts/build-rid-dams.ts wrote. */
const RID_SIZES = [
  [3, "ใหญ่", 9, 3],
  [2, "กลาง", 434, 2],
  [1, "เล็ก", 908, 1],
] as const;
/** A 3×3 grid filled from its lower left corner: nine cells for large, four for medium, one for small. */
function SizeGrid({ side }: { side: number }) {
  return (
    <svg className="rid-key__grid" viewBox="0 0 20 20" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => {
        const x = i % 3;
        const y = Math.floor(i / 3);
        return <rect key={i} x={1 + x * 6.5} y={1 + y * 6.5} width="5" height="5" rx="1" className={x < side && y > 2 - side ? "is-on" : undefined} />;
      })}
    </svg>
  );
}
/** Size filter: three pills after RID's Data Pooling site (user, 22 Dec 2026, a picture of its size buttons), each
 *  switching its size off and on. The grid alone names the size, in no colour of its own (user: "ไม่ต้องเอาสีมาใส่"). */
function RidKey({ hidden, onToggle }: { hidden: number[]; onToggle(size: number): void }) {
  return (
    <div className="rid-key" role="group" aria-label="กรองเขื่อนและอ่างเก็บน้ำตามขนาด">
      <div className="rid-key__chips">
        {RID_SIZES.map(([size, name, n, side]) => (
          <button key={size} type="button" className="rid-key__chip" aria-pressed={!hidden.includes(size)} onClick={() => onToggle(size)}>
            <span className="rid-key__disc">
              <SizeGrid side={side} />
            </span>
            {damWord(name)}ขนาด{name}
            <small className="num">{n.toLocaleString("th-TH")} แห่ง</small>
          </button>
        ))}
      </div>
    </div>
  );
}

/** One chip per fault zone, in its map colour; a chip switches its zone off and on. */
function FaultKey({
  hidden,
  onToggle,
}: {
  hidden: string[];
  onToggle(zone: string): void;
}) {
  return (
    <ul className="fault-key" aria-label="กลุ่มรอยเลื่อน">
      {FAULT_ZONES.map((z) => (
        <li key={z.zone}>
          <button
            type="button"
            className="fault-key__chip"
            aria-pressed={!hidden.includes(z.zone)}
            style={{ "--fl": z.light } as CSSProperties}
            onClick={() => onToggle(z.zone)}
          >
            <svg viewBox="0 0 18 10" aria-hidden="true">
              <path d="M1 8 L6 5 L10 6 L17 2" />
            </svg>
            {z.zone}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Switch({
  on,
  label,
  hint,
  onChange,
}: {
  on: boolean;
  label: string;
  hint: string;
  onChange(): void;
}) {
  return (
    <button className="tgl" role="switch" aria-checked={on} onClick={onChange}>
      <span>
        {label}
        <small>{hint}</small>
      </span>
      <i className="tgl__track" aria-hidden="true" />
    </button>
  );
}

// ---------------------------------------------------------------- selected event

function useCountUp(target: number, off: boolean, ms = 900) {
  const [v, setV] = useState(off ? target : 0);
  useEffect(() => {
    if (off) {
      setV(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, off, ms]);
  return v;
}

function Trace({ q, siteId }: { q: Quake; siteId: string }) {
  const ins = INSTRUMENTS.filter((i) => i.siteId === siteId && !i.offline).sort(
    (a, b) => pgaFor(q, b.lat, b.lng, b.amp) - pgaFor(q, a.lat, a.lng, a.amp),
  )[0];
  const pts = useMemo(() => {
    if (!ins) return "";
    const w = recordTrace(ins, q, 50, 12);
    const a = w.axes[1].values;
    const m = Math.max(...a.map(Math.abs)) || 1;
    return a
      .map(
        (v, i) =>
          `${((i / (a.length - 1)) * 600).toFixed(1)},${(32 - (v / m) * 26).toFixed(1)}`,
      )
      .join(" ");
  }, [ins, q]);
  if (!ins) return null;
  return (
    <figure className="seis">
      <figcaption>
        <span>คลื่นที่ {SITE_BY_ID.get(siteId)?.name}</span>
        <span className="num">{ins.code} · แกน N</span>
      </figcaption>
      <svg viewBox="0 0 600 64" preserveAspectRatio="none" aria-hidden="true">
        <line className="seis__base" x1="0" x2="600" y1="32" y2="32" />
        <g className="seis__roll">
          <polyline
            points={pts}
            pathLength={1}
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={pts}
            transform="translate(600 0)"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      </svg>
      <i className="seis__pen" aria-hidden="true" />
    </figure>
  );
}

type LeftView = "events" | "gauges";

/** Left view "เหตุการณ์": a floating stack of event cards, newest first (old EWIM's
 *  right-hand list, redrawn). Picking one opens its detail card in the same stack. */
const MAG_STEPS: { v: number; label: string; cls: number }[] = [
  { v: 0, label: "ทุกขนาด", cls: 0 },
  { v: 2, label: "M 2+", cls: 1 },
  { v: 3, label: "M 3+", cls: 2 },
  { v: 4, label: "M 4+", cls: 3 },
];

/** Bangkok calendar days that have at least one event, for the dots under the day numbers */
const QUAKE_DAYS = new Set(QUAKES.map((q) => dayKey(q.time)));
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const fmtMonth = new Intl.DateTimeFormat("th-TH", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});
const pad2 = (n: number) => String(n).padStart(2, "0");
const fmtMonthName = new Intl.DateTimeFormat("th-TH", { timeZone: "UTC", month: "long" });
const fmtMonthShort = new Intl.DateTimeFormat("th-TH", { timeZone: "UTC", month: "short" });
/** Buddhist-era year, as the rest of the UI writes it */
const be = (y: number) => y + 543;
/** the year picker shows 12 years at a time */
const YEAR_PAGE = 12;

/** Two-click range calendar: the first click sets the start, the second the end (either order).
 *  The month and the year in the header open a 12-month and a 12-year grid, so a day years
 *  back is three clicks away instead of a run of the arrows. */
function RangeCalendar(props: {
  id: string;
  value: Days | null;
  max: string;
  marks: Set<string>;
  onPick(d: Days): void;
}) {
  const { id, value, max, marks, onPick } = props;
  const startOf = (k: string) => {
    const [y, m] = k.split("-").map(Number);
    return { y, m: m - 1 };
  };
  const [view, setView] = useState(() => startOf(value?.to ?? max));
  const [anchor, setAnchor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [mode, setMode] = useState<"day" | "month" | "year">("day");
  const [page, setPage] = useState(0); // first year of the year grid
  const grid = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDivElement>(null);

  const first = Date.UTC(view.y, view.m, 1);
  const lead = new Date(first).getUTCDay();
  const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const keyOf = (d: number) => `${view.y}-${pad2(view.m + 1)}-${pad2(d)}`;
  const maxView = startOf(max);
  const atMax = view.y === maxView.y && view.m === maxView.m;
  const shift = (n: number) =>
    setView(({ y, m }) => {
      const t = new Date(Date.UTC(y, m + n, 1));
      return { y: t.getUTCFullYear(), m: t.getUTCMonth() };
    });

  // months and years that hold at least one marked day, for the same blue tint as the days
  const markMonths = useMemo(() => new Set([...marks].map((k) => k.slice(0, 7))), [marks]);
  const markYears = useMemo(() => new Set([...marks].map((k) => Number(k.slice(0, 4)))), [marks]);
  const minYear = Math.min(maxView.y, ...markYears);
  // pages end on the latest year, so the first page always holds "this year"
  const pageOf = (y: number) => maxView.y - (YEAR_PAGE - 1) - Math.floor((maxView.y - y) / YEAR_PAGE) * YEAR_PAGE;

  const focusCur = () =>
    requestAnimationFrame(() =>
      picker.current?.querySelector<HTMLButtonElement>("[aria-current='true']")?.focus(),
    );
  const openMonths = () => {
    setMode("month");
    focusCur();
  };
  const openYears = () => {
    setPage(pageOf(view.y));
    setMode("year");
    focusCur();
  };
  const pickYear = (y: number) => {
    // a later month than the newest allowed falls back to the newest one
    setView(({ m }) => ({ y, m: y === maxView.y ? Math.min(m, maxView.m) : m }));
    setMode("month");
    focusCur();
  };
  const pickMonth = (m: number) => {
    setView(({ y }) => ({ y, m }));
    setMode("day");
  };
  const stepPick = (dir: -1 | 1) =>
    mode === "year"
      ? setPage((p) => p + dir * YEAR_PAGE)
      : setView(({ y, m }) => {
          const ny = y + dir;
          return { y: ny, m: ny === maxView.y ? Math.min(m, maxView.m) : m };
        });
  const pickKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && mode !== "day") {
      e.stopPropagation();
      setMode(mode === "year" ? "month" : "day");
      if (mode === "year") focusCur();
      return;
    }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
    if (!step || mode === "day") return;
    const cells = [...(picker.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    const at = cells.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    const next = cells[at + step];
    if (next && !next.disabled) next.focus();
  };

  // live span: while picking, anchor→hover; otherwise the applied value
  const end = anchor ? (hover ?? anchor) : null;
  const span = anchor
    ? { from: anchor < end! ? anchor : end!, to: anchor < end! ? end! : anchor }
    : value;
  // Esc while a start day is set drops it, so a wrong first click is undone without picking an end; caught
  // on the way down, wherever focus is, so it does not also close the filter panel
  useEffect(() => {
    if (!anchor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAnchor(null);
      setHover(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [anchor]);
  // the day the step tip sits on while a start is set: the one under the pointer, else the start
  const tipKey = anchor ? (hover ?? anchor) : null;
  const spanDays =
    anchor && tipKey
      ? Math.abs(Date.parse(`${tipKey}T00:00:00Z`) - Date.parse(`${anchor}T00:00:00Z`)) / DAY_MS + 1
      : 0;

  const pick = (k: string) => {
    if (!anchor) {
      setAnchor(k);
      return;
    }
    onPick(anchor <= k ? { from: anchor, to: k } : { from: k, to: anchor });
    setAnchor(null);
    setHover(null);
  };

  const move = (e: React.KeyboardEvent<HTMLButtonElement>, k: string) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[
      e.key
    ];
    if (!step) return;
    e.preventDefault();
    const t = new Date(Date.parse(`${k}T00:00:00Z`) + step * DAY_MS);
    const nk = t.toISOString().slice(0, 10);
    if (nk > max) return;
    if (t.getUTCMonth() !== view.m)
      setView({ y: t.getUTCFullYear(), m: t.getUTCMonth() });
    if (anchor) setHover(nk);
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector<HTMLButtonElement>(`[data-day="${nk}"]`)
        ?.focus(),
    );
  };

  return (
    <div className="rcal" id={id} data-mode={mode} onKeyDown={pickKey}>
      <div className="rcal__head">
        <button
          type="button"
          className="rcal__nav"
          aria-label={
            mode === "day" ? "เดือนก่อนหน้า" : mode === "month" ? "ปีก่อนหน้า" : "ช่วงปีก่อนหน้า"
          }
          disabled={mode === "year" ? page <= minYear : mode === "month" && view.y <= minYear}
          onClick={() => (mode === "day" ? shift(-1) : stepPick(-1))}
        >
          <Icon name="chevL" />
        </button>
        <div className="rcal__title" aria-live="polite">
          {mode === "day" && (
            <>
              <button
                type="button"
                className="rcal__pickbtn"
                aria-label={`เลือกเดือน, ตอนนี้ ${fmtMonth.format(first)}`}
                onClick={openMonths}
              >
                {fmtMonthName.format(first)}
                <Icon name="chevronDown" />
              </button>
              <button
                type="button"
                className="rcal__pickbtn num"
                aria-label={`เลือกปี, ตอนนี้ พ.ศ. ${be(view.y)}`}
                onClick={openYears}
              >
                {be(view.y)}
                <Icon name="chevronDown" />
              </button>
            </>
          )}
          {mode === "month" && (
            <button
              type="button"
              className="rcal__pickbtn num"
              aria-label={`เลือกปี, ตอนนี้ พ.ศ. ${be(view.y)}`}
              onClick={openYears}
            >
              พ.ศ. {be(view.y)}
              <Icon name="chevronDown" />
            </button>
          )}
          {mode === "year" && (
            <strong className="num">
              {be(page)} – {be(page + YEAR_PAGE - 1)}
            </strong>
          )}
        </div>
        <button
          type="button"
          className="rcal__nav"
          aria-label={mode === "day" ? "เดือนถัดไป" : mode === "month" ? "ปีถัดไป" : "ช่วงปีถัดไป"}
          disabled={
            mode === "day" ? atMax : mode === "month" ? view.y >= maxView.y : page + YEAR_PAGE > maxView.y
          }
          onClick={() => (mode === "day" ? shift(1) : stepPick(1))}
        >
          <Icon name="chevR" />
        </button>
      </div>
      {mode !== "day" && (
        <div className="rcal__pick" ref={picker} role="group" aria-label={mode === "month" ? "เดือน" : "ปี"}>
          {mode === "month"
            ? Array.from({ length: 12 }, (_, m) => {
                const off = view.y > maxView.y || (view.y === maxView.y && m > maxView.m);
                const ev = markMonths.has(`${view.y}-${pad2(m + 1)}`);
                const d = Date.UTC(view.y, m, 1);
                return (
                  <button
                    key={m}
                    type="button"
                    className={[
                      "rcal__cell",
                      ev && "has-ev",
                      view.y === maxView.y && m === maxView.m && "is-today",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    disabled={off}
                    aria-current={m === view.m}
                    aria-label={`${fmtMonth.format(d)}${ev ? " · มีเหตุการณ์" : ""}`}
                    onClick={() => pickMonth(m)}
                  >
                    {fmtMonthShort.format(d)}
                  </button>
                );
              })
            : Array.from({ length: YEAR_PAGE }, (_, i) => {
                const y = page + i;
                const ev = markYears.has(y);
                return (
                  <button
                    key={y}
                    type="button"
                    className={["rcal__cell num", ev && "has-ev", y === maxView.y && "is-today"]
                      .filter(Boolean)
                      .join(" ")}
                    disabled={y > maxView.y}
                    aria-current={y === view.y}
                    aria-label={`พ.ศ. ${be(y)}${ev ? " · มีเหตุการณ์" : ""}`}
                    onClick={() => pickYear(y)}
                  >
                    {be(y)}
                  </button>
                );
              })}
        </div>
      )}
      {mode === "day" && (
      <div
        className="rcal__grid"
        ref={grid}
        onPointerLeave={() => setHover(null)}
      >
        {WEEKDAYS.map((w) => (
          <span key={w} className="rcal__wd" aria-hidden="true">
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`l${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const k = keyOf(i + 1);
          const off = k > max;
          const inSpan = !!span && k >= span.from && k <= span.to;
          const isFrom = !!span && k === span.from;
          const isTo = !!span && k === span.to;
          const cls = [
            "rcal__day",
            inSpan && "is-in",
            isFrom && "is-from",
            isTo && "is-to",
            k === anchor && "is-anchor",
            k === max && "is-today",
            marks.has(k) && "has-ev",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={k}
              type="button"
              data-day={k}
              className={cls}
              disabled={off}
              aria-pressed={isFrom || isTo}
              aria-label={`${thaiDate(dayStart(k))}${marks.has(k) ? " · มีเหตุการณ์" : ""}`}
              onClick={() => pick(k)}
              onPointerEnter={() => anchor && setHover(k)}
              onFocus={() => anchor && setHover(k)}
              onKeyDown={(e) => move(e, k)}
            >
              {i + 1}
              {k === tipKey && (
                // the next step, at the day under the pointer (user, 21 Dec 2026: people did not know
                // a second click was needed). Above the day, below it on the first row; pinned to the
                // card's edge in the outer columns
                <span
                  className={[
                    "rcal__tip",
                    (lead + i) / 7 < 1 && "is-below",
                    (lead + i) % 7 <= 1 && "is-start",
                    (lead + i) % 7 >= 5 && "is-end",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  aria-hidden="true"
                >
                  {k === anchor ? (
                    <>
                      <b>วันเริ่ม</b> กดวันสิ้นสุดต่อ
                    </>
                  ) : (
                    <>
                      <b className="num">{spanDays} วัน</b> กดเพื่อเลือกช่วงนี้
                    </>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
      )}
      <p className="rcal__hint" aria-live="polite">
        {mode === "year"
          ? "เลือกปี · ช่องสีฟ้ามีเหตุการณ์"
          : mode === "month"
            ? "เลือกเดือน · ช่องสีฟ้ามีเหตุการณ์"
            : anchor
              ? `เริ่ม ${thaiDate(dayStart(anchor))} · กดวันสิ้นสุด · Esc ยกเลิก`
              : "กดวันเริ่ม แล้วกดวันสิ้นสุด · ช่องสีฟ้ามีเหตุการณ์"}
      </p>
    </div>
  );
}

/** One line of text that, when it does not fit, glides left to show the rest and back
 *  again, instead of ending in "…". */
function Marquee({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const inner = el.firstElementChild as HTMLElement | null;
      const next = inner ? Math.max(0, inner.scrollWidth - el.clientWidth) : 0;
      // a change of a pixel or two is not worth restarting the glide for
      setShift((cur) => (Math.abs(next - cur) < 3 ? cur : next));
    };
    measure();
    // cards glide wider and narrower on hover; measuring every frame of that restarted the glide each
    // frame (user, 13 Dec 2026: "กระตุกมาก"). Measure once the box has stopped changing.
    let t = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t);
      t = window.setTimeout(measure, 220);
    });
    ro.observe(el);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
    };
  }, [text]);
  return (
    <strong
      ref={box}
      className={`mq${shift > 2 ? " is-long" : ""}`}
      title={shift > 2 ? text : undefined}
      style={
        {
          "--mq-shift": `${-shift - 4}px`,
          "--mq-dur": `${Math.max(5, 3 + shift / 22)}s`,
        } as React.CSSProperties
      }
    >
      <span className="mq__in" key={shift}>
        {text}
      </span>
    </strong>
  );
}

/** Order of the event cards: newest first (default; user, 22 Dec 2026), biggest first, or shallowest first. */
type Order = "mag" | "time" | "depth";
const DEFAULT_ORDER: Order = "time";
const ORDER: Record<Order, { label: string; short: string; cmp(a: Quake, b: Quake): number }> = {
  mag: { label: "ขนาดใหญ่", short: "ขนาด", cmp: (a, b) => b.mag - a.mag || b.time - a.time },
  time: { label: "ล่าสุด", short: "เวลาล่าสุด", cmp: (a, b) => b.time - a.time },
  depth: { label: "ตื้นสุด", short: "ความลึกตื้นสุด", cmp: (a, b) => a.depthKm - b.depthKm || b.mag - a.mag },
};

/**
 * The event filter's panel: order (the list only), time window or a span of days, and a magnitude floor.
 * Used by the list's filter (the event detail no longer carries one: user, 21 Dec 2026).
 */
function EventFilterBody(props: {
  range: Range;
  setRange(r: Range): void;
  days: Days | null;
  setDays(d: Days | null): void;
  minMag: number;
  setMinMag(m: number): void;
  count: number;
  order?: Order;
  setOrder?(o: Order): void;
  onClose(): void;
}) {
  const { range, setRange, days, setDays, minMag, setMinMag, count, order, setOrder, onClose } = props;
  const [calOpen, setCalOpen] = useState(false);
  const filtered = days !== null || range !== DEFAULT_RANGE || minMag > 0;
  return (
    <div className="tpanel qpanel">
      <header className="tpanel__head">
        <span className="tpanel__icon" aria-hidden="true">
          <Icon name="filter" />
        </span>
        <div className="tpanel__ttl">
          <h2>ตัวกรองเหตุการณ์</h2>
          <p>Event filter · {order ? "การเรียง ช่วงเวลา และขนาด" : "ช่วงเวลาและขนาด"}</p>
        </div>
        <button type="button" className="tpanel__close" aria-label="ปิดตัวกรอง" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <div className="tpanel__body">
        {order && setOrder && (
          <TCard title="เรียงลำดับ" id="qf-order">
            <div className="seg" role="radiogroup" aria-labelledby="qf-order">
              {(Object.keys(ORDER) as Order[]).map((o) => (
                <button key={o} role="radio" aria-checked={order === o} onClick={() => setOrder(o)}>
                  <span>{ORDER[o].label}</span>
                </button>
              ))}
            </div>
          </TCard>
        )}
        <TCard title="ช่วงเวลา" id={order ? "qf-range" : "ef-range"}>
          <div className="seg" role="radiogroup" aria-labelledby={order ? "qf-range" : "ef-range"}>
            {(Object.keys(RANGE_TEXT) as Range[]).map((r) => (
              <button
                key={r}
                role="radio"
                aria-checked={!days && range === r}
                onClick={() => {
                  setRange(r);
                  setDays(null);
                  setCalOpen(false);
                }}
              >
                <span>{RANGE_TEXT[r]}</span>
              </button>
            ))}
          </div>
          <p className="qpanel__or">หรือเลือกช่วงวันที่</p>
          <button
            type="button"
            className={`qdates${days ? " is-on" : ""}`}
            aria-expanded={calOpen}
            aria-controls={order ? "ev-cal" : "ef-cal"}
            onClick={() => setCalOpen((o) => !o)}
          >
            <Icon name="calendar" />
            <span>{days ? daysText(days) : "เลือกวันเริ่มต้นและวันสิ้นสุด"}</span>
          </button>
          {calOpen && (
            <RangeCalendar
              id={order ? "ev-cal" : "ef-cal"}
              value={days}
              max={dayKey(DEMO_NOW)}
              marks={QUAKE_DAYS}
              onPick={(d) => {
                setDays(d);
                setCalOpen(false);
              }}
            />
          )}
        </TCard>
        <TCard title="ขนาดขั้นต่ำ (Magnitude)" id={order ? "qf-mag" : "ef-mag"}>
          <div className="seg seg--mag" role="radiogroup" aria-labelledby={order ? "qf-mag" : "ef-mag"}>
            {MAG_STEPS.map((m) => (
              <button key={m.v} role="radio" aria-checked={minMag === m.v} onClick={() => setMinMag(m.v)}>
                {m.v > 0 && <i className={`mag--${m.cls}`} aria-hidden="true" />}
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </TCard>
      </div>
      <footer className="tpanel__foot qpanel__foot">
        <span className="num">
          แสดง <b>{count}</b> เหตุการณ์
        </span>
        {/* always in its place (user, 21 Dec 2026: it read as gone while nothing was set); greyed out
            until there is something to clear. Same reset as the × beside the list's filter chip */}
        <button
          type="button"
          className="qfilter__reset"
          disabled={!filtered && (!order || order === DEFAULT_ORDER)}
          onClick={() => {
            setRange(DEFAULT_RANGE);
            setDays(null);
            setCalOpen(false);
            setMinMag(0);
            setOrder?.(DEFAULT_ORDER);
          }}
        >
          ล้างตัวกรอง
        </button>
      </footer>
    </div>
  );
}

function EventStack(props: {
  quakes: Quake[];
  range: Range;
  setRange(r: Range): void;
  days: Days | null;
  setDays(d: Days | null): void;
  minMag: number;
  setMinMag(m: number): void;
  selected: Quake | null;
  /** the card to show as selected: set on the press, ahead of `selected` */
  pickedId: string | null;
  reducedMotion: boolean;
  onSelectQuake(id: string): void;
  onSelectSite(id: string): void;
}) {
  const {
    quakes,
    range,
    setRange,
    days,
    setDays,
    minMag,
    setMinMag,
    selected: q,
    pickedId,
    reducedMotion,
    onSelectQuake,
    onSelectSite,
  } = props;
  const [filterOpen, setFilterOpen] = useState(false);
  const filtered = days !== null || range !== DEFAULT_RANGE || minMag > 0;
  const popRef = useRef<HTMLDivElement>(null);
  const fbtnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || fbtnRef.current?.contains(t)) return;
      // the event brief and the right-hand pane make room for the popover, so a press in them leaves it
      // open: closing would slide the button away from under the pointer before the click lands
      if (t instanceof Element && t.closest(".ebrief, #tool-panel")) return;
      setFilterOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setFilterOpen(false);
      fbtnRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [filterOpen]);
  const [detail, setDetail] = useState(false);
  const [order, setOrder] = useState<Order>(DEFAULT_ORDER);
  const selId = pickedId;
  const firstId = useRef(selId);
  useEffect(() => {
    if (selId && selId !== firstId.current)
      document
        .querySelector(`.qcard[data-id="${selId}"]`)
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    firstId.current = selId;
  }, [selId]);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [detail, range, days, minMag, order]);
  const byMag = useMemo(
    () => [...quakes].sort(ORDER[order].cmp),
    [quakes, order],
  );
  return (
    <section className="lstack" id="left-view" aria-labelledby="lstack-title">
      {/* list head (user, 16 Dec 2026: "พื้นหลัง โปร่งใส ... ให้ text เหตุการณ์แผ่นดินไหว เด่นๆ ... ใช้พื้นที่
          ความสูง น้อยกว่านี้"): one see-through glass bar, one line. The title leads with the count as a
          blue tag beside it; the filter button names the window it is showing, so the old summary line
          lives in the control that changes it */}
      <header className="lstack__head lstack__head--glass">
        <h2 id="lstack-title" className="lstack__name">
          เหตุการณ์แผ่นดินไหว
          <span className="lstack__count num">
            {quakes.length}
            <span className="sr-only"> ครั้ง</span>
          </span>
        </h2>
        {/* a set filter gets a × joined to the chip, so going back to the default list is one click
            without opening the panel (user, 21 Dec 2026) */}
        <div className={`fgroup${filtered ? " has-clear" : ""}`}>
        <button
          ref={fbtnRef}
          className={`fbtn${filtered ? " is-on" : ""}`}
          onClick={() => setFilterOpen((o) => !o)}
          aria-expanded={filterOpen}
          aria-controls="ev-filter"
          aria-label={`ตัวกรอง: ${days ? daysText(days) : RANGE_TEXT[range]}${minMag > 0 ? ` · M ${minMag}+` : ""} · เรียงตาม${ORDER[order].short}`}
          title={`${days ? daysText(days) : `${RANGE_TEXT[range]}ล่าสุด`}${minMag > 0 ? ` · M ${minMag}+` : ""} · เรียงตาม${ORDER[order].short}`}
        >
          <Icon name="filter" />
          {/* the button reads out the filter itself (window, then any magnitude floor) instead of a count */}
          <span className="fbtn__scope num" aria-hidden="true">
            {days ? daysChip(days) : RANGE_TEXT[range]}
            {minMag > 0 && ` M${minMag}+`}
          </span>
        </button>
        {filtered && (
          <button
            type="button"
            className="fclear"
            aria-label="ล้างตัวกรอง"
            title="ล้างตัวกรอง"
            onClick={() => {
              setRange(DEFAULT_RANGE);
              setDays(null);
              setMinMag(0);
              setOrder(DEFAULT_ORDER);
              fbtnRef.current?.focus();
            }}
          >
            <Icon name="close" />
          </button>
        )}
        </div>
      </header>
      <div
        className="qfilter"
        id="ev-filter"
        role="dialog"
        aria-label="ตัวกรองเหตุการณ์"
        data-open={filterOpen}
        inert={!filterOpen}
        ref={popRef}
      >
        <EventFilterBody
          range={range}
          setRange={setRange}
          days={days}
          setDays={setDays}
          minMag={minMag}
          setMinMag={setMinMag}
          count={quakes.length}
          order={order}
          setOrder={setOrder}
          onClose={() => {
            setFilterOpen(false);
            fbtnRef.current?.focus();
          }}
        />
      </div>
      <div
        className={`lstack__scroll${detail ? " is-detail" : ""}`}
        ref={scrollRef}
      >
        {detail && q ? (
          <>
            <button className="evback" onClick={() => setDetail(false)}>
              <Icon name="back" />
              รายการเหตุการณ์
            </button>
            <EventHero
              key={q.id}
              q={q}
              reducedMotion={reducedMotion}
              onSelectSite={onSelectSite}
            />
          </>
        ) : quakes.length === 0 ? (
          <div className="lstack__empty" role="status">
            <p className="lstack__empty-title">ไม่มีเหตุการณ์ในช่วงนี้</p>
            <p className="lstack__empty-sub">ลองขยายช่วงเวลา หรือลดขนาดขั้นต่ำ</p>
            <button
              type="button"
              className="lstack__empty-reset"
              onClick={() => {
                setRange(DEFAULT_RANGE);
                setDays(null);
                setMinMag(0);
                setOrder(DEFAULT_ORDER);
              }}
            >
              ล้างตัวกรอง
            </button>
          </div>
        ) : (
          <ol
            className="qcards"
            key={`${range}|${days ? `${days.from}~${days.to}` : ""}|${minMag}|${order}`}
          >
            {byMag.map((x, i) => (
              <li
                key={x.id}
                style={{ "--i": Math.min(i, 12) } as React.CSSProperties}
              >
                <button
                  className={`qcard${x.id === selId ? " is-sel" : ""}`}
                  data-id={x.id}
                  onClick={() => {
                    // a press only selects; the full detail opens from the brief's "รายละเอียดทั้งหมด" alone
                    // (user, 15 Dec 2026: "กด 2 ครั้งที่ รายการ เปิดรายละเอียดทั้งหมดไม่ได้ ให้มากดที่ กล่องล่างเเทน")
                    if (x.id !== selId) onSelectQuake(x.id);
                  }}
                  aria-current={x.id === selId ? "true" : undefined}
                  aria-label={`${x.place} ขนาด ${x.mag.toFixed(1)}`}
                >
                  <span className="qcard__body">
                    <span className="qcard__l1">
                      <Marquee text={x.place} />
                    </span>
                    <span className="qcard__l2 num">
                      {thaiDateTime(x.time)}
                    </span>
                    <span className="qcard__l3 num">
                      <span className="qtag qtag--depth">
                        <Icon name="depth" />
                        ลึก {x.depthKm} กม.
                      </span>
                      <span
                        className={`qtag qtag--age${DEMO_NOW - x.time < DAY_MS ? " is-new" : ""}`}
                      >
                        <Icon name="clock" />
                        {ago(x.time)}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`qcard__mag mag--${magClass(x.mag)}`}
                    aria-hidden="true"
                  >
                    <small>ขนาด</small>
                    <b className="num">{x.mag.toFixed(1)}</b>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

/** Left view "เครื่องวัด": instrument status as floating cards, one per ICOLD level.
 *  Each level card also hides or shows that level on the map. */
function GaugeStack({
  readings,
  hidden,
  setHidden,
  scopeText,
}: {
  readings: Reading[];
  hidden: Set<Level>;
  setHidden(fn: (h: Set<Level>) => Set<Level>): void;
  scopeText: string;
}) {
  const c = useMemo(() => {
    const m = {} as Record<Level, { ins: number; sites: Set<string> }>;
    for (const l of BAR_LEVELS) m[l] = { ins: 0, sites: new Set() };
    for (const r of readings) {
      m[r.level].ins++;
      m[r.level].sites.add(r.instrument.siteId);
    }
    return m;
  }, [readings]);
  return (
    <section className="lstack" id="left-view" aria-labelledby="gstack-title">
      <header className="lstack__head">
        <div className="lstack__ttl">
          <h2 id="gstack-title">สถานะเครื่องวัด</h2>
          <p className="num">ค่า PGA {scopeText} · กดการ์ดเพื่อซ่อนหรือแสดงบนแผนที่</p>
        </div>
      </header>
      <div className="lstack__scroll">
        <ol className="qcards">
          <li style={{ "--i": 0 } as React.CSSProperties}>
            <div className="gcard gcard--total">
              <span className="gcard__ico" aria-hidden="true">
                <Icon name="dam" />
              </span>
              <span className="gcard__body">
                <strong>เครื่องวัดทั้งหมด</strong>
                <small className="num">
                  {LARGE_COUNT} เขื่อน · {RESERVOIR_COUNT} อ่างเก็บน้ำ
                </small>
              </span>
              <span className="gcard__n">
                <b className="num">{INSTRUMENTS.length}</b>
                <small>เครื่อง</small>
              </span>
            </div>
          </li>
          {BAR_LEVELS.map((l, i) => (
            <li key={l} style={{ "--i": i + 1 } as React.CSSProperties}>
              <button
                className={`gcard gcard--${l}`}
                aria-pressed={!hidden.has(l)}
                title={`กดเพื่อ${hidden.has(l) ? "แสดง" : "ซ่อน"}บนแผนที่`}
                onClick={() =>
                  setHidden((h) => {
                    const n = new Set(h);
                    if (n.has(l)) n.delete(l);
                    else n.add(l);
                    return n;
                  })
                }
              >
                <span className="gcard__ico" aria-hidden="true">
                  <LevelGlyph level={l} />
                </span>
                <span className="gcard__body">
                  <strong>
                    {LEVEL_TEXT[l]}{" "}
                    <span className="gcard__en">{LEVEL_EN[l]}</span>
                  </strong>
                  <small className="num">
                    {LEVEL_RULE[l]} · {c[l].sites.size} แห่ง
                  </small>
                </span>
                <span className="gcard__n">
                  <b className="num">{c[l].ins}</b>
                  <small>{hidden.has(l) ? "ซ่อนอยู่" : "เครื่อง"}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function EventColumn(props: {
  quakes: Quake[];
  range: Range;
  setRange(r: Range): void;
  minMag: number;
  setMinMag(m: number): void;
  selected: Quake;
  reducedMotion: boolean;
  onSelectQuake(id: string): void;
  onSelectSite(id: string): void;
  onOpenAll(): void;
}) {
  const {
    quakes,
    range,
    setRange,
    minMag,
    setMinMag,
    selected: q,
    reducedMotion,
    onSelectQuake,
    onSelectSite,
    onOpenAll,
  } = props;
  const list = quakes;
  // summary list first; the detail opens when an event is picked (here or on the map)
  const [detail, setDetail] = useState(false);
  const firstId = useRef(q.id);
  useEffect(() => {
    if (q.id !== firstId.current) setDetail(true);
    firstId.current = q.id;
  }, [q.id]);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [detail]);
  const open = (id: string) => {
    onSelectQuake(id);
    setDetail(true);
  };
  return (
    <>
      <header className="evcol__head">
        <span className="tpanel__icon" aria-hidden="true">
          <Icon name="wave" />
        </span>
        <div className="tpanel__ttl">
          <h2>เหตุการณ์แผ่นดินไหว</h2>
          <p className="num">
            {quakes.length} ครั้งใน {RANGE_TEXT[range]}
            {quakes.length > 0 && (
              <> · ล่าสุด {ago(Math.max(...quakes.map((x) => x.time)))}</>
            )}
          </p>
        </div>
        <button
          className="linkbtn"
          onClick={onOpenAll}
          aria-haspopup="dialog"
          title="เปิดตารางเหตุการณ์ทั้งหมด"
        >
          <Icon name="table" />
          ทั้งหมด
        </button>
      </header>
      <div
        className={`evcol__scroll${detail ? "" : " is-list"}`}
        ref={scrollRef}
      >
        <TCard title="ช่วงเวลาและขนาด" id="ev-filter-title">
          <div className="evcol__filters">
            <div className="chips" role="radiogroup" aria-label="ช่วงเวลา">
              {(Object.keys(RANGE_TEXT) as Range[]).map((r) => (
                <button
                  key={r}
                  role="radio"
                  aria-checked={range === r}
                  onClick={() => setRange(r)}
                >
                  {RANGE_TEXT[r]}
                </button>
              ))}
            </div>
            <label className="select">
              <span className="sr-only">ขนาดขั้นต่ำ</span>
              <select
                value={minMag}
                onChange={(e) => setMinMag(Number(e.target.value))}
              >
                <option value={0}>ทุกขนาด</option>
                <option value={2}>M 2.0+</option>
                <option value={3}>M 3.0+</option>
                <option value={4}>M 4.0+</option>
              </select>
              <Icon name="chevronDown" />
            </label>
          </div>
        </TCard>
        {detail ? (
          <>
            <button className="evback" onClick={() => setDetail(false)}>
              <Icon name="back" />
              รายการเหตุการณ์
            </button>
            <EventHero
              key={q.id}
              q={q}
              reducedMotion={reducedMotion}
              onSelectSite={onSelectSite}
            />
          </>
        ) : (
          <TCard
            title={`เหตุการณ์ใน ${RANGE_TEXT[range]} (${list.length})`}
            id="ev-list-title"
          >
            {list.length === 0 ? (
              <p className="empty">
                ไม่มีเหตุการณ์ในช่วงนี้ ลองขยายช่วงเวลาหรือลดขนาดขั้นต่ำ
              </p>
            ) : (
              <ol className="evlist">
                {list.map((x) => (
                  <li key={x.id}>
                    <button
                      className={`evrow${x.id === q.id ? " is-sel" : ""}`}
                      onClick={() => open(x.id)}
                      aria-current={x.id === q.id ? "true" : undefined}
                    >
                      <span className={`evrow__mag mag--${magClass(x.mag)}`}>
                        <small>ขนาด</small>
                        <b className="num">{x.mag.toFixed(1)}</b>
                      </span>
                      <span className="evrow__body">
                        <strong>{x.place}</strong>
                        <small className="num">
                          {thaiDateTime(x.time)} · ลึก {x.depthKm} กม.
                        </small>
                        {x.mag >= 4 && <em>ต้องตรวจเขื่อนในรัศมี ICOLD</em>}
                      </span>
                      <span className="evrow__end">
                        <small className="num">{ago(x.time)}</small>
                        <Icon name="chevronDown" />
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </TCard>
        )}
      </div>
    </>
  );
}

function EventHero({
  q,
  reducedMotion,
  onSelectSite,
}: {
  q: Quake;
  reducedMotion: boolean;
  onSelectSite(id: string): void;
}) {
  const mag = useCountUp(q.mag, reducedMotion);
  const R = icoldRadiusKm(q.mag);
  const live = useMemo(() => liveBySite(), []);
  const rows = useMemo(
    () =>
      (
        SITES.map((s) => ({
          s,
          pga: sitePga(s, q, live),
          dist: distanceKm(q.lat, q.lng, s.lat, s.lng),
        })).filter((x) => x.pga !== null) as {
          s: Site;
          pga: number;
          dist: number;
        }[]
      ).sort((a, b) => b.pga - a.pga),
    [q, live],
  );
  const inRadius = R > 0 ? rows.filter((x) => x.dist <= R).length : 0;
  const over = rows.filter((x) => x.pga >= 0.02).length;
  const alarm = rows.filter((x) => x.pga > 0.2).length;
  return (
    <article className="hero" aria-label="เหตุการณ์ที่เลือก">
      <div className="hero__band">
        <div className="hero__head">
          <span className="mag num" aria-label={`ขนาด ${q.mag.toFixed(1)}`}>
            <i className="mag__ring" aria-hidden="true" />
            <i className="mag__ring mag__ring--2" aria-hidden="true" />
            <small>ขนาด</small>
            <span aria-hidden="true">{mag.toFixed(1)}</span>
          </span>
          <div>
            <h3>{q.place}</h3>
            <p className="num">
              {thaiDateTime(q.time)} · {ago(q.time)}
            </p>
            <p className="num">
              ลึก {q.depthKm} กม. · {q.lat.toFixed(3)}°N, {q.lng.toFixed(3)}°E ·{" "}
              {q.source} (จำลอง)
            </p>
          </div>
        </div>
      </div>
      <Trace q={q} siteId={rows[0].s.id} />
      <dl className="hero__facts">
        <div className="fact fact--blue">
          <dt>รัศมี ICOLD</dt>
          <dd>
            {R > 0 ? (
              <>
                <span className="num">{R}</span> กม. · {inRadius} แห่ง
              </>
            ) : (
              "ต่ำกว่า M4.0"
            )}
          </dd>
        </div>
        <div className="fact fact--seis">
          <dt>เกิน 0.02 g</dt>
          <dd>
            {over ? (
              <>
                <span className="num">{over}</span> แห่ง
                {alarm ? ` · เตือนภัย ${alarm}` : ""}
              </>
            ) : (
              "ไม่มี"
            )}
          </dd>
        </div>
      </dl>
      <h3 className="hero__sub">เขื่อนที่รับแรงสั่นมากที่สุด</h3>
      <ol className="impact">
        {rows.slice(0, 3).map(({ s, pga, dist }, i) => {
          const lv = levelFor(pga);
          return (
            <li
              key={s.id}
              style={
                {
                  "--i": i,
                  "--w": `${barPos(pga).toFixed(1)}%`,
                  "--d": `${Math.min(1400, Math.round(dist * 3.2))}ms`,
                } as React.CSSProperties
              }
            >
              <button
                className={`impact__row impact__row--${lv}`}
                onClick={() => onSelectSite(s.id)}
              >
                <LevelGlyph level={lv} />
                <span className="impact__name">
                  {s.name}
                  <small className="num">
                    ห่าง {Math.round(dist)} กม. · จ.{s.province}
                  </small>
                </span>
                <span className="impact__val num">{fmtG(pga)}</span>
                <i className="impact__bar" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

// ---------------------------------------------------------------- bottom: brief of the selected event

// how many of the detail's record-section rows the brief shows (two: user, 22 Dec 2026, "ความสูงลดลง ... เหลือแค่ 2 อัน")
const BRIEF_ROWS = 2;
const fmtClock = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const BRIEF_AXES = ["Z", "N", "E"] as const;
type BriefAxis = (typeof BRIEF_AXES)[number];
/** Bottom brief of the selected event (user, 15 Dec 2026). The waves lead: the Z trace at the three
 *  dams that felt it most, on one time axis from the origin and nearest first, so the eye follows the
 *  P and S arrivals sweeping out from the epicentre. The key figures sit under them, coloured by
 *  status with small dots, no icons and no tinted blocks; "ปิด" clears the event like the card's ✕. */
function EventBrief({
  onHeight,
  folded: startFolded,
  onFold,
  q,
  reducedMotion,
  onOpen,
  onClose,
  onSelectSite,
}: {
  onHeight(h: number): void;
  /** down to its title row on the screen's bottom edge; the event stays selected */
  folded: boolean;
  onFold(folded: boolean): void;
  q: Quake;
  reducedMotion: boolean;
  onOpen(): void;
  onClose(): void;
  onSelectSite(id: string): void;
}) {
  // the same axis and filter controls as the full detail, with its defaults: Z and no filter
  // (user, 15 Dec 2026: "เพิ่ม Filter")
  const [axis, setAxis] = useState<BriefAxis>("Z");
  const [filter, setFilter] = useState<FilterId>("none");
  // the graph holds still and its readings refresh every 5 s (user, 15 Dec 2026, was 3 s), like a feed polled on a timer
  // (user, 15 Dec 2026: "ไม่ต้องขยับแล้ว แต่ให้ Refresh ค่าใหม่ ทุกๆ 3 วิ"). Pointing at the graph
  // holds the current reading; a hidden tab does not refresh. Since 21 Dec 2026 a refresh replays the draw and
  // updates the clock but no longer adds new noise: the traces stay the record the detail draws.
  const [gen, setGen] = useState(0);
  const [stamp, setStamp] = useState("");
  const held = useRef(false);
  // folded here first, so the box moves on the press; the rest of the console (camera padding, panes) follows in a
  // transition instead of holding up the first frames
  const [folded, setFolded] = useState(startFolded);
  const foldedRef = useRef(folded);
  const fold = (to: boolean) => {
    setFolded(to);
    startTransition(() => onFold(to));
  };
  useEffect(() => {
    const clock = () => setStamp(fmtClock.format(new Date()));
    clock();
    const t = setInterval(() => {
      if (document.hidden || held.current || foldedRef.current) return;
      setGen((g) => g + 1);
      clock();
    }, 5000);
    return () => clearInterval(t);
  }, []);
  // the side panes stop above the brief: its height goes on the console as --brief-h
  const ref = useRef<HTMLElement>(null);
  const syncRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    foldedRef.current = folded;
    startTransition(() => syncRef.current());
  }, [folded]);
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.closest<HTMLElement>(".console");
    if (!el || !host) return;
    let lastH = 0;
    // the right-hand tool panel only stops short when the brief actually runs in under it; where the
    // brief ends left of the panel, the panel keeps its full length (user, 15 Dec 2026). The panel's
    // place is fixed by CSS (right: --edge + 78px, 340px wide), so it can be worked out while closed.
    const sync = () => {
      // folding only slides the box (translate), so its layout size never changes: what still shows is its first
      // row, the magnitude and the title. The console adds the open box's gap to --brief-h, so a folded one,
      // which sits on the edge without that gap, gives it back
      const row = [...el.querySelectorAll<HTMLElement>(".ebrief__mag, .ebrief__title")];
      const peek = Math.max(...row.map((x) => x.offsetTop + x.offsetHeight)) + 10;
      el.style.setProperty("--eb-peek", `${peek}px`);
      const shown = foldedRef.current ? peek - (host.clientWidth <= 760 ? 10 : 24) : el.offsetHeight;
      host.style.setProperty("--brief-h", `${shown}px`);
      // only real changes reach the camera (this runs twice a second)
      const h = Math.round(shown / 8) * 8;
      if (h !== lastH) onHeight((lastH = h));
      const edge = parseFloat(getComputedStyle(host).getPropertyValue("--edge")) || 24;
      const toolLeft = window.innerWidth - edge - 78 - 340;
      host.toggleAttribute("data-brief-clash", el.getBoundingClientRect().right + 16 > toolLeft);
    };
    syncRef.current = sync;
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    window.addEventListener("resize", sync);
    // the brief also moves without resizing (the left pane opening or closing): check twice a second
    const iv = setInterval(sync, 500);
    return () => {
      clearInterval(iv);
      ro.disconnect();
      window.removeEventListener("resize", sync);
      host.style.removeProperty("--brief-h");
      host.removeAttribute("data-brief-clash");
    };
  }, []);
  // the rows the event detail's record section opens with, drawn by that same section at a smaller scale
  // (user, 21 Dec 2026: "คือเอารายละเอียดกราฟของที่ทั้งหมดอะมาแสดงที่หน้าแรก แค่ให้สเกลมันเล็กลง"): the nearest
  // instruments with a record, weak signals included as in the detail (user, 22 Dec 2026: "ตรวจสอบเหตุการณ์ทุกอันด้วยที่
  // อยู่หน้าแรก ... ยังมี 2 สถานีอยู่เลย"; it kept to the affected ones); offline ones have no trace to spend a row on, with the detail's window, traces, P/S/PGA marks and band.
  // The brief used to pick the three most shaken dams and draw them itself, so rows, window and marks never matched.
  const recs = useMemo(() => eventRecords(q).filter((r) => r.axes), [q]);
  // kept as one element, so folding does not draw the traces again
  const waves = useMemo(
    () => <RecordSection key={q.id} recs={recs} def="max" mini={{ rows: BRIEF_ROWS, axis, filter, onPick: onSelectSite }} />,
    [q.id, recs, axis, filter, onSelectSite],
  );
  return (
    <section
      ref={ref}
      className={`ebrief${reducedMotion ? " is-still" : ""}`}
      data-folded={folded ? "" : undefined}
      aria-label={`สรุปเหตุการณ์ ${q.place} ขนาด ${q.mag.toFixed(1)}`}
    >
      {/* the pull tab on the box's top edge: it rides down with the box, so the same tab brings it back */}
      <button
        type="button"
        className="ebrief__fold"
        aria-expanded={!folded}
        aria-controls="ebrief-waves"
        onClick={() => fold(!folded)}
        title={folded ? "ขยายกล่องสรุปขึ้นมาอีกครั้ง" : "ย่อกล่องสรุปลงด้านล่าง เหตุการณ์ยังเลือกอยู่"}
      >
        <Icon name="chevronDown" />
        {folded ? "ขยาย" : "ย่อ"}
      </button>
      {/* folded, the whole strip opens the box again; the tab above is the same thing for the keyboard */}
      <header
        className="ebrief__head"
        onClick={(e) => {
          if (folded && !(e.target as Element).closest("button")) fold(false);
        }}
      >
        <span className={`ebrief__mag num mag--${magClass(q.mag)}`} aria-hidden="true">
          {q.mag.toFixed(1)}
        </span>
        <div className="ebrief__title">
          {/* the place takes up to two lines and never glides (user, 21 Dec 2026: the glide caught mid-way read
              as a cut-off name, "ระเทศเมียนมา") */}
          <h2 title={q.place}>{q.place}</h2>
          <p className="num" title={`${thaiDateTime(q.time)} · ${ago(q.time)} · ลึก ${q.depthKm} กม. · ${q.source}`}>
            {thaiDateTime(q.time)} · {ago(q.time)} · ลึก {q.depthKm} กม. · {q.source}
          </p>
        </div>
        <div className="ebrief__acts">
          <div className="ebrief__ctl">
            <div className="evd__seg" role="radiogroup" aria-label="แกนของคลื่น">
              {BRIEF_AXES.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={axis === a} onClick={() => setAxis(a)}>
                  {a}
                </button>
              ))}
            </div>
            <Dropdown
              label="ตัวกรอง"
              value={filter}
              options={FILTERS.map((f) => ({ value: f.id, label: f.label, hint: f.hint }))}
              onChange={setFilter}
              align="end"
            />
          </div>
          <button type="button" className="ebrief__more" onClick={onOpen}>
            รายละเอียดทั้งหมด
          </button>
        </div>
        {/* a round ✕ on the card's top-right corner, as on the event card's medallion (user, 15 Dec 2026) */}
        <button
          type="button"
          className="ebrief__close"
          onClick={onClose}
          aria-label="ปิดเหตุการณ์นี้"
          title="ปิดเหตุการณ์นี้ กลับไปดูทั้งประเทศ"
        >
          <Icon name="close" />
        </button>
      </header>

      <figure
        id="ebrief-waves"
        className="ebrief__waves"
        onMouseEnter={() => (held.current = true)}
        onMouseLeave={() => (held.current = false)}
      >
        <figcaption>
          <span>
            คลื่นแกน {axis}
            {recs.length > 0 && ` · ${Math.min(BRIEF_ROWS, recs.length)} เครื่องวัดที่ใกล้ที่สุด · เรียงจากใกล้ไปไกล`}
          </span>
          <span className="ebrief__live num" title="ชี้ค้างที่กราฟเพื่อหยุดรีเฟรช">
            <i key={gen} className="ebrief__pulse" aria-hidden="true" />
            อัปเดตล่าสุด · {stamp}
          </span>
          {/* the detail's key, in the same words */}
          <span className="ebrief__key" aria-hidden="true">
            <i className="k--p" />P
            <i className="k--s" />S คาดการณ์
            <i className="k--pga" />PGA
            <i className="k--d" />ช่วงสั่นแรง
          </span>
        </figcaption>
        {/* .evd puts the detail's record-section styles in reach; .evd--embed drops the panel's own box */}
        <div className="evd evd--embed">
          {/* with no clear record the section shows its own plain-words reason, the same as the detail's */}
          {waves}
        </div>
      </figure>
    </section>
  );
}

let liveCache: Map<string, Instrument[]> | null = null;
function liveBySite() {
  if (liveCache) return liveCache;
  const m = new Map<string, Instrument[]>();
  for (const i of INSTRUMENTS)
    if (!i.offline) m.set(i.siteId, [...(m.get(i.siteId) ?? []), i]);
  return (liveCache = m);
}

// ---------------------------------------------------------------- dam × event ledger

function Matrix(props: {
  quakes: Quake[];
  selected: Quake | null;
  siteLevel: Map<string, Level>;
  hidden: Set<Level>;
  setHidden(fn: (h: Set<Level>) => Set<Level>): void;
  onSelectQuake(id: string): void;
  onSelectSite(id: string): void;
}) {
  const {
    quakes,
    selected,
    siteLevel,
    hidden,
    setHidden,
    onSelectQuake,
    onSelectSite,
  } = props;
  const live = useMemo(() => liveBySite(), []);
  const scroller = useRef<HTMLDivElement>(null);

  // keep the selected event column in view when the ledger is narrower than its columns
  useEffect(() => {
    const el = scroller.current;
    const th = el?.querySelector<HTMLElement>("thead th.is-sel");
    const corner = el?.querySelector<HTMLElement>(".matrix__corner");
    if (!el || !th || !corner) return;
    const left = th.offsetLeft - corner.offsetWidth;
    if (
      left < el.scrollLeft ||
      th.offsetLeft + th.offsetWidth > el.scrollLeft + el.clientWidth
    )
      el.scrollTo({ left: Math.max(0, left - 8), behavior: "smooth" });
  }, [selected?.id]);

  // columns: the events that shook the network hardest in the window, the selected one always included
  const columns = useMemo(() => {
    const score = (q: Quake) =>
      Math.max(0, ...SITES.map((s) => sitePga(s, q, live) ?? 0));
    const ranked = [...quakes]
      .sort((a, b) => score(b) - score(a))
      .slice(0, MAX_COLUMNS);
    if (selected && !ranked.some((q) => q.id === selected.id))
      ranked.splice(MAX_COLUMNS - 1, 1, selected);
    return ranked.sort((a, b) => b.time - a.time);
  }, [quakes, selected, live]);
  // the event the dam rows are ranked by: the selected one, or with none selected the strongest column
  const basis = useMemo(() => {
    if (selected) return selected;
    const score = (q: Quake) =>
      Math.max(0, ...SITES.map((s) => sitePga(s, q, live) ?? 0));
    return [...columns].sort((a, b) => score(b) - score(a))[0] ?? null;
  }, [selected, columns, live]);

  const counts = useMemo(() => {
    const c = { normal: 0, watch: 0, alarm: 0, offline: 0 } as Record<
      Level,
      number
    >;
    for (const l of siteLevel.values()) c[l]++;
    return c;
  }, [siteLevel]);

  const rows = useMemo(
    () =>
      SITES.filter((s) => !hidden.has(siteLevel.get(s.id)!))
        .map((s) => ({
          s,
          level: siteLevel.get(s.id)!,
          cells: columns.map((q) => sitePga(s, q, live)),
          now: basis ? sitePga(s, basis, live) : null,
          arrive: basis ? distanceKm(basis.lat, basis.lng, s.lat, s.lng) : 0,
        }))
        .sort(
          (a, b) =>
            (a.now === null ? 1 : 0) - (b.now === null ? 1 : 0) ||
            (b.now ?? 0) - (a.now ?? 0),
        ),
    [hidden, siteLevel, columns, basis, live],
  );

  return (
    <div
      className="matrix-wrap"
      role="tabpanel"
      id="panel-ledger"
      aria-labelledby="tab-ledger"
    >
      <div
        className="statuses"
        role="group"
        aria-label="สถานะ 24 ชม. ของเขื่อน กดเพื่อซ่อนหรือแสดง"
      >
        {LEVELS.map((l) => (
          <button
            key={l}
            className={`status status--${l}`}
            aria-pressed={!hidden.has(l)}
            title={`${LEVEL_TEXT[l]}: ${LEVEL_RULE[l]}`}
            onClick={() =>
              setHidden((h) => {
                const n = new Set(h);
                if (n.has(l)) n.delete(l);
                else n.add(l);
                return n;
              })
            }
          >
            <LevelGlyph level={l} />
            {LEVEL_TEXT[l]}
            <span className="num">{counts[l]}</span>
          </button>
        ))}
      </div>
      <div className="matrix-scroll" ref={scroller}>
        <table className="matrix">
          <caption className="sr-only">
            ค่าความเร่งสูงสุด (g) ที่เขื่อนแต่ละแห่งได้รับจากเหตุการณ์แผ่นดินไหว
            เรียงตามเหตุการณ์ที่เลือก
          </caption>
          <thead>
            <tr>
              <th scope="col" className="matrix__corner">
                {rows.length} แห่ง
                <small>ค่า PGA (g) จากแต่ละเหตุการณ์</small>
              </th>
              {columns.map((q) => (
                <th
                  key={q.id}
                  scope="col"
                  className={q.id === selected?.id ? "is-sel" : undefined}
                >
                  <button
                    onClick={() => onSelectQuake(q.id)}
                    aria-pressed={q.id === selected?.id}
                    title={`${q.place} · ${thaiDateTime(q.time)}`}
                  >
                    <span className="num">M{q.mag.toFixed(1)}</span>
                    <small>{shortPlace(q.place)}</small>
                    <small className="num">
                      {thaiDate(q.time).replace(/ \d{4}$/, "")}
                    </small>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="matrix__empty">
                  ซ่อนทุกสถานะอยู่ กดปุ่มสถานะด้านบนเพื่อแสดงอีกครั้ง
                </td>
              </tr>
            )}
            {rows.map(({ s, level, cells, arrive }, ri) => (
              <tr
                key={s.id}
                style={{ "--ri": Math.min(ri, 14) } as React.CSSProperties}
              >
                <th scope="row">
                  <button onClick={() => onSelectSite(s.id)}>
                    <LevelGlyph level={level} />
                    <span>
                      {s.name}
                      <small>
                        จ.{s.province}
                      </small>
                    </span>
                  </button>
                </th>
                {cells.map((p, i) => {
                  const q = columns[i];
                  const lv: Level = p === null ? "offline" : levelFor(p);
                  const sel = q.id === selected?.id;
                  const style = {
                    "--w": `${p === null ? 0 : barPos(p).toFixed(1)}%`,
                    "--d": `${sel ? Math.min(1400, Math.round(arrive * 3.2)) : 0}ms`,
                  } as React.CSSProperties;
                  return (
                    <td
                      key={`${q.id}-${sel ? "sel" : "x"}`}
                      className={`cell cell--${lv}${sel ? " is-sel" : ""}`}
                      style={style}
                    >
                      <i className="cell__bar" aria-hidden="true" />
                      {p === null ? (
                        <span className="sr-only">ออฟไลน์</span>
                      ) : (
                        <>
                          {lv !== "normal" && (
                            <LevelGlyph level={lv} size={9} />
                          )}
                          <span className="num">
                            {p < 0.001
                              ? "<.001"
                              : fmtG(p).replace(/ g$/, "").replace(/^0\./, ".")}
                          </span>
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 0.0001 g → 0 %, 1 g → 100 %, on a log scale. */
function barPos(g: number) {
  return Math.max(
    2,
    Math.min(100, ((Math.log10(Math.max(g, 1e-4)) + 4) / 4) * 100),
  );
}

function shortPlace(place: string) {
  return place
    .replace(/^ตอนเหนือของ/, "")
    .replace(/ ประเทศ.*$/, "")
    .replace(/^ประเทศ/, "")
    .replace(/^พรมแดน/, "")
    .replace(/ จ\..*$/, "");
}

// ---------------------------------------------------------------- event list tab

function EventsTable({
  quakes,
  range,
  selectedId,
  onSelect,
}: {
  quakes: Quake[];
  range: Range;
  selectedId: string;
  onSelect(id: string): void;
}) {
  const exportCsv = () => {
    const head = "เวลา (ไทย),ขนาด,ความลึก (กม.),ละติจูด,ลองจิจูด,บริเวณ,แหล่งข้อมูล";
    const rows = quakes.map((q) =>
      [
        thaiDateTime(q.time),
        q.mag.toFixed(1),
        q.depthKm,
        q.lat,
        q.lng,
        `"${q.place}"`,
        q.source,
      ].join(","),
    );
    const blob = new Blob(["﻿" + [head, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ewim-events-${range}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div
      className="events-wrap"
      role="tabpanel"
      id="panel-events"
      aria-labelledby="tab-events"
    >
      <div className="matrix-scroll">
        <table className="events">
          <caption className="sr-only">
            รายการเหตุการณ์แผ่นดินไหว {RANGE_TEXT[range]}
          </caption>
          <thead>
            <tr>
              <th scope="col">วัน–เวลา</th>
              <th scope="col" className="r">
                ขนาด
              </th>
              <th scope="col" className="r">
                ลึก
              </th>
              <th scope="col">บริเวณศูนย์กลาง</th>
              <th scope="col" className="r">
                ICOLD
              </th>
            </tr>
          </thead>
          <tbody>
            {quakes.length === 0 && (
              <tr>
                <td colSpan={5} className="matrix__empty">
                  ไม่มีเหตุการณ์ในช่วงนี้ ลองขยายช่วงเวลาหรือลดขนาดขั้นต่ำ
                </td>
              </tr>
            )}
            {quakes.map((q) => (
              <tr key={q.id} aria-selected={q.id === selectedId}>
                <td>
                  <button className="row-btn" onClick={() => onSelect(q.id)}>
                    {thaiDate(q.time)}{" "}
                    <span className="muted">{thaiTime(q.time)}</span>
                  </button>
                </td>
                <td className="r num strong">{q.mag.toFixed(1)}</td>
                <td className="r num">{q.depthKm}</td>
                <td>
                  {q.place} <span className="muted">· {q.source}</span>
                </td>
                <td className="r num">
                  {icoldRadiusKm(q.mag) ? `${icoldRadiusKm(q.mag)} กม.` : "–"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-foot">
        <span>ข้อมูลจำลองตามรูปแบบรายงานของ TMD, EMSC และ USGS</span>
        <button className="btn-ghost" onClick={exportCsv}>
          <Icon name="download" />
          ดาวน์โหลด CSV
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- search

function SiteSearch({
  onPick,
  onActive,
}: {
  onPick(id: string): void;
  onActive?(active: boolean): void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => onActive?.(focused || q.trim() !== ""), [focused, q, onActive]);
  const [active, setActive] = useState(0);
  const results = useMemo(() => {
    // found by the MIS name, so a type word typed before it is left out
    const s = q.trim().replace(/^(เขื่อน|อ่างเก็บน้ำ|อ่าง)\s*(?=.)/, "");
    if (!s) return [];
    // a station code from its start, with or without the network's "GS."
    const c = s.toUpperCase().replace(/^GS\.?(?=.)/, "");
    return SITES.filter(
      (x) =>
        x.misName.includes(s) ||
        x.province.includes(s) ||
        INSTRUMENTS.some(
          (i) => i.siteId === x.id && (i.code.startsWith(c) || i.code.slice(3).startsWith(c)),
        ),
    ).slice(0, 8);
  }, [q]);
  const pick = (id: string) => {
    onPick(id);
    setQ("");
    setOpen(false);
  };
  return (
    <div className="search">
      <Icon name="search" className="search__icon" />
      <input
        type="search"
        value={q}
        placeholder="ค้นหาเขื่อน จังหวัด รหัสสถานี"
        aria-label="ค้นหาเขื่อน จังหวัด หรือรหัสสถานี"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="search-list"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => {
          setOpen(true);
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown")
            setActive((a) => Math.min(a + 1, results.length - 1));
          else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
          else if (e.key === "Enter" && results[active])
            pick(results[active].id);
        }}
      />
      {open && q.trim() && (
        <ul className="search__list" id="search-list" role="listbox">
          {results.length === 0 && (
            <li className="search__empty">
              ไม่พบ “{q}” ลองพิมพ์ชื่อเขื่อน จังหวัด หรือรหัสสถานี
            </li>
          )}
          {results.map((s, i) => (
            <li
              key={s.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={() => pick(s.id)}
              onMouseEnter={() => setActive(i)}
            >
              <Icon name="dam" />
              <span>
                {s.name}
                <small>
                  จ.{s.province} ·{" "}
                  {INSTRUMENTS.filter((x) => x.siteId === s.id).map((x) => x.code).join(" ")}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- timeline

/**
 * Magnitude–time plot: one dot per event, across = time, up = magnitude, dot colour and size = its
 * magnitude class (as on the map). Drawn at the container's real pixel width so dots stay round and
 * the labels crisp. The M4 line is where ICOLD inspection starts.
 */
function Timeline({
  quakes,
  range,
  selectedId,
  onSelect,
}: {
  quakes: Quake[];
  range: Range;
  selectedId: string | null;
  onSelect(id: string): void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(340);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setW(Math.max(200, Math.round(e.contentRect.width))),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 118;
  const pad = { l: 30, r: 10, t: 9, b: 20 };
  const plotH = H - pad.t - pad.b;
  const top = Math.max(
    6,
    Math.ceil(Math.max(0, ...quakes.map((q) => q.mag)) + 0.3),
  );
  const bottom = 2;
  const span = RANGE_MS[range];
  const t0 = DEMO_NOW - span;
  const x = (t: number) => pad.l + ((t - t0) / span) * (W - pad.l - pad.r);
  const y = (m: number) =>
    pad.t + (1 - (Math.max(bottom, m) - bottom) / (top - bottom)) * plotH;
  const r = (m: number) => 2.6 + Math.max(0, m - 2) * 1.35;
  const ticks: number[] = [];
  const step =
    range === "24h"
      ? 6 * 3_600_000
      : range === "7d"
        ? 86_400_000
        : 7 * 86_400_000;
  for (let t = DEMO_NOW; t > t0 + step * 0.4; t -= step) ticks.push(t);
  const grid = Array.from({ length: top - bottom + 1 }, (_, i) => bottom + i);
  // small first, so the big events sit on top
  const sorted = [...quakes].sort((a, b) => a.mag - b.mag);
  const sel = quakes.find((q) => q.id === selectedId);
  // keyboard: one tab stop (the selected event, else the latest); arrows step through time
  const byTime = [...quakes].sort((a, b) => a.time - b.time);
  const stopId = sel ? sel.id : byTime[byTime.length - 1]?.id;
  const step2 = (id: string, key: string) => {
    const i = byTime.findIndex((q) => q.id === id);
    const j =
      key === "ArrowRight" || key === "ArrowUp"
        ? Math.min(byTime.length - 1, i + 1)
        : key === "ArrowLeft" || key === "ArrowDown"
          ? Math.max(0, i - 1)
          : key === "Home"
            ? 0
            : key === "End"
              ? byTime.length - 1
              : -1;
    if (j < 0 || j === i) return false;
    const next = byTime[j].id;
    onSelect(next);
    requestAnimationFrame(() =>
      box.current?.querySelector<SVGGElement>(`[data-id="${next}"]`)?.focus(),
    );
    return true;
  };
  return (
    <div className="timeline" ref={box}>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="radiogroup"
        aria-label={`แผ่นดินไหว ${RANGE_TEXT[range]} แกนนอนคือเวลา แกนตั้งคือขนาด ใช้ลูกศรซ้ายขวาเลื่อนตามเวลา`}
      >
        {grid.map((m) => (
          <g
            key={m}
            className={
              m === 4
                ? "timeline__grid timeline__grid--icold"
                : "timeline__grid"
            }
          >
            <line x1={pad.l} x2={W - pad.r} y1={y(m)} y2={y(m)} />
            <text x={pad.l - 6} y={y(m) + 4} textAnchor="end">
              M{m}
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text
            key={t}
            x={x(t)}
            y={H - 5}
            className="timeline__tick"
            textAnchor="middle"
          >
            {range === "24h"
              ? thaiTime(t).replace(" น.", "")
              : thaiDate(t).replace(/ \d{4}$/, "")}
          </text>
        ))}
        {sel && (
          <line
            x1={x(sel.time)}
            x2={x(sel.time)}
            y1={pad.t}
            y2={pad.t + plotH}
            className="timeline__sel"
          />
        )}
        {sorted.map((q) => (
          <g
            key={q.id}
            className={`tdot mag--${magClass(q.mag)}`}
            data-id={q.id}
            aria-checked={q.id === selectedId}
            tabIndex={q.id === stopId ? 0 : -1}
            role="radio"
            aria-label={`M${q.mag.toFixed(1)} ${q.place} ${thaiDateTime(q.time)}`}
            onClick={() => onSelect(q.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(q.id);
              } else if (step2(q.id, e.key)) e.preventDefault();
            }}
          >
            <title>{`M${q.mag.toFixed(1)} · ${q.place} · ${thaiDateTime(q.time)}`}</title>
            <circle
              cx={x(q.time)}
              cy={y(q.mag)}
              r={Math.max(12, r(q.mag) + 3)}
              className="tdot__hit"
            />
            {q.id === selectedId && (
              <circle
                cx={x(q.time)}
                cy={y(q.mag)}
                r={r(q.mag) + 3.5}
                className="tdot__ring"
              />
            )}
            <circle
              cx={x(q.time)}
              cy={y(q.mag)}
              r={r(q.mag)}
              className="tdot__dot"
            />
          </g>
        ))}
      </svg>
      <p className="timeline__note">
        <i aria-hidden="true" />
        ตั้งแต่ M4 ต้องตรวจเขื่อนในรัศมี ICOLD
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- drawer panels

function LevelChip({ level }: { level: Level }) {
  return (
    <span className={`chip chip--${level}`}>
      <LevelGlyph level={level} size={10} />
      {LEVEL_TEXT[level]}
    </span>
  );
}

function PgaScale({ pga, level }: { pga: number; level: Level }) {
  const lo = -4;
  const hi = 0;
  const pos = (g: number) =>
    ((Math.log10(Math.max(g, 1e-4)) - lo) / (hi - lo)) * 100;
  return (
    <div
      className="scale"
      role="img"
      aria-label={`ค่าความเร่งสูงสุด ${fmtG(pga)} อยู่ในระดับ${LEVEL_TEXT[level]}`}
    >
      <div className="scale__bar">
        <span
          className="scale__zone scale__zone--normal"
          style={{ width: `${pos(0.02)}%` }}
        />
        <span
          className="scale__zone scale__zone--watch"
          style={{ width: `${pos(0.2) - pos(0.02)}%` }}
        />
        <span
          className="scale__zone scale__zone--alarm"
          style={{ width: `${100 - pos(0.2)}%` }}
        />
        {level !== "offline" && (
          <span className="scale__mark" style={{ left: `${pos(pga)}%` }} />
        )}
      </div>
      <div className="scale__ticks">
        <span style={{ left: `${pos(0.0001)}%` }}>0.0001</span>
        <span style={{ left: `${pos(0.02)}%` }}>0.02 g</span>
        <span style={{ left: `${pos(0.2)}%` }}>0.2 g</span>
        <span style={{ left: "100%" }}>1 g</span>
      </div>
    </div>
  );
}

function SitePanel({
  siteId,
  readings,
  contextQuake,
  scopeText,
  insId,
  onPickIns,
  onBack,
}: {
  siteId: string;
  readings: Reading[];
  contextQuake: Quake;
  scopeText: string;
  /** an instrument pressed on the map: the pane turns to it */
  insId: string | null;
  onPickIns(id: string): void;
  onBack(): void;
}) {
  const site = SITE_BY_ID.get(siteId)!;
  const [pick, setPick] = useState(() => {
    const live = [...readings]
      .filter((r) => r.level !== "offline")
      .sort((a, b) => b.pga - a.pga);
    if (insId && readings.some((x) => x.instrument.id === insId)) return insId;
    return (live[0] ?? readings[0]).instrument.id;
  });
  // a press on the map's fan or dots turns the pane to that instrument; the pane's pick goes back up so
  // the map rings the same one
  useEffect(() => {
    if (insId && insId !== pick && readings.some((x) => x.instrument.id === insId)) setPick(insId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insId]);
  useEffect(() => {
    if (pick !== insId) onPickIns(pick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick]);
  const r = readings.find((x) => x.instrument.id === pick) ?? readings[0];
  const overall = worstLevel(readings.map((x) => x.level));
  const quakeForWave = r.quake ?? contextQuake;
  return (
    <div className="spanel" aria-labelledby="spanel-title">
      <header className="tpanel__head">
        <span className="tpanel__icon" aria-hidden="true">
          <Icon name="dam" />
        </span>
        <div className="tpanel__ttl">
          <h2 id="spanel-title">{site.name}</h2>
          <p>
            ขนาด{site.size} ·
            จ.{site.province}
          </p>
        </div>
        <button
          className="tpanel__close"
          onClick={onBack}
          aria-label={`ปิดรายละเอียด${damWord(site.size)}`}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="tpanel__body">
      <button className="spanel__back" onClick={onBack}>
        <Icon name="back" /> กลับไปเหตุการณ์ขนาด {contextQuake.mag.toFixed(1)}
      </button>
      <TCard title={`ข้อมูล${damWord(site.size)}`}>
        <div className={`spanel__state lv-${overall}`}>
          <span>สถานะรวม</span>
          <LevelChip level={overall} />
        </div>
      <dl className="facts">
        {site.heightM && (
          <div>
            <dt>ความสูงเขื่อน</dt>
            <dd className="num">{site.heightM} ม.</dd>
          </div>
        )}
        {site.capacity != null && (
          <div>
            <dt>ความจุ</dt>
            <dd className="num">{site.capacity.toLocaleString("th-TH")} ล้าน ลบ.ม.</dd>
          </div>
        )}
        {site.year && (
          <div>
            <dt>สร้างเสร็จ</dt>
            <dd className="num">พ.ศ. {site.year}</dd>
          </div>
        )}
        <div>
          <dt>หน่วยงาน</dt>
          <dd>{site.office}</dd>
        </div>
        <div>
          <dt>เครื่องวัด</dt>
          <dd>{readings.length} เครื่อง</dd>
        </div>
        <div className="facts__wide">
          <dt>พิกัด</dt>
          <dd className="num">
            {site.lat.toFixed(3)}°N, {site.lng.toFixed(3)}°E
          </dd>
        </div>
      </dl>
      </TCard>

      <section className="tcard">
        <h3>เครื่องวัดความเร่ง · ค่าสูงสุด{scopeText}</h3>
        <div className="ins-list" role="radiogroup" aria-label="เลือกเครื่องวัด">
          {readings.map((x) => (
            <button
              key={x.instrument.id}
              role="radio"
              data-lv={x.level}
              aria-checked={x.instrument.id === pick}
              onClick={() => setPick(x.instrument.id)}
            >
              <span className="ins-list__code num">{x.instrument.code}</span>
              <span className="ins-list__pos">{x.instrument.position}</span>
              <span className="ins-list__val num">
                {x.level === "offline" ? "–" : fmtG(x.pga)}
              </span>
              <LevelChip level={x.level} />
            </button>
          ))}
        </div>
      </section>

      {r.level === "offline" ? (
        <section className="tcard">
          <p className="empty">
            เครื่อง {r.instrument.code} ออฟไลน์ ไม่ได้ส่งข้อมูลในช่วง 24 ชม. ที่ผ่านมา
            ควรตรวจสอบการสื่อสารและแหล่งจ่ายไฟที่หัวงาน
          </p>
        </section>
      ) : (
        <>
          <section className="tcard">
            <h3>
              เทียบกับเกณฑ์ ICOLD
              <b className={`spanel__pga num lv-${r.level}`}>{fmtG(r.pga)}</b>
            </h3>
            <PgaScale pga={r.pga} level={r.level} />
          </section>
          <section className="tcard">
            <h3>
              สัญญาณ 3 แกน · {r.instrument.code}
              <small>
                จาก M{quakeForWave.mag.toFixed(1)} {quakeForWave.place} ·{" "}
                {thaiDateTime(quakeForWave.time)}
              </small>
            </h3>
            {/* keyed to the instrument, so a new pick draws its traces in from the left */}
            <div className="spanel__wave" key={`${r.instrument.id}|${quakeForWave.id}`}>
              <Waveform instrument={r.instrument} quake={quakeForWave} />
            </div>
          </section>
        </>
      )}
      </div>
      <footer className="tpanel__foot">
        ข้อมูลอ้างอิงจาก <b>เครื่องวัดความเร่ง (Accelerometer)</b> · ข้อมูลจำลอง
      </footer>
    </div>
  );
}

// How to move the 3D camera, as on the northern hydrology demo (user, 17 Dec 2026: "ใส่การสอนใช้ 3D
// เหมือนอุทกเหนือ แต่เอาไว้ด้านล่าง"). It waits for the opening flight to land, sits at the bottom of
// the map, and goes for good on the first zoom or turn, on ✕, or after a while. An open event brief
// or detail takes the bottom over, so the hint steps aside meanwhile without counting as dismissed.
const HINT_MS = 5000; // 5 s, then it folds into its button (user, 21 Dec 2026: "ให้ 5 วิพอ แล้วก็ซ่อนเข้าไป")
function HintMouse({ press }: { press: "wheel" | "right" }) {
  return (
    <svg className={`mh__mouse is-${press}`} viewBox="0 0 40 56" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
      <rect x="4" y="3" width="32" height="50" rx="16" />
      <path d="M20 3v17M4 20h32" />
      <path className="mh__rb" d="M20 4.2h1A14.8 14.8 0 0 1 34.8 19H20z" stroke="none" />
      <rect className="mh__wheel" x="17.5" y="9" width="5" height="8" rx="2.5" stroke="none" />
    </svg>
  );
}
function MapHint({ away, hidden, reopen, briefFolded }: { away: boolean; hidden: boolean; reopen: number; briefFolded: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // asked for from the button, the hint shows even with a panel open, lifted clear of the event brief at
  // the foot of the map (user, 17 Dec 2026: "แนะนำใช้เมาส์ โดยรายละเอียดทับ"); the landing hint still steps
  // aside for a panel, and nothing shows over the full event detail
  const [lift, setLift] = useState(0);
  const [state, setState] = useState<"wait" | "show" | "gone">("wait");
  const [touch, setTouch] = useState(false);
  // shown on landing (auto) or brought back by the controls' mouse button
  const auto = useRef(true);
  const busy = useRef(false);
  // out: the hint shrinks and flies into the mouse button above Fullscreen, as the symbol key flies into
  // its own (user, 17 Dec 2026: "ถ้าไม่กดอะไร ให้หายไปพร้อมสัญลักษณ์ เพิ่มไอคอนเมนูไว้บนปุ่ม Fullscreen")
  const fold = useCallback(() => {
    const el = ref.current;
    const btn = el?.closest(".console")?.querySelector<HTMLElement>(".mapctl__hint");
    if (!el || busy.current) return;
    if (!btn || symkeyStill() || !el.hasAttribute("data-on")) {
      setState("gone");
      return;
    }
    busy.current = true;
    const { dx, dy, s } = towardBtn(el.getBoundingClientRect(), btn.getBoundingClientRect());
    const anim = el.animate(
      [
        { transform: "translate(-50%, 0)", opacity: 1, filter: "blur(0px)" },
        { transform: `translate(calc(-50% + ${dx * -0.03}px), ${dy * -0.03}px) scale(1.03)`, opacity: 1, offset: 0.18 },
        { transform: `translate(calc(-50% + ${dx}px), ${dy}px) scale(${s})`, opacity: 0, filter: "blur(3px)" },
      ],
      { duration: 560, easing: "cubic-bezier(0.6, 0, 0.8, 0.25)", fill: "forwards" },
    );
    anim.onfinish = () => {
      busy.current = false;
      setState("gone");
      btn.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: 0.4 }, { transform: "scale(1)" }],
        { duration: 420, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    };
  }, []);
  // the hint keeps its own time: it no longer leaves together with the symbol key (user, 21 Dec 2026:
  // "ให้ 5 วิพอ แล้วก็ซ่อนเข้าไป ไม่ต้องไปพร้อมกับเกณฑ์กับสัญลักษณ์บนแผนที่")
  // in again from the button
  useLayoutEffect(() => {
    if (!reopen) return;
    const el = ref.current;
    const btn = el?.closest(".console")?.querySelector<HTMLElement>(".mapctl__hint");
    if (!el) return;
    auto.current = false;
    busy.current = false;
    el.getAnimations().forEach((a) => a.cancel());
    el.style.transition = "none";
    setState("show");
    requestAnimationFrame(() => {
      if (btn && !symkeyStill()) {
        const { dx, dy, s } = towardBtn(el.getBoundingClientRect(), btn.getBoundingClientRect());
        el.animate(
          [
            { transform: `translate(calc(-50% + ${dx}px), ${dy}px) scale(${s})`, opacity: 0, filter: "blur(3px)" },
            { transform: "translate(-50%, 0)", opacity: 1, filter: "blur(0px)" },
          ],
          { duration: 440, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
        );
      }
      requestAnimationFrame(() => (el.style.transition = ""));
    });
  }, [reopen]);
  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    const host = ref.current?.closest<HTMLElement>(".console");
    if (!host) return;
    const landed = () => host.getAttribute("data-intro") === "done";
    // once per page load, as the symbol key: a hot reload of the dev server re-runs this effect
    const w = window as Window & { __ewimHintShown?: boolean };
    const show = () => {
      if (w.__ewimHintShown) return;
      w.__ewimHintShown = true;
      setState("show");
    };
    if (landed()) {
      show();
      return;
    }
    const mo = new MutationObserver(() => {
      if (!landed()) return;
      mo.disconnect();
      show();
    });
    mo.observe(host, { attributes: true, attributeFilter: ["data-intro"] });
    return () => mo.disconnect();
  }, []);
  useEffect(() => {
    if (state !== "show") return;
    const stage = ref.current?.closest(".console")?.querySelector<HTMLElement>(".stage");
    const done = () => fold();
    const onDown = (e: MouseEvent) => {
      if (e.button === 2 || e.ctrlKey) done();
    };
    // the 5 s run on the countdown bar under the hint (its animationend folds it), so pointing at the hint
    // holds it as it holds the symbol key
    stage?.addEventListener("wheel", done, { passive: true });
    stage?.addEventListener("mousedown", onDown);
    stage?.addEventListener("touchstart", done, { passive: true });
    return () => {
      stage?.removeEventListener("wheel", done);
      stage?.removeEventListener("mousedown", onDown);
      stage?.removeEventListener("touchstart", done);
    };
  }, [state, fold]);
  const on = state === "show" && !hidden && (!away || reopen > 0);
  // clear of the event brief when it is up
  useLayoutEffect(() => {
    if (!on) return;
    const host = ref.current?.closest<HTMLElement>(".console");
    const measure = () => {
      const r = host?.querySelector<HTMLElement>(".ebrief")?.getBoundingClientRect();
      const box = host?.getBoundingClientRect();
      // over the brief and the 26px pull tab on it; the box may still be sliding, so its resting place is worked
      // out from what the brief says it shows
      const el = host?.querySelector<HTMLElement>(".ebrief");
      const peek = el && el.dataset.folded !== undefined ? parseFloat(el.style.getPropertyValue("--eb-peek")) : NaN;
      const up = Number.isNaN(peek) ? (box && el ? box.height - el.offsetTop : 0) : peek;
      setLift(r && box && r.height > 0 ? Math.round(up + 40) : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    const brief = host?.querySelector<HTMLElement>(".ebrief");
    if (brief) ro.observe(brief);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [on, away, briefFolded]);
  const items: [string, string, string][] = touch
    ? [
        ["zoom", "ใช้ 2 นิ้วถ่าง-หุบ", "ซูมเข้า-ออก"],
        ["tilt", "ลาก 2 นิ้วขึ้น-ลง", "เอียงมุมกล้อง"],
      ]
    : [
        ["zoom", "เลื่อนลูกกลิ้งเมาส์", "ซูมเข้า-ออก"],
        ["tilt", "คลิกขวาค้างแล้วลาก", "หมุน / เอียงมุมกล้อง"],
      ];
  return (
    <div
      ref={ref}
      className={`mh${touch ? " mh--touch" : ""}`}
      data-on={on ? "" : undefined}
      style={lift ? { bottom: lift } : undefined}
      role="status"
      aria-hidden={!on}
      inert={!on}
    >
      {items.map(([k, a, b], i) => (
        <Fragment key={k}>
          {i > 0 && <span className="mh__sep" aria-hidden="true" />}
          <div className={`mh__item mh__item--${k}`}>
            <div className="mh__art" aria-hidden="true">
              {touch ? (
                <>
                  <span className="mh__f" />
                  <span className="mh__f" />
                </>
              ) : (
                <HintMouse press={k === "zoom" ? "wheel" : "right"} />
              )}
              {k === "tilt" && !touch && (
                <span className="mh__arr">
                  <Icon name="chevL" />
                  <Icon name="chevR" />
                </span>
              )}
            </div>
            <div className="mh__txt">
              <b>{a}</b>
              <span>{b}</span>
            </div>
          </div>
        </Fragment>
      ))}
      <button type="button" className="mh__ok" aria-label="เก็บคำแนะนำเข้าปุ่ม" onClick={fold}>
        <Icon name="close" />
      </button>
      {/* a countdown under the hint, as on the symbol key (user, 21 Dec 2026: "ให้มีหลอดข้างใต้โหลด 5 วิ
          เหมือนตัวป๊อปอัพสัญลักษณ์"); it starts when the hint is on screen */}
      {on && state === "show" && (
        <div className="mh__bar" aria-hidden="true">
          <i style={{ animationDuration: `${HINT_MS}ms` }} onAnimationEnd={fold} />
        </div>
      )}
    </div>
  );
}

// Symbol key on its own button above the map controls (user, 17 Dec 2026: "ย้ายการอธิบายสัญลักษณ์ไปไว้ที่
// ปุ่ม ให้แสดงตอนแรกก่อน แล้วแว๊บเข้าไป" like the Mae Yom station diagram demo). Once the opening flight
// lands it stands beside the controls for a few seconds with a countdown (hover holds it), then shrinks
// and flies into the button; the button opens it again from where it sits, and ✕, a click outside or
// Esc sends it back in.
const SYMKEY_HOLD_MS = 10000; // 4.5 s was too short to read (user, 21 Dec 2026: "เพิ่มเวลา popup สัญลักษณ์")
const symkeyStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function towardBtn(card: DOMRect, btn: DOMRect) {
  return {
    dx: btn.left + btn.width / 2 - (card.left + card.width / 2),
    dy: btn.top + btn.height / 2 - (card.top + card.height / 2),
    s: Math.max(0.04, btn.width / card.width),
  };
}
// one column of rows, as in the Mae Yom station diagram's key (user, 17 Dec 2026: "สัญลักษณ์เรียงลงมา
// แบบ Demo แผนผัง ดีกว่า ดูง่ายกว่า"): a heading per group, the symbol drawn as on the map, its name
// in bold and a short dim note
function SymbolKey() {
  return (
    <div className="skey">
      <section className="skey__sec">
        <h4>เหตุการณ์</h4>
        <div className="skey__row">
          <span className="skey__sw">
            <MapSymbol kind="quake" />
          </span>
          {/* two lines in the narrower card (user, 17 Dec 2026: "ความกว้างน้อยกว่านี้") */}
          <span className="skey__two">
            <b>{SYMBOL_TEXT.quake}</b>
            <span className="skey__dim">ขนาดจุดตามความแรง</span>
            <span className="skey__dim">สีเดิม ยิ่งนานยิ่งจาง</span>
          </span>
        </div>
        <AgeFade size={20} />
      </section>
      {/* one drop for all, เขื่อน or อ่างเก็บน้ำ (that goes by its size, named below): its colour says whether it is measured, its grid how large it is */}
      <section className="skey__sec">
        <h4>เครื่องวัด</h4>
        <div className="skey__row">
          <span className="skey__sw">
            <MapSymbol kind="large" />
          </span>
          <span className="skey__two">
            <b>มีเครื่องวัด</b>
            <span className="skey__dim">ตัวเลข = จำนวนเครื่อง</span>
            <span className="skey__dim">สีหมุดเปลี่ยนตามผลกระทบ</span>
          </span>
        </div>
        <div className="skey__row">
          <span className="skey__sw">
            <RidPin />
          </span>
          <b>ไม่มีเครื่องวัด</b>
        </div>
      </section>
      <section className="skey__sec">
        {/* each size with its own word (user, 22 Dec 2026: "เขียนบอกดีๆด้วยว่าขนาดของเขื่อนหรือว่าอะไร", then
            "แยกกันให้ชัดเจนตามขนาดไปเลย") */}
        <h4 id="skey-sizes">ขนาดตามช่องในหมุด</h4>
        <ul className="skey__sizes" aria-labelledby="skey-sizes">
          {RID_SIZES.map(([size, name, , side]) => (
            <li key={size}>
              <SizeGrid side={side} />
              {damWord(name)}ขนาด{name}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
/** tells the console's layout where the open symbol key starts, so the event brief ends beside it */
function tellSymkey(h: HTMLElement, left: number | null) {
  const v = left === null ? "" : String(Math.round(left));
  if ((h.dataset.symkey ?? "") === v) return;
  if (v) h.dataset.symkey = v;
  else delete h.dataset.symkey;
  window.dispatchEvent(new Event("ewim:symkey"));
}
function SymbolDock() {
  const btnRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [mode, setMode] = useState<"hidden" | "intro" | "open">("hidden");
  const [at, setAt] = useState<CSSProperties>({});
  const [absorbed, setAbsorbed] = useState(0);

  // on the open map left of the right-hand pane (user, 17 Dec 2026, marked: "สัญลักษณ์ให้แสดงตรงนี้"),
  // or left of the button when no pane is open; foot on the controls' foot, lifted just clear of the
  // 3D hint when the two would meet
  const place = useCallback(() => {
    const btn = btnRef.current;
    const h = btn?.closest<HTMLElement>(".console");
    if (!btn || !h) return;
    const box = h.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    const pane = h.querySelector("#tool-panel")?.getBoundingClientRect();
    const rail = h.querySelector(".rail-right")?.getBoundingClientRect();
    const edge = Math.min(b.left, pane?.left ?? Infinity) - 16;
    // up top, level with the right-hand pane's head (user, 17 Dec 2026: "สัญลักษณ์เลื่อนขึ้นบน"), clear of
    // the mouse hint at the foot of the map
    const top = (pane?.top ?? rail?.top ?? b.top) - box.top;
    // beside the button alone, the larger key (21 Dec 2026) would run past the foot of a short screen
    // from the button's top, so there it stands on the controls' foot instead
    const ctl = btn.closest<HTMLElement>(".mapctl")?.getBoundingClientRect();
    // the key is as tall as its content (user, 22 Dec 2026, asked why it had got shorter). It stays out while events
    // are picked, so with an event brief up the brief ends beside it (--symkey-l, read by the console's own layout).
    // Only where that would leave the brief under 600px, or a pane takes the side, does the key stand above the
    // brief and scroll
    const brief = h.querySelector<HTMLElement>(".ebrief");
    const tools = h.querySelector(".rail-tools")?.getBoundingClientRect();
    const card = cardRef.current;
    const W = card?.offsetWidth ?? 290;
    const H = card ? card.offsetHeight + (card.querySelector(".symdock__body")!.scrollHeight - card.querySelector(".symdock__body")!.clientHeight) : 575;
    if (tools && ctl && !pane && box.width > 760) {
      // clear of the tool rail when it reaches up to it
      const x = ctl.bottom - H < tools.bottom + 12 ? Math.min(edge, tools.left - 16) : edge;
      const l = x - W - box.left;
      const col = h.querySelector<HTMLElement>(".lcol");
      const room = l - 36 - ((col?.offsetLeft ?? 0) + (col?.offsetWidth ?? 0) + 20);
      if (!brief || room >= 600) {
        tellSymkey(h, l);
        const foot = Math.max(16, box.bottom - ctl.bottom);
        setAt({ right: box.right - x, bottom: foot, maxHeight: box.height - foot - 96 });
        return;
      }
    }
    tellSymkey(h, null);
    if (brief && tools && box.width > 760) {
      const y = tools.top - box.top;
      const x = Math.min(tools.left, pane?.left ?? Infinity) - 16;
      setAt({ right: box.right - x, top: y, maxHeight: Math.max(150, brief.offsetTop - y - 26) });
    } else if (!pane && !rail && ctl) setAt({ right: box.right - edge, bottom: Math.max(16, box.bottom - ctl.bottom) });
    else setAt({ right: box.right - edge, top: Math.max(16, top) });
  }, []);

  useEffect(() => {
    const h = btnRef.current?.closest<HTMLElement>(".console") ?? null;
    setHost(h);
    if (!h) return;
    let t = 0;
    // once per page load: the dev server's hot reload re-runs this effect on every edit to this file, which
    // popped the key open again and again while the demo was being worked on (user, 21 Dec 2026: "ป๊อปอัพ
    // สัญลักษณ์ ... อยู่ดีๆ ก็เด้งขึ้นมาเองบ่อย"). The flag lives on window, which a hot reload keeps.
    const w = window as Window & { __ewimSymkeyIntro?: boolean };
    const go = () => {
      if (w.__ewimSymkeyIntro) return;
      t = window.setTimeout(() => {
        // set when it actually shows, so the double mount of the dev build does not cancel the only showing
        w.__ewimSymkeyIntro = true;
        place();
        setMode("intro");
      }, 900);
    };
    if (h.getAttribute("data-intro") === "done") {
      go();
      return () => clearTimeout(t);
    }
    const mo = new MutationObserver(() => {
      if (h.getAttribute("data-intro") !== "done") return;
      mo.disconnect();
      go();
    });
    mo.observe(h, { attributes: true, attributeFilter: ["data-intro"] });
    return () => {
      mo.disconnect();
      clearTimeout(t);
    };
  }, [place]);

  // the right-hand pane opening or closing (or the window resizing) while the key is out moves it along
  useEffect(() => {
    if (!host) return;
    if (mode === "hidden") return tellSymkey(host, null);
    // the brief grows once its records are in, so its size is watched too
    const ro = new ResizeObserver(() => place());
    const again = () => {
      ro.disconnect();
      const brief = host.querySelector(".ebrief");
      if (brief) ro.observe(brief);
      place();
    };
    again();
    const mo = new MutationObserver(again);
    mo.observe(host, { childList: true });
    window.addEventListener("resize", again);
    return () => {
      mo.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", again);
    };
  }, [mode, host, place]);

  const dock = useCallback(() => {
    const card = cardRef.current;
    const btn = btnRef.current;
    if (!card || !btn || busy.current) return;
    busy.current = true;
    // the mouse hint, still out from the landing, folds away with it (MapHint listens)
    window.dispatchEvent(new Event("ewim:symdock-dock"));
    const { dx, dy, s } = towardBtn(card.getBoundingClientRect(), btn.getBoundingClientRect());
    const anim = symkeyStill()
      ? card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 })
      : card.animate(
          [
            { transform: "none", opacity: 1, filter: "blur(0px)" },
            { transform: `translate(${dx * -0.03}px, ${dy * -0.03}px) scale(1.03)`, opacity: 1, offset: 0.18 },
            { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.15, filter: "blur(3px)" },
          ],
          { duration: 560, easing: "cubic-bezier(0.6, 0, 0.8, 0.25)" },
        );
    anim.onfinish = () => {
      card.style.opacity = "0";
      busy.current = false;
      setMode("hidden");
      setAbsorbed((n) => n + 1);
    };
  }, []);

  // in: the intro rises where it stands, the open card unfolds out of the button
  useLayoutEffect(() => {
    const card = cardRef.current;
    const btn = btnRef.current;
    if (mode === "hidden" || !card || !btn) return;
    if (symkeyStill()) {
      card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
      return;
    }
    if (mode === "intro") {
      card.animate(
        [
          { transform: "translateY(14px) scale(0.94)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
      return;
    }
    const { dx, dy, s } = towardBtn(card.getBoundingClientRect(), btn.getBoundingClientRect());
    card.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0, filter: "blur(3px)" },
        { transform: "none", opacity: 1, filter: "blur(0px)" },
      ],
      { duration: 440, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }, [mode]);

  useEffect(() => {
    if (mode === "hidden") return;
    // it stays out while the map is used, until its ✕ or its own button (user, 22 Dec 2026: "เวลาคลิกจุดอื่น
    // ไม่ต้องให้ปิดป๊อปอัพไปจนกว่าจะกดกากบาทเอง"); Esc folds it only from inside, as it also closes the panes
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cardRef.current?.contains(document.activeElement) && dock();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, dock]);

  const toggle = () => {
    if (busy.current) return;
    if (mode !== "hidden") return dock();
    place();
    setMode("open");
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="symdock__btn"
        onClick={toggle}
        aria-expanded={mode !== "hidden"}
        aria-controls="symbol-key"
        aria-label="สัญลักษณ์บนแผนที่"
        title="สัญลักษณ์บนแผนที่"
      >
        <Icon name="shapes" />
        {absorbed > 0 && <span key={absorbed} className="symdock__absorb" aria-hidden="true" />}
      </button>
      {host &&
        mode !== "hidden" &&
        createPortal(
          <div className={`symdock symdock--${mode}`} style={at}>
            <div ref={cardRef} id="symbol-key" role="dialog" aria-label="สัญลักษณ์บนแผนที่" className="symdock__card">
              <div className="symdock__head">
                <h3>สัญลักษณ์บนแผนที่</h3>
                <button type="button" className="symdock__close" onClick={dock} aria-label="เก็บเข้าปุ่ม">
                  <Icon name="close" />
                </button>
              </div>
              <div className="symdock__body">
                <SymbolKey />
              </div>
              {mode === "intro" && (
                <div className="symdock__bar" aria-hidden="true">
                  <i style={{ animationDuration: `${SYMKEY_HOLD_MS}ms` }} onAnimationEnd={dock} />
                </div>
              )}
            </div>
          </div>,
          host,
        )}
    </>
  );
}
