'use client';

/**
 * Sparkline SVG inline tanpa library: satu garis dan satu titik akhir.
 * Hanya dirender bila seri punya data cukup (lihat metricSparklines).
 */
export default function Sparkline({ series, testId }) {
	if (!series?.visible || !series.line) return null;
	const last = series.points?.[series.points.length - 1];
	return (
		<svg
			className="dashboard-sparkline"
			viewBox={`0 0 ${series.width} ${series.height}`}
			role="img"
			aria-label={series.label}
			data-testid={testId}
			preserveAspectRatio="none"
		>
			<path d={series.line} fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
			{last ? <circle cx={last.x} cy={last.y} r="1.4" fill="currentColor" /> : null}
		</svg>
	);
}
