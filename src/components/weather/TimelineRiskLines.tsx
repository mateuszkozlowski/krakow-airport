import { useId } from "react";
import type { Operation, Period } from "@/lib/weather/model";
import { timelineRiskLines, type RiskLine } from "@/lib/weather/timeline-lines";

export function TimelineRiskLines({
  periods,
  operation,
  start,
  end,
}: {
  periods: Period[];
  operation: Operation;
  start: number;
  end: number;
}) {
  const id = useId();
  const lines = timelineRiskLines(periods, operation);
  const x = (at: number) => ((at - start) / Math.max(end - start, 1)) * 1000;
  function line(run: RiskLine, kind: "base" | "possible", index: number) {
    const gradient = `${id}-${kind}-${index}`;
    return (
      <g key={gradient}>
        <defs>
          <linearGradient
            id={gradient}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="1000"
          >
            {run.strokes.flatMap((stroke, i) =>
              [stroke.start, stroke.end].map((at, edge) => (
                <stop
                  key={`${i}-${edge}`}
                  offset={`${x(at) / 10}%`}
                  stopColor={`var(--risk-${stroke.level})`}
                />
              )),
            )}
          </linearGradient>
        </defs>
        {kind === "possible" && run.floor && (
          <polygon
            className="risk-area-possible"
            points={[...run.points, ...[...run.floor].reverse()]
              .map((point) => `${x(point.at)},${4 - point.level}`)
              .join(" ")}
            fill={`url(#${gradient})`}
          />
        )}
        <polyline
          className={`risk-line-${kind}`}
          points={run.points
            .map((point) => `${x(point.at)},${4 - point.level}`)
            .join(" ")}
          stroke={`url(#${gradient})`}
          vectorEffect="non-scaling-stroke"
        />
      </g>
    );
  }
  return (
    <svg
      className="timeline-risk-lines"
      viewBox="0 0 1000 3"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {lines.possible.map((run, index) => line(run, "possible", index))}
      {lines.base.map((run, index) => line(run, "base", index))}
    </svg>
  );
}
