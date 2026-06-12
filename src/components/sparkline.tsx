"use client";

/** Tiny inline SVG sparkline for funding-rate history in matrix cells. */
export function Sparkline({
  values,
  width = 56,
  height = 16,
}: {
  values: number[] | undefined;
  width?: number;
  height?: number;
}) {
  if (!values || values.length < 2) {
    return <span className="inline-block" style={{ width, height }} />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = width / (values.length - 1);
  const points = values
    .map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - ((v - min) / range) * (height - 4)).toFixed(1)}`)
    .join(" ");
  const rising = values[values.length - 1] >= values[0];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="inline-block opacity-80"
      aria-hidden
    >
      <polyline
        points={points}
        fill="none"
        stroke={rising ? "var(--color-pos)" : "var(--color-neg)"}
        strokeWidth="1.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
