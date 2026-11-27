import { supportsCornerRadius } from './shapes.js';

// New node formatting lives in node.data.visual (the save-safe path identified
// in F0) so no new top-level node field is introduced. Existing node.style and
// node.color stay authoritative for old diagrams.
export const NODE_VISUAL_KEYS = [
	'cornerRadius',
	'gradientType',
	'innerStroke',
	'strokeLinecap',
	'strokeLinejoin',
	'textAlign',
	'verticalAlign',
	'wrap',
	'lineHeight',
	'letterSpacing',
	'labelPosition',
	'textBackground',
	'strikethrough'
];

// Object metadata is also stored under node.data, outside the DSL attribute bag.
export const NODE_PRESERVED_DATA_KEYS = ['visual', 'link', 'tooltip', 'notes', 'customProps'];

export const MIXED = Symbol('mixed');

const ENUMS = {
	gradientType: ['linear', 'radial'],
	strokeLinecap: ['butt', 'round', 'square'],
	strokeLinejoin: ['round', 'miter', 'bevel'],
	textAlign: ['left', 'center', 'right'],
	verticalAlign: ['top', 'middle', 'bottom'],
	labelPosition: ['inside', 'outside']
};

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function getNodeVisual(node) {
	const visual = node?.data?.visual;
	return visual && typeof visual === 'object' && !Array.isArray(visual) ? visual : {};
}

/** Merge stored visual fields over legacy style without materializing defaults. */
export function resolveNodeStyle(node) {
	const style = node?.style ?? {};
	const visual = getNodeVisual(node);
	const resolved = { ...style };
	for (const key of NODE_VISUAL_KEYS) {
		if (has(visual, key)) resolved[key] = visual[key];
	}
	return resolved;
}

/** Normalize only keys that are actually present; never invent default fields. */
export function normalizeNodeVisual(input) {
	const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
	const result = {};
	for (const key of ['cornerRadius', 'innerStroke', 'lineHeight', 'letterSpacing']) {
		if (!has(source, key)) continue;
		const value = Number(source[key]);
		if (!Number.isFinite(value)) continue;
		if (key === 'cornerRadius') result[key] = Math.round(clamp(value, 0, 40));
		if (key === 'innerStroke') result[key] = clamp(value, 0, 1);
		if (key === 'lineHeight') result[key] = clamp(value, 0.8, 3);
		if (key === 'letterSpacing') result[key] = clamp(value, -5, 20);
	}
	for (const key of Object.keys(ENUMS)) {
		if (!has(source, key)) continue;
		if (ENUMS[key].includes(source[key])) result[key] = source[key];
	}
	for (const key of ['wrap', 'textBackground', 'strikethrough']) {
		if (has(source, key)) result[key] = !!source[key];
	}
	return result;
}

/** Combined CSS text-decoration; legacy underline is preserved unchanged. */
export function resolveTextDecoration(style) {
	const legacy = typeof style?.textDecoration === 'string' ? style.textDecoration : undefined;
	const parts = new Set((legacy ?? '').split(/\s+/).filter((part) => part && part !== 'none'));
	if (style?.strikethrough) parts.add('line-through');
	if (parts.size === 0) return legacy;
	return [...parts].join(' ');
}

/** Shared inspector value, or MIXED when the selection disagrees. */
export function sharedValue(values) {
	const defined = [...values].filter((value) => value !== undefined);
	if (defined.length === 0) return undefined;
	const first = defined[0];
	return defined.every((value) => Object.is(value, first)) ? first : MIXED;
}

export function getSharedNodeVisual(nodes, key) {
	return sharedValue(nodes.map((node) => getNodeVisual(node)[key]));
}

export function supportsNodeCornerRadius(node) {
	return supportsCornerRadius(node?.type);
}

export function normalizeColor(value) {
	if (typeof value !== 'string') return null;
	const hex = value.trim().toLowerCase();
	if (/^#[\da-f]{6}$/.test(hex) || /^#[\da-f]{3}$/.test(hex)) return hex;
	return null;
}

/** Pure recent-colour list helper: newest first, unique, bounded. */
export function addRecentColor(recent, color, limit = 8) {
	const hex = normalizeColor(color);
	if (!hex) return normalizeRecentColors(recent, limit);
	const rest = normalizeRecentColors(recent, limit).filter((entry) => entry !== hex);
	return [hex, ...rest].slice(0, Math.max(0, limit));
}

export function normalizeRecentColors(recent, limit = 8) {
	if (!Array.isArray(recent)) return [];
	const seen = new Set();
	const result = [];
	for (const item of recent) {
		const hex = normalizeColor(item);
		if (!hex || seen.has(hex)) continue;
		seen.add(hex);
		result.push(hex);
		if (result.length >= Math.max(0, limit)) break;
	}
	return result;
}

/** Diagram themes only change render defaults; manual colours are untouched. */
export function getDiagramThemeDefaults(theme) {
	switch (theme) {
		case 'blueprint':
			return { fill: 'var(--node-tint-slate-blue)', stroke: 'var(--info)' };
		case 'mono':
			return { fill: 'var(--surface)', stroke: 'var(--text-muted)' };
		case 'pastel':
			return { fill: 'var(--node-tint-sage)', stroke: 'var(--success)' };
		default:
			return {};
	}
}

export function normalizeCustomProps(input) {
	if (!Array.isArray(input)) return [];
	return input
		.filter((item) => item && typeof item === 'object' && !Array.isArray(item))
		.map((item) => ({ key: String(item.key ?? ''), value: String(item.value ?? '') }))
		.filter((item) => item.key.trim().length > 0);
}

export function buildNodeStyleClipboard(node) {
	return {
		style: { ...(node?.style ?? {}) },
		visual: { ...getNodeVisual(node) }
	};
}

export function applyNodeStyleClipboard(node, clipboard) {
	const style = { ...(node?.style ?? {}), ...(clipboard?.style ?? {}) };
	const visual = { ...getNodeVisual(node), ...(clipboard?.visual ?? {}) };
	const data = { ...(node?.data ?? {}) };
	if (Object.keys(visual).length > 0) data.visual = visual;
	return { style, data };
}

/** Preserve new node data fields when DSL re-applies a matching node. */
export function preserveNodeData(existingData = {}, freshData = {}) {
	const merged = { ...existingData, ...freshData };
	for (const key of NODE_PRESERVED_DATA_KEYS) {
		if (has(existingData, key) && !has(freshData, key)) merged[key] = existingData[key];
	}
	if (has(existingData, 'visual') && has(freshData, 'visual')) {
		merged.visual = { ...existingData.visual, ...freshData.visual };
	}
	return merged;
}
