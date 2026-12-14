// A drawn seismogram strip: background noise with one event burst.
// Deterministic (seeded) so server and client render the same path.

function tracePoints(): string {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };
  const pts: string[] = [];
  const n = 900;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * 1000;
    // event: P arrival at x=560, S arrival at x=610, coda decays to ~820
    let amp = 2.2;
    if (x > 560) amp += 9 * Math.exp(-(x - 560) / 40);
    if (x > 610) amp += 34 * Math.exp(-(x - 610) / 70);
    const edge = Math.min(1, i / 20, (n - i) / 20); // meet the baseline at both ends so the strip tiles
    const y = 50 + rand() * 2 * amp * edge;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

const POINTS = tracePoints();
// The event burst alone, drawn on top so it can flash once after the trace draws in.
const BURST = POINTS.split(" ")
  .filter((p) => {
    const x = Number(p.split(",")[0]);
    return x >= 555 && x <= 830;
  })
  .join(" ");

export function SeismicTrace() {
  return (
    <div className="trace" aria-hidden="true">
      <div className="trace__base" />
      <div className="trace__drum">
        {[0, 1].map((k) => (
          <svg key={k} viewBox="0 0 1000 100" preserveAspectRatio="none">
            <polyline points={POINTS} />
            {k === 0 && <polyline className="trace__burst" points={BURST} />}
          </svg>
        ))}
      </div>
    </div>
  );
}
