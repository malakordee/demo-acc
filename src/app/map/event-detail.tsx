"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {

  LEVEL_TEXT,
  SHAKE_STOPS,
  SITES,
  ago,
  distanceKm,
  fmtG,
  icoldRadiusKm,
  levelFor,
  magClass,
  thaiDateTime,
  thaiTime,
  type Level,
  type Quake,
  assessedPga,
} from "@/lib/ewim-data";
import {
  AXES,
  MECH_TEXT,
  PERIODS,
  bandpass,
  eventRecords,
  eventSource,
  pgaOf,
  provenance,
  sa,
  type Axis,
  type PgaDef,
  type StationRecord,
} from "@/lib/ewim-record";
import { Icon, LevelGlyph } from "./icons";

type Tab = "dams" | "wave" | "pga" | "spec";
const TABS: { id: Tab; label: string }[] = [
  { id: "wave", label: "ภาพคลื่น" },
  { id: "dams", label: "ผลรายเขื่อน" },
  { id: "pga", label: "PGA รายสถานี" },
  { id: "spec", label: "สเปกตรัม" },
];
const DEF_TEXT: Record<PgaDef, string> = {
  max: "แนวราบที่มากกว่า (N/E)",
  rotd50: "RotD50 (ประมาณ)",
};

function g5(v: number) {
  return v.toFixed(5);
}
function chip(level: Level) {
  return (
    <span className={`chip chip--${level}`}>
      <LevelGlyph level={level} size={10} />
      {LEVEL_TEXT[level]}
    </span>
  );
}

interface DamRow {
  id: string;
  name: string;
  province: string;
  dist: number;
  inRadius: boolean;
  pga: number | null;
  level: Level;
  live: number;
  total: number;
  best: string | null;
  computed: number;
}

/**
 * Every event, one in focus (user, 17 Dec 2026: "ให้เเสดงรายละเอียดทุกเหตุการณ์ แต่ให้โฟกัสในแต่ละเหตุการณ์ได้";
 * picked: a switcher strip). One row of chips, newest first: the magnitude disc in its class colour, the
 * place and how long ago. The focused one is filled; ‹ › and the arrow keys step through them.
 */
function EventStrip({ events, current, onPick }: { events: Quake[]; current: string; onPick(id: string): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const list = useMemo(() => [...events].sort((a, b) => b.time - a.time), [events]);
  const i = list.findIndex((e) => e.id === current);
  const go = (d: number) => {
    const n = list[(i + d + list.length) % list.length];
    if (n) onPick(n.id);
  };
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [current]);
  if (list.length < 2) return null;
  return (
    <nav className="evs" aria-label="สลับเหตุการณ์">
      <button type="button" className="evs__step" onClick={() => go(-1)} aria-label="เหตุการณ์ใหม่กว่า">
        <Icon name="chevL" />
      </button>
      <div
        ref={ref}
        className="evs__list"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          else if (e.key === "ArrowLeft") go(-1);
          else return;
          e.preventDefault();
        }}
      >
        {list.map((e) => (
          <button
            key={e.id}
            type="button"
            className="evs__chip"
            aria-current={e.id === current ? "true" : undefined}
            onClick={() => onPick(e.id)}
            title={`${e.place} · M${e.mag.toFixed(1)} · ${thaiDateTime(e.time)}`}
          >
            <b className={`evs__mag num mag--${magClass(e.mag)}`}>{e.mag.toFixed(1)}</b>
            <span className="evs__place">{e.place}</span>
            <span className="evs__ago">{ago(e.time)}</span>
          </button>
        ))}
      </div>
      <span className="evs__count num" aria-hidden="true">
        {i + 1}/{list.length}
      </span>
      <button type="button" className="evs__step" onClick={() => go(1)} aria-label="เหตุการณ์เก่ากว่า">
        <Icon name="chevR" />
      </button>
    </nav>
  );
}

export function EventDetail({
  q,
  events,
  onPick,
  onClose,
  onSelectSite,
}: {
  q: Quake;
  /** every event in the list, for the switcher strip */
  events: Quake[];
  onPick(id: string): void;
  onClose(): void;
  onSelectSite(id: string): void;
}) {
  const [tab, setTab] = useState<Tab>("wave");
  const [def, setDef] = useState<PgaDef>("max");
  // the pane and its head paint first; the records (about 60 ms of work) follow a frame later,
  // so opening never stalls on one long task
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setReady(q.id), 40);
    return () => clearTimeout(t);
  }, [q.id]);
  const recs = useMemo(() => (ready === q.id ? eventRecords(q) : null), [ready, q]);
  const prov = provenance(q);
  const src = eventSource(q);
  const R = icoldRadiusKm(q.mag);

  const dams = useMemo<DamRow[]>(() => {
    if (!recs) return [];
    return SITES.filter((s) => s.kind === "dam")
      .map((s) => {
        const mine = recs.filter((r) => r.site.id === s.id);
        const live = mine.filter((r) => r.axes);
        // judged at the foundation, not the crest (see assessedPga)
        const a = assessedPga(live, (r) => r.ins, (r) => pgaOf(r, def));
        const best = a?.item ?? null;
        const pga = a?.pga ?? null;
        const dist = distanceKm(q.lat, q.lng, s.lat, s.lng);
        return {
          id: s.id,
          name: s.name,
          province: s.province,
          dist,
          inRadius: R > 0 && dist <= R,
          pga,
          level: pga === null ? ("offline" as Level) : levelFor(pga),
          live: live.length,
          total: mine.length,
          best: best?.ins.code ?? null,
          computed: q.time + (4 * 60 + Math.round(dist / 3)) * 1000,
        };
      })
      .sort((a, b) => (b.pga ?? -1) - (a.pga ?? -1));
  }, [recs, def, q, R]);

  const inRadius = dams.filter((d) => d.inRadius).length;
  const watch = dams.filter((d) => d.level === "watch").length;
  const alarm = dams.filter((d) => d.level === "alarm").length;
  const top = dams[0];

  const exportCsv = () => {
    const rows: (string | number)[][] = [];
    if (tab === "dams") {
      rows.push([
        "เขื่อน",
        "จังหวัด",
        "ระยะ (กม.)",
        "รัศมี ICOLD (กม.)",
        "ในรัศมี",
        `PGA สูงสุด (g) ${DEF_TEXT[def]}`,
        "ระดับ",
        "สถานีที่วัดได้",
        "ชุดเกณฑ์",
        "คำนวณเมื่อ",
      ]);
      for (const d of dams)
        rows.push([
          d.name,
          d.province,
          Math.round(d.dist),
          R,
          d.inRadius ? "ใช่" : "ไม่",
          d.pga === null ? "" : g5(d.pga),
          LEVEL_TEXT[d.level],
          `${d.live}/${d.total}`,
          "ICOLD 1988",
          thaiDateTime(d.computed),
        ]);
    } else {
      const head = [
        "สถานี",
        "ที่ตั้ง",
        "ตำแหน่ง",
        "ระยะ (กม.)",
        "X/E (g)",
        "Y/N (g)",
        "Z (g)",
        `PGA (g) ${DEF_TEXT[def]}`,
        "PGV (cm/s)",
        "D5-95 (s)",
        "S/N",
      ];
      if (tab === "spec") head.push(...PERIODS.map((T) => `Sa ${T.toFixed(3)} s (g)`));
      rows.push(head);
      for (const r of recs ?? []) {
        const row: (string | number)[] = [
          r.ins.code,
          r.site.name,
          r.ins.position,
          Math.round(r.distKm),
        ];
        if (!r.axes) row.push("", "", "", "", "", "", "ออฟไลน์");
        else {
          row.push(
            g5(r.peak.E),
            g5(r.peak.N),
            g5(r.peak.Z),
            g5(pgaOf(r, def)),
            r.pgvCms.toFixed(3),
            (r.d95 - r.d5).toFixed(1),
            r.snr.toFixed(1),
          );
          if (tab === "spec") row.push(...PERIODS.map((T) => g5(sa(r, T, def))));
        }
        rows.push(row);
      }
    }
    const csv =
      "﻿" +
      rows
        .map((r) =>
          r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(","),
        )
        .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ewim-${prov.eventId}-${tab === "dams" ? "dams" : tab === "spec" ? "spectrum" : "pga"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);

  return (
    <section
      className="evd"
      role="dialog"
      aria-labelledby="evd-title"
      onKeyDown={(e) => {
        // keep Tab inside the pane while it is open; Esc (handled by the console) closes it
        if (e.key !== "Tab") return;
        const f = [
          ...e.currentTarget.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input, select, [tabindex]:not([tabindex="-1"])',
          ),
        ].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
    >
      <EventStrip events={events} current={q.id} onPick={onPick} />
      {/* head card: what the event was (DESIGN.md "Event detail v2"; v4, user 16 Dec 2026). v5 (17 Dec 2026:
          "จัด Layout filter เเละ header ใหม่ ให้กินพื้นที่บรรทัดน้อยกว่านี้"): the five facts sit in the head's own
          row as compact figures instead of a second row of cards */}
      <div className="evd__card">
      <header className="evd__head evd__head--v5">
        <div className="evd__id">
          <span className={`evd__mag mag--${magClass(q.mag)}`}>
            <small>ขนาด</small>
            <b className="num">{q.mag.toFixed(1)}</b>
          </span>
          <div className="evd__ttl">
            <h2 id="evd-title">{q.place}</h2>
            <p className="evd__when num">
              {thaiDateTime(q.time)}
              <span>{ago(q.time)}</span>
              <i className="evd__sep" aria-hidden="true">·</i>
              ลึก {q.depthKm} กม.
              <i className="evd__sep" aria-hidden="true">·</i>
              {q.lat.toFixed(2)}°N, {q.lng.toFixed(2)}°E
              <i className="evd__sep" aria-hidden="true">·</i>
              {MECH_TEXT[src.mech]} แนว {src.strike}°
              {src.aftershock && (
                <>
                  <i className="evd__sep" aria-hidden="true">·</i>
                  <span className="evd__as">อาฟเตอร์ช็อก M{src.aftershock.mag.toFixed(1)} +{Math.round(src.aftershock.t)} วิ</span>
                </>
              )}
            </p>
          </div>
        </div>
      {/* the five dam-safety facts, each keyed to a colour by meaning (user, 16 Dec 2026), now compact
          figures in the head's row */}
      <dl className="evd__facts evd__facts--inline" aria-busy={!recs} data-loading={!recs}>
        <div data-k="radius">
          <dt>
            <Icon name="compass" />
            รัศมี ICOLD
          </dt>
          <dd>
            {R > 0 ? (
              <>
                <b className="num">{R}</b> กม.
              </>
            ) : (
              <span className="evd__muted">ไม่ต้องตรวจ (ต่ำกว่า M4)</span>
            )}
          </dd>
        </div>
        <div data-k="dams">
          <dt>
            <Icon name="dam" />
            เขื่อนในรัศมี
          </dt>
          <dd className="num">
            <b>{inRadius}</b> / {dams.length} เขื่อน
          </dd>
        </div>
        <div data-level="watch" data-zero={watch === 0} title="PGA 0.02–0.2 g">
          <dt>
            <LevelGlyph level="watch" size={12} />
            เฝ้าระวัง
          </dt>
          <dd>
            <b className="num">{watch}</b> เขื่อน
          </dd>
        </div>
        <div data-level="alarm" data-zero={alarm === 0} title="PGA เกิน 0.2 g">
          <dt>
            <LevelGlyph level="alarm" size={12} />
            เตือนภัย
          </dt>
          <dd>
            <b className="num">{alarm}</b> เขื่อน
          </dd>
        </div>
        <div className="evd__fact-pga" data-k="pga" style={top?.pga != null ? ({ "--sw": shakeColor(top.pga) } as React.CSSProperties) : undefined}>
          <dt>
            <Icon name="wave" />
            PGA สูงสุดที่เขื่อน
          </dt>
          <dd>
            {top?.pga != null ? (
              <>
                <span
                  className="evt__sw"
                  style={{ "--sw": shakeColor(top.pga) } as React.CSSProperties}
                  title="สีตามมาตรวัดแรงสั่นของแผนที่"
                />
                <b className="num">{fmtG(top.pga)}</b>
                <button className="evd__link" title={top.name} onClick={() => onSelectSite(top.id)}>
                  {top.name}
                </button>
              </>
            ) : (
              "ไม่มีข้อมูล"
            )}
          </dd>
        </div>
      </dl>
        <button
          ref={closeRef}
          className="evd__close"
          onClick={onClose}
          aria-label="ปิดรายละเอียดเหตุการณ์"
        >
          <Icon name="close" />
        </button>
      </header>
      </div>
      <div className="evd__bar">
        <div
          className="evd__tabs"
          role="tablist"
          aria-label="ข้อมูลของเหตุการณ์"
          onKeyDown={(e) => {
            // arrow keys move between tabs (WAI-ARIA tabs pattern)
            const i = TABS.findIndex((t) => t.id === tab);
            const n =
              e.key === "ArrowRight" ? (i + 1) % TABS.length
              : e.key === "ArrowLeft" ? (i + TABS.length - 1) % TABS.length
              : e.key === "Home" ? 0
              : e.key === "End" ? TABS.length - 1
              : -1;
            if (n < 0) return;
            e.preventDefault();
            setTab(TABS[n].id);
            document.getElementById(`evd-tab-${TABS[n].id}`)?.focus();
          }}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`evd-tab-${t.id}`}
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              aria-controls="evd-panel"
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="evd__tools">
          <Dropdown
            label="นิยาม PGA"
            value={def}
            align="end"
            options={[
              { value: "max", label: DEF_TEXT.max, hint: "ค่าสูงสุดของแกน N หรือ E" },
              { value: "rotd50", label: DEF_TEXT.rotd50, hint: "ค่ากลางเมื่อหมุนแกนแนวราบทุกมุม" },
            ]}
            onChange={setDef}
          />
          <button className="evd__btn" onClick={exportCsv} disabled={!recs} aria-label="ส่งออก CSV">
            <Icon name="download" />
            <span className="evd__btn-long">ส่งออก </span>CSV
          </button>
        </div>
      </div>

      <div
        className="evd__body"
        id="evd-panel"
        role="tabpanel"
        aria-labelledby={`evd-tab-${tab}`}
      >
        {!recs ? (
          <div className="evd__loading" role="status">
            <Icon name="wave" />
            กำลังคำนวณค่าแรงสั่นจาก {SITES.length} จุดตรวจวัด…
          </div>
        ) : (
          <>
            {tab === "dams" && <DamTable rows={dams} R={R} onSelectSite={onSelectSite} />}
            {tab === "wave" && <RecordSection key={q.id} recs={recs} def={def} />}
            {tab === "pga" && <StationTable recs={recs} def={def} onSelectSite={onSelectSite} />}
            {tab === "spec" && <Spectrum key={q.id} recs={recs} def={def} />}
          </>
        )}
      </div>

      <footer className="evd__foot">
        <Icon name="info" />
        <p>
          ข้อมูลจำลองทั้งหมด · เกณฑ์ระดับ ICOLD 1988 · PGA จากช่วง P − 1 วินาที ถึง S + 120 วินาทีของแต่ละสถานี ·
          เวลา P และ S เป็นค่าคาดการณ์จากแบบจำลองความเร็วอย่างง่าย (ใกล้เคียง IASP91) ไม่ใช่ค่าที่อ่านได้
        </p>
      </footer>
    </section>
  );
}

// ---------------------------------------------------------------- 3. per dam

function DamTable({
  rows,
  R,
  onSelectSite,
}: {
  rows: DamRow[];
  R: number;
  onSelectSite(id: string): void;
}) {
  const [only, setOnly] = useState(false);
  const shown = only ? rows.filter((r) => r.inRadius || r.level === "watch" || r.level === "alarm") : rows;
  return (
    <>
      <div className="evd__sub">
        <p className="num">
          {shown.length} เขื่อน · เรียงตาม PGA สูงสุด · กดแถวเพื่อเปิดเขื่อน
        </p>
        <label className="evd__check">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          เฉพาะในรัศมีหรือเกินเกณฑ์
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="evd__empty">ไม่มีเขื่อนในรัศมี ICOLD และไม่มีเขื่อนที่เกิน 0.02 g</p>
      ) : (
        <table className="evt">
          <thead>
            <tr>
              <th>เขื่อน</th>
              <th className="r">ระยะ</th>
              <th className="r">รัศมี</th>
              <th>ในรัศมี</th>
              <th className="r">PGA สูงสุด</th>
              <th>ระดับ</th>
              <th className="r">สถานีที่วัดได้</th>
              <th>ชุดเกณฑ์</th>
              <th>คำนวณเมื่อ</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((d) => (
              <tr key={d.id} onClick={() => onSelectSite(d.id)} className={d.inRadius ? "is-in" : ""}>
                <td>
                  <button className="evt__name" onClick={() => onSelectSite(d.id)}>
                    {d.name}
                  </button>
                  <small>จ.{d.province}</small>
                </td>
                <td className="r num">{Math.round(d.dist)} กม.</td>
                <td className="r num">{R > 0 ? `${R} กม.` : "–"}</td>
                <td>{d.inRadius ? <span className="evt__in">ในรัศมี</span> : <span className="evd__muted">นอกรัศมี</span>}</td>
                <td className="r num">
                  {d.pga === null ? (
                    "–"
                  ) : (
                    <span className="evt__pga">
                      <i className="evt__track" aria-hidden="true"><i className={`evt__bar evt__bar--${d.level}`} style={{ width: `${Math.max(4, ((Math.log10(Math.max(d.pga, 1e-4)) + 4) / 4) * 100)}%` }} /></i>
                      {g5(d.pga)} g
                    </span>
                  )}
                </td>
                <td>{chip(d.level)}</td>
                <td className="r num">
                  {d.live}/{d.total}
                  {d.best && <small>{d.best}</small>}
                </td>
                <td>ICOLD 1988</td>
                <td className="num">{thaiTime(d.computed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

// ---------------------------------------------------------------- 4. per station

function StationTable({
  recs,
  def,
  onSelectSite,
}: {
  recs: StationRecord[];
  def: PgaDef;
  onSelectSite(id: string): void;
}) {
  const [sort, setSort] = useState<"dist" | "pga">("dist");
  const rows = useMemo(
    () => (sort === "dist" ? recs : [...recs].sort((a, b) => pgaOf(b, def) - pgaOf(a, def))),
    [recs, sort, def],
  );
  const weak = recs.filter((r) => r.axes && r.weak).length;
  return (
    <>
      <div className="evd__sub">
        <p className="num">
          {recs.length} เครื่องวัด · สัญญาณอ่อน {weak} · X = ตะวันออก (E), Y = เหนือ (N), Z = แนวดิ่ง · หน่วย g ทศนิยม 5 ตำแหน่ง
        </p>
        <div className="evd__seg" role="radiogroup" aria-label="เรียงตาม">
          <button role="radio" aria-checked={sort === "dist"} onClick={() => setSort("dist")}>
            ใกล้สุดก่อน
          </button>
          <button role="radio" aria-checked={sort === "pga"} onClick={() => setSort("pga")}>
            PGA มากสุดก่อน
          </button>
        </div>
      </div>
      <table className="evt">
        <thead>
          <tr>
            <th>สถานี</th>
            <th className="r">ระยะ</th>
            <th className="r">X (E)</th>
            <th className="r">Y (N)</th>
            <th className="r">Z</th>
            <th className="r">สูงสุดแนวราบ</th>
            <th>ระดับ</th>
            <th>หมายเหตุ</th>
            <th>การตรวจทาน</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const p = pgaOf(r, def);
            const lv: Level = r.axes ? levelFor(p) : "offline";
            return (
              <tr key={r.ins.id} onClick={() => onSelectSite(r.site.id)}>
                <td>
                  <button className="evt__name" onClick={() => onSelectSite(r.site.id)}>
                    {r.ins.code}
                  </button>
                  <small>
                    {r.site.name} · {r.ins.position}
                  </small>
                </td>
                <td className="r num">{Math.round(r.distKm)} กม.</td>
                {r.axes ? (
                  <>
                    <td className="r num">{g5(r.peak.E)}</td>
                    <td className="r num">{g5(r.peak.N)}</td>
                    <td className="r num">{g5(r.peak.Z)}</td>
                    <td className="r num">
                      <b>{g5(p)}</b>
                    </td>
                  </>
                ) : (
                  <td className="r evd__muted" colSpan={4}>
                    ไม่มีข้อมูล
                  </td>
                )}
                <td>{chip(lv)}</td>
                <td>
                  {!r.axes ? (
                    <span className="evd__muted">เครื่องออฟไลน์</span>
                  ) : r.weak ? (
                    <span className="evt__weak" title={`S/N ${r.snr.toFixed(1)} ต่ำกว่า 3: ค่านี้ใกล้ระดับสัญญาณรบกวน`}>
                      ใกล้สัญญาณรบกวน
                    </span>
                  ) : (
                    <span className="evd__muted num">S/N {r.snr >= 100 ? "100+" : r.snr.toFixed(0)}</span>
                  )}
                </td>
                <td>
                  {!r.axes ? (
                    "–"
                  ) : lv === "watch" || lv === "alarm" ? (
                    <span className="evt__ok">
                      <Icon name="check" />
                      ตรวจทานแล้ว
                    </span>
                  ) : r.weak ? (
                    "รอตรวจทาน"
                  ) : (
                    <span className="evd__muted">อัตโนมัติ</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

// ---------------------------------------------------------------- 5. record section

// the same set and wording as poc-fdsn (user, 14 Dec 2026). lo/hi in Hz; hi Infinity = high pass only
export const FILTERS = [
  { id: "none", label: "ไม่กรอง", hint: "ข้อมูลดิบ ลบค่าเฉลี่ย", lo: 0, hi: Infinity },
  { id: "bp2-8", label: "2–8 Hz", hint: "แผ่นดินไหวเล็กใกล้ ๆ (ค่าเริ่มต้น)", lo: 2, hi: 8 },
  { id: "bp1-5", label: "1–5 Hz", hint: "แผ่นดินไหวระดับภูมิภาค", lo: 1, hi: 5 },
  { id: "hp1", label: "ตัดต่ำกว่า 1 Hz", hint: "ตัดคลื่นรบกวนจากทะเล", lo: 1, hi: Infinity },
  { id: "bp-surf", label: "0.02–0.1 Hz", hint: "คลื่นพื้นผิว แผ่นดินไหวใหญ่/ไกล", lo: 0.02, hi: 0.1 },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];
// how many seconds after the origin time the traces show. Not from any source: chosen for display.
// 120 s is the default and matches the KB PGA window (from P−1 s to S+120 s); 300 s fits stations
// farther than about 470 km, whose S wave arrives after 120 s
const WINDOWS = [
  { id: 120, label: "120 วินาที" },
  { id: 300, label: "300 วินาที" },
  { id: 0, label: "ทั้งหมด" },
];
const BUCKETS = 700;
// zoom: the narrowest window, and the tick steps the time axis picks from
const MIN_SPAN = 4;
const NICE = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];

function groupOf(r: StationRecord) {
  return r.site.kind === "dam" ? "เขื่อน" : (r.site.network ?? "สถานีอื่น").replace("โครงข่าย", "");
}

function RecordSection({ recs, def }: { recs: StationRecord[]; def: PgaDef }) {
  const [axis, setAxis] = useState<Axis>("Z");
  const [filter, setFilter] = useState<FilterId>("bp2-8");
  const [win, setWin] = useState(120);
  const [off, setOff] = useState<Set<string>>(new Set());
  const groups = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of recs) m.set(groupOf(r), (m.get(groupOf(r)) ?? 0) + 1);
    return [...m];
  }, [recs]);
  const rows = useMemo(() => recs.filter((r) => !off.has(groupOf(r))), [recs, off]);
  const live = useMemo(() => rows.filter((r) => r.axes), [rows]);
  const tEnd = live.length
    ? Math.max(...live.map((r) => r.t0 + r.axes![axis].length / r.hz))
    : 120;
  const fullX0 = -20;
  const fullX1 = win ? win : Math.ceil(tEnd / 50) * 50;
  // zoom (user, 16 Dec 2026: "ให้ซูมขยายดูกราฟได้"): a time window inside the full span. Drag across
  // the traces to zoom to that stretch, the wheel zooms at the pointer, Shift + wheel (or a
  // sideways swipe) pans, a double click shows everything; the toolbar buttons do the same by keyboard.
  // Traces are rebuilt from the samples for the window, so zooming in shows real detail.
  const [view, setView] = useState<[number, number] | null>(null);
  const [sel, setSel] = useState<[number, number] | null>(null);
  const x0 = view ? view[0] : fullX0;
  const x1 = view ? view[1] : fullX1;
  const span = x1 - x0;
  const fit = (a: number, b: number): [number, number] | null => {
    const full = fullX1 - fullX0;
    const w = Math.max(MIN_SPAN, Math.min(b - a, full));
    if (w >= full - 0.01) return null;
    const st = Math.min(Math.max(a, fullX0), fullX1 - w);
    return [st, st + w];
  };
  const zoomBy = (f: number, at = x0 + span / 2) => setView(fit(at - (at - x0) * f, at + (x1 - at) * f));
  const panBy = (f: number) => setView(fit(x0 + span * f, x1 + span * f));
  const X = (t: number) => ((t - x0) / span) * 100;
  const step = NICE.find((n) => span / n <= 7) ?? 500;
  const ticks: number[] = [];
  for (let t = Math.ceil(x0 / step) * step; t <= x1 + 1e-6; t += step) ticks.push(Math.round(t * 100) / 100);
  const fmtT = (t: number) => (step < 1 ? t.toFixed(1) : String(Math.round(t)));

  // wheel zoom needs a non-passive listener to keep the page from scrolling under it
  const rowsRef = useRef<HTMLDivElement>(null);
  // the traces' width in pixels, so a tag can tell whether a nearby mark would run through it
  const [plotW, setPlotW] = useState(700);
  useEffect(() => {
    const el = rowsRef.current?.querySelector<HTMLElement>(".rs__plot");
    if (!el) return;
    const ro = new ResizeObserver(() => setPlotW(el.clientWidth || 700));
    ro.observe(el);
    return () => ro.disconnect();
  }, [axis, filter, win, off.size]);
  // the S tag sits right of its line; when the PGA line falls where that tag would be, it moves to the
  // left side instead, and stays right when PGA comes just before S (user, 17 Dec 2026: "S ให้หลบซ้ายขวา
  // ไม่ให้เส้นทับ"). Near the right edge it starts on the left as before.
  const S_TAG = 26;
  const sOnLeft = (r: StationRecord) => {
    const d = ((X(r.tPga) - X(r.ts)) / 100) * plotW;
    const near = r.tPga >= x0 && r.tPga <= x1;
    if (near && d >= -1 && d < S_TAG) return true;
    if (near && d < -1 && d > -S_TAG) return false;
    return X(r.ts) > 86;
  };
  const live$ = useRef({ x0, x1, span, zoomed: !!view });
  live$.current = { x0, x1, span, zoomed: !!view };
  useEffect(() => {
    const el = rowsRef.current;
    if (!el) return;
    // the plain wheel zooms over the traces (user, 17 Dec 2026: "การซูมคลื่น เปลี่ยนเป็น ใช้ scroll mouse");
    // over the station names and the time axis it still scrolls the list, and once the view is fully
    // out, wheeling further down scrolls the list too. Shift + wheel or a sideways swipe pans.
    const onWheel = (e: WheelEvent) => {
      const plot = (e.target as HTMLElement).closest<HTMLElement>(".rs__plot");
      if (!plot) return;
      const { x0: a, x1: b, span: w, zoomed } = live$.current;
      const px = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? plot.clientHeight : 1;
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        const d = (((e.shiftKey ? e.deltaY : e.deltaX) * px) / plot.clientWidth) * w;
        setView(fit(a + d, b + d));
        return;
      }
      if (e.deltaY > 0 && !zoomed) return;
      e.preventDefault();
      const r = plot.getBoundingClientRect();
      const at = a + ((e.clientX - r.left) / r.width) * w;
      const f = Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * px * 0.0025)));
      setView(fit(at - (at - a) * f, at + (b - at) * f));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  const drag = useRef<number | null>(null);
  const tAt = (el: HTMLElement, cx: number) => {
    const r = el.getBoundingClientRect();
    return x0 + Math.min(1, Math.max(0, (cx - r.left) / r.width)) * span;
  };
  const plotHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || e.pointerType === "touch") return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = tAt(e.currentTarget, e.clientX);
      setSel([drag.current, drag.current]);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (drag.current == null) return;
      setSel([drag.current, tAt(e.currentTarget, e.clientX)]);
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = drag.current;
      drag.current = null;
      setSel(null);
      if (a == null) return;
      const b = tAt(e.currentTarget, e.clientX);
      if (Math.abs(b - a) >= Math.max(1, span * 0.01)) setView(fit(Math.min(a, b), Math.max(a, b)));
    },
    onPointerCancel: () => {
      drag.current = null;
      setSel(null);
    },
    onDoubleClick: () => setView(null),
  };

  const traces = useMemo(() => {
    const out = new Map<string, string>();
    for (const r of live) {
      let v = r.axes![axis];
      const fl = FILTERS.find((x) => x.id === filter)!;
      if (fl.lo > 0) {
        // keep the low pass under Nyquist: far stations are sampled at 10 Hz
        v = bandpass(v, r.hz, fl.lo, Math.min(fl.hi, r.hz * 0.45));
      } else {
        let mean = 0;
        for (let i = 0; i < v.length; i++) mean += v[i];
        mean /= v.length || 1;
        v = v.map((x) => x - mean);
      }
      const i0 = Math.max(0, Math.floor((x0 - r.t0) * r.hz));
      const i1 = Math.min(v.length, Math.ceil((x1 - r.t0) * r.hz));
      let m = 0;
      for (let i = i0; i < i1; i++) if (Math.abs(v[i]) > m) m = Math.abs(v[i]);
      m = m || 1;
      const pts: string[] = [];
      for (let b = 0; b < BUCKETS; b++) {
        const ta = x0 + ((x1 - x0) * b) / BUCKETS;
        const tb = x0 + ((x1 - x0) * (b + 1)) / BUCKETS;
        const ia = Math.max(0, Math.floor((ta - r.t0) * r.hz));
        const ib = Math.min(v.length, Math.ceil((tb - r.t0) * r.hz));
        if (ib <= ia) continue;
        let lo = Infinity;
        let hi = -Infinity;
        for (let i = ia; i < ib; i++) {
          if (v[i] < lo) lo = v[i];
          if (v[i] > hi) hi = v[i];
        }
        const x = ((b + 0.5) / BUCKETS) * 1000;
        pts.push(`${x.toFixed(1)},${(30 - (hi / m) * 26).toFixed(1)}`, `${x.toFixed(1)},${(30 - (lo / m) * 26).toFixed(1)}`);
      }
      out.set(r.ins.id, pts.join(" "));
    }
    return out;
  }, [live, axis, filter, x0, x1]);

  return (
    <div className="rs">
      <div className="rs__ctl">
        <div className="evd__seg" role="radiogroup" aria-label="แกน">
          {AXES.map((a) => (
            <button key={a} role="radio" aria-checked={axis === a} onClick={() => setAxis(a)}>
              {a}
            </button>
          ))}
        </div>
        <Dropdown
          label="ตัวกรอง"
          value={filter}
          options={FILTERS.map((f) => ({ value: f.id, label: f.label, hint: f.hint }))}
          onChange={setFilter}
        />
        <Dropdown
          label="ช่วงเวลา"
          value={win}
          options={WINDOWS.map((w) => ({ value: w.id, label: w.label }))}
          onChange={(v) => {
            setWin(v);
            setView(null);
          }}
        />
        <div className="rs__zoom" role="group" aria-label="ซูมกราฟตามเวลา">
          <button type="button" onClick={() => panBy(-0.4)} disabled={!view || x0 <= fullX0 + 1e-6} aria-label="เลื่อนไปทางซ้าย">
            <Icon name="chevL" />
          </button>
          <button type="button" onClick={() => zoomBy(1.6)} disabled={!view} aria-label="ซูมออก">
            <Icon name="minus" />
          </button>
          <span className="rs__zoom-range num" aria-live="polite">
            {fmtT(x0)} ถึง {fmtT(x1)} วิ
          </span>
          <button type="button" onClick={() => zoomBy(0.5)} disabled={span <= MIN_SPAN + 0.01} aria-label="ซูมเข้า">
            <Icon name="plus" />
          </button>
          <button type="button" onClick={() => panBy(0.4)} disabled={!view || x1 >= fullX1 - 1e-6} aria-label="เลื่อนไปทางขวา">
            <Icon name="chevR" />
          </button>
          <button type="button" className="rs__zoom-all" onClick={() => setView(null)} disabled={!view}>
            <Icon name="reset" />
            ทั้งหมด
          </button>
        </div>
      </div>
      {/* one short line (v5, 17 Dec 2026): the key, then how to zoom behind an ⓘ */}
      <div className="rs__key">
        <i className="rs__k rs__k--p" /> P
        <i className="rs__k rs__k--s" /> S คาดการณ์
        <i className="rs__k rs__k--pga" /> PGA
        <i className="rs__k rs__k--d" /> D5-95
        <i className="rs__k rs__k--gap" /> ขาดช่วง
        <span className="rs__hint" aria-label="วิธีใช้กราฟ" role="img" title="หมุนลูกกลิ้งบนกราฟเพื่อซูม · ลากเลือกช่วงได้ · ดับเบิลคลิกดูทั้งหมด · เรียงจากใกล้ไปไกล แต่ละแถวปรับสเกลของตัวเอง">
          <Icon name="info" />
        </span>
        <div className="rs__groups" role="group" aria-label="กลุ่มเครื่องวัด (เขื่อน หรือโครงข่าย)">
          {groups.map(([g, n]) => (
            <button
              key={g}
              aria-pressed={!off.has(g)}
              onClick={() => {
                const s = new Set(off);
                if (s.has(g)) s.delete(g);
                else s.add(g);
                setOff(s);
              }}
            >
              {!off.has(g) && <Icon name="check" />}
              {g} <span className="num">{n}</span>
            </button>
          ))}
        </div>
      </div>
      <div
        ref={rowsRef}
        className={`rs__rows${view ? " is-zoomed" : ""}`}
        key={`${axis}|${filter}|${win}|${off.size}`}
      >
        {rows.length === 0 && <p className="evd__empty">เลือกกลุ่มเครื่องวัดอย่างน้อยหนึ่งกลุ่ม</p>}
        {rows.map((r, ri) => {
          const pts = traces.get(r.ins.id);
          const inWin = (t: number) => t >= x0 && t <= x1;
          return (
            <div
              key={r.ins.id}
              className={`rs__row${r.axes && r.weak ? " is-weak" : ""}`}
              style={{ "--i": Math.min(ri, 14) } as React.CSSProperties}
            >
              <div className="rs__lab">
                {/* two lines (v5): code and dam, then distance and PGA; D5-95 is in the title */}
                <span className="rs__l1">
                  <b className="rs__code" data-lv={r.axes ? levelFor(pgaOf(r, def)) : "offline"}>
                    {r.ins.code}
                  </b>
                  <small className="rs__site">{r.site.name}</small>
                </span>
                <small className="num" title={r.axes ? `D5-95 ${(r.d95 - r.d5).toFixed(1)} วินาที · ${r.deg.toFixed(1)}°` : undefined}>
                  {Math.round(r.distKm)} กม.
                  {r.axes ? (
                    <>
                      {" · "}
                      <em className="rs__pga" data-lv={levelFor(pgaOf(r, def))}>{fmtG(pgaOf(r, def))}</em>
                    </>
                  ) : null}
                </small>
                {r.gap && <span className="rs__weak rs__gaptag">ขาดช่วง {(r.gap[1] - r.gap[0]).toFixed(0)} วิ</span>}
                {r.axes && r.weak && (
                  <span className="rs__weak" title={`S/N ${r.snr.toFixed(1)} ต่ำกว่า 3`}>
                    สัญญาณอ่อน
                  </span>
                )}
              </div>
              <div className="rs__plot" {...(r.axes ? plotHandlers : {})}>
                {!r.axes ? (
                  <span className="rs__none">ไม่มีข้อมูล (เครื่องออฟไลน์)</span>
                ) : (
                  <>
                    {r.d95 > x0 && r.d5 < x1 && (
                      <span
                        className="rs__d"
                        style={{ left: `${Math.max(0, X(r.d5))}%`, width: `${Math.min(100, X(r.d95)) - Math.max(0, X(r.d5))}%` }}
                        title={`ระยะเวลาการสั่น D5-95: ${(r.d95 - r.d5).toFixed(1)} วินาที (${r.d5.toFixed(1)}–${r.d95.toFixed(1)} วินาทีหลังเกิดเหตุ)`}
                      />
                    )}
                    {r.gap && r.gap[1] > x0 && r.gap[0] < x1 && (
                      <span
                        className="rs__gap"
                        style={{ left: `${Math.max(0, X(r.gap[0]))}%`, width: `${Math.min(100, X(r.gap[1])) - Math.max(0, X(r.gap[0]))}%` }}
                        title={`สัญญาณขาดช่วง ${r.gap[0].toFixed(1)}–${r.gap[1].toFixed(1)} วินาที (เครื่องบันทึกค้างค่าเดิม)`}
                      />
                    )}
                    {inWin(0) && (
                      <span className="rs__line rs__line--o" style={{ left: `${X(0)}%` }}>
                        {ri === 0 && <em>เกิดเหตุ</em>}
                      </span>
                    )}
                    {sel && (
                      <span
                        className="rs__sel"
                        style={{ left: `${X(Math.min(...sel))}%`, width: `${Math.abs(X(sel[1]) - X(sel[0]))}%` }}
                      />
                    )}
                    {inWin(r.tp) && (
                      <span className={`rs__line rs__line--p${X(r.tp) > 86 ? " is-end" : ""}`} style={{ left: `${X(r.tp)}%` }}>
                        <em>P</em>
                      </span>
                    )}
                    {inWin(r.ts) && (
                      <span className={`rs__line rs__line--s${sOnLeft(r) ? " is-end" : ""}`} style={{ left: `${X(r.ts)}%` }}>
                        <em>S</em>
                      </span>
                    )}
                    {/* PGA always marked (user, 14 Dec 2026): it used to vanish whenever the shown axis was
                        not the one that carried the peak; now the mark names that axis instead */}
                    {inWin(r.tPga) && (
                      <span
                        className={`rs__line rs__line--pga${r.pgaAxis === axis ? "" : " is-other"}${X(r.tPga) > 80 ? " is-end" : ""}`}
                        style={{ left: `${X(r.tPga)}%` }}
                        title={`PGA ${g5(pgaOf(r, def))} g ที่แกน ${r.pgaAxis}`}
                      >
                        <em>{r.pgaAxis === axis ? "PGA" : `PGA (แกน ${r.pgaAxis})`}</em>
                      </span>
                    )}
                    <svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">
                      <polyline points={pts} vectorEffect="non-scaling-stroke" />
                    </svg>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="rs__axis" aria-hidden="true">
        <div className="rs__ticks">
          {ticks.map((t) => (
            <span
              key={t}
              style={{ left: `${X(t)}%` }}
              className={`num${X(t) < 2 ? " is-start" : X(t) > 98 ? " is-end" : ""}`}
            >
              {fmtT(t)}
            </span>
          ))}
        </div>
        <p>วินาทีนับจากเวลาเกิดแผ่นดินไหว</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 6. spectrum and site amplification

const SHOW_AMP = false;

function Spectrum({ recs, def }: { recs: StationRecord[]; def: PgaDef }) {
  const live = useMemo(
    () => recs.filter((r) => r.axes).sort((a, b) => pgaOf(b, def) - pgaOf(a, def)),
    [recs, def],
  );
  const [view, setView] = useState<"sa" | "amp">("sa");
  const [sel, setSel] = useState(live[0]?.ins.id ?? "");
  const cur = live.find((r) => r.ins.id === sel) ?? live[0];

  // default amplification pair: crest against base in the most shaken dam that has both
  const pair = useMemo(() => {
    for (const r of live) {
      const mine = live.filter((x) => x.site.id === r.site.id);
      const crest = mine.find((x) => x.ins.position.startsWith("สันเขื่อน"));
      const base = mine.find((x) => x.ins.position.startsWith("ฐาน"));
      if (crest && base) return [crest.ins.id, base.ins.id];
    }
    return [live[0]?.ins.id ?? "", live[1]?.ins.id ?? ""];
  }, [live]);
  const [aId, setAId] = useState(pair[0]);
  const [bId, setBId] = useState(pair[1]);
  const a = live.find((r) => r.ins.id === aId);
  const b = live.find((r) => r.ins.id === bId);

  if (!cur) return <p className="evd__empty">ไม่มีเครื่องวัดที่มีข้อมูลของเหตุการณ์นี้</p>;
  const label = (r: StationRecord) => `${r.ins.code} · ${r.site.name} (${r.ins.position})`;
  return (
    <div className="spec">
      <div className="evd__sub">
        {/* site amplification is set aside for now (user, 14 Dec 2026): flip SHOW_AMP to bring the
            Response spectrum / อัตราขยายของพื้นที่ switch back; its view below is kept intact */}
        {SHOW_AMP && (
          <div className="evd__seg" role="radiogroup" aria-label="มุมมอง">
            <button role="radio" aria-checked={view === "sa"} onClick={() => setView("sa")}>
              Response spectrum
            </button>
            <button role="radio" aria-checked={view === "amp"} onClick={() => setView("amp")}>
              อัตราขยายของพื้นที่
            </button>
          </div>
        )}
        <p>ความหน่วง 5% · 50 คาบ ตั้งแต่ 0.05 ถึง 10 วินาที · Sa ที่คาบเกิน 8 วินาทีเชื่อถือได้น้อย</p>
      </div>
      {view === "sa" ? (
        <div className="spec__grid">
          <div className="spec__tbl">
            <table className="evt evt--compact">
              <thead>
                <tr>
                  <th>สถานี</th>
                  <th className="r">PGA (g)</th>
                  <th className="r">PGV (cm/s)</th>
                  <th className="r">D5-95 (s)</th>
                  <th className="r">Sa 0.2 s</th>
                  <th className="r">Sa 1.0 s</th>
                </tr>
              </thead>
              <tbody>
                {live.map((r) => (
                  <tr
                    key={r.ins.id}
                    className={r.ins.id === cur.ins.id ? "is-sel" : ""}
                    onClick={() => setSel(r.ins.id)}
                  >
                    <td>
                      <button
                        className="evt__name"
                        aria-pressed={r.ins.id === cur.ins.id}
                        onClick={() => setSel(r.ins.id)}
                      >
                        {r.ins.code}
                      </button>
                      <small>{r.site.name}</small>
                    </td>
                    <td className="r num">{g5(pgaOf(r, def))}</td>
                    <td className="r num">{r.pgvCms.toFixed(3)}</td>
                    <td className="r num">{(r.d95 - r.d5).toFixed(1)}</td>
                    <td className="r num">
                      <span className="evt__sw" style={{ "--sw": shakeColor(sa(r, 0.2, def)) } as React.CSSProperties} />
                      {g5(sa(r, 0.2, def))}
                    </td>
                    <td className="r num">
                      <span className="evt__sw" style={{ "--sw": shakeColor(sa(r, 1, def)) } as React.CSSProperties} />
                      {g5(sa(r, 1, def))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <figure className="spec__fig">
            <figcaption>
              <b>{label(cur)}</b>
              <span>Sa ความหน่วง 5% (g) · ค่าแนวราบที่มากกว่าในแต่ละคาบ</span>
            </figcaption>
            <LogChart
              values={PERIODS.map((T) => sa(cur, T, def))}
              unit="g"
              fmt={(v) => `${g5(v)} g`}
              marks={[0.2, 1]}
              strip
            />
          </figure>
        </div>
      ) : (
        <div className="spec__grid spec__grid--amp">
          <div className="spec__pick">
            <Dropdown
              label="สถานี"
              stacked
              value={aId}
              options={live.map((r) => ({ value: r.ins.id, label: `${r.ins.code} · ${r.site.name}`, hint: r.ins.position }))}
              onChange={setAId}
            />
            <Dropdown
              label="สถานีอ้างอิง"
              stacked
              value={bId}
              options={live.map((r) => ({ value: r.ins.id, label: `${r.ins.code} · ${r.site.name}`, hint: r.ins.position }))}
              onChange={setBId}
            />
            {a && b && (
              <dl className="spec__ratios">
                <div>
                  <dt>อัตราส่วน PGA</dt>
                  <dd className="num">{(pgaOf(a, def) / pgaOf(b, def)).toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Sa 0.2 วินาที</dt>
                  <dd className="num">{(sa(a, 0.2, def) / sa(b, 0.2, def)).toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Sa 1.0 วินาที</dt>
                  <dd className="num">{(sa(a, 1, def) / sa(b, 1, def)).toFixed(2)}</dd>
                </div>
                <div>
                  <dt>ระยะห่างของคู่</dt>
                  <dd className="num">
                    {distanceKm(a.ins.lat, a.ins.lng, b.ins.lat, b.ins.lng) < 1
                      ? `${Math.round(distanceKm(a.ins.lat, a.ins.lng, b.ins.lat, b.ins.lng) * 1000)} ม.`
                      : `${Math.round(distanceKm(a.ins.lat, a.ins.lng, b.ins.lat, b.ins.lng))} กม.`}
                  </dd>
                </div>
              </dl>
            )}
            <p className="spec__note">
              ค่ามากกว่า 1 แปลว่าตำแหน่งของสถานีขยายการสั่นมากกว่าสถานีอ้างอิง คู่ที่ถูกต้องคือเซนเซอร์สองตัวในเขื่อนเดียวกัน
              (สันเขื่อนเทียบฐานเขื่อน) ค่าจากเหตุการณ์เดียวยังไม่แน่นอน ควรเฉลี่ยจากหลายเหตุการณ์
            </p>
          </div>
          {a && b && (
            <figure className="spec__fig">
              <figcaption>
                <b>
                  {a.ins.code} ÷ {b.ins.code}
                </b>
                <span>อัตราส่วน Sa ทุกคาบ (สถานี ÷ สถานีอ้างอิง)</span>
              </figcaption>
              <LogChart
                values={PERIODS.map((T) => sa(a, T, def) / sa(b, T, def))}
                unit=""
                fmt={(v) => `${v.toFixed(2)} เท่า`}
                marks={[0.2, 1]}
                refLine={1}
              />
            </figure>
          )}
        </div>
      )}
    </div>
  );
}

/** Colour of a value on the shaking scale the map's heatmap uses (same ICOLD lines). */
const NOT_FELT = [238, 242, 246];
function hex(c: string) {
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
}
function shakeColor(g: number) {
  const st = SHAKE_STOPS;
  const L = Math.log10;
  if (g <= st[0][0]) return `rgb(${NOT_FELT.join(",")})`;
  let i = st.findIndex((x) => x[0] >= g);
  if (i < 0) i = st.length - 1;
  const [v0, c0, a0] = st[Math.max(0, i - 1)];
  const [v1, c1, a1] = st[i];
  const k = v1 === v0 ? 1 : Math.min(1, Math.max(0, (L(g) - L(v0)) / (L(v1) - L(v0))));
  const a = a0 + (a1 - a0) * k;
  const rgb = hex(c0).map((x, j) => x + (hex(c1)[j] - x) * k);
  // alpha laid over the not-felt grey, so weak shaking reads as a pale green
  return `rgb(${rgb.map((x, j) => Math.round(NOT_FELT[j] + (x - NOT_FELT[j]) * a)).join(",")})`;
}

/** Period ranges shaded behind the spectrum. */
const BANDS: [number, number, string][] = [
  [0.05, 0.5, "คาบสั้น"],
  [0.5, 2, "คาบกลาง"],
  [2, 10, "คาบยาว"],
];

/** Log-log line against the 50 periods, with a crosshair readout. `strip` adds a band coloured
 *  on the shaking scale under the plot; `refLine` turns the plot into a ratio chart with
 *  amplification tinted warm above the line and reduction tinted cool below it. */
function LogChart({
  values,
  unit,
  fmt,
  marks,
  refLine,
  strip,
}: {
  values: number[];
  unit: string;
  fmt(v: number): string;
  marks: number[];
  refLine?: number;
  strip?: boolean;
}) {
  const gid = useId().replace(/:/g, "");
  const W = 760;
  const H = strip ? 300 : 270;
  const m = { l: 62, r: 14, t: 26, b: strip ? 78 : 40 };
  const pos = values.filter((v) => v > 0);
  let lo = Math.floor(Math.log10(Math.min(...pos, refLine ?? Infinity)));
  let hi = Math.ceil(Math.log10(Math.max(...pos, refLine ?? 0)));
  if (hi - lo < 1) {
    lo -= 1;
    hi += 1;
  }
  let yTicks: number[] = [];
  if (refLine !== undefined) {
    // ratios: an octave scale around 1
    lo = Math.log10(Math.min(0.5, ...pos));
    hi = Math.log10(Math.max(4, ...pos));
    yTicks = [0.25, 0.5, 1, 2, 4, 8, 16].filter(
      (v) => Math.log10(v) >= lo - 1e-9 && Math.log10(v) <= hi + 1e-9,
    );
  } else
    for (let e = lo; e <= hi; e++)
      for (const k of hi - lo <= 2 ? [1, 2, 5] : [1])
        if (e < hi || k === 1) yTicks.push(k * 10 ** e);
  const lx0 = Math.log10(0.05);
  const lx1 = Math.log10(10);
  const pb = H - m.b; // plot bottom
  const x = (T: number) =>
    m.l + ((Math.log10(T) - lx0) / (lx1 - lx0)) * (W - m.l - m.r);
  const y = (v: number) =>
    m.t + (1 - (Math.log10(Math.max(v, 10 ** lo)) - lo) / (hi - lo)) * (pb - m.t);
  const line = PERIODS.map(
    (T, i) => `${i ? "L" : "M"}${x(T).toFixed(1)},${y(values[i]).toFixed(1)}`,
  ).join("");
  const area = `${line}L${x(10).toFixed(1)},${pb}L${x(0.05).toFixed(1)},${pb}Z`;
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const xTicks = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
  const at = (T: number) => {
    let best = 0;
    for (let i = 1; i < PERIODS.length; i++)
      if (Math.abs(Math.log(PERIODS[i] / T)) < Math.abs(Math.log(PERIODS[best] / T)))
        best = i;
    return best;
  };
  const sy = pb + 30; // colour strip
  const pick = (clientX: number) => {
    const box = svgRef.current!.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * W;
    if (px < m.l || px > W - m.r) return setHover(null);
    setHover(at(10 ** (lx0 + ((px - m.l) / (W - m.l - m.r)) * (lx1 - lx0))));
  };
  return (
    <div className="lchart">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`กราฟ ${unit ? "Sa" : "อัตราส่วน"} ตามคาบ ค่าที่ 0.2 วินาที ${fmt(values[at(0.2)])} ที่ 1 วินาที ${fmt(values[at(1)])}`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--c-seis)" stopOpacity="0.26" />
            <stop offset="1" stopColor="var(--c-seis)" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id={`strip-${gid}`} x1="0" y1="0" x2="1" y2="0">
            {strip &&
              PERIODS.map((T, i) => (
                <stop
                  key={T}
                  offset={((x(T) - m.l) / (W - m.l - m.r)).toFixed(4)}
                  stopColor={shakeColor(values[i])}
                />
              ))}
          </linearGradient>
          <clipPath id={`plot-${gid}`}>
            <rect x={m.l} y={m.t} width={W - m.l - m.r} height={pb - m.t} />
          </clipPath>
        </defs>

        {refLine === undefined ? (
          BANDS.map(([a, b, name], i) => (
            <g key={name}>
              <rect
                className={`lchart__band lchart__band--${i}`}
                x={x(a)}
                y={m.t}
                width={x(b) - x(a)}
                height={pb - m.t}
              />
              <text className="lchart__bandname" x={(x(a) + x(b)) / 2} y={m.t - 9} textAnchor="middle">
                {name} {a}–{b} วินาที
              </text>
            </g>
          ))
        ) : (
          <>
            <rect className="lchart__amp" x={m.l} y={m.t} width={W - m.l - m.r} height={y(refLine) - m.t} />
            <rect className="lchart__deamp" x={m.l} y={y(refLine)} width={W - m.l - m.r} height={pb - y(refLine)} />
            <text className="lchart__bandname" x={W - m.r - 8} y={m.t + 16} textAnchor="end">
              ขยายการสั่น (มากกว่า 1)
            </text>
            <text className="lchart__bandname" x={W - m.r - 8} y={pb - 8} textAnchor="end">
              ลดการสั่น (น้อยกว่า 1)
            </text>
          </>
        )}

        {yTicks.map((v) => (
          <g key={v}>
            <line className="lchart__grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} />
            <text className="lchart__tick" x={m.l - 8} y={y(v) + 4} textAnchor="end">
              {String(Number(v.toPrecision(2)))}
            </text>
          </g>
        ))}
        {xTicks.map((T) => (
          <text key={T} className="lchart__tick" x={x(T)} y={pb + 16} textAnchor="middle">
            {T}
          </text>
        ))}
        {[
          [0.2, "Ss"],
          [1, "S1"],
        ].map(([T, n]) => (
          <g key={n}>
            <line className="lchart__code" x1={x(T as number)} x2={x(T as number)} y1={m.t} y2={pb} />
          </g>
        ))}
        {refLine !== undefined && (
          <line className="lchart__ref" x1={m.l} x2={W - m.r} y1={y(refLine)} y2={y(refLine)} />
        )}
        <g clipPath={`url(#plot-${gid})`}>
          {refLine === undefined && <path className="lchart__area" d={area} fill={`url(#fill-${gid})`} />}
          <path className="lchart__line" d={line} />
        </g>
        {marks.map((T) => {
          const i = at(T);
          return (
            <g key={T}>
              <circle className="lchart__mark" cx={x(PERIODS[i])} cy={y(values[i])} r={5} />
              <text className="lchart__val" x={x(PERIODS[i]) + 9} y={y(values[i]) - 9}>
                {T === 0.2 ? "Ss" : "S1"} {T} วินาที: {fmt(values[i])}
              </text>
            </g>
          );
        })}

        {strip ? (
          <>
            <rect className="lchart__strip" x={m.l} y={sy} width={W - m.l - m.r} height={12} rx={6} fill={`url(#strip-${gid})`} />
            <text className="lchart__axis" x={m.l - 8} y={sy + 10} textAnchor="end">
              ระดับ
            </text>
            <text className="lchart__axis" x={(m.l + W - m.r) / 2} y={H - 8} textAnchor="middle">
              คาบ (วินาที) · แถบสีตามมาตรแรงสั่นเดียวกับแผนที่: เขียว รู้สึกได้ · เหลือง 0.02 g · ส้ม · แดง 0.2 g
            </text>
          </>
        ) : (
          <text className="lchart__axis" x={(m.l + W - m.r) / 2} y={H - 6} textAnchor="middle">
            คาบ (วินาที)
          </text>
        )}

        {hover !== null && (
          <g>
            <line className="lchart__cross" x1={x(PERIODS[hover])} x2={x(PERIODS[hover])} y1={m.t} y2={strip ? sy + 12 : pb} />
            <circle className="lchart__dot" cx={x(PERIODS[hover])} cy={y(values[hover])} r={4.5} />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          className="lchart__tip num"
          style={{
            left: `${(x(PERIODS[hover]) / W) * 100}%`,
            top: `${(y(values[hover]) / H) * 100}%`,
          }}
        >
          {strip && <i style={{ background: shakeColor(values[hover]) }} />}
          <b>{fmt(values[hover])}</b>
          คาบ {PERIODS[hover].toFixed(PERIODS[hover] < 1 ? 3 : 2)} วินาที
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- dropdown

interface Opt<T> {
  value: T;
  label: string;
  hint?: string;
}
/** Listbox dropdown in the pane's own style (the native list cannot be styled). */
export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onChange,
  align = "start",
  stacked = false,
}: {
  label: string;
  value: T;
  options: Opt<NoInfer<T>>[];
  onChange: (v: NoInfer<T>) => void;
  align?: "start" | "end";
  stacked?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const cur = options.find((o) => o.value === value) ?? options[0];
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    list.current
      ?.querySelector<HTMLElement>(`[data-i="${act}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, act]);
  const show = () => {
    setAct(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const choose = (i: number) => {
    onChange(options[i].value);
    setOpen(false);
    btn.current?.focus();
  };
  return (
    <div className={`dd${stacked ? " dd--stacked" : ""}`} ref={wrap} data-open={open}>
      {stacked && (
        <span className="dd__label" id={`${id}-l`}>
          {label}
        </span>
      )}
      <button
        ref={btn}
        type="button"
        className="dd__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={stacked ? `${id}-l ${id}-v` : undefined}
        aria-label={stacked ? undefined : `${label}: ${cur.label}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
      >
        {!stacked && <span className="dd__label">{label}</span>}
        <span className="dd__val" id={`${id}-v`}>
          {cur.label}
        </span>
        <Icon name="chevronDown" />
      </button>
      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          className={`dd__list dd__list--${align}`}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${id}-o${act}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setAct((a) => Math.min(options.length - 1, a + 1));
            else if (e.key === "ArrowUp") setAct((a) => Math.max(0, a - 1));
            else if (e.key === "Home") setAct(0);
            else if (e.key === "End") setAct(options.length - 1);
            else if (e.key === "Enter" || e.key === " ") choose(act);
            else if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
              btn.current?.focus();
              return;
            } else if (e.key === "Tab") setOpen(false);
            else return;
            e.preventDefault();
          }}
        >
          {options.map((o, i) => (
            <li
              key={String(o.value)}
              id={`${id}-o${i}`}
              data-i={i}
              role="option"
              aria-selected={o.value === value}
              className={i === act ? "is-act" : ""}
              onPointerEnter={() => setAct(i)}
              onClick={() => choose(i)}
            >
              <span>
                {o.label}
                {o.hint && <small>{o.hint}</small>}
              </span>
              {o.value === value && <Icon name="check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
