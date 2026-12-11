import { DEFAULT_EDGE_CORNER_RADIUS, hasEdgeMarker, normalizeEdgeType } from './constants.js';
import { getShapePerimeterFamily } from './shapeRegistry.js';

// New F2a ids reuse the perimeter math of an existing silhouette. 'rect' (and
// any unmapped legacy id) keeps the historical bounding-box border.
const PERIMETER_CANONICAL = {
	ellipse: 'ellipse',
	diamond: 'diamond',
	triangle: 'triangle',
	hexagon: 'hexagon',
	octagon: 'octagon',
	parallelogram: 'parallelogram',
	trapezoid: 'trapezoid'
};

// When two node centres sit within this many pixels on the off-axis, the
// connector is treated as "aligned": it picks the facing side pair and is
// straightened instead of being bent into a mid-line jog. Edges are otherwise
// routed with right angles, which makes even a few pixels of drift visible as a
// notch halfway down an otherwise vertical line.
const ALIGN_TOLERANCE = 24;

function roundTenth(value) {
	return Math.round(value * 10) / 10;
}

function screenToSVG(point, transform) {
	return {
		x: (point.x - transform.x) / transform.k,
		y: (point.y - transform.y) / transform.k
	};
}

function svgToScreen(point, transform) {
	return {
		x: point.x * transform.k + transform.x,
		y: point.y * transform.k + transform.y
	};
}

function clamp(value, min, max) {
	return Math.min(Math.max(value, min), max);
}

function getEdgeCornerRadius(edge, type, fallback = 8) {
	if (edge?.cornerRadius != null) {
		const value = Number(edge.cornerRadius);
		if (Number.isFinite(value)) return clamp(value, 0, 40);
	}
	if (type === 'orthogonal' || type === 'entity-relation') return 0;
	// W7: sudut membulat adalah gaya bawaan baru, jadi radiusnya mengikuti
	// konstanta bersama meskipun data lama tidak menyimpan cornerRadius.
	if (type === 'orthogonal-rounded') return DEFAULT_EDGE_CORNER_RADIUS;
	return fallback;
}

function getCurvatureFactor(edge) {
	if (edge?.curvature == null) return null;
	const value = Number(edge.curvature);
	if (!Number.isFinite(value)) return null;
	return clamp(value, 0, 100) / 50;
}

function getNodeSize(node) {
	return {
		width: node?.width || 120,
		height: node?.height || 60
	};
}

function getNodeCenter(node) {
	const { width, height } = getNodeSize(node);
	return {
		x: node.position.x + width / 2,
		y: node.position.y + height / 2
	};
}

/** Visual transform lives in node.data; old documents stay axis-aligned. */
function getVisualTransform(node) {
	const visual = node?.data?.visual ?? {};
	const rotation = Number(visual.rotation);
	return {
		rotation: Number.isFinite(rotation) ? rotation : 0,
		flipH: visual.flipH === true,
		flipV: visual.flipV === true
	};
}

/** Rotate a document point around the node centre by `degrees`. */
function rotateAround(point, center, degrees) {
	const angle = (degrees * Math.PI) / 180;
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	const dx = point.x - center.x;
	const dy = point.y - center.y;
	return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos };
}

function mirrorPoint(node, point, transform) {
	const { width, height } = getNodeSize(node);
	const { x, y } = node.position;
	return {
		x: transform.flipH ? x + width - (point.x - x) : point.x,
		y: transform.flipV ? y + height - (point.y - y) : point.y
	};
}

/** Document point -> unrotated, unflipped shape frame used by perimeter math. */
function toShapeFrame(node, point) {
	const transform = getVisualTransform(node);
	const unrotated = rotateAround(point, getNodeCenter(node), -transform.rotation);
	return mirrorPoint(node, unrotated, transform);
}

/** Shape-frame point -> document coordinates. */
function fromShapeFrame(node, point) {
	const transform = getVisualTransform(node);
	const mirrored = mirrorPoint(node, point, transform);
	return rotateAround(mirrored, getNodeCenter(node), transform.rotation);
}

function hasVisualTransform(node) {
	const transform = getVisualTransform(node);
	return transform.rotation !== 0 || transform.flipH || transform.flipV;
}

/** Draw.io-style perimeter inset. Stored in node.data, never a new top-level field. */
function getNodePerimeterPad(node) {
	const value = node?.data?.perimeter;
	if (!Number.isFinite(value)) return 0;
	return clamp(value, 0, 40);
}

/**
 * Module-level cache for A* obstacle-avoidance results.
 * Keyed by a hash of the source/target routing endpoints + obstacle layout.
 * Avoids recomputing the (relatively expensive) A* pass on every render —
 * it only reruns when an endpoint or an obstacle actually moves.
 */
const _routeCache = new Map();
const ROUTE_CACHE_MAX = 500;
let _routeHits = 0;

/** Read-only counters used by the F7 performance test; no document state. */
export function getRouteCacheStats() {
	return { size: _routeCache.size, hits: _routeHits, max: ROUTE_CACHE_MAX };
}

function hashRoute(routeStart, routeGoal, obstacles) {
	let h = `${routeStart.x.toFixed(1)},${routeStart.y.toFixed(1)}|${routeGoal.x.toFixed(1)},${routeGoal.y.toFixed(1)}|`;
	for (const o of obstacles) {
		h += `${o.left},${o.top},${o.right},${o.bottom};`;
	}
	return h;
}

function getCachedRoute(routeStart, routeGoal, obstacles, orthogonal, maxRadius) {
	const key = hashRoute(routeStart, routeGoal, obstacles);
	const cached = _routeCache.get(key);
	if (cached) {
		_routeHits += 1;
		return cached;
	}
	const result = orthogonal
		? routeOrthogonalGrid(routeStart, routeGoal, obstacles, maxRadius)
		: routeAroundObstacles(routeStart, routeGoal, obstacles, 0, false, maxRadius);
	if (_routeCache.size >= ROUTE_CACHE_MAX) _routeCache.clear();
	_routeCache.set(key, result);
	return result;
}

/** Shapes whose visual mass is a small figure inside a larger bounding box. */
const STROKE_FIGURE_TYPES = new Set(['actor']);

/**
 * For stick-figure / open shapes, the edge should attach to the actual figure,
 * not the corners of its bounding box. Returns a point on the figure body
 * biased toward the direction of `toward`.
 */
function getStrokeFigureAnchor(node, toward) {
	const { width, height } = getNodeSize(node);
	const center = getNodeCenter(node);
	const dx = toward.x - center.x;
	const dy = toward.y - center.y;
	const angle = Math.atan2(dy, dx);

	if (node.type === 'actor') {
		// Actor body: vertical line at center x, from ~neck to hip.
		// Anchor on the torso, biased slightly toward the connecting direction.
		const figureH = height * 0.78;
		const headR = Math.min(width, figureH) * 0.16;
		const neckY = node.position.y + headR * 2 + 2;
		const hipY = node.position.y + (headR * 2 + 2) + figureH * 0.42;
		const torsoY = (neckY + hipY) / 2;
		// Offset a bit along the angle so edges from above/below/sides feel natural
		const offset = Math.min(width, height) * 0.12;
		return {
			x: center.x + Math.cos(angle) * offset,
			y: torsoY + Math.sin(angle) * offset
		};
	}

	// Fallback: center of the node
	return center;
}

/**
 * Get a point on the ellipse perimeter of a node in the direction of `toward`.
 * Used for circle/ellipse shapes so edges attach to the actual visual border.
 */
function getEllipseBorderPoint(node, toward, pad = 0) {
	const center = getNodeCenter(node);
	const { width, height } = getNodeSize(node);
	const rx = width / 2 + pad;
	const ry = height / 2 + pad;
	const dx = toward.x - center.x;
	const dy = toward.y - center.y;
	const angle = Math.atan2(dy, dx);
	return {
		x: center.x + rx * Math.cos(angle),
		y: center.y + ry * Math.sin(angle)
	};
}

/**
 * Get a point on the diamond (rhombus) perimeter in the direction of `toward`.
 * The rhombus has vertices at (±width/2, 0) and (0, ±height/2).
 */
function getDiamondBorderPoint(node, toward, pad = 0) {
	const center = getNodeCenter(node);
	const { width, height } = getNodeSize(node);
	const a = width / 2 + pad;
	const b = height / 2 + pad;
	const dx = toward.x - center.x;
	const dy = toward.y - center.y;
	const angle = Math.atan2(dy, dx);
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	// Distance to rhombus boundary along this ray: t = 1 / (|cos|/a + |sin|/b)
	const t = 1 / (Math.abs(cos) / a + Math.abs(sin) / b);
	return {
		x: center.x + t * cos,
		y: center.y + t * sin
	};
}

/**
 * Get a connection point on the node's visual shape facing toward `toward`.
 * For regular shapes this is the bounding-box border; for stick-figure shapes
 * it anchors on the figure body. Circle/ellipse and diamond shapes use their
 * actual perimeters so edges attach cleanly instead of at the bounding box.
 */
function getShapeConnectionPointLocal(node, toward, pad = 0) {
	if (STROKE_FIGURE_TYPES.has(node.type)) {
		const anchor = getStrokeFigureAnchor(node, toward);
		// Still pull the anchor to a border-like point in the direction of `toward`
		// so multiple edges don't all pile onto the torso center.
		const center = getNodeCenter(node);
		const dx = toward.x - anchor.x;
		const dy = toward.y - anchor.y;
		const dist = Math.hypot(dx, dy) || 1;
		const maxOffset = Math.min(getNodeSize(node).width, getNodeSize(node).height) * 0.35 + pad;
		return {
			x: anchor.x + (dx / dist) * maxOffset,
			y: anchor.y + (dy / dist) * maxOffset
		};
	}

	const CIRCLE_TYPES = new Set(['circle', 'ellipse', 'start', 'end']);
	const DIAMOND_TYPES = new Set(['diamond', 'decision']);
	if (CIRCLE_TYPES.has(node.type)) {
		return getEllipseBorderPoint(node, toward, pad);
	}
	if (DIAMOND_TYPES.has(node.type)) {
		return getDiamondBorderPoint(node, toward, pad);
	}
	return getBorderPointLocal(node, toward, pad);
}

/** User-added connection points are stored as 0..1 ratios in node.data. */
function getCustomHandles(node) {
	const entries = Array.isArray(node?.data?.customHandles) ? node.data.customHandles : [];
	return entries
		.filter((point) => point && point.id != null && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)))
		.map((point) => ({
			id: String(point.id),
			label: point.label || `Titik ${point.id}`,
			x: clamp(Number(point.x), 0, 1),
			y: clamp(Number(point.y), 0, 1)
		}));
}

function getCustomHandlePointLocal(node, handle) {
	if (typeof handle !== 'string' || !handle.startsWith('custom:')) return null;
	const id = handle.slice('custom:'.length);
	const point = getCustomHandles(node).find((entry) => entry.id === id);
	if (!point) return null;
	const { width, height } = getNodeSize(node);
	return { x: node.position.x + point.x * width, y: node.position.y + point.y * height };
}

/** Point on the node's unrotated bounding box for a named handle. */
function getHandlePointLocal(node, handle, pad = 0) {
	const { width, height } = getNodeSize(node);
	const { x, y } = node.position;
	switch (handle) {
		case 'top':
			return { x: x + width / 2, y: y - pad };
		case 'right':
			return { x: x + width + pad, y: y + height / 2 };
		case 'bottom':
			return { x: x + width / 2, y: y + height + pad };
		case 'left':
			return { x: x - pad, y: y + height / 2 };
		default:
			return getCustomHandlePointLocal(node, handle) ?? getNodeCenter(node);
	}
}

/**
 * Pick the best side of `node` facing toward `toward` (another point).
 * Prefer sides whose outward normal points toward the other node.
 */
function getBestHandle(node, toward) {
	const center = getNodeCenter(node);
	const local = toShapeFrame(node, toward);
	const dx = local.x - center.x;
	const dy = local.y - center.y;
	// Inside the alignment tolerance the nodes count as vertically (or
	// horizontally) stacked, so prefer the facing side pair — e.g. a node almost
	// directly below another must connect bottom→top, never side→side.
	if (Math.abs(dx) <= ALIGN_TOLERANCE && Math.abs(dy) > ALIGN_TOLERANCE) {
		return dy >= 0 ? 'bottom' : 'top';
	}
	if (Math.abs(dy) <= ALIGN_TOLERANCE && Math.abs(dx) > ALIGN_TOLERANCE) {
		return dx >= 0 ? 'right' : 'left';
	}
	if (Math.abs(dx) > Math.abs(dy)) {
		return dx >= 0 ? 'right' : 'left';
	}
	return dy >= 0 ? 'bottom' : 'top';
}

/**
 * Snap the two endpoints of a facing-side connector onto a shared axis when the
 * off-axis distance is within the alignment tolerance. A bottom↔top (or
 * left↔right) pair with a few pixels of drift would otherwise be routed as two
 * straight runs joined by a visible midpoint jog; after this the line is one
 * clean segment. Both the final edge geometry and the drag preview call this so
 * they never disagree. Returns `[source, target]`.
 *
 * `axisX` / `axisY` override the midpoint with a chain-wide axis (from
 * `getAlignedAxes`) so two edges that share a node land on the exact same line
 * instead of two slightly different per-edge midpoints.
 */
function straightenConnectorAnchors(source, target, sourceHandle, targetHandle, tolerance = ALIGN_TOLERANCE, axisX = null, axisY = null) {
	const verticalPair = (sourceHandle === 'top' || sourceHandle === 'bottom')
		&& (targetHandle === 'top' || targetHandle === 'bottom');
	const horizontalPair = (sourceHandle === 'left' || sourceHandle === 'right')
		&& (targetHandle === 'left' || targetHandle === 'right');
	if (verticalPair && Math.abs(source.x - target.x) <= tolerance) {
		const x = roundTenth(axisX != null ? axisX : (source.x + target.x) / 2);
		return [{ ...source, x }, { ...target, x }];
	}
	if (horizontalPair && Math.abs(source.y - target.y) <= tolerance) {
		const y = roundTenth(axisY != null ? axisY : (source.y + target.y) / 2);
		return [{ ...source, y }, { ...target, y }];
	}
	return [source, target];
}

function median(values) {
	if (!values.length) return 0;
	const mid = Math.floor(values.length / 2);
	return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

/**
 * How far two node centres may differ and still count as one chain link. Shapes
 * of different widths drift by up to half the width difference, so the base
 * tolerance widens with the smaller shape. Shared by the final edge geometry
 * and the drag preview so both agree.
 */
function getConnectorAlignmentTolerance(nodeA, nodeB) {
	if (!nodeA || !nodeB) return ALIGN_TOLERANCE;
	const a = getNodeSize(nodeA);
	const b = getNodeSize(nodeB);
	return Math.max(ALIGN_TOLERANCE, Math.min(a.width, b.width) / 2, Math.min(a.height, b.height) / 2);
}

function createUnionFind(nodes) {
	const parent = new Map(nodes.map((node) => [node.id, node.id]));
	const find = (id) => {
		let root = id;
		while (parent.get(root) !== root) root = parent.get(root);
		let current = id;
		while (parent.get(current) !== current) {
			const next = parent.get(current);
			parent.set(current, root);
			current = next;
		}
		return root;
	};
	const union = (a, b) => {
		const ra = find(a);
		const rb = find(b);
		if (ra !== rb) parent.set(ra, rb);
	};
	return { find, union };
}

/**
 * The single coordinate a chain should sit on. Prefer the centre that the most
 * nodes already share (so the majority of shapes are pixel-centred); otherwise
 * use the median, which minimises the worst-case offset across differing
 * widths. Values are snapped to 0.5px so they never land on a sub-pixel that
 * anti-aliases unevenly at fractional zoom (e.g. 72%).
 */
function canonicalCenter(values) {
	const snap = (v) => Math.round(v * 2) / 2;
	const snapped = values.map(snap);
	const counts = new Map();
	for (const value of snapped) counts.set(value, (counts.get(value) ?? 0) + 1);
	let mode = null;
	let modeCount = 0;
	for (const [value, count] of counts) {
		if (count > modeCount) {
			mode = value;
			modeCount = count;
		}
	}
	if (modeCount > snapped.length / 2) return mode;
	return snap(median([...snapped].sort((a, b) => a - b)));
}

function componentAxis(nodeMap, unionFind, ids, axis) {
	const groups = new Map();
	for (const id of ids) {
		const root = unionFind.find(id);
		if (!groups.has(root)) groups.set(root, []);
		groups.get(root).push(id);
	}
	const map = new Map();
	for (const members of groups.values()) {
		const values = members.map((id) => {
			const center = getNodeCenter(nodeMap.get(id));
			return axis === 'x' ? center.x : center.y;
		});
		const value = canonicalCenter(values);
		for (const id of members) map.set(id, value);
	}
	return map;
}

/**
 * Compute a single canonical X (for vertical chains) and Y (for horizontal
 * chains) per connected group of near-aligned nodes. Every edge in the same
 * vertical chain then draws on the same axis, so an edge entering a node and
 * the edge leaving it line up exactly — which a per-edge midpoint cannot
 * guarantee when the shapes have different widths.
 *
 * Returns `{ x: Map<nodeId, number>, y: Map<nodeId, number> }`. Nodes that are
 * part of no aligned chain are simply absent from the maps.
 */
const _axisCache = new WeakMap();

function getAlignedAxes(nodes = [], edges = []) {
	// Geometry is recomputed on every pointer move during a waypoint drag, so
	// cache by array identity (the stores replace these arrays on any change).
	if (Array.isArray(nodes)) {
		const cached = _axisCache.get(nodes);
		if (cached && cached.edges === edges) return cached.axes;
	}
	const axes = computeAlignedAxes(nodes, edges);
	if (Array.isArray(nodes)) _axisCache.set(nodes, { edges, axes });
	return axes;
}

function computeAlignedAxes(nodes, edges) {
	const nodeMap = new Map(nodes.map((node) => [node.id, node]));
	const vertical = createUnionFind(nodes);
	const horizontal = createUnionFind(nodes);
	const verticalIds = new Set();
	const horizontalIds = new Set();

	for (const edge of edges) {
		const source = nodeMap.get(edge.source);
		const target = nodeMap.get(edge.target);
		if (!source || !target || source.id === target.id) continue;
		const sourceCenter = getNodeCenter(source);
		const targetCenter = getNodeCenter(target);
		const dx = Math.abs(sourceCenter.x - targetCenter.x);
		const dy = Math.abs(sourceCenter.y - targetCenter.y);
		const sourceVertical = edge.sourceHandle === 'top' || edge.sourceHandle === 'bottom';
		const targetVertical = edge.targetHandle === 'top' || edge.targetHandle === 'bottom';
		const sourceHorizontal = edge.sourceHandle === 'left' || edge.sourceHandle === 'right';
		const targetHorizontal = edge.targetHandle === 'left' || edge.targetHandle === 'right';
		const hasVerticalHandle = sourceVertical || targetVertical;
		const hasHorizontalHandle = sourceHorizontal || targetHorizontal;
		const verticalPair = !hasHorizontalHandle
			&& ((sourceVertical && targetVertical) || (!hasVerticalHandle && dx <= ALIGN_TOLERANCE && dy > ALIGN_TOLERANCE));
		const horizontalPair = !hasVerticalHandle
			&& ((sourceHorizontal && targetHorizontal) || (!hasHorizontalHandle && dy <= ALIGN_TOLERANCE && dx > ALIGN_TOLERANCE));
		// Nodes of a vertical chain often have different widths, so the centres
		// drift by up to half the width difference while still being stacked in
		// one column. Scale the link threshold with the smaller shape so such a
		// chain still unites, while a deliberate multi-column offset does not.
		const sourceSize = getNodeSize(source);
		const targetSize = getNodeSize(target);
		const linkToleranceX = Math.max(ALIGN_TOLERANCE, Math.min(sourceSize.width, targetSize.width) / 2);
		const linkToleranceY = Math.max(ALIGN_TOLERANCE, Math.min(sourceSize.height, targetSize.height) / 2);
		if (verticalPair && dx <= linkToleranceX) {
			vertical.union(source.id, target.id);
			verticalIds.add(source.id);
			verticalIds.add(target.id);
		}
		if (horizontalPair && dy <= linkToleranceY) {
			horizontal.union(source.id, target.id);
			horizontalIds.add(source.id);
			horizontalIds.add(target.id);
		}
	}

	return {
		x: componentAxis(nodeMap, vertical, verticalIds, 'x'),
		y: componentAxis(nodeMap, horizontal, horizontalIds, 'y')
	};
}

/**
 * Pick the handle of `node` that is closest to `point`.
 * Useful during drag-to-connect so the edge lands on the side where
 * the user actually dropped.
 */
function getNearestHandleLocal(node, point) {
	const { width, height } = getNodeSize(node);
	const localX = point.x - node.position.x;
	const localY = point.y - node.position.y;
	const dist = {
		top: Math.hypot(localX - width / 2, localY - 0),
		right: Math.hypot(localX - width, localY - height / 2),
		bottom: Math.hypot(localX - width / 2, localY - height),
		left: Math.hypot(localX - 0, localY - height / 2)
	};
	for (const point of getCustomHandles(node)) {
		dist[`custom:${point.id}`] = Math.hypot(localX - point.x * width, localY - point.y * height);
	}
	return Object.entries(dist).sort((a, b) => a[1] - b[1])[0][0];
}

/**
 * Intersection of the line from node center → `toward` with the node rectangle border.
 * This makes edges stop cleanly at the shape edge instead of going through the center.
 */
function getBorderPointLocal(node, toward, pad = 0) {
	const center = getNodeCenter(node);
	const { width, height } = getNodeSize(node);
	const halfW = width / 2 + pad;
	const halfH = height / 2 + pad;
	const dx = toward.x - center.x;
	const dy = toward.y - center.y;

	if (dx === 0 && dy === 0) {
		return { x: center.x, y: center.y + halfH };
	}

	// Scale so the farther axis hits the box edge first
	const sx = dx === 0 ? Infinity : halfW / Math.abs(dx);
	const sy = dy === 0 ? Infinity : halfH / Math.abs(dy);
	const t = Math.min(sx, sy);

	return {
		x: center.x + dx * t,
		y: center.y + dy * t
	};
}

/**
 * Resolve anchor for an edge endpoint.
 * Prefer explicit handle; otherwise use border point toward the other end.
 */
function getEdgeAnchor(node, handle, otherPoint) {
	if (handle && (['top', 'right', 'bottom', 'left'].includes(handle) || getCustomHandlePointLocal(node, handle))) {
		return getHandlePoint(node, handle);
	}
	return getBorderPoint(node, otherPoint);
}

// Public wrappers keep the shape's local frame for all perimeter math and map
// results back into document coordinates. Zero-rotation nodes keep the exact
// historical numbers (no float drift) because the branch is skipped.
function getShapeConnectionPoint(node, toward, pad = 0) {
	if (!hasVisualTransform(node)) return getShapeConnectionPointLocal(node, toward, pad);
	return fromShapeFrame(node, getShapeConnectionPointLocal(node, toShapeFrame(node, toward), pad));
}

function getHandlePoint(node, handle, pad = 0) {
	if (!hasVisualTransform(node)) return getHandlePointLocal(node, handle, pad);
	return fromShapeFrame(node, getHandlePointLocal(node, handle, pad));
}

function getNearestHandle(node, point) {
	if (!hasVisualTransform(node)) return getNearestHandleLocal(node, point);
	return getNearestHandleLocal(node, toShapeFrame(node, point));
}

function getBorderPoint(node, toward, pad = 0) {
	if (!hasVisualTransform(node)) return getBorderPointLocal(node, toward, pad);
	return fromShapeFrame(node, getBorderPointLocal(node, toShapeFrame(node, toward), pad));
}

function oppositeHandle(handle) {
	switch (handle) {
		case 'top':
			return 'bottom';
		case 'bottom':
			return 'top';
		case 'left':
			return 'right';
		case 'right':
			return 'left';
		default:
			return 'top';
	}
}

function getControlPoint(pos, dir, dist) {
	switch (dir) {
		case 'top':
			return { x: pos.x, y: pos.y - dist };
		case 'right':
			return { x: pos.x + dist, y: pos.y };
		case 'bottom':
			return { x: pos.x, y: pos.y + dist };
		case 'left':
			return { x: pos.x - dist, y: pos.y };
		default:
			return { x: pos.x, y: pos.y + dist };
	}
}

function getBezierControlPoints(source, target, sourcePosition, targetPosition, bundle = { index: 0, total: 1 }, curvatureFactor = null) {
	const dx = target.x - source.x;
	const dy = target.y - source.y;

	// draw.io-style control points: a SHORT, FIXED exit/entry distance (not
	// proportional to the gap). This keeps the curve flat and predictable.
	const axisDist = Math.max(Math.abs(dx), Math.abs(dy));
	let controlDist = Math.max(20, Math.min(axisDist * 0.35, 60));
	if (curvatureFactor !== null) {
		controlDist = clamp(controlDist * curvatureFactor, 2, 120);
	}

	// The exit and entry control points must not pass each other. On a short
	// gap a fixed 20px reach makes cp1 sit beyond cp2, so the cubic runs
	// forward, doubles back and forward again — drawing the same span twice.
	// That overlap looks like a slightly thicker, wobbling middle and is what
	// makes short vertical connectors feel imprecise. Clamp the reach to half
	// the span along the handle's own axis; for a perfectly straight run the
	// two control points then coincide and the curve is a clean line.
	const sourceGap = sourcePosition === 'top' || sourcePosition === 'bottom' ? Math.abs(dy) : Math.abs(dx);
	const targetGap = targetPosition === 'top' || targetPosition === 'bottom' ? Math.abs(dy) : Math.abs(dx);
	controlDist = Math.min(controlDist, Math.max(2, Math.min(sourceGap, targetGap) / 2));

	let cp1 = getControlPoint(source, sourcePosition, controlDist);
	let cp2 = getControlPoint(target, targetPosition, controlDist);

	// Spread parallel edges (same source/target pair) so they don't overlap.
	if (bundle.total > 1) {
		const len = Math.hypot(dx, dy) || 1;
		const px = -dy / len;
		const py = dx / len;
		const spacing = 24;
		const offset = (bundle.index - (bundle.total - 1) / 2) * spacing;
		cp1 = { x: cp1.x + px * offset, y: cp1.y + py * offset };
		cp2 = { x: cp2.x + px * offset, y: cp2.y + py * offset };
	}

	return { cp1, cp2 };
}

function getSmoothPath(source, target, sourcePosition = 'bottom', targetPosition = 'top', bundle = { index: 0, total: 1 }, curvatureFactor = null) {
	const { cp1, cp2 } = getBezierControlPoints(source, target, sourcePosition, targetPosition, bundle, curvatureFactor);
	return `M ${source.x} ${source.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${target.x} ${target.y}`;
}

function getCubicPoint(source, cp1, cp2, target, t) {
	const mt = 1 - t;
	return {
		x: mt * mt * mt * source.x + 3 * mt * mt * t * cp1.x + 3 * mt * t * t * cp2.x + t * t * t * target.x,
		y: mt * mt * mt * source.y + 3 * mt * mt * t * cp1.y + 3 * mt * t * t * cp2.y + t * t * t * target.y
	};
}

/** Sample a cubic edge into a polyline for label offsets and waypoint handles. */
function getBezierPoints(source, target, sourcePosition, targetPosition, bundle = { index: 0, total: 1 }, curvatureFactor = null, steps = 24) {
	const { cp1, cp2 } = getBezierControlPoints(source, target, sourcePosition, targetPosition, bundle, curvatureFactor);
	const points = [source];
	for (let i = 1; i < steps; i++) points.push(getCubicPoint(source, cp1, cp2, target, i / steps));
	points.push(target);
	return points;
}

function getStraightPath(source, target, bundle = { index: 0, total: 1 }) {
	let s = source;
	let t = target;

	// Spread parallel edges by offsetting the whole line perpendicular to itself.
	if (bundle.total > 1) {
		const dx = target.x - source.x;
		const dy = target.y - source.y;
		const len = Math.hypot(dx, dy) || 1;
		const px = -dy / len;
		const py = dx / len;
		const spacing = 14;
		const offset = (bundle.index - (bundle.total - 1) / 2) * spacing;
		s = { x: source.x + px * offset, y: source.y + py * offset };
		t = { x: target.x + px * offset, y: target.y + py * offset };
	}

	return `M ${s.x} ${s.y} L ${t.x} ${t.y}`;
}

/**
 * Build a straight polyline through a sequence of points.
 * Redundant collinear intermediate points are removed so the path stays clean.
 */
function getStraightPolyline(points) {
	if (points.length < 2) return '';

	// Simplify collinear intermediate points. Normalize the cross product by
	// the distance between the endpoints so long segments are simplified too.
	const simplified = [points[0]];
	for (let i = 1; i < points.length - 1; i++) {
		const a = simplified[simplified.length - 1];
		const b = points[i];
		const c = points[i + 1];
		const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
		const dist = Math.hypot(c.x - a.x, c.y - a.y) || 1;
		if (Math.abs(cross) / dist < 0.8) {
			continue;
		}
		simplified.push(b);
	}
	simplified.push(points[points.length - 1]);

	return simplified.slice(1).reduce((d, p) => `${d} L ${p.x} ${p.y}`, `M ${simplified[0].x} ${simplified[0].y}`);
}

/**
 * Check if the line segment p1-p2 intersects an axis-aligned bounding box.
 * Also returns true if either endpoint is inside the box.
 */
function segmentIntersectsBBox(p1, p2, bbox) {
	if (p1.x >= bbox.left && p1.x <= bbox.right && p1.y >= bbox.top && p1.y <= bbox.bottom) return true;
	if (p2.x >= bbox.left && p2.x <= bbox.right && p2.y >= bbox.top && p2.y <= bbox.bottom) return true;

	const ccw = (a, b, c) => (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
	const intersect = (a, b, c, d) => ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);

	const tl = { x: bbox.left, y: bbox.top };
	const tr = { x: bbox.right, y: bbox.top };
	const bl = { x: bbox.left, y: bbox.bottom };
	const br = { x: bbox.right, y: bbox.bottom };

	return intersect(p1, p2, tl, tr) || intersect(p1, p2, tr, br) || intersect(p1, p2, br, bl) || intersect(p1, p2, bl, tl);
}

/** Distance from point p to the rectangle bbox. */
function pointRectDistance(p, bbox) {
	const dx = Math.max(bbox.left - p.x, 0, p.x - bbox.right);
	const dy = Math.max(bbox.top - p.y, 0, p.y - bbox.bottom);
	return Math.hypot(dx, dy);
}

/** Check whether the segment p1-p2 is clear of all obstacles. */
function segmentIsClear(p1, p2, obstacles) {
	return !obstacles.some((obs) => segmentIntersectsBBox(p1, p2, obs));
}

/**
 * Find a short polyline path from p1 to p2 that avoids axis-aligned bounding boxes.
 * Uses a visibility-graph-like search over obstacle corners plus start/target.
 * Returns an array of intermediate waypoints (not including p1 and p2).
 *
 * When `orthogonal` is true, the search uses Manhattan distance and prefers
 * axis-aligned paths, which produces much cleaner waypoints for step edges.
 */
function routeAroundObstacles(p1, p2, obstacles, depth = 0, orthogonal = false, margin = 32) {
	if (depth > 4 || obstacles.length === 0) return [];

	// Fast path: direct line is clear
	if (segmentIsClear(p1, p2, obstacles)) return [];

	// Build candidate points: obstacle corners plus margins so the smoothed
	// curve has room to bend without clipping the obstacle. The margin can be
	// reduced to 0 for straight edges since they do not need extra bend room.
	const candidates = [];
	for (const obs of obstacles) {
		candidates.push(
			{ x: obs.left - margin, y: obs.top - margin },
			{ x: obs.right + margin, y: obs.top - margin },
			{ x: obs.left - margin, y: obs.bottom + margin },
			{ x: obs.right + margin, y: obs.bottom + margin }
		);
	}

	// Distance helpers
	const dist = (a, b) => (orthogonal ? Math.abs(a.x - b.x) + Math.abs(a.y - b.y) : Math.hypot(a.x - b.x, a.y - b.y));

	// A* over the visibility graph
	const start = p1;
	const goal = p2;
	const open = [{ point: start, g: 0, f: dist(start, goal), parent: null }];
	const closed = new Map();
	const key = (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;

	while (open.length > 0) {
		open.sort((a, b) => a.f - b.f);
		const current = open.shift();
		const k = key(current.point);
		if (closed.has(k)) continue;
		closed.set(k, current);

		if (current.point === goal || (Math.abs(current.point.x - goal.x) < 1 && Math.abs(current.point.y - goal.y) < 1)) {
			// Reconstruct path, excluding start and goal
			const waypoints = [];
			let node = current;
			while (node.parent) {
				// Don't include the goal point as a waypoint
				if (node.point !== goal) {
					waypoints.unshift(node.point);
				}
				node = node.parent;
			}
			return simplifyWaypoints(waypoints, obstacles);
		}

		// Neighbors: goal and all candidate corners visible from current point
		const neighbors = [goal, ...candidates];
		for (const neighbor of neighbors) {
			if (current.point === neighbor) continue;
			if (!segmentIsClear(current.point, neighbor, obstacles)) continue;
			const g = current.g + dist(current.point, neighbor);
			const h = dist(neighbor, goal);
			open.push({ point: neighbor, g, f: g + h, parent: current });
		}
	}

	// Fallback: route around the closest obstacle corner recursively
	let closest = null;
	let minDist = Infinity;
	for (const obs of obstacles) {
		const center = { x: (obs.left + obs.right) / 2, y: (obs.top + obs.bottom) / 2 };
		const dist = Math.hypot(p1.x - center.x, p1.y - center.y);
		if (dist < minDist) {
			minDist = dist;
			closest = obs;
		}
	}
	if (!closest) return [];
	const corners = [
		{ x: closest.left, y: closest.top },
		{ x: closest.right, y: closest.top },
		{ x: closest.left, y: closest.bottom },
		{ x: closest.right, y: closest.bottom }
	];
	let bestCorner = corners[0];
	let bestScore = Infinity;
	for (const c of corners) {
		const score = Math.hypot(p1.x - c.x, p1.y - c.y) + Math.hypot(c.x - p2.x, c.y - p2.y);
		if (score < bestScore) {
			bestScore = score;
			bestCorner = c;
		}
	}
	const left = routeAroundObstacles(p1, bestCorner, obstacles, depth + 1, orthogonal);
	const right = routeAroundObstacles(bestCorner, p2, obstacles, depth + 1, orthogonal);
	return [...left, bestCorner, ...right];
}

/**
 * Simplify a polyline by removing intermediate waypoints that are visible
 * from the previous point. This removes zig-zags produced by A* and yields
 * longer, straighter corridors that are easier to smooth.
 */
function simplifyWaypoints(waypoints, obstacles) {
	if (waypoints.length < 3) return waypoints;

	const simplified = [waypoints[0]];
	let i = 0;
	while (i < waypoints.length - 1) {
		// Find the farthest point visible from the current point.
		let j = waypoints.length - 1;
		while (j > i && !segmentIsClear(waypoints[i], waypoints[j], obstacles)) {
			j--;
		}
		simplified.push(waypoints[j]);
		i = j;
	}

	return simplified;
}

/**
 * Orthogonal (Manhattan) grid-based A* router.
 *
 * Instead of routing through a diagonal visibility graph (whose waypoints
 * produce obstacle crossings when converted to axis-aligned segments), this
 * builds a grid of horizontal/vertical scan lines from obstacle edges and
 * runs A* over axis-aligned connections only.  The result is a clean
 * right-angle path that never clips through obstacles.
 */
function routeOrthogonalGrid(start, goal, obstacles, margin = 6) {
	if (obstacles.length === 0) return [];

	// Fast path: direct line is clear.
	if (segmentIsClear(start, goal, obstacles)) return [];

	// Fast path: simple L-bend.
	const bend1 = { x: goal.x, y: start.y };
	if (segmentIsClear(start, bend1, obstacles) && segmentIsClear(bend1, goal, obstacles)) {
		return [bend1];
	}
	const bend2 = { x: start.x, y: goal.y };
	if (segmentIsClear(start, bend2, obstacles) && segmentIsClear(bend2, goal, obstacles)) {
		return [bend2];
	}

	// ---- Build scan-line grid ----
	const xSet = new Set();
	const ySet = new Set();
	xSet.add(start.x);
	xSet.add(goal.x);
	ySet.add(start.y);
	ySet.add(goal.y);
	for (const obs of obstacles) {
		xSet.add(obs.left - margin);
		xSet.add(obs.right + margin);
		ySet.add(obs.top - margin);
		ySet.add(obs.bottom + margin);
	}
	const xs = [...xSet].sort((a, b) => a - b);
	const ys = [...ySet].sort((a, b) => a - b);

	// Grid points at every scan-line intersection, skipping those inside obstacles.
	const pts = [];
	const pIdx = new Map();
	const pk = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
	const isBlocked = (x, y) => obstacles.some((o) => x > o.left && x < o.right && y > o.top && y < o.bottom);

	for (const x of xs) {
		for (const y of ys) {
			if (isBlocked(x, y)) continue;
			pIdx.set(pk(x, y), pts.length);
			pts.push({ x, y });
		}
	}

	const si = pIdx.get(pk(start.x, start.y));
	const gi = pIdx.get(pk(goal.x, goal.y));
	if (si === undefined || gi === undefined) return [];

	// ---- Adjacency: neighbouring points on the same scan line ----
	const byX = new Map();
	const byY = new Map();
	for (let i = 0; i < pts.length; i++) {
		const xk = pts[i].x.toFixed(1);
		const yk = pts[i].y.toFixed(1);
		if (!byX.has(xk)) byX.set(xk, []);
		if (!byY.has(yk)) byY.set(yk, []);
		byX.get(xk).push(i);
		byY.get(yk).push(i);
	}

	const adj = Array.from({ length: pts.length }, () => []);
	for (const [, col] of byX) {
		col.sort((a, b) => pts[a].y - pts[b].y);
		for (let j = 0; j < col.length - 1; j++) {
			const a = col[j], b = col[j + 1];
			if (segmentIsClear(pts[a], pts[b], obstacles)) {
				const d = Math.abs(pts[b].y - pts[a].y);
				adj[a].push({ to: b, cost: d });
				adj[b].push({ to: a, cost: d });
			}
		}
	}
	for (const [, row] of byY) {
		row.sort((a, b) => pts[a].x - pts[b].x);
		for (let j = 0; j < row.length - 1; j++) {
			const a = row[j], b = row[j + 1];
			if (segmentIsClear(pts[a], pts[b], obstacles)) {
				const d = Math.abs(pts[b].x - pts[a].x);
				adj[a].push({ to: b, cost: d });
				adj[b].push({ to: a, cost: d });
			}
		}
	}

	// ---- A* with Manhattan heuristic ----
	const h = (i) => Math.abs(pts[i].x - pts[gi].x) + Math.abs(pts[i].y - pts[gi].y);
	const gCost = new Array(pts.length).fill(Infinity);
	const parent = new Int32Array(pts.length).fill(-1);
	gCost[si] = 0;
	const open = [{ i: si, f: h(si) }];
	const closed = new Uint8Array(pts.length);

	while (open.length > 0) {
		// Pop cheapest (linear scan — faster than sort for small grids).
		let best = 0;
		for (let j = 1; j < open.length; j++) {
			if (open[j].f < open[best].f) best = j;
		}
		const cur = open[best];
		open[best] = open[open.length - 1];
		open.pop();

		if (closed[cur.i]) continue;
		closed[cur.i] = 1;

		if (cur.i === gi) {
			// Reconstruct full path.
			const raw = [];
			let n = gi;
			while (n !== -1) {
				raw.unshift(pts[n]);
				n = parent[n];
			}
			// Return only corner waypoints (where direction changes),
			// excluding start and goal.
			const corners = [];
			for (let j = 1; j < raw.length - 1; j++) {
				const p = raw[j - 1], c = raw[j], nx = raw[j + 1];
				const inH = Math.abs(c.x - p.x) > 0.5;
				const outH = Math.abs(nx.x - c.x) > 0.5;
				if (inH !== outH) corners.push(c);
			}
			return corners;
		}

		for (const { to, cost } of adj[cur.i]) {
			if (closed[to]) continue;
			const ng = gCost[cur.i] + cost;
			if (ng < gCost[to]) {
				gCost[to] = ng;
				parent[to] = cur.i;
				open.push({ i: to, f: ng + h(to) });
			}
		}
	}

	return []; // No path found; fall back to simple elbow.
}

/**
 * Build a smooth bezier path through a sequence of points by rounding
 * every interior corner. This keeps the curve inside the polyline corridor,
 * avoiding the loops and overshoot that unconstrained splines can create.
 */
function getSmoothPolyline(points, maxRadius = 32) {
	if (points.length < 2) return '';
	if (points.length === 2) return getStraightPath(points[0], points[1]);

	// Direction and length of each straight segment.
	const segments = [];
	for (let i = 0; i < points.length - 1; i++) {
		const p1 = points[i];
		const p2 = points[i + 1];
		const dx = p2.x - p1.x;
		const dy = p2.y - p1.y;
		const len = Math.hypot(dx, dy);
		segments.push({ dx, dy, len, p1, p2, ux: len === 0 ? 0 : dx / len, uy: len === 0 ? 0 : dy / len });
	}

	let d = `M ${points[0].x} ${points[0].y}`;

	for (let i = 1; i < points.length - 1; i++) {
		const prev = points[i - 1];
		const curr = points[i];
		const next = points[i + 1];

		const inSeg = segments[i - 1];
		const outSeg = segments[i];

		// Clamp corner radius to half of each adjacent segment so the curve
		// never leaves the corridor formed by the three points.
		const r = Math.min(maxRadius, inSeg.len / 2, outSeg.len / 2);

		if (r < 1) {
			// Segments are too short; just draw a straight line through the corner.
			d += ` L ${curr.x} ${curr.y}`;
			continue;
		}

		// Points just before and just after the corner.
		const before = {
			x: curr.x - inSeg.ux * r,
			y: curr.y - inSeg.uy * r
		};
		const after = {
			x: curr.x + outSeg.ux * r,
			y: curr.y + outSeg.uy * r
		};

		// Cubic control points pulled back from the corner for a smoother,
		// continuous bend than a single quadratic curve.
		const cp1 = {
			x: curr.x - inSeg.ux * (r * 0.45),
			y: curr.y - inSeg.uy * (r * 0.45)
		};
		const cp2 = {
			x: curr.x + outSeg.ux * (r * 0.45),
			y: curr.y + outSeg.uy * (r * 0.45)
		};

		d += ` L ${before.x.toFixed(2)} ${before.y.toFixed(2)}`;
		d += ` C ${cp1.x.toFixed(2)} ${cp1.y.toFixed(2)}, ${cp2.x.toFixed(2)} ${cp2.y.toFixed(2)}, ${after.x.toFixed(2)} ${after.y.toFixed(2)}`;
	}

	// Last segment: straight line to the final point.
	const last = points[points.length - 1];
	d += ` L ${last.x} ${last.y}`;

	return d;
}

/**
 * Find the point halfway along a polyline (by total length).
 * Used for placing edge labels accurately on routed paths.
 */
function getPolylineMidpoint(points) {
	if (points.length === 0) return { x: 0, y: 0 };
	if (points.length === 1) return { x: points[0].x, y: points[0].y };

	const lengths = [];
	let total = 0;
	for (let i = 0; i < points.length - 1; i++) {
		const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
		lengths.push(len);
		total += len;
	}

	if (total === 0) return { x: points[0].x, y: points[0].y };

	const target = total / 2;
	let accumulated = 0;
	for (let i = 0; i < lengths.length; i++) {
		const len = lengths[i];
		if (accumulated + len >= target) {
			const t = (target - accumulated) / len;
			const p1 = points[i];
			const p2 = points[i + 1];
			return {
				x: p1.x + (p2.x - p1.x) * t,
				y: p1.y + (p2.y - p1.y) * t
			};
		}
		accumulated += len;
	}

	return { x: points[points.length - 1].x, y: points[points.length - 1].y };
}

/** Point at a normalized distance along a polyline. Pure; used by label offsets. */
function getPointAtPolylineRatio(points, ratio) {
	if (!points?.length) return { x: 0, y: 0 };
	if (points.length === 1) return { ...points[0] };
	const t = clamp(Number(ratio) || 0, 0, 1);
	if (t === 0) return { ...points[0] };
	if (t === 1) return { ...points[points.length - 1] };

	const lengths = [];
	let total = 0;
	for (let i = 0; i < points.length - 1; i++) {
		const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
		lengths.push(len);
		total += len;
	}
	if (total === 0) return { ...points[0] };

	let remaining = total * t;
	for (let i = 0; i < lengths.length; i++) {
		if (remaining <= lengths[i] || i === lengths.length - 1) {
			const localT = lengths[i] === 0 ? 0 : clamp(remaining / lengths[i], 0, 1);
			return {
				x: points[i].x + (points[i + 1].x - points[i].x) * localT,
				y: points[i].y + (points[i + 1].y - points[i].y) * localT
			};
		}
		remaining -= lengths[i];
	}
	return { ...points[points.length - 1] };
}

/** Nearest normalized position of `point` along a polyline (for label dragging). */
function getPolylineRatioAtPoint(points, point) {
	if (!points?.length) return 0.5;
	if (points.length === 1) return 0;

	let total = 0;
	const lengths = [];
	for (let i = 0; i < points.length - 1; i++) {
		const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
		lengths.push(len);
		total += len;
	}
	if (total === 0) return 0;

	let closestDistance = Infinity;
	let closestAlong = 0;
	let accumulated = 0;
	for (let i = 0; i < lengths.length; i++) {
		const a = points[i];
		const b = points[i + 1];
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const squared = dx * dx + dy * dy;
		const t = squared === 0 ? 0 : clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / squared, 0, 1);
		const projected = { x: a.x + dx * t, y: a.y + dy * t };
		const distance = Math.hypot(point.x - projected.x, point.y - projected.y);
		if (distance < closestDistance) {
			closestDistance = distance;
			closestAlong = accumulated + lengths[i] * t;
		}
		accumulated += lengths[i];
	}
	return clamp(closestAlong / total, 0, 1);
}

/** Project a diagram point onto a rendered polyline. Pure and non-mutating. */
function projectPointOnPolyline(points, point) {
	if (!Array.isArray(points) || points.length === 0) {
		return { point: roundWaypointPoint(point), ratio: 0, segmentIndex: 0, distance: 0 };
	}
	if (points.length === 1) {
		return { point: roundWaypointPoint(points[0]), ratio: 0, segmentIndex: 0, distance: 0 };
	}
	let total = 0;
	const lengths = [];
	for (let i = 0; i < points.length - 1; i += 1) {
		const length = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
		lengths.push(length);
		total += length;
	}
	if (total === 0) {
		return { point: roundWaypointPoint(points[0]), ratio: 0, segmentIndex: 0, distance: 0 };
	}
	let best = null;
	let accumulated = 0;
	for (let i = 0; i < lengths.length; i += 1) {
		const a = points[i];
		const b = points[i + 1];
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const squared = dx * dx + dy * dy;
		const t = squared === 0 ? 0 : clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / squared, 0, 1);
		const projected = { x: a.x + dx * t, y: a.y + dy * t };
		const distance = Math.hypot(point.x - projected.x, point.y - projected.y);
		if (!best || distance < best.distance) {
			best = { point: projected, ratio: clamp((accumulated + lengths[i] * t) / total, 0, 1), segmentIndex: i, distance };
		}
		accumulated += lengths[i];
	}
	return { ...best, point: roundWaypointPoint(best.point) };
}

function roundWaypointPoint(point) {
	const round = (value) => Math.sign(value) * Math.round(Math.abs(value) * 10) / 10;
	return { x: round(point.x), y: round(point.y) };
}

/** Same perpendicular spread used by orthogonal rendering, exposed for edits. */
function getEdgeBundleOffset(source, target, bundle = { index: 0, total: 1 }) {
	if (!bundle || bundle.total <= 1) return { x: 0, y: 0 };
	const dx = (target?.x ?? 0) - (source?.x ?? 0);
	const dy = (target?.y ?? 0) - (source?.y ?? 0);
	const length = Math.hypot(dx, dy) || 1;
	const offset = (bundle.index - (bundle.total - 1) / 2) * 14;
	return { x: (-dy / length) * offset, y: (dx / length) * offset };
}

/**
 * Convert a click on the visible route into a stored waypoint insertion.
 * Stored waypoints are absolute diagram coordinates and never include the
 * bundle's visual-only offset.
 */
function getWaypointInsertion(geometry, point, storedWaypoints = [], bundle) {
	const offset = getEdgeBundleOffset(geometry?.source, geometry?.target, bundle);
	const unshifted = { x: point.x - offset.x, y: point.y - offset.y };
	const projected = projectPointOnPolyline(geometry?.points?.length ? geometry.points : geometry?.routePoints, unshifted);
	const count = Array.isArray(storedWaypoints) ? storedWaypoints.length : 0;
	const index = clamp(projected.segmentIndex, 0, Math.max(0, count));
	return { index, point: roundWaypointPoint(projected.point) };
}

/** Add handles sit on the actual drawn route, not on raw endpoint midpoints. */
function getWaypointAddPoints(geometry, storedWaypoints = [], bundle, minDistance = 0) {
	const route = Array.isArray(geometry?.routePoints) && geometry.routePoints.length > 1
		? geometry.routePoints
		: (Array.isArray(geometry?.points) ? geometry.points : []);
	if (route.length < 2) return [];
	const offset = getEdgeBundleOffset(geometry?.source, geometry?.target, bundle);
	const waypoints = Array.isArray(storedWaypoints) ? storedWaypoints : [];
	const tooClose = (candidate, existing) => existing.some((point) =>
		Math.hypot(candidate.x - point.x, candidate.y - point.y) < minDistance);
	const accepted = [];
	route.slice(0, -1).forEach((point, index) => {
		const middle = { x: (point.x + nextPoint(route, index).x) / 2, y: (point.y + nextPoint(route, index).y) / 2 };
		const projected = projectPointOnPolyline(geometry?.points?.length ? geometry.points : route, {
			x: middle.x + offset.x,
			y: middle.y + offset.y
		});
		const insertion = {
			index: clamp(index, 0, waypoints.length),
			point: roundWaypointPoint({ x: projected.point.x - offset.x, y: projected.point.y - offset.y })
		};
		// Short segments otherwise place an add handle on top of a drag handle,
		// so a drag would silently become an insertion.
		if (tooClose(insertion.point, waypoints)) return;
		accepted.push(insertion);
	});
	return accepted;
}

function nextPoint(points, index) {
	return points[Math.min(index + 1, points.length - 1)];
}

/** Reset a route by removing only the user waypoint field. */
function resetEdgeRoute(edge) {
	if (!edge || !Object.prototype.hasOwnProperty.call(edge, 'waypoints')) return { ...(edge ?? {}) };
	const next = { ...edge };
	delete next.waypoints;
	return next;
}

/**
 * Build an orthogonal (Manhattan) path through a sequence of points.
 * Each segment is either horizontal or vertical, with small rounded
 * corners where the direction changes.
 *
 * The path is built by:
 * 1. Converting diagonal segments into axis-aligned elbows segments.
 * 2. Choosing the elbow direction to continue the previous segment,
 *    which avoids unnecessary direction changes (zig-zags).
 * 3. Simplifying collinear intermediate points.
 */
function buildOrthogonalPath(points, radius = 8, fullRadius = false) {
	if (points.length < 2) return '';

	// Step 1: convert the polyline into an axis-aligned polyline.
	// For each diagonal segment, insert an elbow point. The elbow direction
	// is chosen to continue the previous segment's direction, minimizing bends.
	const ortho = [points[0]];
	for (let i = 1; i < points.length; i++) {
		const prev = ortho[ortho.length - 1];
		const curr = points[i];
		const dx = curr.x - prev.x;
		const dy = curr.y - prev.y;

		if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;

		const isDiagonal = Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5;

		if (!isDiagonal) {
			ortho.push(curr);
			continue;
		}

		// Choose elbow direction to continue the previous segment if possible.
		let horizontalFirst;
		if (ortho.length >= 2) {
			const p0 = ortho[ortho.length - 2];
			const prevDx = prev.x - p0.x;
			const prevDy = prev.y - p0.y;
			const wasHorizontal = Math.abs(prevDx) >= Math.abs(prevDy);
			horizontalFirst = wasHorizontal;
		} else {
			// First segment: prefer the axis with the larger delta.
			horizontalFirst = Math.abs(dx) >= Math.abs(dy);
		}

		if (horizontalFirst) {
			ortho.push({ x: curr.x, y: prev.y });
		} else {
			ortho.push({ x: prev.x, y: curr.y });
		}
		ortho.push(curr);
	}

	// Step 2: simplify collinear intermediate points.
	const simplified = [ortho[0]];
	for (let i = 1; i < ortho.length - 1; i++) {
		const a = simplified[simplified.length - 1];
		const b = ortho[i];
		const c = ortho[i + 1];
		const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
		if (Math.abs(cross) < 0.5) {
			// Points are collinear; skip the middle one.
			continue;
		}
		simplified.push(b);
	}
	if (ortho.length > 1) {
		simplified.push(ortho[ortho.length - 1]);
	}

	// Step 3: build the SVG path with rounded corners.
	if (simplified.length < 2) return '';

	let d = `M ${simplified[0].x} ${simplified[0].y}`;
	for (let i = 1; i < simplified.length; i++) {
		const prev = simplified[i - 1];
		const curr = simplified[i];
		const next = simplified[i + 1];

		if (!next) {
			// Last segment: draw straight to the final point.
			d += ` L ${curr.x} ${curr.y}`;
			continue;
		}

		const inDx = curr.x - prev.x;
		const inDy = curr.y - prev.y;
		const outDx = next.x - curr.x;
		const outDy = next.y - curr.y;

		const inHorizontal = Math.abs(inDx) > Math.abs(inDy);
		const outHorizontal = Math.abs(outDx) > Math.abs(outDy);

		if (inHorizontal === outHorizontal) {
			// No turn at this point.
			d += ` L ${curr.x} ${curr.y}`;
			continue;
		}

		if (radius <= 0) {
			// Sharp orthogonal corner.
			d += ` L ${curr.x} ${curr.y}`;
			continue;
		}

		// Rounded corner. The legacy clamp considered both deltas of each
		// axis-aligned segment, which collapsed every turn to ~1px. W7's
		// orthogonal-rounded style uses the real length of the two segments
		// that meet at the corner; other styles keep their historical path.
		let r;
		if (fullRadius) {
			r = Math.min(
				radius,
				Math.max(Math.abs(inDx), Math.abs(inDy)) / 2,
				Math.max(Math.abs(outDx), Math.abs(outDy)) / 2
			);
			if (r < 0.5) {
				d += ` L ${curr.x} ${curr.y}`;
				continue;
			}
		} else {
			r = Math.min(
				radius,
				Math.max(1, Math.abs(inDx) / 2),
				Math.max(1, Math.abs(inDy) / 2),
				Math.max(1, Math.abs(outDx) / 2),
				Math.max(1, Math.abs(outDy) / 2)
			);
		}

		// Determine turn direction.
		const inRight = inDx > 0;
		const inDown = inDy > 0;
		const outRight = outDx > 0;
		const outDown = outDy > 0;

		if (inHorizontal && !outHorizontal) {
			// Horizontal in, vertical out.
			const beforeX = curr.x + (inRight ? -r : r);
			const afterY = curr.y + (outDown ? r : -r);
			d += ` L ${beforeX} ${curr.y}`;
			d += ` Q ${curr.x} ${curr.y} ${curr.x} ${afterY}`;
		} else if (!inHorizontal && outHorizontal) {
			// Vertical in, horizontal out.
			const beforeY = curr.y + (inDown ? -r : r);
			const afterX = curr.x + (outRight ? r : -r);
			d += ` L ${curr.x} ${beforeY}`;
			d += ` Q ${curr.x} ${curr.y} ${afterX} ${curr.y}`;
		}
	}

	return d;
}

/**
 * Orthogonal (step) path that exits/enters from the correct sides.
 * Avoids crossing through node boxes when source/target are offset.
 * If waypoints are provided, routes through them orthogonally.
 */
function getOrthogonalPath(source, target, sourcePosition = 'bottom', targetPosition = 'top', waypoints = [], bundle = { index: 0, total: 1 }, radius = 8, fullRadius = false) {
	const offset = 24;
	const startExit = getControlPoint(source, sourcePosition, offset);
	const endEntry = getControlPoint(target, targetPosition, offset);

	// Spread parallel step edges by offsetting the intermediate waypoints
	// perpendicular to the overall source→target direction.
	let perpOffset = null;
	if (bundle.total > 1) {
		const dx = target.x - source.x;
		const dy = target.y - source.y;
		const len = Math.hypot(dx, dy) || 1;
		const px = -dy / len;
		const py = dx / len;
		const spacing = 14;
		perpOffset = { x: px * ((bundle.index - (bundle.total - 1) / 2) * spacing), y: py * ((bundle.index - (bundle.total - 1) / 2) * spacing) };
	}

	if (waypoints.length > 0) {
		const shiftedWaypoints = perpOffset ? waypoints.map((p) => ({ x: p.x + perpOffset.x, y: p.y + perpOffset.y })) : waypoints;
		return buildOrthogonalPath([source, startExit, ...shiftedWaypoints, endEntry, target], radius, fullRadius);
	}

	const horizontalExit = sourcePosition === 'left' || sourcePosition === 'right';
	const horizontalEntry = targetPosition === 'left' || targetPosition === 'right';

	// Build intermediate elbow points based on exit/entry orientation,
	// then route through buildOrthogonalPath for proper rounded corners.
	let elbowPoints;
	if (horizontalExit && horizontalEntry) {
		const midX = (startExit.x + endEntry.x) / 2;
		let mx = perpOffset ? midX + perpOffset.x : midX;
		elbowPoints = [source, startExit, { x: mx, y: startExit.y }, { x: mx, y: endEntry.y }, endEntry, target];
	} else if (!horizontalExit && !horizontalEntry) {
		const midY = (startExit.y + endEntry.y) / 2;
		let my = perpOffset ? midY + perpOffset.y : midY;
		elbowPoints = [source, startExit, { x: startExit.x, y: my }, { x: endEntry.x, y: my }, endEntry, target];
	} else if (horizontalExit && !horizontalEntry) {
		elbowPoints = [source, startExit, { x: endEntry.x, y: startExit.y }, endEntry, target];
	} else {
		// vertical exit → horizontal entry
		elbowPoints = [source, startExit, { x: startExit.x, y: endEntry.y }, endEntry, target];
	}

	return buildOrthogonalPath(elbowPoints, radius, fullRadius);
}

/**
 * Midpoint along a cubic bezier (t=0.5) for label placement.
 */
function getBezierMidpoint(source, target, sourcePosition, targetPosition, bundle = { index: 0, total: 1 }, curvatureFactor = null) {
	const { cp1, cp2 } = getBezierControlPoints(source, target, sourcePosition, targetPosition, bundle, curvatureFactor);
	return getCubicPoint(source, cp1, cp2, target, 0.5);
}

function getStraightMidpoint(source, target) {
	return { x: (source.x + target.x) / 2, y: (source.y + target.y) / 2 };
}

/**
 * Compute full edge geometry: anchors, path d, and label mid-point.
 */
/**
 * Compute bundle index/total for parallel edges between the same source/target pair.
 * Used to spread overlapping edges apart.
 */
function getEdgeBundleIndex(edges, edge) {
	const same = edges.filter((e) => e.source === edge.source && e.target === edge.target);
	const index = same.findIndex((e) => e.id === edge.id);
	return { index: index === -1 ? 0 : index, total: same.length };
}

/**
 * F7: build every edge's bundle index in one pass (O(E) instead of O(E²)).
 * The legacy single-edge helper above is deliberately untouched so existing
 * callers and tests keep their exact fallback behaviour.
 */
export function getEdgeBundleIndexes(edges = []) {
	const totals = new Map();
	for (const edge of edges) {
		const key = `${edge.source}\u0000${edge.target}`;
		totals.set(key, (totals.get(key) ?? 0) + 1);
	}
	const seen = new Map();
	const result = new Map();
	for (const edge of edges) {
		const key = `${edge.source}\u0000${edge.target}`;
		const index = seen.get(key) ?? 0;
		seen.set(key, index + 1);
		result.set(edge.id, { index, total: totals.get(key) });
	}
	return result;
}

/** Perimeter functions (draw.io mxPerimeter style).
 *  Given a node and a direction we want to aim toward, return the point on the
 *  node's ACTUAL visual outline (not just the bounding box) where an edge should
 *  attach. This keeps curved edges from piercing ellipses/diamonds/triangles.
 */
function getShapePerimeterPointLocal(node, aim, pad = 0) {
	const { width, height } = getNodeSize(node);
	const center = getNodeCenter(node);
	const hw = width / 2 + pad;
	const hh = height / 2 + pad;
	const dx = aim.x - center.x;
	const dy = aim.y - center.y;

	// Fallback: bounding-box border (rectangles).
	const rectPoint = getBorderPointLocal(node, aim, pad);
	const canonicalType = PERIMETER_CANONICAL[getShapePerimeterFamily(node.type)] ?? node.type;

	switch (canonicalType) {
		case 'ellipse':
		case 'circle':
		case 'start-event':
		case 'end-event':
		case 'intermediate-event':
		case 'attribute':
		case 'interface':
		case 'usecase':
		case 'connector': {
			// Ray–ellipse intersection: x²/a² + y²/b² = 1
			if (dx === 0 && dy === 0) return { x: center.x, y: center.y - hh };
			const a = hw;
			const b = hh;
			// Direction unit vector
			const len = Math.hypot(dx, dy);
			const ux = dx / len;
			const uy = dy / len;
			// Solve (t*ux)²/a² + (t*uy)²/b² = 1  →  t = 1/sqrt((ux/a)²+(uy/b)²)
			const t = 1 / Math.sqrt((ux * ux) / (a * a) + (uy * uy) / (b * b));
			return { x: center.x + ux * t, y: center.y + uy * t };
		}
		case 'diamond':
		case 'decision':
		case 'relationship':
		case 'gateway': {
			// Diamond edges: top(cx,0) right(w,cy) bottom(cx,h) left(0,cy)
			// Intersect ray center→aim with the 4 diamond sides.
			const pts = [
				{ x: center.x, y: center.y - hh },
				{ x: center.x + hw, y: center.y },
				{ x: center.x, y: center.y + hh },
				{ x: center.x - hw, y: center.y }
			];
			const hit = rayPolygonIntersection(center, aim, pts);
			return hit || rectPoint;
		}
		case 'triangle': {
			const pts = [
				{ x: center.x, y: center.y - hh },
				{ x: center.x + hw, y: center.y + hh },
				{ x: center.x - hw, y: center.y + hh }
			];
			const hit = rayPolygonIntersection(center, aim, pts);
			return hit || rectPoint;
		}
		case 'hexagon':
		case 'preparation': {
			const pts = [
				{ x: center.x - hw * 0.5, y: center.y - hh },
				{ x: center.x + hw * 0.5, y: center.y - hh },
				{ x: center.x + hw, y: center.y },
				{ x: center.x + hw * 0.5, y: center.y + hh },
				{ x: center.x - hw * 0.5, y: center.y + hh },
				{ x: center.x - hw, y: center.y }
			];
			const hit = rayPolygonIntersection(center, aim, pts);
			return hit || rectPoint;
		}
		case 'octagon': {
			const ox = Math.min(width, height) * 0.3 + pad;
			const pts = [
				{ x: center.x - hw + ox, y: center.y - hh },
				{ x: center.x + hw - ox, y: center.y - hh },
				{ x: center.x + hw, y: center.y - hh + ox },
				{ x: center.x + hw, y: center.y + hh - ox },
				{ x: center.x + hw - ox, y: center.y + hh },
				{ x: center.x - hw + ox, y: center.y + hh },
				{ x: center.x - hw, y: center.y + hh - ox },
				{ x: center.x - hw, y: center.y - hh + ox }
			];
			const hit = rayPolygonIntersection(center, aim, pts);
			return hit || rectPoint;
		}
		case 'parallelogram':
		case 'input-output': {
			const p = width * 0.2;
			const pts = [
				{ x: center.x - hw + p, y: center.y - hh },
				{ x: center.x + hw, y: center.y - hh },
				{ x: center.x + hw - p, y: center.y + hh },
				{ x: center.x - hw, y: center.y + hh }
			];
			const hit = rayPolygonIntersection(center, aim, pts);
			return hit || rectPoint;
		}
		case 'trapezoid':
		case 'manual-operation': {
			const t = width * 0.2;
			const pts = [
				{ x: center.x - hw + t, y: center.y - hh },
				{ x: center.x + hw - t, y: center.y - hh },
				{ x: center.x + hw, y: center.y + hh },
				{ x: center.x - hw, y: center.y + hh }
			];
			const hit = rayPolygonIntersection(center, aim, pts);
			return hit || rectPoint;
		}
		default:
			return rectPoint;
	}
}

function getShapePerimeterPoint(node, aim, pad = 0) {
	if (!hasVisualTransform(node)) return getShapePerimeterPointLocal(node, aim, pad);
	return fromShapeFrame(node, getShapePerimeterPointLocal(node, toShapeFrame(node, aim), pad));
}

/** Intersect the ray from `origin` toward `aim` with a convex polygon.
 *  Returns the first intersection point, or null if none.
 */
function rayPolygonIntersection(origin, aim, polygon) {
	const dx = aim.x - origin.x;
	const dy = aim.y - origin.y;
	let best = null;
	let bestT = Infinity;
	for (let i = 0; i < polygon.length; i++) {
		const a = polygon[i];
		const b = polygon[(i + 1) % polygon.length];
		// Solve origin + t*(dx,dy) = a + s*(b-a), 0<=s<=1, t>=0
		const ex = b.x - a.x;
		const ey = b.y - a.y;
		const denom = dx * ey - dy * ex;
		if (Math.abs(denom) < 1e-9) continue;
		const t = ((a.x - origin.x) * ey - (a.y - origin.y) * ex) / denom;
		const s = ((a.x - origin.x) * dy - (a.y - origin.y) * dx) / denom;
		if (t >= 0 && s >= 0 && s <= 1 && t < bestT) {
			bestT = t;
			best = { x: origin.x + dx * t, y: origin.y + dy * t };
		}
	}
	return best;
}

/** Compute stable edge anchors (draw.io connection-constraint style).
 *  - If an explicit handle is set, pin the anchor to that side's fixed point.
 *  - Otherwise auto-pick the best side but keep it STABLE per render by aiming at
 *    the OTHER endpoint's current anchor (not recomputed from center each time).
 */
function getStableEdgeAnchors(sourceNode, targetNode, edge, bundle) {
	const sourceCenter = getNodeCenter(sourceNode);
	const targetCenter = getNodeCenter(targetNode);

	const sourceHandle = edge.sourceHandle || getBestHandle(sourceNode, targetCenter);
	const targetHandle = edge.targetHandle || getBestHandle(targetNode, sourceCenter);

	// Bundle offset for spreading parallel edges apart.
	const dx = targetCenter.x - sourceCenter.x;
	const dy = targetCenter.y - sourceCenter.y;
	const len = Math.hypot(dx, dy) || 1;
	const px = -dy / len;
	const py = dx / len;
	const spacing = 20;
	const offset = (bundle.index - (bundle.total - 1) / 2) * spacing;

	// Aim points: for explicit handles the aim is irrelevant (pinned); for
	// auto handles, aim across at the other node's center shifted by bundle offset
	// so parallel edges leave from different points along the side.
	const sourceAim = { x: targetCenter.x + px * offset, y: targetCenter.y + py * offset };
	const targetAim = { x: sourceCenter.x + px * offset, y: sourceCenter.y + py * offset };

	let source;
	let target;
	// Perimeter lives in node.data; a missing value keeps legacy geometry exact.
	const sourcePad = getNodePerimeterPad(sourceNode);
	const targetPad = getNodePerimeterPad(targetNode);

	if (edge.sourceHandle) {
		// Pinned: keep the chosen side, but honour that node's perimeter inset.
		source = getHandlePoint(sourceNode, sourceHandle, sourcePad);
	} else if (STROKE_FIGURE_TYPES.has(sourceNode.type)) {
		source = getShapeConnectionPoint(sourceNode, sourceAim, sourcePad);
	} else {
		source = getShapePerimeterPoint(sourceNode, sourceAim, sourcePad);
	}

	if (edge.targetHandle) {
		target = getHandlePoint(targetNode, targetHandle, targetPad);
	} else if (STROKE_FIGURE_TYPES.has(targetNode.type)) {
		target = getShapeConnectionPoint(targetNode, targetAim, targetPad);
	} else {
		target = getShapePerimeterPoint(targetNode, targetAim, targetPad);
	}

	// Spread parallel edges along the boundary when both ends use explicit handles.
	if (bundle.total > 1) {
		const sourceSize = getNodeSize(sourceNode);
		const targetSize = getNodeSize(targetNode);
		if (edge.sourceHandle) {
			if (sourceHandle === 'top' || sourceHandle === 'bottom') {
				source.x = clamp(source.x + offset, sourceNode.position.x - sourcePad, sourceNode.position.x + sourceSize.width + sourcePad);
			} else {
				source.y = clamp(source.y + offset, sourceNode.position.y - sourcePad, sourceNode.position.y + sourceSize.height + sourcePad);
			}
		}
		if (edge.targetHandle) {
			if (targetHandle === 'top' || targetHandle === 'bottom') {
				target.x = clamp(target.x + offset, targetNode.position.x - targetPad, targetNode.position.x + targetSize.width + targetPad);
			} else {
				target.y = clamp(target.y + offset, targetNode.position.y - targetPad, targetNode.position.y + targetSize.height + targetPad);
			}
		}
	}

	return { source, target, sourceHandle, targetHandle };
}

function getEdgeGeometry(sourceNode, targetNode, edge = {}, bundle = { index: 0, total: 1 }, allNodes = [], options = {}) {
	const sourceCenter = getNodeCenter(sourceNode);
	const targetCenter = getNodeCenter(targetNode);
	const type = normalizeEdgeType(edge.type || 'default');
	const curvatureFactor = getCurvatureFactor(edge);
	const userWaypoints = Array.isArray(edge.waypoints)
		? edge.waypoints.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))
		: [];

	// Self-loop: leave from the stored source handle, re-enter at the stored
	// target handle. With no stored handles this keeps the legacy right/bottom
	// arc exactly, including its label anchor.
	if (sourceNode.id === targetNode.id) {
		const { width, height } = getNodeSize(sourceNode);
		const sourceHandle = edge.sourceHandle || 'right';
		const targetHandle = edge.targetHandle || 'bottom';
		const loopPad = getNodePerimeterPad(sourceNode);
		const baseSource = getHandlePoint(sourceNode, sourceHandle, loopPad);
		const baseTarget = getHandlePoint(sourceNode, targetHandle, loopPad);
		let source = baseSource;
		let target = baseTarget;

		const strokeWidth = edge.style?.strokeWidth || 2;
		const markerPad = 5 * strokeWidth + 3;
		if (hasEdgeMarker(edge.markerStart)) {
			source = {
				x: source.x + ((source.x - sourceCenter.x) / (Math.hypot(source.x - sourceCenter.x, source.y - sourceCenter.y) || 1)) * markerPad,
				y: source.y + ((source.y - sourceCenter.y) / (Math.hypot(source.x - sourceCenter.x, source.y - sourceCenter.y) || 1)) * markerPad
			};
		}
		if (hasEdgeMarker(edge.markerEnd)) {
			target = {
				x: target.x + ((target.x - sourceCenter.x) / (Math.hypot(target.x - sourceCenter.x, target.y - sourceCenter.y) || 1)) * markerPad,
				y: target.y + ((target.y - sourceCenter.y) / (Math.hypot(target.x - sourceCenter.x, target.y - sourceCenter.y) || 1)) * markerPad
			};
		}

		const baseLoopSize = Math.max(40, Math.min(width, height) * 0.8);
		const loopSize = curvatureFactor === null ? baseLoopSize : clamp(baseLoopSize * curvatureFactor, 12, baseLoopSize * 2);
		const c1 = getControlPoint(source, sourceHandle, loopSize);
		const c2 = getControlPoint(target, targetHandle, loopSize);
		const path = `M ${source.x} ${source.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${target.x} ${target.y}`;
		const points = getBezierPoints(source, target, sourceHandle, targetHandle, { index: 0, total: 1 }, curvatureFactor);
		let midPoint;
		if (!edge.sourceHandle && !edge.targetHandle && edge.curvature == null) {
			midPoint = { x: baseSource.x + baseLoopSize * 0.6, y: baseTarget.y + baseLoopSize * 0.6 };
		} else {
			midPoint = getCubicPoint(source, c1, c2, target, 0.5);
		}
		const labelPoint = edge.labelOffset != null ? getPointAtPolylineRatio(points, edge.labelOffset) : midPoint;
		return {
			source,
			target,
			sourceHandle,
			targetHandle,
			path,
			midPoint,
			labelPoint,
			points,
			routePoints: [source, target],
			type
		};
	}

	const { source: srcInit, target: tgtInit, sourceHandle, targetHandle } = getStableEdgeAnchors(sourceNode, targetNode, edge, bundle);
	let source = srcInit;
	let target = tgtInit;

	// Keep markers fully outside the node boxes. The renderer defaults to an
	// arrow, but geometry only pads an explicitly stored marker so legacy data
	// without marker properties stays pixel-identical.
	const strokeWidth = edge.style?.strokeWidth || 2;
	const markerPad = 5 * strokeWidth + 3;

	if (hasEdgeMarker(edge.markerStart)) {
		const dx = source.x - sourceCenter.x;
		const dy = source.y - sourceCenter.y;
		const len = Math.hypot(dx, dy) || 1;
		source = { x: source.x + (dx / len) * markerPad, y: source.y + (dy / len) * markerPad };
	}
	// Renderer defaults to an arrow, so an absent markerEnd still needs padding.
	// Only an explicit "none" removes it.
	if (edge.markerEnd == null || hasEdgeMarker(edge.markerEnd)) {
		const dx = target.x - targetCenter.x;
		const dy = target.y - targetCenter.y;
		const len = Math.hypot(dx, dy) || 1;
		target = { x: target.x + (dx / len) * markerPad, y: target.y + (dy / len) * markerPad };
	}

	// Straighten a near-aligned vertical/horizontal connector. The orthogonal
	// router turns a bottom↔top connection into two vertical runs joined by a
	// horizontal jog at the midpoint, so even a few pixels of drift between the
	// two anchors shows up as a notch ("garis terpotong") halfway down the line.
	// Snapping both anchors onto a shared axis renders one clean segment.
	// When the caller passes chain axes, prefer the shared value so every edge in
	// one vertical chain uses the exact same X (not a per-edge midpoint).
	const axes = options.axes ?? null;
	const sourceAxisX = axes?.x?.get(sourceNode.id);
	const targetAxisX = axes?.x?.get(targetNode.id);
	const sharedAxisX = sourceAxisX != null && sourceAxisX === targetAxisX ? sourceAxisX : null;
	const sourceAxisY = axes?.y?.get(sourceNode.id);
	const targetAxisY = axes?.y?.get(targetNode.id);
	const sharedAxisY = sourceAxisY != null && sourceAxisY === targetAxisY ? sourceAxisY : null;
	// Inside a chain the anchors may sit a bit further apart than the base
	// tolerance (shapes of different widths), but they still belong to one axis,
	// so widen the gate whenever a shared chain axis exists.
	const chainTolerance = getConnectorAlignmentTolerance(sourceNode, targetNode);
	const alignmentTolerance = sharedAxisX != null || sharedAxisY != null ? chainTolerance : ALIGN_TOLERANCE;
	[source, target] = straightenConnectorAnchors(source, target, sourceHandle, targetHandle, alignmentTolerance, sharedAxisX, sharedAxisY);

	const targetPadded = target;
	const radius = getEdgeCornerRadius(edge, type, 8);
	const fullRadius = type === 'orthogonal-rounded';
	const angularType = type === 'step' || type === 'orthogonal' || fullRadius || type === 'entity-relation';
	// `straight` is frozen for legacy documents (old tests assert a direct
	// line). `straight-avoid` is the additive F3 style: straight segments, but
	// an automatic detour is allowed when a third node blocks the route.
	const avoidingStraight = type === 'straight-avoid';

	// User waypoints always win. Automatic A* results are computed on the fly
	// and never written back to the edge data.
	let autoWaypoints = [];
	if (userWaypoints.length === 0 && type !== 'straight' && allNodes.length > 0) {
		const padding = 28;
		const obstacles = allNodes
			.filter((n) => n.id !== sourceNode.id && n.id !== targetNode.id)
			.map((n) => {
				const size = getNodeSize(n);
				return {
					left: n.position.x - padding,
					top: n.position.y - padding,
					right: n.position.x + size.width + padding,
					bottom: n.position.y + size.height + padding
				};
			});

		if (obstacles.length > 0) {
			let routeStart = getControlPoint(source, sourceHandle, 24);
			let routeGoal = getControlPoint(targetPadded, targetHandle, 24);
			if (bundle.total > 1) {
				const spacing = 14;
				const offset = (bundle.index - (bundle.total - 1) / 2) * spacing;
				const dx = targetPadded.x - source.x;
				const dy = targetPadded.y - source.y;
				const len = Math.hypot(dx, dy) || 1;
				const px = -dy / len;
				const py = dx / len;
				routeStart = { x: routeStart.x + px * offset, y: routeStart.y + py * offset };
				routeGoal = { x: routeGoal.x + px * offset, y: routeGoal.y + py * offset };
			}
			autoWaypoints = getCachedRoute(routeStart, routeGoal, obstacles, true, 32);
		}
	}

	const currentWaypoints = userWaypoints.length > 0 ? userWaypoints : autoWaypoints;
	const routePoints = [source, ...userWaypoints, targetPadded];
	let path;
	let midPoint;
	let points;

	if (currentWaypoints.length > 0) {
		points = [source, ...currentWaypoints, targetPadded];
		if (type === 'straight' || avoidingStraight) {
			path = getStraightPolyline(points);
		} else if (angularType) {
			const waypointRadius = type === 'step' ? getEdgeCornerRadius(edge, type, 8) : radius;
			path = getOrthogonalPath(source, targetPadded, sourceHandle, targetHandle, currentWaypoints, bundle, waypointRadius, fullRadius);
		} else {
			const smoothRadius = edge.cornerRadius != null ? getEdgeCornerRadius(edge, type, 32) : 32;
			path = getSmoothPolyline(points, smoothRadius);
		}
		midPoint = getPolylineMidpoint(points);
	} else if (angularType) {
		const offset = 24;
		const startExit = getControlPoint(source, sourceHandle, offset);
		const endEntry = getControlPoint(targetPadded, targetHandle, offset);
		const horizontalExit = sourceHandle === 'left' || sourceHandle === 'right';
		const horizontalEntry = targetHandle === 'left' || targetHandle === 'right';
		let elbowPts;
		if (horizontalExit && horizontalEntry) {
			const mx = (startExit.x + endEntry.x) / 2;
			elbowPts = [source, startExit, { x: mx, y: startExit.y }, { x: mx, y: endEntry.y }, endEntry, targetPadded];
		} else if (!horizontalExit && !horizontalEntry) {
			const my = (startExit.y + endEntry.y) / 2;
			elbowPts = [source, startExit, { x: startExit.x, y: my }, { x: endEntry.x, y: my }, endEntry, targetPadded];
		} else if (horizontalExit && !horizontalEntry) {
			elbowPts = [source, startExit, { x: endEntry.x, y: startExit.y }, endEntry, targetPadded];
		} else {
			elbowPts = [source, startExit, { x: startExit.x, y: endEntry.y }, endEntry, targetPadded];
		}
		path = getOrthogonalPath(source, targetPadded, sourceHandle, targetHandle, [], bundle, radius, fullRadius);
		points = elbowPts;
		midPoint = getPolylineMidpoint(elbowPts);
	} else if (type === 'straight' || avoidingStraight) {
		path = avoidingStraight && autoWaypoints.length > 0
			? getStraightPolyline([source, ...autoWaypoints, targetPadded])
			: getStraightPath(source, targetPadded, bundle);
		points = avoidingStraight && autoWaypoints.length > 0
			? [source, ...autoWaypoints, targetPadded]
			: [source, targetPadded];
		midPoint = getPolylineMidpoint(points);
	} else {
		path = getSmoothPath(source, targetPadded, sourceHandle, targetHandle, bundle, curvatureFactor);
		midPoint = getBezierMidpoint(source, targetPadded, sourceHandle, targetHandle, bundle, curvatureFactor);
		points = getBezierPoints(source, targetPadded, sourceHandle, targetHandle, bundle, curvatureFactor);
	}

	const labelPoint = edge.labelOffset != null ? getPointAtPolylineRatio(points, edge.labelOffset) : midPoint;
	return { source, target: targetPadded, sourceHandle, targetHandle, path, midPoint, labelPoint, points, routePoints, type };
}

/**
 * SVG path for the dashed connection preview shown while the user drags a new
 * edge. It applies the same anchor straightening (and optional chain axis) as
 * `getEdgeGeometry`, so the preview does not jump when the edge is committed.
 */
function getEdgePreviewPath(start, end, sourceHandle, targetHandle, options = {}) {
	const { type = 'default', radius = 0, fullRadius = false, axisX = null, axisY = null, tolerance = ALIGN_TOLERANCE } = options;
	const [from, to] = straightenConnectorAnchors(start, end, sourceHandle, targetHandle, tolerance, axisX, axisY);
	const normalized = normalizeEdgeType(type);
	if (normalized === 'default' || normalized === 'bezier') return getSmoothPath(from, to, sourceHandle, targetHandle);
	if (normalized === 'straight' || normalized === 'straight-avoid') return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
	return getOrthogonalPath(from, to, sourceHandle, targetHandle, [], { index: 0, total: 1 }, radius, fullRadius);
}

export {
	clamp,
	getBestHandle,
	getBezierMidpoint,
	getBorderPoint,
	getEdgeAnchor,
	getEdgeBundleIndex,
	getEdgeBundleOffset,
	getEdgeCornerRadius as getEffectiveEdgeCornerRadius,
	getEdgeGeometry,
	getEdgePreviewPath,
	getCustomHandles,
	getHandlePoint,
	getNearestHandle,
	getNodeCenter,
	getNodePerimeterPad,
	getNodeSize,
	getAlignedAxes,
	getConnectorAlignmentTolerance,
	getOrthogonalPath,
	getPointAtPolylineRatio,
	getPolylineRatioAtPoint,
	getWaypointAddPoints,
	getWaypointInsertion,
	projectPointOnPolyline,
	roundWaypointPoint,
	getShapeConnectionPoint,
	getShapePerimeterPoint,
	straightenConnectorAnchors,
	getSmoothPath,
	getSmoothPolyline,
	getStraightMidpoint,
	getStraightPath,
	oppositeHandle,
	resetEdgeRoute,
	screenToSVG,
	svgToScreen
};
