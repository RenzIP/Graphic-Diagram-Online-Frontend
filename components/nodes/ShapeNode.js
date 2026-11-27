'use client';

import { getShapePath } from '../../lib/utils/shapes.js';
import { resolveNodeStyle, resolveTextDecoration, supportsNodeCornerRadius } from '../../lib/utils/nodeStyle.js';

const styleMap = {
	// Legacy keys are kept intact so colours already stored in diagrams render
	// exactly as before. New muted palette entries only affect newly applied colours.
	slate: { fill: '#1e293b', stroke: '#475569' },
	red: { fill: 'rgba(127, 29, 29, 0.4)', stroke: '#ef4444' },
	green: { fill: 'rgba(20, 83, 45, 0.4)', stroke: '#22c55e' },
	emerald: { fill: 'rgba(6, 78, 59, 0.4)', stroke: '#10b981' },
	amber: { fill: 'rgba(120, 53, 15, 0.4)', stroke: '#f59e0b' },
	indigo: { fill: 'rgba(49, 46, 129, 0.4)', stroke: '#6366f1' },
	purple: { fill: 'rgba(88, 28, 135, 0.4)', stroke: '#a855f7' },
	cyan: { fill: 'rgba(22, 78, 99, 0.4)', stroke: '#06b6d4' },
	pink: { fill: 'rgba(131, 24, 67, 0.4)', stroke: '#ec4899' },
	white: { fill: '#ffffff', stroke: '#94a3b8' },
	neutral: { fill: 'var(--surface-elevated)', stroke: 'var(--border-strong)' },
	champagne: { fill: 'var(--node-tint-champagne)', stroke: 'var(--accent)' },
	sage: { fill: 'var(--node-tint-sage)', stroke: 'var(--success)' },
	brick: { fill: 'var(--node-tint-brick)', stroke: 'var(--danger)' },
	slateblue: { fill: 'var(--node-tint-slate-blue)', stroke: 'var(--info)' },
	ivory: { fill: 'var(--node-tint-ivory)', stroke: 'var(--text-muted)' }
};

// Theme defaults are injected as CSS variables by the canvas. When unset the
// fallback is exactly the pre-F4a palette, so old diagrams render identically.
const DEFAULT_NODE_STYLE = { fill: 'var(--node-default-fill, var(--surface-elevated))', stroke: 'var(--node-default-stroke, var(--border-strong))' };

/** Shapes drawn as stroke figures (not solid filled boxes). */
const STROKE_FIGURE_TYPES = new Set(['actor']);

export default function ShapeNode({ node }) {
	const fallback = (node.color && styleMap[node.color]) || DEFAULT_NODE_STYLE;
	const w = node.width || 120;
	const h = node.height || 60;
	const style = resolveNodeStyle(node);
	const cornerRadius = supportsNodeCornerRadius(node) ? style.cornerRadius : undefined;
	const d = getShapePath(node.type, w, h, cornerRadius);
	const isStrokeFigure = STROKE_FIGURE_TYPES.has(node.type);
	const fill = style.fill || fallback.fill;
	const stroke = style.stroke || fallback.stroke;
	const strokeWidth = style.strokeWidth || (isStrokeFigure ? 2.5 : 2);
	const strokeDasharray = style.strokeDasharray || 'none';
	const strokeLinecap = style.strokeLinecap;
	const strokeLinejoin = style.strokeLinejoin || 'round';
	const textColor = style.color || (node.color === 'white' ? '#1e293b' : 'var(--text)');
	const fontSize = style.fontSize || 14;
	const fontFamily = style.fontFamily || 'sans-serif';
	const fontWeight = style.fontWeight || '500';
	const opacity = style.opacity ?? 1;
	const hasGradient = !!style.gradient && !isStrokeFigure;
	const hasShadow = !!style.shadow;

	// Shadow knobs (all optional, sensibly defaulted so the on/off toggle is
	// the only thing the user has to flip to see a usable shadow).
	const shadowColor = style.shadowColor || '#000000';
	const shadowOpacity = style.shadowOpacity ?? 0.4;
	const shadowBlur = style.shadowBlur ?? 5;
	const shadowOffsetX = style.shadowOffsetX ?? 0;
	const shadowOffsetY = style.shadowOffsetY ?? 3;

	// Gradient orientation — linearGradient endpoints in objectBoundingBox space.
	const GRADIENT_ORIENTATIONS = {
		vertical: { x1: '0', y1: '0', x2: '0', y2: '1' }, // top → bottom
		horizontal: { x1: '0', y1: '0', x2: '1', y2: '0' }, // left → right
		diagonal: { x1: '0', y1: '0', x2: '1', y2: '1' }, // TL → BR
	};
	const gradientOrientationKey = style.gradientOrientation || 'vertical';
	const gradientOrientation = GRADIENT_ORIENTATIONS[gradientOrientationKey] || GRADIENT_ORIENTATIONS.vertical;
	// Custom gradient stop colors. Defaults fall back to stroke/fill so existing
	// nodes that only toggled gradient: true still look correct.
	const gradientStartColor = style.gradientStartColor || stroke;
	const gradientEndColor = style.gradientEndColor || fill;
	// Linear vs radial gradient type. Radial uses default objectBoundingBox
	// positioning (center 50%,50%, radius 50%) which works well for circles,
	// clouds, and most general shape outlines.
	const gradientType = style.gradientType || 'linear';

	const horizontalAlign = style.textAlign === 'left' ? 'justify-start text-left' : style.textAlign === 'right' ? 'justify-end text-right' : 'justify-center text-center';
	const verticalAlign = style.verticalAlign === 'top' ? 'items-start' : style.verticalAlign === 'bottom' ? 'items-end' : 'items-center';
	const wrapping = style.wrap === false ? 'whitespace-nowrap' : 'break-words';
	const labelStyle = {
		color: textColor,
		fontFamily,
		fontSize,
		fontWeight,
		lineHeight: style.lineHeight ?? 1.2,
		letterSpacing: style.letterSpacing != null ? `${style.letterSpacing}px` : undefined,
		fontStyle: style.fontStyle,
		textDecoration: resolveTextDecoration(style)
	};
	if (style.textBackground) {
		labelStyle.backgroundColor = 'var(--surface-elevated)';
		labelStyle.borderRadius = '4px';
		labelStyle.padding = '2px 4px';
	}
	const isOutsideLabel = style.labelPosition === 'outside';

	if (node.type === 'text') {
		return (
			<foreignObject x={0} y={isOutsideLabel ? h + 4 : 0} width={w} height={isOutsideLabel ? Math.max(20, Math.round(h * 0.4)) : h} style={{ pointerEvents: 'none', opacity }}>
				<div className={`flex h-full w-full overflow-hidden p-2 ${verticalAlign} ${horizontalAlign} ${wrapping}`} style={labelStyle}>
					{node.label}
				</div>
			</foreignObject>
		);
	}

	// Stable, node-specific IDs so defs don't collide when several nodes share
	// the same canvas.
	const gradientId = `node-grad-${node.id}`;
	const shadowId = `node-shadow-${node.id}`;
	return (
		<g className="group" style={{ opacity }}>
			{(hasGradient || hasShadow) && (
				<defs>
					{hasGradient && gradientType === 'radial' && (
						<radialGradient id={gradientId} cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor={gradientStartColor} stopOpacity="0.95" />
							<stop offset="100%" stopColor={gradientEndColor} stopOpacity="1" />
						</radialGradient>
					)}
					{hasGradient && gradientType !== 'radial' && (
						<linearGradient id={gradientId} x1={gradientOrientation.x1} y1={gradientOrientation.y1} x2={gradientOrientation.x2} y2={gradientOrientation.y2}>
							<stop offset="0%" stopColor={gradientStartColor} stopOpacity="0.95" />
							<stop offset="100%" stopColor={gradientEndColor} stopOpacity="1" />
						</linearGradient>
					)}
					{hasShadow && (
						<filter id={shadowId} x="-50%" y="-50%" width="200%" height="200%">
							<feDropShadow dx={shadowOffsetX} dy={shadowOffsetY} stdDeviation={shadowBlur} floodColor={shadowColor} floodOpacity={shadowOpacity} />
						</filter>
					)}
				</defs>
			)}
			{isStrokeFigure ? (
				// Stick-figure / open path shapes: never flood-fill the whole box
				<path
					d={d}
					className="editor-node-outline transition-colors"
					fill="none"
					stroke={stroke}
					strokeWidth={strokeWidth}
					strokeDasharray={strokeDasharray}
					strokeLinecap={strokeLinecap || 'round'}
					strokeLinejoin={strokeLinejoin}
					filter={hasShadow ? `url(#${shadowId})` : undefined}
				/>
			) : (
				<>
					<path
						d={d}
						className="editor-node-outline transition-colors"
						fill={hasGradient ? `url(#${gradientId})` : fill}
						stroke={stroke}
						strokeWidth={strokeWidth}
						strokeDasharray={strokeDasharray}
						strokeLinecap={strokeLinecap}
						strokeLinejoin={strokeLinejoin}
						filter={hasShadow ? `url(#${shadowId})` : undefined}
					/>
					{/* Subtle inner highlight (draw.io style) for depth on solid shapes */}
					<path
						d={d}
						fill="none"
						stroke="#ffffff"
						strokeOpacity={style.innerStroke != null ? style.innerStroke : 0.08}
						strokeWidth={1}
						strokeLinecap={strokeLinecap}
						strokeLinejoin={strokeLinejoin}
						style={{ pointerEvents: 'none' }}
					/>
				</>
			)}
			{isStrokeFigure ? (
				// Label sits under the stick figure (UML convention)
				<foreignObject x={0} y={isOutsideLabel ? h + 4 : h * 0.72} width={w} height={isOutsideLabel ? Math.max(20, Math.round(h * 0.4)) : h * 0.28} style={{ pointerEvents: 'none' }}>
					<div
						className={`flex h-full w-full overflow-hidden px-1 ${verticalAlign} ${horizontalAlign} ${wrapping}`}
						style={{ ...labelStyle, fontSize: Math.max(11, fontSize - 1), lineHeight: style.lineHeight ?? 1.15 }}
					>
						{node.label}
					</div>
				</foreignObject>
			) : (
				<foreignObject x={0} y={isOutsideLabel ? h + 4 : 0} width={w} height={isOutsideLabel ? Math.max(20, Math.round(h * 0.4)) : h} style={{ pointerEvents: 'none' }}>
					<div className={`flex h-full w-full overflow-hidden p-2 ${verticalAlign} ${horizontalAlign} ${wrapping}`} style={labelStyle}>
						{node.label}
					</div>
				</foreignObject>
			)}
		</g>
	);
}
