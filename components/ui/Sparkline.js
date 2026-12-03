'use client';

/**
 * Sparkline SVG inline tanpa library: satu garis dan satu titik akhir.
 * Hanya dirender bila seri punya data cukup (lihat metricSparklines).
 */
export default function Sparkline({ series, testId }) {
	if (!series?.visible || !series.line) return null;
	const last = series.points?.[series.points.length - 1];
	const gradientId = `sparkline-gradient-${testId}`;
	return (
		<svg
			className="dashboard-sparkline"
			viewBox={`0 0 ${series.width} ${series.height}`}
			role="img"
			aria-label={series.label}
			data-testid={testId}
			preserveAspectRatio="none"
		>
			<defs>
				<linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
					<stop offset="100%" stopColor="currentColor" stopOpacity="0" />
				</linearGradient>
			</defs>
			<path
				className="dashboard-sparkline-line"
				d={series.line}
				fill={`url(#${gradientId})`}
				stroke="currentColor"
				strokeWidth="1.25"
				strokeLinecap="round"
				strokeLinejoin="round"
				vectorEffect="non-scaling-stroke"
			/>
			{last ? <circle cx={last.x} cy={last.y} r="1.4" fill="currentColor" /> : null}
		</svg>
	);
}
