// Display-only colour resolution. Never writes back into document or preferences.

/** Convert a hex or rgb()/rgba() CSS colour to a canonical hex string. */
export function colorToHex(value) {
	if (typeof value !== 'string') return null;
	const text = value.trim().toLowerCase();
	if (/^#[\da-f]{6}$/.test(text) || /^#[\da-f]{3}$/.test(text)) return text;
	const rgb = text.match(/^rgba?\(([^)]+)\)$/);
	if (!rgb) return null;
	const parts = rgb[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number);
	if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part) || part < 0 || part > 255)) return null;
	return `#${parts.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Resolve a stored colour for display. An empty stored value means "theme default",
 * resolved through fallbackVar. An unresolvable token returns '' so the UI never
 * shows raw CSS tokens as if they were colours.
 */
export function resolveColorForDisplay(value, fallbackVar = '--canvas', root) {
	const direct = colorToHex(value);
	if (direct) return direct;
	const source = typeof value === 'string' && value.trim() ? value.trim() : `var(${fallbackVar})`;
	const variable = source.match(/^var\(\s*(--[\w-]+)\s*\)$/)?.[1];
	if (!variable || !root || typeof root.getPropertyValue !== 'function') return '';
	return colorToHex(root.getPropertyValue(variable)) || '';
}
