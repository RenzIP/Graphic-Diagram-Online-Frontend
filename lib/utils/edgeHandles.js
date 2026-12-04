// Edge handle geometry, kept pure so the hit-area contract can be tested
// without a DOM. The renderer works in diagram units, therefore every value
// here is converted with the current zoom scale (1 / canvas.k).
//
// The hit circle must stay a comfortable screen size even on very short
// segments: it is deliberately larger than the painted dot and never scales
// with the segment length.

export const EDGE_HANDLE_HIT_RADIUS_PX = 12;
export const EDGE_HANDLE_VISUAL_RADIUS_PX = 5;
// Minimum centre-to-centre distance before an add ("+") handle is considered
// to overlap a waypoint handle. Expressed in screen pixels.
export const EDGE_HANDLE_MIN_GAP_PX = 14;

function safeScale(scale) {
	const value = Number(scale);
	return Number.isFinite(value) && value > 0 ? value : 1;
}

/**
 * Convert the screen-space radii into diagram units for a given zoom scale.
 * `hitPx`/`visualPx` are exposed for assertions and announcements only.
 */
export function edgeHandleRadii(scale) {
	const unit = safeScale(scale);
	return {
		hit: EDGE_HANDLE_HIT_RADIUS_PX * unit,
		visual: EDGE_HANDLE_VISUAL_RADIUS_PX * unit,
		hitPx: EDGE_HANDLE_HIT_RADIUS_PX,
		visualPx: EDGE_HANDLE_VISUAL_RADIUS_PX
	};
}

/** Diagram-space minimum gap used to suppress overlapping add handles. */
export function getAddHandleMinDistance(scale) {
	return EDGE_HANDLE_MIN_GAP_PX * safeScale(scale);
}

/**
 * Split handles into explicit layers. Add handles render first so a drag
 * handle always wins the pointer when the two hit circles overlap.
 */
export function edgeHandleLayers(addPoints, waypoints) {
	return {
		add: Array.isArray(addPoints) ? addPoints : [],
		drag: Array.isArray(waypoints) ? waypoints : []
	};
}
