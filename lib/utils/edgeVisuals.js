// Small pure helpers shared by the edge inspector and renderer. Keeping them
// outside React makes the visible/dashed behaviour testable without a DOM.

export const ANIMATED_DASH = '5,5';

/** The pattern actually painted, including the animated fallback. */
export function getEffectiveStrokeDasharray(edge) {
	const stored = edge?.style?.strokeDasharray;
	if (stored && stored !== 'none') return stored;
	return edge?.animated ? ANIMATED_DASH : 'none';
}

/**
 * Turning animation on must never leave a stored `none` pattern behind, or the
 * animation class has nothing to move. Turning it off keeps the user pattern.
 */
export function getAnimatedEdgePatch(animated) {
	if (!animated) return { top: { animated: false } };
	return { top: { animated: true }, style: { strokeDasharray: ANIMATED_DASH } };
}

export function hasJumpLine(edge) {
	return edge?.style?.jumpLine === true;
}

// F3 edge style clipboard. The F4a node payload is an array of node style
// descriptors; edge payloads use a tagged object under the same localStorage
// key so the existing node workflow never has to change.
export const EDGE_STYLE_CLIPBOARD_KIND = 'gradiol-edge-style';

const EDGE_STYLE_KEYS = [
	'stroke',
	'strokeWidth',
	'strokeDasharray',
	'opacity',
	'strokeLinecap',
	'strokeLinejoin',
	'labelColor',
	'markerSize',
	'jumpLine'
];

const EDGE_TOP_LEVEL_KEYS = ['animated', 'markerStart', 'markerEnd', 'cornerRadius', 'curvature'];

/** Snapshot only visual fields; identity, endpoints and waypoints are not style. */
export function buildEdgeStyleClipboard(edge) {
	if (!edge) return null;
	const style = {};
	for (const key of EDGE_STYLE_KEYS) {
		if (edge.style?.[key] !== undefined) style[key] = edge.style[key];
	}
	const top = {};
	for (const key of EDGE_TOP_LEVEL_KEYS) {
		if (edge[key] !== undefined) top[key] = edge[key];
	}
	return { kind: EDGE_STYLE_CLIPBOARD_KIND, style, top };
}

export function isEdgeStyleClipboard(payload) {
	return Boolean(payload) && payload.kind === EDGE_STYLE_CLIPBOARD_KIND;
}

/** Merge a clipboard payload into an existing edge without dropping its data. */
export function applyEdgeStyleClipboard(edge, payload) {
	if (!edge || !isEdgeStyleClipboard(payload)) return null;
	return {
		...edge,
		...payload.top,
		style: { ...(edge.style ?? {}), ...payload.style }
	};
}

/**
 * "Ikuti Ujung": when a node moves, shift the waypoints of opted-in edges by
 * the moved endpoint's delta. A pure helper so the store and tests agree.
 * `moves` maps node id -> { dx, dy }.
 */
export function shiftFollowEndWaypoints(edges, moves) {
	const byId = moves instanceof Map ? moves : new Map(Object.entries(moves ?? {}));
	const shifted = [];
	for (const edge of edges ?? []) {
		if (edge?.followEnd !== true || !Array.isArray(edge.waypoints) || edge.waypoints.length === 0) continue;
		const sourceMove = byId.get(edge.source);
		const targetMove = byId.get(edge.target);
		const useSource = Boolean(sourceMove && (sourceMove.dx || sourceMove.dy));
		const useTarget = Boolean(targetMove && (targetMove.dx || targetMove.dy));
		if (!useSource && !useTarget) continue;
		const delta = useSource && useTarget
			? { dx: (sourceMove.dx + targetMove.dx) / 2, dy: (sourceMove.dy + targetMove.dy) / 2 }
			: (useSource ? sourceMove : targetMove);
		if (!delta.dx && !delta.dy) continue;
		shifted.push({
			id: edge.id,
			waypoints: edge.waypoints.map((point) => ({
				x: Math.round(((point?.x ?? 0) + delta.dx) * 10) / 10,
				y: Math.round(((point?.y ?? 0) + delta.dy) * 10) / 10
			}))
		});
	}
	return shifted;
}


