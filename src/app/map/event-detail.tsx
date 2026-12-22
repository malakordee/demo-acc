"use client";

import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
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
  eventRecords,
  eventSource,
  filteredAxis,
  pgaOf,
  sa,
  type Axis,
  type PgaDef,
  type StationRecord,
} from "@/lib/ewim-record";
import { Icon, LevelGlyph, type IconName } from "./icons";

type Tab = "dams" | "wave" | "pga" | "spec";
// Each tab carries a small icon in its own colour (user, 21 Dec 2026: "อย่าใส่พื้นหลังที่ใหญ่ ...
// เพิ่มให้มันมีสีสันหน่อย"); the colours live in console.css under .evd__tabs [data-tab].
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "wave", label: "ภาพคลื่น", icon: "wave" },
  { id: "dams", label: "ผลรายเขื่อน", icon: "dam" },
  { id: "pga", label: "PGA รายสถานี", icon: "bars" },
  { id: "spec", label: "สเปกตรัม", icon: "spectrum" },
];
const DEF_TEXT: Record<PgaDef, string> = {
  max: "แนวราบที่มากกว่า (N/E)",
  rotd50: "RotD50 (ประมาณ)",
};

function g5(v: number) {
  return v.toFixed(5);
}
// Tables v2 (user, 21 Dec 2026: "ปรับในตารางต่อเลยทั้งสองแท็บ" after "อย่าใส่พื้นหลังที่ใหญ่ ... เพิ่มให้มัน
// มีสีสันหน่อย"): the level is its glyph and a word in the level's colour, no tinted pill
function chip(level: Level) {
  return (
    <span className={`evt__lv evt__lv--${level}`}>
      <LevelGlyph level={level} size={11} />
      {LEVEL_TEXT[level]}
    </span>
  );
}
/** share of the PGA bar on a log scale from 0.0001 g (empty) to 1 g (full) */
function barPct(pga: number) {
  return Math.max(4, ((Math.log10(Math.max(pga, 1e-4)) + 4) / 4) * 100);
}
/** the ICOLD watch threshold, 0.02 g, on the same scale: a tick on every bar's track */
const WATCH_PCT = ((Math.log10(0.02) + 4) / 4) * 100;
function PgaBar({ pga, level }: { pga: number; level: Level }) {
  return (
    <i className="evt__track" aria-hidden="true">
      <i className={`evt__bar evt__bar--${level}`} style={{ width: `${barPct(pga)}%` }} />
      <i className="evt__tick" style={{ left: `${WATCH_PCT}%` }} />
    </i>
  );
}

const NONE: StationRecord[] = [];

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
  /** a clear record, or inside the ICOLD radius */
  affected: boolean;
  /** the highest value when every record is under S/N 3: shown quietly, never counted */
  weakPga: number | null;
}

/** the line above the traces, spectra and tables: how many the event reached, and the one check box that keeps
 * every tab to those. Off at first, so every station shows (user, 22 Dec 2026: "ให้สามารถดูเอ่อสถานีทั้งหมดได้แต่ว่า
 * ให้มีติ๊กเลือกเฉพาะอันที่ได้รับผลกระทบ") */
function AffectedScope({
  unit,
  total,
  felt,
  only,
  onOnly,
}: {
  unit: "เครื่อง" | "เขื่อน";
  total: number;
  felt: number;
  only: boolean;
  onOnly(v: boolean): void;
}) {
  return (
    <div className="evd__sub evd__sub--scope">
      {/* plain words, the S/N rule kept for those who want it in the tooltip (user, 21 Dec 2026: "เทคมันอ่านแล้วงง") */}
      <p
        className="num"
        title={
          unit === "เขื่อน"
            ? "นับเขื่อนที่มีเครื่องวัดจับแรงสั่นได้ชัด (สัญญาณมากกว่าเสียงรบกวน 3 เท่าขึ้นไป หรือ S/N ≥ 3) หรือที่อยู่ในรัศมีตรวจตามเกณฑ์ ICOLD"
            : "นับเครื่องที่จับแรงสั่นได้ชัด คือสัญญาณมากกว่าเสียงรบกวนของเครื่อง 3 เท่าขึ้นไป (S/N ≥ 3)"
        }
      >
        <b>ได้รับผลกระทบ {felt}</b> จาก {total} {unit}
        {unit === "เขื่อน"
          ? " · นับเขื่อนที่วัดแรงสั่นได้ชัด หรืออยู่ในระยะที่ต้องตรวจ"
          : felt === 0
            ? " · ไม่มีเครื่องไหนจับแรงสั่นได้ชัดกว่าเสียงรบกวน"
            : " · นับเฉพาะเครื่องที่จับแรงสั่นได้ชัดกว่าเสียงรบกวน"}
      </p>
      <label className="evd__check">
        <input type="checkbox" checked={only} onChange={(e) => onOnly(e.target.checked)} />
        เฉพาะที่ได้รับผลกระทบ
      </label>
    </div>
  );
}

export function EventDetail({
  q,
  onClose,
  onSelectSite,
}: {
  q: Quake;
  onClose(): void;
  onSelectSite(id: string): void;
}) {
  const [tab, setTab] = useState<Tab>("wave");
  const [def, setDef] = useState<PgaDef>("max");
  // the detail shows the one event it was opened on, from the map or the list (user, 21 Dec 2026: "เอาแถบ
  // บนสุดออก ... กล่องนี้แสดงเฉพาะเหตุการณ์นั้นๆที่กดเข้ามา"); the switcher strip and the every-event view are gone
  const tabs = TABS;
  // the pane and its head paint first; the records (about 60 ms of work) follow a frame later,
  // so opening never stalls on one long task
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setReady(q.id), 40);
    return () => clearTimeout(t);
  }, [q.id]);
  const recs = useMemo(() => (ready === q.id ? eventRecords(q) : null), [ready, q]);
  // Everything keys to what the event reached (user, 17 Dec 2026: "เเสดงเฉพาะที่ได้รับผลกระทบได้ไหม สเปกตรัมด้วย",
  // then "ข้อมูลทุกอย่าง ให้อิงจากผลกระทบของเเต่ละเหตุการณ์"): an instrument counts when it recorded the event
  // clear of the noise (S/N 3 or more); a dam when one of its instruments did, or the ICOLD radius reaches it.
  // The head's figures and the report keep to those. The tabs show every station, weak and offline too, until
  // the check box, shared by all four, narrows them (user, 22 Dec 2026)
  const felt = useMemo(() => (recs ?? []).filter((r) => r.axes && !r.weak), [recs]);
  const weak = useMemo(() => (recs ?? []).filter((r) => r.axes && r.weak), [recs]);
  const [onlyFelt, setOnlyFelt] = useState(false);
  const scope = onlyFelt ? felt : (recs ?? felt);
  const src = eventSource(q);
  const R = icoldRadiusKm(q.mag);

  const allDams = useMemo<DamRow[]>(() => {
    if (!recs) return [];
    return SITES.filter((s) => s.kind === "dam")
      .map((s) => {
        const mine = recs.filter((r) => r.site.id === s.id);
        const live = mine.filter((r) => r.axes && !r.weak);
        // judged at the foundation, not the crest (see assessedPga)
        const a = assessedPga(live, (r) => r.ins, (r) => pgaOf(r, def));
        const best = a?.item ?? null;
        const pga = a?.pga ?? null;
        const dist = distanceKm(q.lat, q.lng, s.lat, s.lng);
        const inRadius = R > 0 && dist <= R;
        const faint = pga === null ? assessedPga(mine.filter((r) => r.axes), (r) => r.ins, (r) => pgaOf(r, def)) : null;
        return {
          id: s.id,
          name: s.name,
          province: s.province,
          dist,
          inRadius,
          pga,
          level: pga === null ? ("offline" as Level) : levelFor(pga),
          live: live.length,
          total: mine.length,
          best: best?.ins.code ?? null,
          computed: q.time + (4 * 60 + Math.round(dist / 3)) * 1000,
          affected: pga !== null || inRadius,
          weakPga: faint?.pga ?? null,
        };
      })
      // the affected ones lead, so a noisy instrument never ranks above a clear record
      .sort(
        (a, b) =>
          Number(b.affected) - Number(a.affected) ||
          (b.pga ?? -1) - (a.pga ?? -1) ||
          (b.weakPga ?? -1) - (a.weakPga ?? -1),
      );
  }, [recs, def, q, R]);
  const dams = useMemo(() => allDams.filter((d) => d.affected), [allDams]);
  const damsTotal = SITES.filter((s) => s.kind === "dam").length;

  const inRadius = dams.filter((d) => d.inRadius).length;
  const watch = dams.filter((d) => d.level === "watch").length;
  const alarm = dams.filter((d) => d.level === "alarm").length;
  const top = dams[0];

  // a tab opens at its top, where the count and the check box are; the full lists are long enough to scroll them away
  const bodyRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [tab]);

  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);

  // the report (event-report.ts) is loaded only when asked for, with docx behind it
  const [exporting, setExporting] = useState<"word" | "pdf" | null>(null);
  const exportReport = async (kind: "word" | "pdf") => {
    if (!recs) return;
    setExporting(kind);
    try {
      const r = await import("./event-report");
      const model = {
        q,
        dams: r.reportDams(dams),
        damsTotal,
        felt: felt.length,
        instruments: recs.length,
        pgaDef: DEF_TEXT[def],
      };
      await (kind === "word" ? r.exportWord(model) : r.exportPdf(model));
    } catch (e) {
      console.error(e);
      alert("สร้างรายงานไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setExporting(null);
    }
  };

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
      {/* head card: what the event was (DESIGN.md "Event detail v2"; v4, user 16 Dec 2026). v5 (17 Dec 2026:
          "จัด Layout filter เเละ header ใหม่ ให้กินพื้นที่บรรทัดน้อยกว่านี้"): the five facts sit in the head's own
          row as compact figures instead of a second row of cards */}
      <div className="evd__card">
      <header key={q.id} className="evd__head evd__head--v5">
        <div className="evd__id">
          <span className={`evd__mag mag--${magClass(q.mag)}`}>
            <small>ขนาด</small>
            <b className="num">{q.mag.toFixed(1)}</b>
          </span>
          <div className="evd__ttl">
            {/* the head in as little height as it takes (user, 18 Dec 2026: "ให้จัด layout ใหม่ ให้ใช้พื้นที่ให้
                น้อยที่สุด"): two lines of text beside the disc, the facts in the same row. Line one is the place
                with when it happened; line two the source facts, trimmed with … when tight */}
            <div className="evd__tline">
              <h2 id="evd-title" title={q.place}>{q.place}</h2>
              <p className="evd__when num">
                <span>{ago(q.time)}</span>
              </p>
            </div>
            <p
              className="evd__meta num"
              title={`${thaiDateTime(q.time)} · ลึก ${q.depthKm} กม. · ${q.lat.toFixed(2)}°N, ${q.lng.toFixed(2)}°E · ${MECH_TEXT[src.mech]} แนว ${src.strike}°`}
            >
              {/* each fact is one unbreakable piece, so a tight head wraps between facts, never inside one
                  (user, 18 Dec 2026: "หัวเห็นข้อมูลครบ" over the earlier one-line trim); the aftershock is left
                  out of the head (user, 18 Dec 2026: "ตัดข้อมูลเฉพาะ อาฟเตอร์ช็อก ออก") */}
              <span className="evd__mi"><i className="evd__sep" aria-hidden="true">·</i><b className="evd__time">{thaiDateTime(q.time)}</b></span>
              <span className="evd__mi"><i className="evd__sep" aria-hidden="true">·</i>ลึก {q.depthKm} กม.</span>
              <span className="evd__mi"><i className="evd__sep" aria-hidden="true">·</i>{q.lat.toFixed(2)}°N, {q.lng.toFixed(2)}°E</span>
              <span className="evd__mi"><i className="evd__sep" aria-hidden="true">·</i>{MECH_TEXT[src.mech]} แนว {src.strike}°</span>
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
          <dd className="num" title={`จาก ${dams.length} เขื่อนที่ได้รับผลกระทบ`}>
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
      <button ref={closeRef} type="button" className="evd__close" onClick={onClose} aria-label="ปิดรายละเอียดเหตุการณ์" title="ปิด">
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
            const i = tabs.findIndex((t) => t.id === tab);
            const n =
              e.key === "ArrowRight" ? (i + 1) % tabs.length
              : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length
              : e.key === "Home" ? 0
              : e.key === "End" ? tabs.length - 1
              : -1;
            if (n < 0) return;
            e.preventDefault();
            setTab(tabs[n].id);
            document.getElementById(`evd-tab-${tabs[n].id}`)?.focus();
          }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`evd-tab-${t.id}`}
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              aria-controls="evd-panel"
              data-tab={t.id}
              onClick={() => setTab(t.id)}
            >
              <span className="evd__tabico" aria-hidden="true">
                <Icon name={t.icon} />
              </span>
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
          {/* export the event report as Word or PDF (user, 21 Dec 2026; event-report.ts) */}
          <div className="evd__export" role="group" aria-label="ส่งออกรายงานเหตุการณ์">
            {(["word", "pdf"] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`evd__btn evd__btn--${k}`}
                disabled={!recs || exporting !== null}
                aria-busy={exporting === k}
                aria-label={k === "word" ? "ส่งออกรายงานเป็น Word" : "ส่งออกรายงานเป็น PDF"}
                title={k === "word" ? "ดาวน์โหลดรายงานเป็นไฟล์ Word (.docx)" : "เปิดหน้าพิมพ์ เลือกบันทึกเป็น PDF"}
                onClick={() => exportReport(k)}
              >
                <FileBadge kind={k} />
                {exporting === k ? "กำลังสร้าง…" : k === "word" ? "Word" : "PDF"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={bodyRef}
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
            {tab === "dams" ? (
              <AffectedScope unit="เขื่อน" total={damsTotal} felt={dams.length} only={onlyFelt} onOnly={setOnlyFelt} />
            ) : (
              <AffectedScope unit="เครื่อง" total={recs.length} felt={felt.length} only={onlyFelt} onOnly={setOnlyFelt} />
            )}
            {tab === "dams" && <DamTable rows={onlyFelt ? dams : allDams} R={R} onSelectSite={onSelectSite} />}
            {tab === "wave" && <RecordSection key={q.id} recs={scope} def={def} />}
            {tab === "pga" && <StationTable recs={scope} def={def} onSelectSite={onSelectSite} />}
            {tab === "spec" && (
              <Spectrum key={q.id} recs={felt} weak={onlyFelt ? NONE : weak} def={def} />
            )}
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
          {shown.length} เขื่อน · {shown[0]?.affected && shown.some((d) => !d.affected) ? "ที่ได้รับผลกระทบอยู่บนสุด แล้วเรียงตาม PGA" : "เรียงตาม PGA สูงสุด"}
          {/* "กดแถวเพื่อเปิดเขื่อน" is gone (user, 22 Dec 2026: confusing to read); the rows still open the dam */}
        </p>
        <label className="evd__check">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          เฉพาะในรัศมีหรือเกินเกณฑ์
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="evd__empty">
          {only ? "ไม่มีเขื่อนในรัศมี ICOLD และไม่มีเขื่อนที่เกิน 0.02 g" : "ไม่มีเขื่อนที่ได้รับผลกระทบจากเหตุการณ์นี้"}
        </p>
      ) : (
        <table className="evt">
          <thead>
            <tr>
              <th>เขื่อน</th>
              <th className="r">ระยะ</th>
              <th className="r">รัศมี</th>
              <th>ในรัศมี</th>
              <th className="r">
                <span className="evt__key evt__key--pga">PGA สูงสุด</span>
              </th>
              <th>ระดับ</th>
              <th className="r">สถานีที่วัดได้</th>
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
                <td>
                  {d.inRadius ? (
                    <span className="evt__in">
                      <i className="evt__ring" aria-hidden="true" />
                      ในรัศมี
                    </span>
                  ) : (
                    <span className="evt__out">นอกรัศมี</span>
                  )}
                </td>
                <td className="r num">
                  {d.pga === null ? (
                    d.weakPga === null ? (
                      <span className="evd__muted">–</span>
                    ) : (
                      <>
                        <span className="evd__muted">{g5(d.weakPga)} g</span>
                        <small className="evt__weak" title="S/N ต่ำกว่า 3: ค่านี้ใกล้ระดับสัญญาณรบกวน ไม่นับเป็นเขื่อนที่ได้รับผลกระทบ">
                          ใกล้สัญญาณรบกวน
                        </small>
                      </>
                    )
                  ) : (
                    <span className="evt__pga">
                      <PgaBar pga={d.pga} level={d.level} />
                      <b>{g5(d.pga)}</b>
                      <span className="evt__u">g</span>
                    </span>
                  )}
                </td>
                <td>{chip(d.weakPga === null ? d.level : levelFor(d.weakPga))}</td>
                <td className="r num">
                  {d.live}/{d.total}
                  {d.best && <small>{d.best}</small>}
                </td>
                {/* the ชุดเกณฑ์ column is gone (user, 22 Dec 2026: "เอาชุดเกณฑ์ตัวนี้ออกไปเลย"): every row said
                    ICOLD 1988, which the foot line already states */}
                <td className="num evd__muted">{thaiTime(d.computed)}</td>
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
  // strongest first by default (user, 22 Dec 2026)
  const [sort, setSort] = useState<"dist" | "pga">("pga");
  const rows = useMemo(
    () => (sort === "dist" ? recs : [...recs].sort((a, b) => pgaOf(b, def) - pgaOf(a, def))),
    [recs, sort, def],
  );
  const weak = recs.filter((r) => r.axes && r.weak).length;
  return (
    <>
      <div className="evd__sub">
        <p className="num">
          {weak > 0 && `สัญญาณอ่อน ${weak} · `}X = ตะวันออก (E), Y = เหนือ (N), Z = แนวดิ่ง · หน่วย g ทศนิยม 5 ตำแหน่ง
        </p>
        {/* the same segmented control as the แกน switch on the wave tab, so it reads as a choice (user, 22 Dec 2026) */}
        <div className="evd__seg" role="radiogroup" aria-label="เรียงตาม">
          <button role="radio" aria-checked={sort === "dist"} onClick={() => setSort("dist")}>
            ใกล้สุดก่อน
          </button>
          <button role="radio" aria-checked={sort === "pga"} onClick={() => setSort("pga")}>
            PGA มากสุดก่อน
          </button>
        </div>
      </div>
      {recs.length === 0 ? (
        <p className="evd__empty">ไม่มีเครื่องวัดที่จับแรงสั่นของเหตุการณ์นี้ได้ชัด</p>
      ) : (
      <table className="evt">
        <thead>
          <tr>
            <th>สถานี</th>
            <th className="r">ระยะ</th>
            {/* the axes take the dam pane's colours: east–west violet, north–south teal, vertical blue */}
            <th className="r">
              <span className="evt__key evt__key--e">X (E)</span>
            </th>
            <th className="r">
              <span className="evt__key evt__key--n">Y (N)</span>
            </th>
            <th className="r">
              <span className="evt__key evt__key--z">Z</span>
            </th>
            <th className="r">
              <span className="evt__key evt__key--pga">สูงสุดแนวราบ</span>
            </th>
            <th>ระดับ</th>
            <th>หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const p = pgaOf(r, def);
            const lv: Level = r.axes ? levelFor(p) : "offline";
            return (
              <tr key={r.ins.id} onClick={() => onSelectSite(r.site.id)}>
                <td>
                  <button className="evt__name evt__name--code" onClick={() => onSelectSite(r.site.id)}>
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
                      <span className="evt__pga">
                        <PgaBar pga={p} level={lv} />
                        <b>{g5(p)}</b>
                      </span>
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
              </tr>
            );
          })}
        </tbody>
      </table>
      )}
    </>
  );
}

// ---------------------------------------------------------------- 5. record section

// the same set and wording as poc-fdsn (user, 14 Dec 2026). lo/hi in Hz; hi Infinity = high pass only
// default is "ไม่กรอง" and the last band is 0.1–1 Hz (user, 21 Dec 2026)
export const FILTERS = [
  { id: "none", label: "ไม่กรอง", hint: "ข้อมูลดิบ ลบค่าเฉลี่ย (ค่าเริ่มต้น)", lo: 0, hi: Infinity },
  { id: "bp2-8", label: "2–8 Hz", hint: "แผ่นดินไหวเล็กใกล้ ๆ", lo: 2, hi: 8 },
  { id: "bp1-5", label: "1–5 Hz", hint: "แผ่นดินไหวระดับภูมิภาค", lo: 1, hi: 5 },
  { id: "hp1", label: "ตัดต่ำกว่า 1 Hz", hint: "ตัดคลื่นรบกวนจากทะเล", lo: 1, hi: Infinity },
  { id: "bp0.1-1", label: "0.1–1 Hz", hint: "คลื่นคาบยาว แผ่นดินไหวใหญ่/ไกล", lo: 0.1, hi: 1 },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];
// how many seconds after the origin time the traces show. Not from any source: chosen for display.
// 120 s is the default and matches the KB PGA window (from P−1 s to S+120 s); 300 s fits stations
// farther than about 470 km, whose S wave arrives after 120 s
// -1: fit to the shaking (user, 17 Dec 2026: "Default เวลาแสดงกราฟ อยากให้รูปคลื่นดูชัดเเละสวยกว่านี้ ตอนนี้เล็กเเล้ว
// มองทับกันไปหมด"): from just before the first P to just after the last D95 of the stations shown
const WINDOWS = [
  { id: -1, label: "พอดีช่วงสั่น" },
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

/** The record section drawn small in the map's event brief (user, 21 Dec 2026: "คือเอารายละเอียดกราฟของที่ทั้งหมด
 *  อะมาแสดงที่หน้าแรก แค่ให้สเกลมันเล็กลง"): the brief's own axis and filter drive it, its first `rows` rows show,
 *  and the controls and key stay in the brief's head. Traces and marks are worked out exactly as here; the window
 *  ends where it does here but always opens before the origin. */
export type RecordMini = {
  rows: number;
  axis: Axis;
  filter: FilterId;
  /** a row opens its dam or station, as the brief's rows always did (user, 21 Dec 2026: "ทำไมตอนนี้หน้าแรกกดไปดูที่
   *  สถานีนั้นๆไม่ได้แล้ว") */
  onPick?(siteId: string): void;
};

// timeNav: the record section's time navigation, the "ช่วงเวลา" menu, the zoom and pan buttons with their range
// and รีเซ็ต, and the scrollbar under the traces (with the sideways swipe). On in the event detail; off in the
// map's brief, which always shows the starting window (user, 21 Dec 2026: "ทั้งหมดเลย เอาออกก่อน แท็บที่บวกลบ
// แล้วก็เลื่อนช่วงเวลา แล้วก็รีเซ็ตด้วย", then "ก่อนหน้าให้เอาออกแค่ที่หน้าแรกอย่างเดียว")
export function RecordSection({
  recs,
  def,
  mini,
  timeNav = !mini,
}: {
  recs: StationRecord[];
  def: PgaDef;
  mini?: RecordMini;
  timeNav?: boolean;
}) {
  const [ownAxis, setAxis] = useState<Axis>("Z");
  const [ownFilter, setFilter] = useState<FilterId>("none");
  const axis = mini?.axis ?? ownAxis;
  const filter = mini?.filter ?? ownFilter;
  const [win, setWin] = useState(-1);

  const [offPick, setOff] = useState<Set<string>>(new Set());
  const groups = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of recs) m.set(groupOf(r), (m.get(groupOf(r)) ?? 0) + 1);
    return [...m];
  }, [recs]);
  // only groups in the current scope count as switched off; if that would hide every one of them (the check box
  // above can take the others away), all show
  const off = useMemo(() => {
    const s = new Set(groups.map(([g]) => g).filter((g) => offPick.has(g)));
    return s.size === groups.length ? new Set<string>() : s;
  }, [groups, offPick]);
  const rows = useMemo(() => recs.filter((r) => !off.has(groupOf(r))), [recs, off]);
  const live = useMemo(() => rows.filter((r) => r.axes), [rows]);
  const tEnd = live.length
    ? Math.max(...live.map((r) => r.t0 + r.axes![axis].length / r.hz))
    : 120;
  // fitted to the nearest live stations (rows run near to far; those within 1.6× the nearest distance,
  // at least 60 km): a station hundreds of kilometres out would otherwise stretch the window and flatten
  // every near trace; its own ⤢ button fits the axis to it
  // clear records lead the fit: a weak one is noise to its last sample and would stretch the window to the end
  const clear = live.filter((r) => !r.weak);
  const fitTo = clear.length ? clear : live;
  const reach = fitTo.length ? Math.max(60, fitTo[0].distKm * 1.6) : 0;
  const near = fitTo.filter((r, i) => i === 0 || r.distKm <= reach).slice(0, 6);
  // it still starts before the nearest station's P, clear or not, since that one is the top row
  const fitX0 = near.length ? Math.floor(Math.min(live[0].tp, ...near.map((r) => r.tp)) - 4) : -20;
  // the end of strong shaking on the shown axis: the last sample above 15% of the trace peak
  const shakeEnd = (r: StationRecord) => {
    const v = r.axes![axis];
    let mean = 0;
    for (let i = 0; i < v.length; i++) mean += v[i];
    mean /= v.length || 1;
    let pk = 0;
    for (let i = 0; i < v.length; i++) pk = Math.max(pk, Math.abs(v[i] - mean));
    for (let i = v.length - 1; i >= 0; i--) if (Math.abs(v[i] - mean) > pk * 0.2) return r.t0 + i / r.hz;
    return r.ts + 10;
  };
  const fitX1 = near.length ? Math.ceil(Math.max(...near.map((r) => Math.max(shakeEnd(r), r.tPga + 5))) + 6) : 120;
  // the record the axis can travel over: the whole of it, or the first 120 / 300 s. "พอดีช่วงสั่น" is only
  // where the view starts (user, 17 Dec 2026: "กราฟ เลื่อนดูกราฟที่หายไปไม่ได้"): it used to be the bound
  // too, so a far station's shaking past the fitted end could not be reached at all.
  const fullX0 = -20;
  const fullX1 = win > 0 ? win : Math.max(fullX0 + 10, Math.ceil(tEnd / 50) * 50);
  // the map's brief always opens 3 s before the origin, so the origin line and its name show for every event (user,
  // 22 Dec 2026: "ปรับให้มีเส้นเหตุการณ์ทั้งหมด"): fitted to the first P, the window of a farther event starts after
  // 0 s, and the brief has no time navigation to reach back with
  const homeX0 = win === -1 ? Math.max(fullX0, mini ? Math.min(fitX0, -3) : fitX0) : fullX0;
  const homeX1 = win === -1 ? Math.min(fullX1, Math.max(homeX0 + 10, fitX1)) : fullX1;
  // zoom by buttons only (user, 17 Dec 2026: "กราฟไม่เอา scroll mouse เพื่อซูมเเละคลิกซ้าย + ลาก ให้มีปุ่มกดซูม
  // แต่ละอัน"); panning is the scrollbar under the traces, a sideways trackpad swipe or Shift + wheel, and
  // the ‹ › buttons. Traces are rebuilt from the samples for the window, so zooming in shows real detail.
  const [view, setView] = useState<[number, number] | null>(null);
  const x0 = view ? view[0] : homeX0;
  const x1 = view ? view[1] : homeX1;
  const span = x1 - x0;
  const full = fullX1 - fullX0;
  const fit = (a: number, b: number): [number, number] => {
    const w = Math.max(MIN_SPAN, Math.min(b - a, full));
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

  const rowsRef = useRef<HTMLDivElement>(null);
  // the scrollbar: a native one over a spacer as wide as the whole record at this zoom, so it drags,
  // pages and swipes like any other; its position and the view follow each other
  const barRef = useRef<HTMLDivElement>(null);
  const fromBar = useRef(false);
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el || fromBar.current) {
      fromBar.current = false;
      return;
    }
    const room = el.scrollWidth - el.clientWidth;
    el.scrollLeft = full - span > 0 ? ((x0 - fullX0) / (full - span)) * room : 0;
  }, [x0, span, full, fullX0]);
  const onBar = () => {
    const el = barRef.current;
    if (!el) return;
    const room = el.scrollWidth - el.clientWidth;
    if (room <= 0) return;
    const a = fullX0 + (el.scrollLeft / room) * (full - span);
    // the bar only moves in whole pixels: setting its position on first paint fires a scroll whose pixel-rounded
    // reading would nudge the window off its start, so a change under one pixel of the bar is not a pan
    if (Math.abs(a - x0) < Math.max(1e-3, (full - span) / room)) return;
    fromBar.current = true;
    setView([a, a + span]);
  };
  // a sideways swipe or Shift + wheel pans; an upright wheel still scrolls the page. It works anywhere on the
  // section, the time scale and the scrollbar under the traces included (user, 21 Dec 2026: "กดชิปแล้วสกอร์เลื่อน
  // ดูไม่ได้", heard as Shift + scroll: over the scale it did nothing), and only takes the wheel while the
  // window can still move that way. Shift + wheel comes as deltaY in some browsers and as deltaX in others.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    const bar = barRef.current;
    if (!el || !bar) return;
    const onWheel = (e: WheelEvent) => {
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (!dx || Math.abs(dx) < Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
      const room = bar.scrollWidth - bar.clientWidth;
      if (room <= 0 || (dx < 0 && bar.scrollLeft <= 0) || (dx > 0 && bar.scrollLeft >= room - 1)) return;
      e.preventDefault();
      bar.scrollLeft += dx;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // live.length: the section first paints before the records arrive, with no scrollbar yet
  }, [axis, filter, win, off.size, live.length, timeNav]);
  // the traces' width in pixels, so a tag can tell whether a nearby mark would run through it
  const [plotW, setPlotW] = useState(700);
  useEffect(() => {
    const el = rowsRef.current?.querySelector<HTMLElement>(".rs__plot");
    if (!el) return;
    const ro = new ResizeObserver(() => setPlotW(el.clientWidth || 700));
    ro.observe(el);
    return () => ro.disconnect();
  }, [axis, filter, win, off.size, recs]);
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

  // in the brief P and S can sit under 40 px apart; with the S tag on the left it would cover the P tag, so P's
  // goes to the left of its own line
  // (under 10 px the S tag reaches past the P line, and the right side is clearer)
  const pOnLeft = (r: StationRecord) => {
    const gap = ((X(r.ts) - X(r.tp)) / 100) * plotW;
    return !!mini && r.ts <= x1 && sOnLeft(r) && gap >= 10 && gap < 40;
  };

  // where the band's name sits on its foot line (user, 21 Dec 2026: "ให้แสดงอยู่ที่เส้นด้านล่างของช่วงสั่นแรง",
  // "ทางขวา"): the first of these places that the PGA tag, which shares the foot of the row, leaves clear: the
  // line's right end, just past it, just past the PGA tag, the line's left end. Returned as px from the band's
  // left edge; widths are the rendered chips' (the name about 53 px, "PGA (แกน E)" about 67, "PGA" about 31).
  const dNameAt = (r: StationRecord) => {
    const px = (t: number) => (X(t) / 100) * plotW;
    const b0 = Math.max(0, px(r.dur[axis][0]));
    const b1 = Math.min(plotW, px(r.dur[axis][1]));
    const L = mini ? 47 : 53;
    let tag: [number, number] | null = null;
    // what the name must keep clear of: the PGA tag with its dashed line, and the P and S lines, which run the
    // full height of the row and would cut through the name now that every row carries it
    const keep: [number, number][] = [];
    if (r.tPga >= x0 && r.tPga <= x1) {
      const at = px(r.tPga);
      const w = (r.pgaAxis === axis ? 31 : 67) * (mini ? 0.9 : 1);
      tag = X(r.tPga) > 80 ? [at - 3 - w, at + 3] : [at - 3, at + 3 + w];
      keep.push(tag);
    }
    for (const t of [r.tp, r.ts]) if (t >= x0 && t <= x1) keep.push([px(t) - 1, px(t) + 1]);
    // how much a place at `a` runs into what it must keep clear of; the tag counts far more than a thin line,
    // which only passes behind the name's chip
    const cost = (a: number) =>
      keep.reduce((s, k) => {
        const o = Math.min(a + L + 4, k[1] + 4) - Math.max(a, k[0] - 4);
        return o > 0 ? s + (k === tag ? 100 : 1) * o : s;
      }, 0);
    // places on or just beside the band, inside the plot, in order of preference; a PGA tag that touches the
    // band counts as part of it, so a short band at the window's edge can carry its name just past the tag
    const touch = tag && tag[1] >= b0 - 8 && tag[0] <= b1 + 8;
    const e0 = touch ? Math.min(b0, tag![0]) : b0;
    const e1 = touch ? Math.max(b1, tag![1]) : b1;
    const tries = [b1 - 6 - L, b1 + 6, ...keep.flatMap(([k0, k1]) => [k1 + 6, k0 - 6 - L]), b0 + 6, b0 - 6 - L]
      .filter((a) => a >= 0 && a + L <= plotW && a + L >= e0 - 8 && a <= e1 + 8);
    if (!tries.length) tries.push(Math.min(Math.max(0, b1 - 6 - L), plotW - L));
    const pick = tries.reduce((best, a) => (cost(a) < cost(best) ? a : best), tries[0]);
    return pick - b0;
  };

  const traces = useMemo(() => {
    const out = new Map<string, string>();
    // the brief draws only its first rows
    for (const r of mini ? live.slice(0, mini.rows) : live) {
      // the shared filter path the brief on the map takes too; it keeps the low pass under Nyquist for
      // the far stations sampled at 10 Hz, and caches each record's filtered axis
      const fl = FILTERS.find((x) => x.id === filter)!;
      const v = filteredAxis(r, axis, fl.lo, fl.hi);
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
        const y = (v: number) => (30 - (v / m) * 27).toFixed(1);
        pts.push(`${x.toFixed(1)},${y(hi)}`, `${x.toFixed(1)},${y(lo)}`);
      }
      out.set(r.ins.id, pts.join(" "));
    }
    return out;
  }, [live, axis, filter, x0, x1, mini?.rows]);

  // no instrument caught this event clearly: no traces, so no axis, filter, group chips or time scale
  // either, only the plain reason (the blank chart once asked the reader to pick a group that did not exist)
  if (!recs.length) {
    return (
      <div className={`rs${mini ? " rs--mini" : ""}`}>
        {/* says why, in plain words (user, 22 Dec 2026: "แก้เทคให้สื่อความหมายได้ด้วย") */}
        <div className="evd__empty rs__empty" role="status">
          <b>ไม่มีคลื่นให้แสดง</b>
          <span>เหตุการณ์นี้อยู่ไกลหรือเล็กเกินไป แรงสั่นที่ไปถึงเขื่อนเบากว่าเสียงรบกวนของเครื่องวัดทุกเครื่อง</span>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={`rs${mini ? " rs--mini" : ""}`}>
      {!mini && (<>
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
        {timeNav && (<>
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
          <button type="button" onClick={() => panBy(-0.4)} disabled={x0 <= fullX0 + 1e-6} aria-label="เลื่อนไปทางซ้าย">
            <Icon name="chevL" />
          </button>
          <button type="button" onClick={() => zoomBy(1.6)} disabled={span >= full - 0.01} aria-label="ซูมออก">
            <Icon name="minus" />
          </button>
          <span className="rs__zoom-range num" aria-live="polite">
            {fmtT(x0)} ถึง {fmtT(x1)} วิ
          </span>
          <button type="button" onClick={() => zoomBy(0.5)} disabled={span <= MIN_SPAN + 0.01} aria-label="ซูมเข้า">
            <Icon name="plus" />
          </button>
          <button type="button" onClick={() => panBy(0.4)} disabled={x1 >= fullX1 - 1e-6} aria-label="เลื่อนไปทางขวา">
            <Icon name="chevR" />
          </button>
          <button type="button" className="rs__zoom-all" onClick={() => setView(null)} disabled={!view} title="กลับไปช่วงเวลาเริ่มต้น">
            <Icon name="reset" />
            รีเซ็ต
          </button>
        </div>
        </>)}
      </div>
      {/* one short line (v5, 17 Dec 2026): the key, then how to zoom behind an ⓘ */}
      <div className="rs__key">
        <i className="rs__k rs__k--p" /> P
        <i className="rs__k rs__k--s" /> S คาดการณ์
        <i className="rs__k rs__k--pga" /> PGA
        <span className="rs__kd" title="ช่วงสั่นแรง (D5-95): ช่วงที่พลังงานการสั่นสะสมจาก 5% ถึง 95% ของทั้งหมด ใช้บอกว่าสั่นนานแค่ไหน">
          <i className="rs__k rs__k--d" /> ช่วงสั่นแรง
        </span>
        <i className="rs__k rs__k--gap" /> ขาดช่วง
        <span className="rs__hint" aria-label="วิธีใช้กราฟ" role="img" title={timeNav ? "ซูมเวลาด้วยปุ่มด้านบน · เลื่อนด้วยแถบใต้กราฟ ปัดซ้ายขวาบนทัชแพด หรือ Shift + ล้อเมาส์ · เรียงจากใกล้ไปไกล แต่ละแถวปรับสเกลของตัวเอง" : "เรียงจากใกล้ไปไกล แต่ละแถวปรับสเกลของตัวเอง"}>
          <Icon name="info" />
        </span>
        <div className="rs__groups" role="group" aria-label="กลุ่มเครื่องวัด (เขื่อน หรือโครงข่าย)">
          {groups.map(([g, n]) => {
            // the last group still on stays on, so the chart never goes blank by a stray click
            const lastOn = !off.has(g) && off.size === groups.length - 1;
            return (
              <button
                key={g}
                aria-pressed={!off.has(g)}
                aria-disabled={lastOn || undefined}
                title={lastOn ? "ต้องเปิดไว้อย่างน้อยหนึ่งกลุ่ม" : undefined}
                onClick={() => {
                  if (lastOn) return;
                  const s = new Set(off);
                  if (s.has(g)) s.delete(g);
                  else s.add(g);
                  setOff(s);
                }}
              >
                {!off.has(g) && <Icon name="check" />}
                {g} <span className="num">{n}</span>
              </button>
            );
          })}
        </div>
      </div>
      </>)}
      <div
        ref={rowsRef}
        className={`rs__rows${view ? " is-zoomed" : ""}`}
        key={`${axis}|${filter}|${win}|${off.size}`}
      >
        {(mini ? rows.slice(0, mini.rows) : rows).map((r, ri) => {
          const pts = traces.get(r.ins.id);
          const inWin = (t: number) => t >= x0 && t <= x1;
          return (
            <div
              key={r.ins.id}
              className={`rs__row${r.axes && r.weak ? " is-weak" : ""}${mini?.onPick ? " is-pick" : ""}`}
              style={{ "--i": Math.min(ri, 14) } as React.CSSProperties}
              {...(mini?.onPick && {
                role: "button",
                tabIndex: 0,
                title: `กดเพื่อดู${r.site.name}บนแผนที่`,
                "aria-label": `${r.ins.code} ${r.site.name} ห่าง ${Math.round(r.distKm)} กม. PGA ${fmtG(pgaOf(r, def))} กดเพื่อดู${r.site.name}บนแผนที่`,
                onClick: () => mini.onPick!(r.site.id),
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    mini.onPick!(r.site.id);
                  }
                },
              })}
            >
              {/* v7 station card (user, 18 Dec 2026: "แสดงแบบนี้ โดยจัด layout ใส่ card ใส่สีให้ดูดี"): the old
                  label's facts (code, angular distance, distance, PGA, weak signal ⓘ) in a card tinted by level */}
              <div className="rs__lab" data-lv={r.axes ? levelFor(pgaOf(r, def)) : "offline"}>
                <span className="rs__l1">
                  <b className="rs__code" data-lv={r.axes ? levelFor(pgaOf(r, def)) : "offline"}>
                    {r.ins.code}
                  </b>
                  {r.axes ? (
                    <span className="rs__pgabox">
                      <i>PGA</i>
                      <em className="rs__pga num" data-lv={levelFor(pgaOf(r, def))}>
                        {pgaOf(r, def) < 0.0001 ? "< 0.0001 g" : fmtG(pgaOf(r, def))}
                      </em>
                    </span>
                  ) : (
                    <span className="rs__pgabox rs__pgabox--off">ออฟไลน์</span>
                  )}
                </span>
                <span className="rs__site" title={r.site.name}>
                  {r.site.name}
                </span>
                <span className="rs__l3">
                  <small className="rs__dist num" title={r.axes ? `D5-95 ${(r.d95 - r.d5).toFixed(1)} วินาที` : undefined}>
                    {r.deg.toFixed(1)}° · {Math.round(r.distKm)} กม.
                  </small>
                  {r.gap && <span className="rs__weak rs__gaptag">ขาดช่วง {(r.gap[1] - r.gap[0]).toFixed(0)} วิ</span>}
                  {r.axes && r.weak && (
                    <span
                      className="rs__weak rs__weaktag"
                      tabIndex={mini ? undefined : 0}
                      title={`สัญญาณอ่อน: S/N ${r.snr.toFixed(1)} ต่ำกว่า 3 คลื่นที่เห็นอาจเป็นสัญญาณรบกวนมากกว่าแรงสั่นจริง`}
                    >
                      สัญญาณอ่อน
                      <Icon name="info" />
                    </span>
                  )}
                </span>
              </div>
              <div className="rs__plot">
                {!r.axes ? (
                  <span className="rs__none">ไม่มีข้อมูล (เครื่องออฟไลน์)</span>
                ) : (
                  <>
                    {r.dur[axis][1] > x0 && r.dur[axis][0] < x1 && (
                      <span
                        className="rs__d"
                        style={{ left: `${Math.max(0, X(r.dur[axis][0]))}%`, width: `${Math.min(100, X(r.dur[axis][1])) - Math.max(0, X(r.dur[axis][0]))}%` }}
                        title={`ช่วงสั่นแรง (D5-95) แกน ${axis} ${(r.dur[axis][1] - r.dur[axis][0]).toFixed(1)} วินาที: ${r.dur[axis][0].toFixed(1)}–${r.dur[axis][1].toFixed(1)} วินาทีหลังเกิดเหตุ`}
                      >
                        {/* named on every row (user, 21 Dec 2026: "ต้องแสดงทุกกราฟเลย"; it was the top row only),
                            set into the bracket's foot line so it no longer sits on the trace (user, 21 Dec 2026:
                            "ให้แสดงอยู่ที่เส้นด้านล่างของช่วงสั่นแรง" ... "ทางขวา"), at its right end; the brief shows it too */}
                        <em style={{ left: `${dNameAt(r)}px`, right: "auto" }}>ช่วงสั่นแรง</em>
                      </span>
                    )}
                    {r.gap && r.gap[1] > x0 && r.gap[0] < x1 && (
                      <span
                        className="rs__gap"
                        style={{ left: `${Math.max(0, X(r.gap[0]))}%`, width: `${Math.min(100, X(r.gap[1])) - Math.max(0, X(r.gap[0]))}%` }}
                        title={`สัญญาณขาดช่วง ${r.gap[0].toFixed(1)}–${r.gap[1].toFixed(1)} วินาที (เครื่องบันทึกค้างค่าเดิม)`}
                      />
                    )}
                    {inWin(0) && (
                      <span className="rs__line rs__line--o" style={{ left: `${X(0)}%` }} />
                    )}
                    {inWin(r.tp) && (
                      <span className={`rs__line rs__line--p${X(r.tp) > 86 || pOnLeft(r) ? " is-end" : ""}`} style={{ left: `${X(r.tp)}%` }}>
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
      <div className="rs__axis">
        {timeNav && (
        <div
          ref={barRef}
          className="rs__bar"
          onScroll={onBar}
          aria-label="เลื่อนช่วงเวลาของกราฟ"
          tabIndex={span < full - 0.01 ? 0 : -1}
          data-off={span >= full - 0.01 || undefined}
        >
          <div style={{ width: `${(full / span) * 100}%` }} />
        </div>
        )}
        <div className="rs__ticks" aria-hidden="true">
          {/* in the narrow brief a number the origin's name would cover (it runs from 14 to about 70 px after the 0)
              gives way to it */}
          {ticks.filter((t) => !mini || t <= 0 || x0 > 0 || ((X(t) - X(0)) / 100) * plotW > 82).map((t) => (
            <span
              key={t}
              style={{ left: `${X(t)}%` }}
              className={`num${X(t) < 2 ? " is-start" : X(t) > 98 ? " is-end" : ""}`}
            >
              {fmtT(t)}
            </span>
          ))}
          {/* the origin is named on the time scale, beside its 0 (user, 21 Dec 2026: "ย้ายเกิดเหตุลงมาไว้ที่สเกลบาร์") */}
          {x0 <= 0 && x1 >= 0 && (
            <span className={`rs__orig${X(0) > 86 ? " is-end" : ""}`} style={{ left: `${X(0)}%` }}>
              เกิดเหตุ
            </span>
          )}
        </div>
        <p aria-hidden="true">วินาทีนับจากเวลาเกิดแผ่นดินไหว</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 6. spectrum and site amplification

const SHOW_AMP = false;

function Spectrum({ recs, weak, def }: { recs: StationRecord[]; weak: StationRecord[]; def: PgaDef }) {
  const live = useMemo(
    () => recs.filter((r) => r.axes).sort((a, b) => pgaOf(b, def) - pgaOf(a, def)),
    [recs, def],
  );
  const [view, setView] = useState<"sa" | "amp">("sa");
  const cur = live[0] ?? weak[0];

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

  if (!cur) return <p className="evd__empty">ไม่มีเครื่องวัดที่จับแรงสั่นของเหตุการณ์นี้ได้ชัด</p>;
  return (
    <div className="spec">
      {SHOW_AMP && <div className="evd__sub">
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
      </div>}
      {view === "sa" ? (
        // every affected station as its own line on one chart, as in poc-fdsn (user, 21 Dec 2026)
        <SpecChart felt={live} weak={weak} def={def} />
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

/** line colours by distance from the epicentre, near to far: warm to cool, deep and saturated so each line
 *  reads apart in both themes (user, 21 Dec 2026: "สีเด่นๆ เข้มๆ สวยๆ แต่ให้มันดูออกว่าเส้นไหนเป็นอันไหน") */
const SC_RAMP = ["#d01c3a", "#f0531f", "#f29a00", "#12a37a", "#1f74e0", "#5b34c9"];
function rampColor(t: number) {
  const f = Math.min(1, Math.max(0, t)) * (SC_RAMP.length - 1);
  const i = Math.min(SC_RAMP.length - 2, Math.floor(f));
  const k = f - i;
  const a = [1, 3, 5].map((j) => parseInt(SC_RAMP[i].slice(j, j + 2), 16));
  const b = [1, 3, 5].map((j) => parseInt(SC_RAMP[i + 1].slice(j, j + 2), 16));
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(",")})`;
}
const SC_FIRST = 6;

/**
 * Response spectra of the affected stations on one chart, as in poc-fdsn (user, 21 Dec 2026: "แสดงเฉพาะ
 * สถานีที่ได้รับผลกระทบ ... คนละสถานีจะเป็นกราฟคนละเส้น ลองดูตัวอย่างใน FDSN ... แสดงผลใหญ่ไปหน่อย").
 * Twenty-seven quiet lines were too many to read ("ทำไมเส้นมันเยอะจัง เขียนรายละเอียดข้างล่างด้วยว่ามีตัว
 * ไหนบ้าง"): the chart opens on the six stations with the highest PGA, each in its own colour, and the list
 * under it names every affected station (code, dam, distance, Sa at 0.2 s); a press there shows or hides its
 * line, pointing at it brings its line forward. "6 อันดับแรก" and "ทั้งหมด" switch between the two sets.
 * Dashed lines mark 0.2 and 1 s, the band past 8 s is shaded as less reliable, and the Sa axis switches
 * between linear and log.
 */
function SpecChart({ felt, weak, def }: { felt: StationRecord[]; weak: StationRecord[]; def: PgaDef }) {
  const [scale, setScale] = useState<"lin" | "log">("lin");
  // the stations under S/N 3 are listed after the clear ones, their lines dashed and unfilled (user, 21 Dec 2026:
  // "เพิ่มเรื่องสถานีที่คลื่นสัญญาณอ่อนเข้าไปด้วย"); the detail's own check box takes them away, so `weak` comes empty then
  const weakSorted = useMemo(() => [...weak].sort((a, b) => pgaOf(b, def) - pgaOf(a, def)), [weak, def]);
  const recs = useMemo(() => [...felt, ...weakSorted], [felt, weakSorted]);
  const [hotAt, setHot] = useState<number | null>(null);
  const hot = hotAt !== null && hotAt < recs.length ? hotAt : null;
  // picks outlive the check box: only those in the current list count, and the rest return with their stations
  const [picked, setOn] = useState<Set<string>>(() => new Set(recs.slice(0, SC_FIRST).map((r) => r.ins.id)));
  const on = useMemo(() => new Set(recs.map((r) => r.ins.id).filter((id) => picked.has(id))), [recs, picked]);
  const svgRef = useRef<SVGSVGElement>(null);
  const gid = useId().replace(/:/g, "");
  const curves = useMemo(() => recs.map((r) => PERIODS.map((T) => sa(r, T, def))), [recs, def]);
  const shown = recs.map((_, k) => k).filter((k) => on.has(recs[k].ins.id));
  // the lines on show spread over the ramp in order of distance: the nearest red, the farthest indigo
  const byDist = [...shown].sort((a, b) => recs[a].distKm - recs[b].distKm);
  const color = (k: number) => {
    const i = byDist.indexOf(k);
    return i < 0 ? "transparent" : rampColor(byDist.length > 1 ? i / (byDist.length - 1) : 0);
  };
  const W = 760;
  const H = 236;
  const m = { l: 54, r: 74, t: 14, b: 38 };
  const pb = H - m.b;
  // the axis fits the lines on show, or every line when none is
  const vals = (shown.length ? shown : recs.map((_, k) => k)).flatMap((k) => curves[k]);
  const max = Math.max(...vals, 1e-6);
  const min = Math.max(Math.min(...vals.filter((v) => v > 0)), max / 1e4);
  // linear: a round top above the largest value; log: whole decades
  const step = (() => {
    const raw = max / 4;
    const e = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((k) => k * e).find((v) => v >= raw)!;
  })();
  const top = Math.ceil(max / step) * step;
  const lo = Math.floor(Math.log10(min));
  const hi = Math.max(lo + 1, Math.ceil(Math.log10(max)));
  const yTicks =
    scale === "lin"
      ? Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
      : Array.from({ length: hi - lo + 1 }, (_, i) => 10 ** (lo + i));
  const lx0 = Math.log10(0.05);
  const lx1 = Math.log10(10);
  const x = (T: number) => m.l + ((Math.log10(T) - lx0) / (lx1 - lx0)) * (W - m.l - m.r);
  const y = (v: number) =>
    scale === "lin"
      ? pb - (Math.min(v, top) / top) * (pb - m.t)
      : pb - ((Math.log10(Math.min(Math.max(v, 10 ** lo), 10 ** hi)) - lo) / (hi - lo)) * (pb - m.t);
  const path = (v: number[]) => PERIODS.map((T, i) => `${i ? "L" : "M"}${x(T).toFixed(1)},${y(v[i]).toFixed(1)}`).join("");
  const near = (T: number) => {
    let best = 0;
    for (let i = 1; i < PERIODS.length; i++) if (Math.abs(Math.log(PERIODS[i] / T)) < Math.abs(Math.log(PERIODS[best] / T))) best = i;
    return best;
  };
  // the line on show nearest the pointer at that period, within 24px
  const pick = (cx: number, cy: number) => {
    const box = svgRef.current!.getBoundingClientRect();
    const px = ((cx - box.left) / box.width) * W;
    const py = ((cy - box.top) / box.height) * H;
    if (px < m.l || px > W - m.r) return setHot(null);
    const i = near(10 ** (lx0 + ((px - m.l) / (W - m.l - m.r)) * (lx1 - lx0)));
    let best = -1;
    let d = 24;
    for (const k of shown) {
      const dd = Math.abs(y(curves[k][i]) - py);
      if (dd < d) {
        d = dd;
        best = k;
      }
    }
    setHot(best < 0 ? null : best);
  };
  const toggle = (id: string) =>
    setOn((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const r = hot !== null ? recs[hot] : null;
  const fmt = (v: number) => `${v.toFixed(5)} g`;
  const firstSet = recs.slice(0, SC_FIRST).map((x) => x.ins.id);
  const isFirst = on.size === firstSet.length && firstSet.every((id) => on.has(id));
  const isAll = on.size === recs.length;
  const isWeak = (k: number) => k >= felt.length;
  return (
    <figure className="sc">
      <figcaption className="sc__head">
        <p className="sc__who num" aria-live="polite">
          {r ? (
            <>
              <i className="sc__sw" style={{ background: color(hot!) }} aria-hidden="true" />
              <b>{r.ins.code}</b> {r.site.name} · {Math.round(r.distKm)} กม. · Sa 0.2 วินาที <b>{fmt(curves[hot!][near(0.2)])}</b> · Sa 1.0 วินาที{" "}
              <b>{fmt(curves[hot!][near(1)])}</b>
              {isWeak(hot!) && <span className="sc__weaknote"> · สัญญาณอ่อน S/N {r.snr.toFixed(1)}</span>}
            </>
          ) : (
            <span className="sc__hint">
              แสดง {shown.length} จาก {recs.length} สถานี
              {weak.length > 0 ? ` (ได้รับผลกระทบ ${felt.length} · สัญญาณอ่อน ${weak.length})` : "ที่ได้รับผลกระทบ"} · ชี้ที่เส้นหรือชื่อด้านล่างเพื่อดูค่า
            </span>
          )}
        </p>
        <div className="sc__scale" role="radiogroup" aria-label="แกน Sa">
          <span>แกน Sa</span>
          {(["lin", "log"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={scale === k} onClick={() => setScale(k)}>
              {k === "lin" ? "เชิงเส้น" : "log"}
            </button>
          ))}
        </div>
      </figcaption>
      <svg
        ref={svgRef}
        className="sc__svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`สเปกตรัมการตอบสนอง ${shown.length} สถานี`}
        onPointerMove={(e) => pick(e.clientX, e.clientY)}
        onPointerLeave={() => setHot(null)}
      >
        {/* past 8 s the record is too short to trust the spectrum */}
        <rect className="sc__weak" x={x(8)} y={m.t} width={x(10) - x(8)} height={pb - m.t} />
        <text className="sc__note" x={x(8) + 4} y={m.t + 12}>
          คาบยาว
        </text>
        <text className="sc__note" x={x(8) + 4} y={m.t + 25}>
          เชื่อถือได้น้อย
        </text>
        {yTicks.map((v) => (
          <g key={v}>
            <line className="sc__grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} />
            <text className="sc__tick" x={m.l - 8} y={y(v) + 4} textAnchor="end">
              {String(Number(v.toPrecision(2)))}
            </text>
          </g>
        ))}
        {[0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].map((T) => (
          <text key={T} className="sc__tick" x={x(T)} y={pb + 16} textAnchor="middle">
            {T}
          </text>
        ))}
        {[0.2, 1].map((T) => (
          <line key={T} className="sc__mark" x1={x(T)} x2={x(T)} y1={m.t} y2={pb} />
        ))}
        <text className="sc__axis" x={14} y={(m.t + pb) / 2} transform={`rotate(-90 14 ${(m.t + pb) / 2})`} textAnchor="middle">
          Sa (g)
        </text>
        <text className="sc__axis" x={(m.l + W - m.r) / 2} y={H - 4} textAnchor="middle">
          คาบ (วินาที)
        </text>
        <text className="sc__note" x={W - m.r + 6} y={pb - 2}>
          ความหน่วง 5%
        </text>
        {shown.length === 0 && (
          <text className="sc__axis" x={(m.l + W - m.r) / 2} y={(m.t + pb) / 2} textAnchor="middle">
            เลือกสถานีจากรายชื่อด้านล่าง
          </text>
        )}
        {/* under each line a faint fill of its own colour down to the axis, laid over one another so where
            stations agree the colours mix (user, 21 Dec 2026: "พื้นหลังจางๆตั้งแต่เส้นกราฟนั้นลงมาด้านล่าง แล้วก็เอา
            หลายๆสีทับกันได้ไหม ... อย่างเช่นกราฟเส้นแดงก็เป็นพื้นหลังจางใต้เส้นกราฟลงมา"); it fades and lifts with
            its line on hover. Each fill is strongest just under its line and clears toward the axis, so six of
            them stacked never pile up into a solid block at the bottom */}
        <defs>
          {shown.map((k) => (
            <linearGradient key={k} id={`${gid}-a${k}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color(k)} />
              <stop offset="1" stopColor={color(k)} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {shown.filter((k) => !isWeak(k)).map((k) => (
          <path
            key={`a-${recs[k].ins.id}`}
            className={`sc__area${hot === null ? "" : k === hot ? " is-hot" : " is-dim"}`}
            fill={`url(#${gid}-a${k})`}
            d={`${path(curves[k])}L${x(PERIODS[PERIODS.length - 1]).toFixed(1)},${pb}L${x(PERIODS[0]).toFixed(1)},${pb}Z`}
          />
        ))}
        {shown.map((k) => (
          <path
            key={recs[k].ins.id}
            className={`sc__line${isWeak(k) ? " is-weak" : ""}${hot === null ? "" : k === hot ? " is-hot" : " is-dim"}`}
            style={{ stroke: color(k) }}
            d={path(curves[k])}
          />
        ))}
        {hot !== null && on.has(recs[hot].ins.id) && (
          <>
            <path className={`sc__line is-hot${isWeak(hot) ? " is-weak" : ""}`} style={{ stroke: color(hot) }} d={path(curves[hot])} />
            {[0.2, 1].map((T) => (
              <circle key={T} className="sc__dot" style={{ stroke: color(hot) }} cx={x(PERIODS[near(T)])} cy={y(curves[hot][near(T)])} r={4} />
            ))}
          </>
        )}
      </svg>
      {/* how to read it, folded under the chart (user, 21 Dec 2026: "ใส่วิธีอ่านกราฟสเปกตรัม") */}
      <details className="sc__how">
        <summary>
          <Icon name="info" />
          วิธีอ่านกราฟสเปกตรัม
        </summary>
        <dl>
          <div>
            <dt>กราฟนี้บอกอะไร</dt>
            <dd>
              แรงสั่นที่สิ่งปลูกสร้างแต่ละแบบจะรับจากแผ่นดินไหวครั้งนี้ ณ ตำแหน่งของสถานี สิ่งปลูกสร้างแต่ละชนิดมีคาบการสั่นของตัวเอง
              และจะสั่นแรงที่สุดเมื่อคลื่นแผ่นดินไหวมีคาบใกล้กับคาบนั้น
            </dd>
          </div>
          <div>
            <dt>แกนนอน คาบ (วินาที)</dt>
            <dd>เวลาที่สั่นครบหนึ่งรอบ ด้านซ้ายคือสิ่งที่แข็งและเตี้ย สั่นเร็ว ด้านขวาคือสิ่งที่สูงหรือยืดหยุ่น สั่นช้า</dd>
          </div>
          <div>
            <dt>แกนตั้ง Sa (g)</dt>
            <dd>
              ความเร่งสูงสุดที่สิ่งปลูกสร้างซึ่งมีคาบนั้นจะรับ เป็นหน่วยของแรงโน้มถ่วง คิดที่ความหน่วง 5% ยิ่งสูงยิ่งแรง ปลายซ้ายสุดของเส้นมีค่าใกล้ PGA
            </dd>
          </div>
          <div>
            <dt>ยอดของเส้น</dt>
            <dd>ช่วงคาบที่แผ่นดินไหวครั้งนี้ส่งแรงมากที่สุด สิ่งปลูกสร้างที่มีคาบอยู่ในช่วงนี้รับแรงมากกว่าส่วนอื่น</dd>
          </div>
          <div>
            <dt>เส้นประ 0.2 และ 1.0 วินาที</dt>
            <dd>คาบอ้างอิงที่มาตรฐานการออกแบบต้านแผ่นดินไหวใช้ ตัวแทนของสิ่งปลูกสร้างคาบสั้นและคาบยาว ค่าที่สองคาบนี้แสดงเมื่อชี้ที่เส้น</dd>
          </div>
          <div>
            <dt>แถบเทาด้านขวา</dt>
            <dd>คาบยาวกว่า 8 วินาที ค่าเชื่อถือได้น้อย เพราะบันทึกสั้นเกินกว่าจะวัดการสั่นที่ช้าขนาดนั้นได้ดี</dd>
          </div>
          <div>
            <dt>สีของเส้น</dt>
            <dd>ไล่ตามระยะจากศูนย์กลาง แดงคือใกล้ ม่วงคือไกล เส้นที่อยู่สูงกว่าคือสถานีที่สั่นแรงกว่า พื้นจาง ๆ ใต้เส้นเป็นสีเดียวกับเส้นนั้น</dd>
          </div>
          <div>
            <dt>เส้นประ สัญญาณอ่อน</dt>
            <dd>
              สถานีที่แรงสั่นสูงกว่าสัญญาณรบกวนไม่ถึง 3 เท่า (S/N ต่ำกว่า 3) รูปร่างของเส้นอาจมาจากสัญญาณรบกวนมากกว่าแผ่นดินไหว
              ใช้ดูประกอบเท่านั้น ไม่นับเป็นสถานีที่ได้รับผลกระทบ
            </dd>
          </div>
        </dl>
      </details>
      <div className="sc__listhead">
        <p>
          <span className="sc__ramp" aria-hidden="true" />
          สีตามระยะจากศูนย์กลาง ใกล้ไปไกล · รายชื่อเรียงตาม PGA · กดชื่อเพื่อเปิดหรือปิดเส้น
        </p>
        <div className="sc__sets" role="group" aria-label="ชุดสถานีบนกราฟ">
          <button type="button" aria-pressed={isFirst} onClick={() => setOn(new Set(firstSet))}>
            {SC_FIRST} อันดับแรก
          </button>
          <button type="button" aria-pressed={isAll} onClick={() => setOn(new Set(recs.map((x) => x.ins.id)))}>
            ทั้งหมด
          </button>
          <button type="button" aria-pressed={on.size === 0} onClick={() => setOn(new Set())}>
            ซ่อนทั้งหมด
          </button>
        </div>
      </div>
      <ul className="sc__list">
        {recs.map((x, k) => {
          const vis = on.has(x.ins.id);
          return (
            <Fragment key={x.ins.id}>
            {k === felt.length && (
              <li className="sc__group">
                สัญญาณอ่อน · S/N ต่ำกว่า 3 ค่าอาจเป็นสัญญาณรบกวน ไม่นับเป็นสถานีที่ได้รับผลกระทบ
              </li>
            )}
            <li>
              <button
                type="button"
                className={`sc__item${vis ? " is-on" : ""}${hot === k ? " is-hot" : ""}${isWeak(k) ? " is-weak" : ""}`}
                aria-pressed={vis}
                onClick={() => toggle(x.ins.id)}
                onPointerEnter={() => vis && setHot(k)}
                onPointerLeave={() => setHot(null)}
                onFocus={() => vis && setHot(k)}
                onBlur={() => setHot(null)}
              >
                <i className="sc__sw" style={vis ? { background: color(k) } : undefined} aria-hidden="true" />
                <b>{x.ins.code}</b>
                <span className="sc__site">{x.site.name}</span>
                <span className="sc__val num">
                  {Math.round(x.distKm)} กม. · {isWeak(k) ? `S/N ${x.snr.toFixed(1)}` : `${curves[k][near(0.2)].toFixed(4)} g`}
                </span>
              </button>
            </li>
            </Fragment>
          );
        })}
      </ul>
    </figure>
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

// Word is a blue tile with a white "W" (user, 21 Dec 2026: "ตัว W สีน้ำเงินอย่างเดียว ไม่ต้องมีรูปกระดาษ");
// PDF is a document page with its type on a red tab. The page outline takes the button's ink, so it
// follows the light and dark themes; only the tile and the tab carry colour.
function FileBadge({ kind }: { kind: "word" | "pdf" }) {
  if (kind === "word")
    return (
      <svg className="evd__file evd__file--word" viewBox="0 0 24 24" aria-hidden="true">
        <rect className="evd__file-tab" x="2" y="2" width="20" height="20" rx="5" />
        <path className="evd__file-w" d="M6 7.25 8.6 16.75 12 9.4 15.4 16.75 18 7.25" />
      </svg>
    );
  return (
    <svg className="evd__file" viewBox="0 0 24 24" aria-hidden="true">
      <path
        className="evd__file-page"
        d="M6.5 2.75h7.4l4.85 4.85v12.15a1.5 1.5 0 0 1-1.5 1.5H6.5a1.5 1.5 0 0 1-1.5-1.5V4.25a1.5 1.5 0 0 1 1.5-1.5Z"
      />
      <path className="evd__file-fold" d="M13.9 2.75V6.1a1.5 1.5 0 0 0 1.5 1.5h3.35" />
      <rect className="evd__file-tab" x="0.75" y="11" width="17" height="9" rx="2" />
      <text x="9.25" y="17.85" textAnchor="middle">
        PDF
      </text>
    </svg>
  );
}
