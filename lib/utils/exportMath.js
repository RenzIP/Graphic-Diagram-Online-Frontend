// W11: pure, DOM-independent maths for deterministic diagram exports.
// Every browser value is passed in by the caller; this module reads no globals.
import { getNodeBounds } from './bounds.js';
import { getVisibleNodes } from './containers.js';

export const MAX_EXPORT_DIMENSION = 16384;
export const MAX_EXPORT_AREA = 64_000_000;
export const EXPORT_BACKGROUNDS = Object.freeze(['transparent', 'white', 'theme']);
export const EXPORT_SCALES = Object.freeze([1, 2, 3, 4]);

export const EXPORT_INLINE_PROPERTIES = Object.freeze([
	'color', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width',
	'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap',
	'stroke-linejoin', 'stroke-miterlimit', 'opacity', 'font-family', 'font-size',
	'font-weight', 'font-style', 'text-decoration', 'text-anchor', 'letter-spacing',
	'filter', 'marker-start', 'marker-mid', 'marker-end', 'stop-color',
	'stop-opacity', 'flood-color', 'flood-opacity', 'clip-path', 'mask'
]);

export const EXPORT_URL_PROPERTIES = Object.freeze([
	'filter', 'marker-start', 'marker-mid', 'marker-end', 'clip-path', 'mask'
]);

const PALETTES = Object.freeze({
	white: Object.freeze({
		canvas: '#ffffff', fill: '#ffffff', stroke: '#2f2f33', text: '#17171a',
		muted: '#5b5b60', border: '#c9c9cc', accent: '#8a6a2f'
	}),
	theme: Object.freeze({
		canvas: null, fill: null, stroke: null, text: null, muted: null, border: null, accent: null
	}),
	transparent: Object.freeze({
		canvas: null, fill: null, stroke: null, text: null, muted: null, border: null, accent: null
	})
});

/** Normalize an export request without touching the document. */
export function normalizeExportRequest(options = {}) {
	const scale = Number(options?.scale);
	const margin = Number(options?.margin);
	const background = EXPORT_BACKGROUNDS.includes(options?.background) ? options.background : 'theme';
	return {
		scale: EXPORT_SCALES.includes(scale) ? scale : 2,
		margin: Number.isFinite(margin) ? Math.max(0, Math.min(200, Math.round(margin))) : 40,
		background,
		filenamePattern: typeof options?.filenamePattern === 'string' && options.filenamePattern.trim()
			? options.filenamePattern
			: '{judul}-{tanggal}'
	};
}

/**
 * Tight content box derived from the model, never from a detached DOM clone.
 * Includes rotated node silhouettes, shadow bleed, manual waypoints and marker
 * padding. Hidden nodes and collapsed-container descendants are excluded.
 */
export function getExportBounds(state, margin = 40) {
	const padding = Number.isFinite(Number(margin)) ? Math.max(0, Number(margin)) : 40;
	const points = [];
	const nodes = getVisibleNodes(state || {});
	for (const node of nodes) {
		const box = getNodeBounds(node);
		const style = node?.style || {};
		const bleed = Math.max(4, Number(style.shadowBlur) || 0, Number(style.strokeWidth) || 0);
		if (![box.x, box.y, box.width, box.height].every(Number.isFinite)) continue;
		points.push([box.x - bleed, box.y - bleed]);
		points.push([box.x + box.width + bleed, box.y + box.height + bleed]);
	}
	for (const edge of Array.isArray(state?.edges) ? state.edges : []) {
		for (const point of Array.isArray(edge?.waypoints) ? edge.waypoints : []) {
			if (Number.isFinite(Number(point?.x)) && Number.isFinite(Number(point?.y))) {
				points.push([Number(point.x) - 6, Number(point.y) - 6]);
				points.push([Number(point.x) + 6, Number(point.y) + 6]);
			}
		}
	}
	if (points.length === 0) {
		return { x: 0, y: 0, width: 1, height: 1, empty: true, margin: padding };
	}
	const xs = points.map((point) => point[0]);
	const ys = points.map((point) => point[1]);
	const minX = Math.min(...xs);
	const minY = Math.min(...ys);
	const maxX = Math.max(...xs);
	const maxY = Math.max(...ys);
	return {
		x: minX - padding,
		y: minY - padding,
		width: Math.max(1, maxX - minX + padding * 2),
		height: Math.max(1, maxY - minY + padding * 2),
		empty: false,
		margin: padding
	};
}

/** Resolve a palette from real hex tokens. UI theme never overrides manual node colours. */
export function resolveExportPalette(background, tokens = {}) {
	const base = PALETTES[background] || PALETTES.theme;
	const resolved = {};
	for (const [key, value] of Object.entries(base)) {
		if (value === null) resolved[key] = tokens[key] || null;
		else resolved[key] = value;
	}
	if (background === 'theme' && !resolved.canvas) resolved.canvas = tokens.canvas || null;
	return resolved;
}

/**
 * Convert a browser ComputedStyle-like object into literal SVG attributes.
 * This is the pure half of style inlining; the DOM caller only copies the
 * returned attributes onto the detached clone.
 */
export function collectInlineProperties(computed, palette = {}, sourceAttributes = {}) {
	const read = (name) => {
		if (typeof computed?.getPropertyValue === 'function') return computed.getPropertyValue(name);
		return computed?.[name] ?? '';
	};
	const attributes = {};
	const color = String(read('color') || palette.text || '#000000');
	const safeSource = (property) => {
		const value = String(sourceAttributes[property] ?? "");
		return /var\(|NaN|undefined/.test(value) ? "" : value;
	};
	for (const property of EXPORT_INLINE_PROPERTIES) {
		let value = String(read(property) ?? '').trim();
		if (!value || /var\(/.test(value) || /NaN|undefined/.test(value)) value = '';
		if (value === 'rgba(0, 0, 0, 0)' || value === 'transparent') {
			if (property === 'fill') value = safeSource('fill') || palette.fill || 'none';
			else if (property === 'stroke') value = 'none';
			else continue;
		}
		if (!value && property === 'fill') value = safeSource('fill') || palette.fill || 'none';
		if (!value && property === 'stroke') value = 'none';
		if (!value) continue;
		if (value === 'none' && sourceAttributes[property] && /url\(#/.test(String(sourceAttributes[property]))) {
			value = String(sourceAttributes[property]);
		}
		if (value.includes('currentColor')) value = value.replace(/currentColor/g, color);
		attributes[property] = value;
	}
	return attributes;
}

/** Clamp raster dimensions to safe browser limits and report the effective scale. */
export function limitExportSize(width, height, requestedScale, options = {}) {
	const w = Math.max(1, Number(width) || 1);
	const h = Math.max(1, Number(height) || 1);
	const minimum = Math.max(0.01, Number(options?.minScale) || 0.01);
	const requested = Math.max(minimum, Number(requestedScale) || minimum);
	const dimensionScale = MAX_EXPORT_DIMENSION / Math.max(w, h);
	const areaScale = Math.sqrt(MAX_EXPORT_AREA / (w * h));
	const scale = Math.max(0.01, Math.min(requested, dimensionScale, areaScale));
	const reduced = scale < requested - 0.0001;
	return {
		scale,
		requested,
		width: Math.max(1, Math.round(w * scale)),
		height: Math.max(1, Math.round(h * scale)),
		reduced,
		notice: reduced
			? `Ukuran dikurangi ke ${Math.round(w * scale)}×${Math.round(h * scale)} px agar kanvas tetap aman.`
			: ''
	};
}

/** Reject a serialized SVG that cannot possibly contain the requested diagram. */
export function validateExportSvg(source, expected = {}) {
	const text = String(source || '');
	const errors = [];
	const viewBox = text.match(/viewBox="([^"]+)"/)?.[1]?.trim().split(/[\s,]+/).map(Number) || [];
	if (viewBox.length !== 4 || viewBox.some((value) => !Number.isFinite(value))) errors.push('viewBox tidak valid');
	if (viewBox.length === 4 && (viewBox[2] <= 0 || viewBox[3] <= 0)) errors.push('ukuran viewBox nol');
	if (/var\(/.test(text)) errors.push('masih ada var() yang tidak terselesaikan');
	if (/NaN|undefined/.test(text)) errors.push('ada nilai NaN/undefined');
	const ids = new Set([...text.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
	const refs = [...text.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]);
	const missing = [...new Set(refs.filter((id) => !ids.has(id)))];
	if (missing.length) errors.push(`referensi tanpa definisi: ${missing.join(', ')}`);
	if (/<foreignObject\b/i.test(text)) errors.push('foreignObject tidak boleh tetap ada di ekspor');
	if (expected.nodes > 0) {
		const count = (text.match(/data-gradiol-node-id=/g) || []).length;
		if (count !== expected.nodes) errors.push(`node SVG ${count} tidak sama dengan model ${expected.nodes}`);
	}
	if (expected.edges > 0) {
		const count = (text.match(/data-gradiol-edge-id=/g) || []).length;
		if (count !== expected.edges) errors.push(`edge SVG ${count} tidak sama dengan model ${expected.edges}`);
	}
	if (expected.minText > 0) {
		const count = (text.match(/<text\b/g) || []).length;
		if (count < expected.minText) errors.push(`teks SVG ${count} lebih sedikit dari model ${expected.minText}`);
	}
	return { ok: errors.length === 0, errors };
}

/** A diagram with no visible nodes has nothing to export. */
export function hasExportContent(state) {
	return getVisibleNodes(state || {}).length > 0;
}
