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
