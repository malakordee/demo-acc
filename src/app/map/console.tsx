"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  DAM_COUNT,
  FAULT_ZONES,
  DEMO_NOW,
  NETWORK_STATION_COUNT,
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
  type Instrument,
  type Level,
  type Quake,
  type Reading,
  type Site,
  waveform,
} from "@/lib/ewim-data";
import { GLYPH, SHAPE, SYMBOL_TEXT, type SymbolKind } from "./site-icons";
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
import { EventDetail } from "./event-detail";
import "./console.css";
import { asset } from "@/lib/base-path";

/** the map has a light and a dark theme (user, 13 Dec 2026); panes and cards stay light in both.
 *  Light is the default (user, 14 Dec 2026); the key moved to "-2" so a stored "dark" from before no longer wins. */
const THEME_KEY = "ewim-map-theme-2";
type Range = "24h" | "7d" | "30d";
/** the event list opens on the last 7 days (user, 15 Dec 2026); "ล้างตัวกรอง" returns here */
const DEFAULT_RANGE: Range = "7d";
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
  return `${fmtDayShort.format(dayStart(d.from))} – ${thaiDate(dayStart(d.to))}`;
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
const TOGGLES: {
  key: keyof Omit<LayerState, "heat" | "terrain" | "globe" | "faultsHidden">;
  label: string;
  hint: string;
}[] = [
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
    faults: true,
    faultsHidden: [],
    icold: true,
    columns: true,
    terrain: true,
    globe: true,
    focus: true,
  });
  const [tool, setTool] = useState<ToolId | null>("criteria");
  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  const [minMag, setMinMag] = useState(0);
  const [days, setDays] = useState<Days | null>(null);
  const [hidden, setHidden] = useState<Set<Level>>(new Set());
  // nothing is selected when the map opens, and the selection can be cleared (user, 15 Dec 2026)
  const [quakeId, setQuakeId] = useState<string | null>(null);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [left, setLeft] = useState<LeftView | null>("events");
  const [sheet, setSheet] = useState<Tab | null>(null);
  const [theme, setTheme] = useState<MapTheme>("light");
  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);
  const pickTheme = useCallback((t: MapTheme) => {
    setTheme(t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {}
  }, []);
  // wide event detail over the map (sections 1–7 of the poc-fdsn + EWIM merge, user 13 Dec 2026)
  const [evOpen, setEvOpen] = useState(false);
  // the detail needs the map's right side for the event, so the tool panel steps aside
  useEffect(() => {
    if (evOpen) setTool(null);
  }, [evOpen]);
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
    if (window.innerWidth <= 760) {
      setTool(null);
      setLeft(null);
    }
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
  }, [evOpen, sheet, tool, siteId, toggleFullscreen]);

  const allReadings = useMemo(() => computeReadings(), []);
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
    // picking the already selected event (its card or its epicentre on the map) opens the detail
    if (id === quakeId) setEvOpen(true);
    setQuakeId(id);
    setSiteId(null);
    setSheet(null);
    setLeft("events");
  }, [quakeId]);
  // ✕ on the selected card: no event, the map goes back to the whole of Thailand and focus stays
  // on the card that was selected
  const clearQuake = useCallback(() => {
    const was = quakeId;
    setQuakeId(null);
    setEvOpen(false);
    api.current?.resetView();
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`.qcard[data-id="${was}"]`)?.focus(),
    );
  }, [quakeId]);
  const selectSite = useCallback((id: string) => {
    setEvOpen(false);
    setSiteId(id);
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

  // keep the camera's framing clear of the floating parts
  const padding = useMemo(
    () =>
      vw <= 760
        ? { top: 120, left: 0, right: 0, bottom: 300 }
        : {
            top: 84,
            left: evOpen
              ? Math.min(vw * 0.62, 1120) + 40
              : siteId || left
                ? vw <= 1180
                  ? 380
                  : 420
                : 24,
            right: tool ? 400 : 96,
            bottom: 96,
          },
    [vw, tool, left, siteId, evOpen],
  );

  return (
    <div
      className="console"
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
        <SiteSearch onPick={selectSite} />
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
          <button
            className="pill pill--primary"
            onClick={() => setSheet("ledger")}
            aria-haspopup="dialog"
          >
            <Icon name="table" />
            <span className="pill__label">ตารางผลกระทบ</span>
          </button>
        </div>
      </header>

      <div className="lcol" inert={evOpen}>
        <nav className="rail-left" aria-label="เมนูข้อมูล">
          {LEFT_VIEWS.map((v) => (
            <button
              key={v.id}
              className="rtile"
              aria-pressed={!siteId && left === v.id}
              aria-controls="left-view"
              onClick={() => {
                setSiteId(null);
                setLeft(left === v.id && !siteId ? null : v.id);
              }}
            >
              <Icon name={v.icon} />
              <span>{v.label}</span>
            </button>
          ))}
        </nav>

        {siteId ? (
          <aside className="evcol evcol--site" aria-label="รายละเอียดเขื่อน">
            <SitePanel
              key={siteId}
              siteId={siteId}
              readings={allReadings.filter(
                (r) => r.instrument.siteId === siteId,
              )}
              contextQuake={contextQuake}
              onBack={() => setSiteId(null)}
            />
          </aside>
        ) : left === "events" ? (
          <EventStack
            key="events"
            quakes={quakes}
            range={range}
            selected={quake}
            reducedMotion={reducedMotion}
            onSelectQuake={selectQuake}
            onClearQuake={clearQuake}
            onSelectSite={selectSite}
            onOpenDetail={() => setEvOpen(true)}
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

      <StatsBar readings={allReadings} hidden={hidden} setHidden={setHidden} />

      <nav className="rail-tools" aria-label="เครื่องมือแผนที่">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            className="rtile"
            aria-pressed={tool === t.id}
            aria-controls="tool-panel"
            onClick={() => setTool(tool === t.id ? null : t.id)}
          >
            <Icon name={t.icon} />
            <span>{t.label}</span>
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
    </div>
  );
}

function MapBtn({
  icon,
  label,
  onClick,
}: {
  icon: IconName;
  label: string;
  onClick(): void;
}) {
  return (
    <button onClick={onClick} aria-label={label} title={label}>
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

function StatsBar({
  readings,
  hidden,
  setHidden,
}: {
  readings: Reading[];
  hidden: Set<Level>;
  setHidden(fn: (h: Set<Level>) => Set<Level>): void;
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
    <div
      className={`stats${solo ? " has-solo" : ""}`}
      role="group"
      aria-label="สถานะเครื่องวัดใน 24 ชม. กดสถานะเพื่อแสดงเฉพาะสถานะนั้นบนแผนที่"
    >
      <div className="stats__seg">
        <Icon name="dam" />
        <span>เครื่องวัดทั้งหมด</span>
        <strong className="num">{INSTRUMENTS.length}</strong>
        <span>เครื่อง</span>
        <small>
          {DAM_COUNT} เขื่อน · {NETWORK_STATION_COUNT} สถานี
        </small>
      </div>
      {BAR_LEVELS.map((l) => (
        <button
          key={l}
          className={`stats__seg stats__lv stats__lv--${l}`}
          aria-pressed={solo === l}
          title={`${LEVEL_TEXT[l]} (${LEVEL_EN[l]}): ${LEVEL_RULE[l]} · ${stats.c[l].sites.size} แห่ง · ${solo === l ? "กดอีกครั้งเพื่อแสดงทุกสถานะ" : "กดเพื่อแสดงเฉพาะสถานะนี้บนแผนที่"}`}
          onClick={() =>
            setHidden(() =>
              solo === l
                ? new Set()
                : new Set(BAR_LEVELS.filter((x) => x !== l)),
            )
          }
        >
          <LevelGlyph level={l} />
          <span>{LEVEL_TEXT[l]}</span>
          <strong className="num">{stats.c[l].ins}</strong>
          <span>เครื่อง</span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- right: tool rail (อุทกเหนือ rail tiles) and its panel

type ToolId = "map" | "layers" | "criteria";
const TOOLS: { id: ToolId; label: string; icon: IconName }[] = [
  { id: "map", label: "แผนที่", icon: "map" },
  { id: "layers", label: "ชั้นข้อมูล", icon: "layers" },
  { id: "criteria", label: "เกณฑ์", icon: "info" },
];
const PANEL_LEVELS: Level[] = ["normal", "watch", "alarm", "offline"];
/** Position of a PGA value on the legend bar, in % (log scale over SHAKE_DOMAIN). */
const shakePos = (g: number) => {
  const [lo, hi] = SHAKE_DOMAIN.map(Math.log10);
  return ((Math.log10(g) - lo) / (hi - lo)) * 100;
};
const SHAKE_GRADIENT = `linear-gradient(90deg, ${SHAKE_STOPS.map(([v, c, a]) => `color-mix(in srgb, ${c} ${Math.round(a * 100)}%, transparent) ${shakePos(v).toFixed(1)}%`).join(", ")})`;

/** Colour key of the shaking field (log scale, 0.0017–0.3 g; nothing painted below). */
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
        ความเร่งสูงสุดของพื้นดิน (g) ประมาณจากขนาด ความลึก
        และระยะจากจุดศูนย์กลางของเหตุการณ์ที่เลือก ต่ำกว่า 0.0017 g (ไม่รู้สึก) ไม่ระบายสี ·
        แสดงเฉพาะในประเทศไทย · ค่าจำลอง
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
    title: "ชั้นข้อมูลแผนที่",
    sub: "Map layers · ข้อมูลที่วาดทับแผนที่",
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
              {layers.heat === "shake" && <ShakeKey />}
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
                  return (
                    <li key={m.label}>
                      <i
                        className={`radius__dot mag--${i}`}
                        style={
                          { "--s": `${10 + i * 3.4}px` } as React.CSSProperties
                        }
                        aria-hidden="true"
                      />
                      <span className="num">M {m.label}</span>
                      <span className="num">
                        {km ? `${km} กม.` : "ไม่ต้องตรวจ"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <ul
                className="age-key age-key--panel"
                aria-label="ความเข้มของจุดตามเวลา"
              >
                <li>
                  <i className="dot dot--age1" />
                  24 ชม.
                </li>
                <li>
                  <i className="dot dot--age7" />7 วัน
                </li>
                <li>
                  <i className="dot dot--age30" />
                  30 วัน
                </li>
              </ul>
            </TCard>
            <TCard title="Heatmap ความรุนแรงการสั่น">
              <ShakeKey />
            </TCard>
            <TCard title="สัญลักษณ์บนแผนที่">
              <div className="legend symkey">
                <div className="symkey__quake">
                  <MapSymbol kind="quake" />
                  <span>
                    {SYMBOL_TEXT.quake}
                  </span>
                </div>
                <h4 className="symkey__sub">จุดตรวจวัด</h4>
                <ul className="symkey__sites">
                  {(["dam", "reservoir", "sensor"] as SymbolKind[]).map((k) => (
                    <li key={k}>
                      <MapSymbol kind={k} />
                      <span>
                        {k === "sensor" ? "สถานีตรวจวัด" : SYMBOL_TEXT[k]}
                      </span>
                    </li>
                  ))}
                </ul>
                <ul className="symkey__levels" aria-label="สีตามระดับ ICOLD">
                  {LEVEL_KEY.map(([lv, label]) => (
                    <li key={lv}>
                      <i
                        className={`symkey__sw symkey__sw--${lv}`}
                        aria-hidden="true"
                      />
                      {label}
                    </li>
                  ))}
                </ul>
              </div>
            </TCard>
          </>
        )}
      </div>
      <footer className="tpanel__foot">
        ข้อมูลอ้างอิงจาก <b>{head.src}</b>
      </footer>
    </section>
  );
}

/** Fill colours of the site symbols, in the order of the ICOLD levels card. */
const LEVEL_KEY: [Level, string][] = [
  ["normal", "ปกติ"],
  ["watch", "เฝ้าระวัง"],
  ["alarm", "เตือนภัย"],
  ["offline", "ออฟไลน์"],
];

function MapSymbol({ kind }: { kind: SymbolKind }) {
  return (
    <svg className={`sym sym--${kind}`} viewBox="0 0 32 32" aria-hidden="true">
      <path d={SHAPE[kind]} />
      <path d={GLYPH[kind]} className="sym__glyph" />
    </svg>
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
    const w = waveform(ins, q, 50, 12);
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
const LEFT_VIEWS: { id: LeftView; label: string; icon: IconName }[] = [
  { id: "events", label: "เหตุการณ์", icon: "wave" },
  { id: "gauges", label: "เครื่องวัด", icon: "dam" },
];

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

/** Two-click range calendar: the first click sets the start, the second the end (either order) */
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
  const grid = useRef<HTMLDivElement>(null);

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

  // live span: while picking, anchor→hover; otherwise the applied value
  const end = anchor ? (hover ?? anchor) : null;
  const span = anchor
    ? { from: anchor < end! ? anchor : end!, to: anchor < end! ? end! : anchor }
    : value;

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
    <div className="rcal" id={id}>
      <div className="rcal__head">
        <button
          type="button"
          className="rcal__nav"
          aria-label="เดือนก่อนหน้า"
          onClick={() => shift(-1)}
        >
          <Icon name="chevL" />
        </button>
        <strong aria-live="polite">{fmtMonth.format(first)}</strong>
        <button
          type="button"
          className="rcal__nav"
          aria-label="เดือนถัดไป"
          disabled={atMax}
          onClick={() => shift(1)}
        >
          <Icon name="chevR" />
        </button>
      </div>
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
            </button>
          );
        })}
      </div>
      <p className="rcal__hint" aria-live="polite">
        {anchor
          ? `เริ่ม ${thaiDate(dayStart(anchor))} · กดวันสิ้นสุด`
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

/** Order of the event cards: biggest first (default), newest first, or shallowest first. */
type Order = "mag" | "time" | "depth";
const ORDER: Record<Order, { label: string; short: string; cmp(a: Quake, b: Quake): number }> = {
  mag: { label: "ขนาดใหญ่", short: "ขนาด", cmp: (a, b) => b.mag - a.mag || b.time - a.time },
  time: { label: "ล่าสุด", short: "เวลาล่าสุด", cmp: (a, b) => b.time - a.time },
  depth: { label: "ตื้นสุด", short: "ความลึกตื้นสุด", cmp: (a, b) => a.depthKm - b.depthKm || b.mag - a.mag },
};

function EventStack(props: {
  quakes: Quake[];
  range: Range;
  setRange(r: Range): void;
  days: Days | null;
  setDays(d: Days | null): void;
  minMag: number;
  setMinMag(m: number): void;
  selected: Quake | null;
  reducedMotion: boolean;
  onSelectQuake(id: string): void;
  onClearQuake(): void;
  onSelectSite(id: string): void;
  onOpenDetail(): void;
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
    reducedMotion,
    onSelectQuake,
    onClearQuake,
    onSelectSite,
    onOpenDetail,
  } = props;
  const [filterOpen, setFilterOpen] = useState(false);
  const filtered = days !== null || range !== DEFAULT_RANGE || minMag > 0;
  const filterCount =
    (days !== null || range !== DEFAULT_RANGE ? 1 : 0) + (minMag > 0 ? 1 : 0);
  const [calOpen, setCalOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const fbtnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || fbtnRef.current?.contains(t)) return;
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
  const [order, setOrder] = useState<Order>("mag");
  const selId = q?.id ?? null;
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
      <header className="lstack__head lstack__head--bare">
        <div className="lstack__ttl sr-only">
          <h2 id="lstack-title">เหตุการณ์แผ่นดินไหว</h2>
          <p className="num">
            {days ? (
              <>
                {quakes.length} ครั้ง · {daysText(days)}
              </>
            ) : (
              <>
                {quakes.length} ครั้งใน {RANGE_TEXT[range]}
              </>
            )}
            {minMag > 0 && <> · M {minMag}+</>}
            {" · "}
            <span className="lstack__order">เรียงตาม{ORDER[order].short}</span>
          </p>
        </div>
        <button
          ref={fbtnRef}
          className={`fbtn${filtered ? " is-on" : ""}`}
          onClick={() => setFilterOpen((o) => !o)}
          aria-expanded={filterOpen}
          aria-controls="ev-filter"
        >
          <Icon name="filter" />
          ตัวกรอง
          {filterCount > 0 && (
            <span
              className="fbtn__n num"
              aria-label={`ใช้อยู่ ${filterCount} ตัวกรอง`}
            >
              {filterCount}
            </span>
          )}
        </button>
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
        <div className="tpanel qpanel">
          <header className="tpanel__head">
            <span className="tpanel__icon" aria-hidden="true">
              <Icon name="filter" />
            </span>
            <div className="tpanel__ttl">
              <h2>ตัวกรองเหตุการณ์</h2>
              <p>Event filter · การเรียง ช่วงเวลา และขนาด</p>
            </div>
            <button
              type="button"
              className="tpanel__close"
              aria-label="ปิดตัวกรอง"
              onClick={() => {
                setFilterOpen(false);
                fbtnRef.current?.focus();
              }}
            >
              <Icon name="close" />
            </button>
          </header>
          <div className="tpanel__body">
            <TCard title="เรียงลำดับ" id="qf-order">
              <div className="seg" role="radiogroup" aria-labelledby="qf-order">
                {(Object.keys(ORDER) as Order[]).map((o) => (
                  <button
                    key={o}
                    role="radio"
                    aria-checked={order === o}
                    onClick={() => setOrder(o)}
                  >
                    <span>{ORDER[o].label}</span>
                  </button>
                ))}
              </div>
            </TCard>
            <TCard title="ช่วงเวลา" id="qf-range">
              <div className="seg" role="radiogroup" aria-labelledby="qf-range">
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
                aria-controls="ev-cal"
                onClick={() => setCalOpen((o) => !o)}
              >
                <Icon name="calendar" />
                <span>{days ? daysText(days) : "เลือกวันเริ่มต้นและวันสิ้นสุด"}</span>
              </button>
              {calOpen && (
                <RangeCalendar
                  id="ev-cal"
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
            <TCard title="ขนาดขั้นต่ำ (Magnitude)" id="qf-mag">
              <div
                className="seg seg--mag"
                role="radiogroup"
                aria-labelledby="qf-mag"
              >
                {MAG_STEPS.map((m) => (
                  <button
                    key={m.v}
                    role="radio"
                    aria-checked={minMag === m.v}
                    onClick={() => setMinMag(m.v)}
                  >
                    {m.v > 0 && (
                      <i className={`mag--${m.cls}`} aria-hidden="true" />
                    )}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </TCard>
          </div>
          <footer className="tpanel__foot qpanel__foot">
            <span className="num">
              แสดง <b>{quakes.length}</b> เหตุการณ์
            </span>
            {filtered && (
              <button
                className="qfilter__reset"
                onClick={() => {
                  setRange(DEFAULT_RANGE);
                  setDays(null);
                  setCalOpen(false);
                  setMinMag(0);
                }}
              >
                ล้างตัวกรอง
              </button>
            )}
          </footer>
        </div>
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
          <p className="lstack__empty">ไม่มีเหตุการณ์ในช่วงนี้</p>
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
                    // first press selects and stretches the card; a second press opens the detail
                    if (x.id === selId) onOpenDetail();
                    else onSelectQuake(x.id);
                  }}
                  aria-current={x.id === selId ? "true" : undefined}
                  aria-label={`${x.place} ขนาด ${x.mag.toFixed(1)}${x.id === selId ? " · กดเพื่อดูรายละเอียด" : ""}`}
                >
                  <span className="qcard__body">
                    <span className="qcard__l1">
                      <Marquee text={x.place} />
                      <span className="qcard__go" aria-hidden="true">
                        รายละเอียด
                        <Icon name="chevronDown" />
                      </span>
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
                {x.id === selId && (
                  <button
                    type="button"
                    className="qcard__clear"
                    onClick={onClearQuake}
                    aria-label={`ยกเลิกการเลือก ${x.place}`}
                    title="ยกเลิกการเลือก"
                  >
                    <Icon name="close" />
                  </button>
                )}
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
}: {
  readings: Reading[];
  hidden: Set<Level>;
  setHidden(fn: (h: Set<Level>) => Set<Level>): void;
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
          <p className="num">ค่า PGA ใน 24 ชม. · กดการ์ดเพื่อซ่อนหรือแสดงบนแผนที่</p>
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
                  {DAM_COUNT} เขื่อน/อ่างเก็บน้ำ · {NETWORK_STATION_COUNT} สถานี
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
        aria-label="สถานะ 24 ชม. ของเขื่อนและสถานี กดเพื่อซ่อนหรือแสดง"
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
            ค่าความเร่งสูงสุด (g) ที่เขื่อนและสถานีแต่ละแห่งได้รับจากเหตุการณ์แผ่นดินไหว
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
                        {s.kind === "dam"
                          ? `จ.${s.province}`
                          : `${s.network} · จ.${s.province}`}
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

function SiteSearch({ onPick }: { onPick(id: string): void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => {
    const s = q.trim();
    if (!s) return [];
    return SITES.filter(
      (x) =>
        x.name.includes(s) ||
        x.province.includes(s) ||
        (x.network ?? "").includes(s) ||
        INSTRUMENTS.some(
          (i) => i.siteId === x.id && i.code.toLowerCase() === s.toLowerCase(),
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
        placeholder="ค้นหาเขื่อน จังหวัด หรือรหัสเครื่องวัด"
        aria-label="ค้นหาเขื่อน จังหวัด หรือรหัสเครื่องวัด"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="search-list"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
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
              ไม่พบ “{q}” ลองพิมพ์ชื่ออ่างเก็บน้ำหรือจังหวัด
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
              <Icon name={s.kind === "dam" ? "dam" : "wave"} />
              <span>
                {s.name}
                <small>
                  {s.kind === "dam"
                    ? `จ.${s.province}`
                    : `${s.network} · จ.${s.province}`}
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
  onBack,
}: {
  siteId: string;
  readings: Reading[];
  contextQuake: Quake;
  onBack(): void;
}) {
  const site = SITE_BY_ID.get(siteId)!;
  const [pick, setPick] = useState(() => {
    const live = [...readings]
      .filter((r) => r.level !== "offline")
      .sort((a, b) => b.pga - a.pga);
    return (live[0] ?? readings[0]).instrument.id;
  });
  const r = readings.find((x) => x.instrument.id === pick) ?? readings[0];
  const overall = worstLevel(readings.map((x) => x.level));
  const quakeForWave = r.quake ?? contextQuake;
  return (
    <div className="spanel" aria-labelledby="spanel-title">
      <header className="tpanel__head">
        <span className="tpanel__icon" aria-hidden="true">
          <Icon name={site.kind === "dam" ? "dam" : "wave"} />
        </span>
        <div className="tpanel__ttl">
          <h2 id="spanel-title">{site.name}</h2>
          <p>
            {site.kind === "dam" ? "เขื่อน / อ่างเก็บน้ำ" : `สถานีใน${site.network}`} ·
            จ.{site.province}
          </p>
        </div>
        <button
          className="tpanel__close"
          onClick={onBack}
          aria-label="ปิดรายละเอียดเขื่อน"
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="tpanel__body">
      <button className="spanel__back" onClick={onBack}>
        <Icon name="back" /> กลับไปเหตุการณ์ขนาด {contextQuake.mag.toFixed(1)}
      </button>
      <TCard title={site.kind === "dam" ? "ข้อมูลเขื่อน" : "ข้อมูลสถานี"}>
        <div className={`spanel__state lv-${overall}`}>
          <span>สถานะรวม</span>
          <LevelChip level={overall} />
        </div>
      <dl className="facts">
        {site.type && (
          <div>
            <dt>ประเภท</dt>
            <dd>{site.type}</dd>
          </div>
        )}
        {site.heightM && (
          <div>
            <dt>ความสูงเขื่อน</dt>
            <dd className="num">{site.heightM} ม.</dd>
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
        <h3>เครื่องวัดความเร่ง · ค่าสูงสุดใน 24 ชม.</h3>
        <div className="ins-list" role="radiogroup" aria-label="เลือกเครื่องวัด">
          {readings.map((x) => (
            <button
              key={x.instrument.id}
              role="radio"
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
            <h3>เทียบกับเกณฑ์ ICOLD</h3>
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
            <Waveform instrument={r.instrument} quake={quakeForWave} />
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
