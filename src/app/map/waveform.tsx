import { fmtG, type Instrument, type Quake } from "@/lib/ewim-data";
import { recordTrace } from "@/lib/ewim-record";

/** Three-component acceleration record (simulated) with P and S arrivals marked. */
export function Waveform({ instrument, quake }: { instrument: Instrument; quake: Quake }) {
  // the same record the event detail draws for this instrument
  const w = recordTrace(instrument, quake);
  const W = 320;
  const H = 46;
  const n = w.axes[0].values.length;
  const dur = n / w.hz;
  const x = (t: number) => ((t - w.start) / dur) * W;
  const maxPeak = Math.max(...w.axes.map((a) => a.peak)) || 1;
  return (
    <figure className="wave">
      {w.axes.map((ax) => {
        const step = Math.max(1, Math.floor(n / 640));
        const pts: string[] = [];
        for (let i = 0; i < n; i += step) {
          const y = H / 2 - (ax.values[i] / maxPeak) * (H / 2 - 3);
          pts.push(`${((i / n) * W).toFixed(1)},${y.toFixed(1)}`);
        }
        return (
          <div className="wave__row" key={ax.key}>
            <div className="wave__label">
              <span>{ax.label}</span>
              <span className="num">{fmtG(ax.peak)}</span>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`สัญญาณความเร่ง${ax.label} ค่าสูงสุด ${fmtG(ax.peak)}`}>
              <line x1="0" x2={W} y1={H / 2} y2={H / 2} className="wave__zero" />
              {x(w.tp) > 0 && x(w.tp) < W && <line x1={x(w.tp)} x2={x(w.tp)} y1="0" y2={H} className="wave__p" />}
              {x(w.ts) > 0 && x(w.ts) < W && <line x1={x(w.ts)} x2={x(w.ts)} y1="0" y2={H} className="wave__s" />}
              <polyline points={pts.join(" ")} className="wave__line" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        );
      })}
      <figcaption>
        <span><i className="key key--p" /> คลื่น P</span>
        <span><i className="key key--s" /> คลื่น S</span>
        <span>ช่วง 60 วินาที · สัญญาณจำลอง</span>
      </figcaption>
    </figure>
  );
}
