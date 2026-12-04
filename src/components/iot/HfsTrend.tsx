type HfsEvent = { timestamp: string; human_friction_score: number };

export function HfsTrend({ events }: { events: HfsEvent[] }) {
  const sorted = events
    .filter((event) => Number.isFinite(Date.parse(event.timestamp)) && Number.isFinite(event.human_friction_score))
    .sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
  const points = sorted.map((event, index) => ({
    x: 3 + index * 594 / Math.max(1, sorted.length - 1),
    y: 3 + (100 - event.human_friction_score) * 1.34,
  }));

  return (
    <section className="rounded-sm border p-5" aria-labelledby="hfs-trend-title">
      <h2 id="hfs-trend-title" className="font-semibold">Human Friction Score trend</h2>
      <p className="mt-1 text-sm text-muted-foreground">IoT event scores in timestamp order</p>
      {points.length > 0 ? (
        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <div aria-hidden="true" className="flex h-36 flex-col justify-between text-xs text-muted-foreground">
            <span>100</span><span>50</span><span>0</span>
          </div>
          <svg role="img" aria-label={`HFS trend across ${points.length} events. Latest score ${sorted.at(-1)?.human_friction_score} out of 100.`}
            className="h-36 w-full" viewBox="0 0 600 140" preserveAspectRatio="none">
            {[3, 70, 137].map((y) => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="#D4DFEC" />)}
            <polyline fill="none" stroke="#0078D4" strokeWidth="2" vectorEffect="non-scaling-stroke"
              points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
            {points.length === 1 && <circle cx={points[0].x} cy={points[0].y} r="3" fill="#0078D4" />}
          </svg>
          <div className="col-start-2 flex justify-between gap-4 text-xs text-muted-foreground">
            <time dateTime={sorted[0].timestamp}>{new Date(sorted[0].timestamp).toLocaleString()}</time>
            {sorted.length > 1 && <time dateTime={sorted.at(-1)?.timestamp}>{new Date(sorted[sorted.length - 1].timestamp).toLocaleString()}</time>}
          </div>
        </div>
      ) : <p className="mt-4 text-sm text-muted-foreground">No event scores are available yet.</p>}
    </section>
  );
}
