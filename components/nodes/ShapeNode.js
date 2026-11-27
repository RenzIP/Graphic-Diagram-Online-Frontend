'use client';

import { getShapePath } from '../../lib/utils/shapes.js';
import { getShapeDefaultFill, getShapeGlyphPath } from '../../lib/utils/shapeRegistry.js';
import { normalizeTableData } from '../../lib/utils/tableData.js';
import {
	NODE_COLOR_STYLE_MAP,
	resolveNodeStyle,
	resolveNodeTextColor,
	resolveTextDecoration,
	supportsNodeCornerRadius
} from '../../lib/utils/nodeStyle.js';

// Theme defaults are injected as CSS variables by the canvas. When unset the
// fallback is exactly the pre-F4a palette, so old diagrams render identically.
const DEFAULT_NODE_STYLE = { fill: 'var(--node-default-fill, var(--surface-elevated))', stroke: 'var(--node-default-stroke, var(--border-strong))' };

/** Shapes drawn as stroke figures (not solid filled boxes). */
const STROKE_FIGURE_TYPES = new Set(['actor']);

export default function ShapeNode({ node }) {
	const fallback = (node.color && NODE_COLOR_STYLE_MAP[node.color]) || DEFAULT_NODE_STYLE;
	const w = node.width || 120;
	const h = node.height || 60;
	const style = resolveNodeStyle(node);
	const cornerRadius = supportsNodeCornerRadius(node) ? style.cornerRadius : undefined;
	const d = getShapePath(node.type, w, h, cornerRadius);
	const glyphPath = getShapeGlyphPath(node.type, w, h);
	const isStrokeFigure = STROKE_FIGURE_TYPES.has(node.type);
	// F2b sticky colours are render-time defaults only; node.style/data stay empty.
	const fill = style.fill || getShapeDefaultFill(node.type) || fallback.fill;
	const stroke = style.stroke || fallback.stroke;
	const strokeWidth = style.strokeWidth || (isStrokeFigure ? 2.5 : 2);
	const strokeDasharray = style.strokeDasharray || 'none';
	const strokeLinecap = style.strokeLinecap;
	const strokeLinejoin = style.strokeLinejoin || 'round';
	const textColor = resolveNodeTextColor(node);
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

	if (node.type === 'wireframe-table') {
		// SVG cells (not HTML) survive PNG/SVG/PDF export and keep the inspector
		// as the single editor for content. Legacy tables without data stay 2x2.
		const table = normalizeTableData(node);
		const headerHeight = Math.min(24, Math.max(16, h * 0.2));
		const gridY = headerHeight;
		const cellWidth = w / table.columns;
		const cellHeight = (h - headerHeight) / table.rows;
		return (
			<g className="group" style={{ opacity }} data-testid="editor-table-grid">
				<rect x={0} y={0} width={w} height={h} rx={Math.min(6, h * 0.1)} className="editor-node-outline transition-colors" fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeDasharray={strokeDasharray} />
				{node.label ? (
					<text x={w / 2} y={headerHeight / 2} fill={textColor} fontSize={Math.max(10, Math.min(fontSize, 13))} fontWeight={fontWeight} textAnchor="middle" dominantBaseline="middle" style={{ pointerEvents: 'none' }}>
						{node.label}
					</text>
				) : null}
				<line x1={0} y1={headerHeight} x2={w} y2={headerHeight} stroke={stroke} strokeWidth={1} style={{ pointerEvents: 'none' }} />
				{table.cells.map((row, rowIndex) => row.map((cell, columnIndex) => (
					<g key={`${rowIndex}-${columnIndex}`} style={{ pointerEvents: 'none' }}>
						<rect x={columnIndex * cellWidth} y={gridY + rowIndex * cellHeight} width={cellWidth} height={cellHeight} fill="none" stroke={stroke} strokeWidth={1} />
						{cell ? (
							<text
								x={columnIndex * cellWidth + cellWidth / 2}
								y={gridY + rowIndex * cellHeight + cellHeight / 2}
								fill={textColor}
								fontSize={Math.max(9, Math.min(fontSize - 2, 12))}
								textAnchor="middle"
								dominantBaseline="middle"
							>
								{cell.length > Math.max(6, Math.floor(cellWidth / 6)) ? `${cell.slice(0, Math.max(5, Math.floor(cellWidth / 6) - 1))}…` : cell}
							</text>
						) : null}
					</g>
				)))}
			</g>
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
			{glyphPath ? (
				// F2a inner markers (BPMN/ERD/UML) are part of the shape, not UI chrome.
				<path
					d={glyphPath}
					fill="none"
					stroke={stroke}
					strokeWidth={Math.max(1, strokeWidth - 0.5)}
					strokeLinecap="round"
					strokeLinejoin="round"
					style={{ pointerEvents: 'none' }}
				/>
			) : null}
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
