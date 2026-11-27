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
	'strikethrough',
	'rotation',
	'flipH',
	'flipV',
	'hidden'
];

// Object metadata is also stored under node.data, outside the DSL attribute bag.
export const NODE_PRESERVED_DATA_KEYS = ['visual', 'link', 'tooltip', 'notes', 'customProps', 'groupId'];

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

/** Normalize a rotation to an integer in [0, 359]; invalid input has no value. */
export function normalizeRotation(value) {
	const numeric = Number(value);
	if (!Number.isFinite(numeric)) return undefined;
	return ((Math.round(numeric) % 360) + 360) % 360;
}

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
	for (const key of ['wrap', 'textBackground', 'strikethrough', 'flipH', 'flipV', 'hidden']) {
		if (has(source, key)) result[key] = !!source[key];
	}
	if (has(source, 'rotation')) {
		const rotation = normalizeRotation(source.rotation);
		if (rotation !== undefined) result.rotation = rotation;
	}
	return result;
}

/** Pure transform description; absent visual fields stay at their neutral value. */
export function resolveNodeTransform(node) {
	const visual = getNodeVisual(node);
	const stored = has(visual, 'rotation') ? normalizeRotation(visual.rotation) : undefined;
	return {
		rotation: stored ?? 0,
		flipH: visual.flipH === true,
		flipV: visual.flipV === true
	};
}

/** SVG transform around the node centre. Returns undefined when neutral. */
export function getNodeTransform(node, width = 120, height = 60) {
	const { rotation, flipH, flipV } = resolveNodeTransform(node);
	if (!rotation && !flipH && !flipV) return undefined;
	const cx = width / 2;
	const cy = height / 2;
	return `translate(${cx} ${cy}) rotate(${rotation}) scale(${flipH ? -1 : 1} ${flipV ? -1 : 1}) translate(${-cx} ${-cy})`;
}

export function isNodeHidden(node) {
	return getNodeVisual(node).hidden === true;
}

export function getNodeGroupId(node) {
	const value = node?.data?.groupId;
	return typeof value === 'string' && value.length > 0 ? value : undefined;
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

// Palette keys historically stored in the top-level node.color field. They are
// not CSS colours, even when a key happens to be a CSS keyword (e.g. "white").
export const NODE_COLOR_STYLE_MAP = Object.freeze({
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
});

const PALETTE_KEYS = new Set(Object.keys(NODE_COLOR_STYLE_MAP));

const CSS_NAMED_COLORS = new Set(`aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen transparent currentcolor`.split(' '));

/**
 * True only for values that are safe to persist in view.styles.color. Legacy
 * palette keys are rejected even when a key happens to match a CSS keyword
 * (e.g. "white" or "red"): those keys describe a node fill, not a text colour.
 */
export function isValidCssColor(value) {
	if (typeof value !== 'string') return false;
	const color = value.trim().toLowerCase();
	if (!color || PALETTE_KEYS.has(color)) return false;
	if (/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/.test(color)) return true;
	if (CSS_NAMED_COLORS.has(color)) return true;
	if (/^var\(\s*--[\w-]+\s*\)$/.test(color)) return true;
	return /^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix)\(.+\)$/.test(color);
}

/**
 * A legacy node.color is a palette key, not a text colour. Earlier saves could
 * copy that key into style.color, which broke the label colour. While the
 * legacy node.color is still present, ignore a stored palette key in
 * style.color; explicit CSS colours still win. No defaults are written back.
 */
export function resolveNodeTextColor(node) {
	const stored = typeof node?.style?.color === 'string' ? node.style.color : undefined;
	const storedIsPaletteKey = typeof stored === 'string' && PALETTE_KEYS.has(stored.trim().toLowerCase());
	const hasLegacyColor = typeof node?.color === 'string' && node.color.trim().length > 0;
	if (hasLegacyColor && storedIsPaletteKey) {
		return node.color === 'white' ? '#1e293b' : 'var(--text)';
	}
	return stored || (node?.color === 'white' ? '#1e293b' : 'var(--text)');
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
