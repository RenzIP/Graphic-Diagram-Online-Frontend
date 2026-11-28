// Pratinjau diagram murni untuk kartu landing dan dashboard. Memakai path
// bentuk yang sama dengan editor, tanpa gambar, tanpa dependency baru, dan
// tanpa menulis apa pun ke dokumen.

import { getDefaultNodeSize } from '../utils/nodes.js';
import { getShapePath } from '../utils/shapes.js';

export const THUMBNAIL_WIDTH = 240;
export const THUMBNAIL_HEIGHT = 120;
const PADDING = 12;

function num(value, fallback = 0) {
	const parsed = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : fallback;
}

function escapeXml(value) {
	return String(value ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

function shortLabel(value) {
	const text = String(value ?? '').trim();
	if (!text) return '';
	return text.length > 18 ? `${text.slice(0, 17)}…` : text;
}

function edgeId(end) {
	if (typeof end === 'string') return end;
	if (end && typeof end === 'object') return end.id ?? end.nodeId ?? '';
	return '';
}

function emptySvg(message) {
	return `<svg class="diagram-thumbnail" viewBox="0 0 ${THUMBNAIL_WIDTH} ${THUMBNAIL_HEIGHT}" role="img" aria-label="${escapeXml(message)}"><rect class="dt-fallback" x="0.5" y="0.5" width="${THUMBNAIL_WIDTH - 1}" height="${THUMBNAIL_HEIGHT - 1}" rx="10" fill="var(--surface, #151515)" stroke="var(--border, #2E2B27)"/><path d="M96 60h16m-8-8v16" stroke="var(--text-faint, #8A8175)" stroke-width="1.5" fill="none"/></svg>`;
}

/**
 * Result: SVG string with fixed viewBox. Callers inject it inline so CSS
 * variables from the active theme resolve; `role="img"` keeps it accessible.
 */
export function renderDiagramThumbnail(content, options = {}) {
	const width = num(options.width, THUMBNAIL_WIDTH);
	const height = num(options.height, THUMBNAIL_HEIGHT);
	const rawNodes = Array.isArray(content?.nodes) ? content.nodes.filter((node) => node && typeof node === 'object') : [];
	if (rawNodes.length === 0) return emptySvg('Diagram kosong');

	const prepared = rawNodes.map((node) => {
		const type = typeof node.type === 'string' ? node.type : 'process';
		const size = getDefaultNodeSize(type);
		return {
			node,
			type,
			x: num(node.position?.x ?? node.x),
			y: num(node.position?.y ?? node.y),
			w: Math.max(24, num(node.width, size.width || 120)),
			h: Math.max(16, num(node.height, size.height || 60))
		};
	});

	const minX = Math.min(...prepared.map((item) => item.x));
	const minY = Math.min(...prepared.map((item) => item.y));
	const maxX = Math.max(...prepared.map((item) => item.x + item.w));
	const maxY = Math.max(...prepared.map((item) => item.y + item.h));
	const spanX = Math.max(1, maxX - minX);
	const spanY = Math.max(1, maxY - minY);
	const scale = Math.min((width - PADDING * 2) / spanX, (height - PADDING * 2) / spanY, 4);
	const offsetX = (width - spanX * scale) / 2;
	const offsetY = (height - spanY * scale) / 2;
	const mapX = (value) => offsetX + (value - minX) * scale;
	const mapY = (value) => offsetY + (value - minY) * scale;

	const byId = new Map(prepared.map((item) => [String(item.node.id), item]));
	const parts = [`<svg class="diagram-thumbnail" viewBox="0 0 ${width} ${height}" role="img" aria-label="Pratinjau diagram">`];
	parts.push(`<rect class="dt-canvas" x="0" y="0" width="${width}" height="${height}" fill="var(--canvas, #111111)"/>`);

	const rawEdges = Array.isArray(content?.edges) ? content.edges.filter((edge) => edge && typeof edge === 'object') : [];
	for (const edge of rawEdges) {
		const from = byId.get(String(edgeId(edge.source)));
		const to = byId.get(String(edgeId(edge.target)));
		if (!from || !to) continue;
		const x1 = mapX(from.x + from.w / 2);
		const y1 = mapY(from.y + from.h / 2);
		const x2 = mapX(to.x + to.w / 2);
		const y2 = mapY(to.y + to.h / 2);
		parts.push(`<path class="dt-edge" d="M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="var(--text-muted, #8A8175)" stroke-width="1"/>`);
	}

	for (const item of prepared) {
		const x = mapX(item.x);
		const y = mapY(item.y);
		const w = item.w * scale;
		const h = item.h * scale;
		const radius = num(item.node.style?.cornerRadius, 0);
		let path;
		try {
			path = getShapePath(item.type, w, h, radius) || '';
		} catch {
			path = `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`;
		}
		if (!path.startsWith('M')) path = `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`;
		parts.push(`<g class="dt-node" transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><path d="${escapeXml(path)}" fill="var(--surface-elevated, #1D1B19)" stroke="var(--border-strong, #5F5A52)" stroke-width="0.8"/>`);
		const label = shortLabel(item.node.label ?? item.node.text);
		if (label && w > 24 && h > 14) {
			parts.push(`<text x="${(w / 2).toFixed(2)}" y="${(h / 2 + 2.5).toFixed(2)}" text-anchor="middle" font-size="7" font-family="var(--font-sans, sans-serif)" fill="var(--text-muted, #8A8175)">${escapeXml(label)}</text>`);
		}
		parts.push('</g>');
	}

	parts.push('</svg>');
	return parts.join('');
}

export default renderDiagramThumbnail;
