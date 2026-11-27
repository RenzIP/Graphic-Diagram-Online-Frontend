// U4 style presets and local default style. Pure data helpers only: no store,
// no React, no document writes. Six token families x eight variants = 48 presets.
// Values are stored in node.style only when a user actually applies a preset.

import { NODE_PALETTE } from '../utils/constants.js';

const INK_DARK = '#171614';
const INK_LIGHT = '#faf9f6';
const PAPER = '#f4f3ef';
const DEFAULT_KEYS = ['fill', 'stroke', 'color'];

function hexToRgb(hex) {
	const clean = String(hex ?? '').replace('#', '');
	if (!/^[\da-f]{6}$/i.test(clean)) return null;
	return {
		r: parseInt(clean.slice(0, 2), 16),
		g: parseInt(clean.slice(2, 4), 16),
		b: parseInt(clean.slice(4, 6), 16)
	};
}

function rgbToHex({ r, g, b }) {
	return `#${[r, g, b].map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`;
}

/** Blend hex colors without touching CSS variables supplied by a variant. */
export function blendHex(from, to, ratio) {
	const a = hexToRgb(from);
	const b = hexToRgb(to);
	if (!a || !b) return from;
	const t = Math.max(0, Math.min(1, Number(ratio) || 0));
	return rgbToHex({
		r: a.r + (b.r - a.r) * t,
		g: a.g + (b.g - a.g) * t,
		b: a.b + (b.b - a.b) * t
	});
}

function readableInk(hex) {
	const rgb = hexToRgb(hex);
	if (!rgb) return INK_LIGHT;
	const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
	return luminance > 0.6 ? INK_DARK : INK_LIGHT;
}

const VARIANTS = [
	{ id: 'solid', name: 'Padat', build: (base) => ({ fill: base, stroke: blendHex(base, INK_DARK, 0.35), color: readableInk(base) }) },
	{ id: 'soft', name: 'Lembut', build: (base) => ({ fill: blendHex(base, PAPER, 0.74), stroke: blendHex(base, INK_DARK, 0.12), color: INK_DARK }) },
	{ id: 'outline', name: 'Garis tepi', build: (base) => ({ fill: 'var(--surface-elevated)', stroke: base, color: blendHex(base, INK_DARK, 0.35) }) },
	{ id: 'tint', name: 'Tinta muda', build: (base) => ({ fill: blendHex(base, '#ffffff', 0.5), stroke: blendHex(base, INK_DARK, 0.2), color: INK_DARK }) },
	{ id: 'deep', name: 'Gelap', build: (base) => ({ fill: blendHex(base, INK_DARK, 0.5), stroke: blendHex(base, INK_DARK, 0.7), color: INK_LIGHT }) },
	{ id: 'muted', name: 'Redup', build: (base) => ({ fill: blendHex(base, '#8c8c86', 0.4), stroke: blendHex(base, INK_DARK, 0.25), color: INK_DARK }) },
	{ id: 'ghost', name: 'Hampa', build: (base) => ({ fill: 'var(--surface)', stroke: blendHex(base, PAPER, 0.25), color: blendHex(base, INK_DARK, 0.45) }) },
	{ id: 'ink', name: 'Tinta tebal', build: (base) => ({ fill: INK_DARK, stroke: base, color: INK_LIGHT }) }
];

export const STYLE_PRESET_PAGES = Object.freeze(NODE_PALETTE.map((color, page) => Object.freeze({
	id: color.id,
	name: color.name,
	page,
	presets: Object.freeze(VARIANTS.map((variant) => Object.freeze({
		id: `${color.id}-${variant.id}`,
		page,
		label: `${color.name} · ${variant.name}`,
		style: Object.freeze(variant.build(color.hex))
	})))
})));

export const STYLE_PRESETS = Object.freeze(STYLE_PRESET_PAGES.flatMap((group) => [...group.presets]));

/** Copy only the three keys a preset owns, so callers cannot mutate the registry. */
export function buildPresetStyle(preset) {
	if (!preset?.style) return {};
	return Object.fromEntries(DEFAULT_KEYS.filter((key) => typeof preset.style[key] === 'string').map((key) => [key, preset.style[key]]));
}

/** One update bag per selected node; the caller sends this in one store batch. */
export function buildPresetUpdates(nodes, preset) {
	const style = buildPresetStyle(preset);
	if (Object.keys(style).length === 0) return [];
	return (Array.isArray(nodes) ? nodes : []).filter((node) => node?.id != null).map((node) => ({
		id: node.id,
		data: { style: { ...(node.style ?? {}), ...style } }
	}));
}

/** Only explicit, known keys become a local default; no invented values. */
export function normalizeDefaultStyle(value) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
	const result = {};
	for (const key of DEFAULT_KEYS) {
		if (typeof value[key] === 'string' && value[key].trim()) result[key] = value[key].trim();
	}
	return result;
}

export function buildDefaultStyle(node) {
	return normalizeDefaultStyle(node?.style ?? {});
}

/** New nodes inherit a local default; explicit fields on the node always win. */
export function applyDefaultNodeStyle(node, defaults) {
	const style = normalizeDefaultStyle(defaults);
	if (Object.keys(style).length === 0 || !node || typeof node !== 'object') return node;
	return { ...node, style: { ...style, ...(node.style ?? {}) } };
}
