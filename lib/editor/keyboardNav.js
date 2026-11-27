// Small pure helpers for arrow-key navigation. MenuBar already has its own
// roving focus; these cover the toolbar and inspector/shape panel regions.

export const FOCUSABLE_BUTTON_SELECTOR = [
	'button:not([disabled]):not([aria-disabled="true"])',
	'[role="button"]:not([aria-disabled="true"])'
].join(',');

/** Wrap around a region's buttons; returns null when the region is empty. */
export function nextArrowIndex(length, current, step) {
	if (!Number.isFinite(length) || length <= 0) return null;
	const direction = step < 0 ? -1 : 1;
	return ((current + direction) % length + length) % length;
}

/** Arrow keys choose the step; Home/End are handled by the caller. */
export function arrowStep(key) {
	if (key === 'ArrowRight' || key === 'ArrowDown') return 1;
	if (key === 'ArrowLeft' || key === 'ArrowUp') return -1;
	return 0;
}
