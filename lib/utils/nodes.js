import { EXTRA_SHAPE_SIZES } from './shapeRegistry.js';

// These legacy ids used to rely on the generic 120x60 fallback. The values are
// unchanged so existing diagrams render identically; making them explicit lets
// the P3 registry sweep reject a silent fallback for any registered type.
export const LEGACY_SHAPE_SIZES = {
	process: { width: 120, height: 60 },
	rounded: { width: 120, height: 60 },
	triangle: { width: 120, height: 60 },
	parallelogram: { width: 120, height: 60 },
	hexagon: { width: 120, height: 60 },
	octagon: { width: 120, height: 60 },
	trapezoid: { width: 120, height: 60 },
	star: { width: 120, height: 60 },
	callout: { width: 120, height: 60 },
	cube: { width: 120, height: 60 },
	cross: { width: 120, height: 60 },
	text: { width: 120, height: 60 },
	'input-output': { width: 120, height: 60 },
	'manual-input': { width: 120, height: 60 },
	'manual-operation': { width: 120, height: 60 },
	preparation: { width: 120, height: 60 },
	delay: { width: 120, height: 60 },
	display: { width: 120, height: 60 },
	document: { width: 120, height: 60 },
	'multi-document': { width: 120, height: 60 },
	'internal-storage': { width: 120, height: 60 },
	collate: { width: 120, height: 60 },
	'off-page': { width: 120, height: 60 },
	server: { width: 120, height: 60 },
	'arrow-left': { width: 120, height: 60 },
	'arrow-right': { width: 120, height: 60 }
};

// Legacy ids with historically tuned sizes; unchanged from before P3.
const LEGACY_TUNED_SIZES = {
	actor: { width: 80, height: 120 },
	usecase: { width: 160, height: 80 },
	class: { width: 160, height: 100 },
	package: { width: 160, height: 100 },
	note: { width: 140, height: 80 },
	decision: { width: 100, height: 100 },
	diamond: { width: 100, height: 100 },
	gateway: { width: 80, height: 80 },
	circle: { width: 90, height: 90 },
	ellipse: { width: 140, height: 80 },
	'start-event': { width: 70, height: 70 },
	'end-event': { width: 70, height: 70 },
	'intermediate-event': { width: 70, height: 70 },
	interface: { width: 90, height: 90 },
	attribute: { width: 110, height: 60 },
	database: { width: 100, height: 90 },
	cylinder: { width: 100, height: 90 },
	cloud: { width: 140, height: 90 },
	entity: { width: 140, height: 70 },
	'weak-entity': { width: 140, height: 70 },
	relationship: { width: 120, height: 90 },
	'start-end': { width: 120, height: 56 },
	terminator: { width: 120, height: 56 }
};

/** Every registered type has an explicit size here; only unknown ids use the fallback below. */
export const EXPLICIT_NODE_SIZES = { ...EXTRA_SHAPE_SIZES, ...LEGACY_SHAPE_SIZES, ...LEGACY_TUNED_SIZES };

/**
 * Default node sizes tuned per shape so diagrams don't look squashed/odd.
 */
export function getDefaultNodeSize(type) {
	return EXPLICIT_NODE_SIZES[type] || { width: 120, height: 60 };
}

/**
 * Create a new node object from a shape type and label.
 * If position is provided, the node is centered on that point.
 */
export function createNodeFromShape(type, label, position) {
	const size = getDefaultNodeSize(type);
	return {
		id: crypto.randomUUID(),
		type,
		label: label || 'New Node',
		...size,
		position: position ? { x: position.x - size.width / 2, y: position.y - size.height / 2 } : { x: 0, y: 0 }
	};
}
