import { hasJumpLine } from './edgeVisuals.js';

const EPSILON = 1e-6;

function cross(a, b) {
	return a.x * b.y - a.y * b.x;
}

function distance(a, b) {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Interior crossing only: shared endpoints and near-touches are ignored. */
function segmentIntersection(a, b, c, d) {
	const r = { x: b.x - a.x, y: b.y - a.y };
	const s = { x: d.x - c.x, y: d.y - c.y };
	const denominator = cross(r, s);
	if (Math.abs(denominator) < EPSILON) return null;
	const qp = { x: c.x - a.x, y: c.y - a.y };
	const t = cross(qp, s) / denominator;
	const u = cross(qp, r) / denominator;
	if (t <= 0.08 || t >= 0.92 || u <= 0.08 || u >= 0.92) return null;
	return { x: a.x + t * r.x, y: a.y + t * r.y, segment: r, t, u };
}

function jumpPath(point, segment, radius) {
	const length = Math.hypot(segment.x, segment.y) || 1;
	const direction = { x: segment.x / length, y: segment.y / length };
	const normal = { x: -direction.y, y: direction.x };
	const start = { x: point.x - direction.x * radius, y: point.y - direction.y * radius };
	const end = { x: point.x + direction.x * radius, y: point.y + direction.y * radius };
	const crest = { x: point.x + normal.x * radius * 1.8, y: point.y + normal.y * radius * 1.8 };
	const round = (value) => Math.round(value * 10) / 10;
	return `M ${round(start.x)} ${round(start.y)} Q ${round(crest.x)} ${round(crest.y)} ${round(end.x)} ${round(end.y)}`;
}

/**
 * Jump marks are visual-only geometry derived from the rendered polylines.
 * They are never written back into the document. When both crossing edges opt
 * in, only the lower id draws the bridge so the mark is not doubled.
 */
export function getEdgeJumpMarks(prepared) {
	const result = new Map();
	for (const item of prepared) {
		if (!hasJumpLine(item.edge)) continue;
		const marks = [];
		for (const other of prepared) {
			if (other.edge.id === item.edge.id) continue;
			if (hasJumpLine(other.edge) && String(other.edge.id) < String(item.edge.id)) continue;
			const ourPoints = item.geometry?.points ?? [];
			const otherPoints = other.geometry?.points ?? [];
			for (let i = 0; i < ourPoints.length - 1; i += 1) {
				for (let j = 0; j < otherPoints.length - 1; j += 1) {
					const crossing = segmentIntersection(ourPoints[i], ourPoints[i + 1], otherPoints[j], otherPoints[j + 1]);
					if (!crossing) continue;
					const radius = Math.max(6, Math.min(12, (item.edge.style?.strokeWidth || 2) * 3));
					if (marks.some((mark) => distance(mark.point, crossing) < radius * 1.5)) continue;
					marks.push({ point: { x: crossing.x, y: crossing.y }, path: jumpPath(crossing, crossing.segment, radius) });
				}
			}
		}
		if (marks.length > 0) result.set(item.edge.id, marks);
	}
	return result;
}
