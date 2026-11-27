const CANDIDATE_Y_OFFSETS = [0, -22, 22, -44, 44, -68, 68];
const COLLISION_PADDING = 4;
const CACHE_LIMIT = 200;
const layoutCache = new Map();
let _layoutHits = 0;

/** Read-only counters used by the F7 performance test. */
export function getLabelLayoutCacheStats() {
	return { size: layoutCache.size, hits: _layoutHits, max: CACHE_LIMIT };
}

function toBox(item) {
	if (item.left != null && item.top != null && item.right != null && item.bottom != null) {
		return { left: item.left, top: item.top, right: item.right, bottom: item.bottom };
	}
	const halfWidth = (item.width || 0) / 2;
	const halfHeight = (item.height || 0) / 2;
	return {
		left: item.x - halfWidth,
		top: item.y - halfHeight,
		right: item.x + halfWidth,
		bottom: item.y + halfHeight
	};
}

function overlaps(a, b) {
	const pad = COLLISION_PADDING;
	return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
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
		const baseBox = toBox(entry);
		let chosen = { x: entry.x, y: entry.y };
		let chosenBox = baseBox;
		for (const offsetY of CANDIDATE_Y_OFFSETS) {
			const candidate = { x: entry.x, y: entry.y + offsetY };
			const candidateBox = offsetY === 0 ? baseBox : toBox(candidate);
			if (![...placed, ...obstacleBoxes].some((box) => overlaps(candidateBox, box))) {
				chosen = candidate;
				chosenBox = candidateBox;
				break;
			}
			chosen = candidate;
			chosenBox = candidateBox;
		}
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
