const COLLISION_PADDING = 4;
const CACHE_LIMIT = 200;
const layoutCache = new Map();
let _layoutHits = 0;

/** Read-only counters used by the F7 performance test. */
export function getLabelLayoutCacheStats() {
	return { size: layoutCache.size, hits: _layoutHits, max: CACHE_LIMIT };
}

function boxAt(entry, y) {
	const width = Math.max(0, entry.width || 0);
	const height = Math.max(0, entry.height || 0);
	return {
		left: entry.x - width / 2,
		right: entry.x + width / 2,
		top: y - height / 2,
		bottom: y + height / 2
	};
}

function toBox(item) {
	if (item.left != null && item.top != null && item.right != null && item.bottom != null) {
		return { left: item.left, top: item.top, right: item.right, bottom: item.bottom };
	}
	return boxAt(item, item.y);
}

function overlapArea(a, b) {
	const pad = COLLISION_PADDING;
	const width = Math.min(a.right, b.right + pad) - Math.max(a.left, b.left - pad);
	const height = Math.min(a.bottom, b.bottom + pad) - Math.max(a.top, b.top - pad);
	return width > 0 && height > 0 ? width * height : 0;
}

/**
 * Pure label collision pass. Entries are {id, x, y, width, height}; obstacles
 * use either the same shape or {left, top, right, bottom}. The returned map
 * only contains visual positions and is never written back into the document.
 */
export function resolveEdgeLabelLayout(entries = [], obstacles = []) {
	const obstacleBoxes = obstacles.map(toBox);
	const placed = [];
	const result = {};
	const ordered = [...entries].sort((a, b) => {
		const byId = String(a.id).localeCompare(String(b.id));
		return byId !== 0 ? byId : a.y - b.y || a.x - b.x;
	});

	for (const entry of ordered) {
		// A full label needs a full label-sized step. The historical fixed 22px
		// step was smaller than height + padding, so candidates still overlapped.
		const step = Math.max(20, entry.height || 0) + COLLISION_PADDING * 2;
		const candidates = [0];
		for (let index = 1; index <= 8; index += 1) {
			candidates.push(index * step, -index * step);
		}
		let chosen = { x: entry.x, y: entry.y };
		let chosenBox = boxAt(entry, entry.y);
		let bestScore = Infinity;
		for (const offsetY of candidates) {
			const candidate = { x: entry.x, y: entry.y + offsetY };
			const candidateBox = boxAt(entry, candidate.y);
			const score = [...placed, ...obstacleBoxes].reduce((total, box) => total + overlapArea(candidateBox, box), 0);
			if (score === 0) {
				chosen = candidate;
				chosenBox = candidateBox;
				bestScore = 0;
				break;
			}
			if (score < bestScore) {
				bestScore = score;
				chosen = candidate;
				chosenBox = candidateBox;
			}
		}
		// If every candidate is blocked, keep the least-overlapping box instead
		// of the last (often still colliding) candidate.
		placed.push(chosenBox);
		result[entry.id] = chosen;
	}
	return result;
}

/** Memoized wrapper keyed by the exact input geometry. */
export function getCachedEdgeLabelLayout(entries = [], obstacles = []) {
	const key = JSON.stringify({ entries, obstacles });
	if (layoutCache.has(key)) {
		_layoutHits += 1;
		return layoutCache.get(key);
	}
	if (layoutCache.size >= CACHE_LIMIT) layoutCache.clear();
	const value = resolveEdgeLabelLayout(entries, obstacles);
	layoutCache.set(key, value);
	return value;
}
