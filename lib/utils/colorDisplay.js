// Display-only colour resolution. Never writes back into document or preferences.

/** Convert a hex or rgb()/rgba() CSS colour to a canonical hex string. */
export function colorToHex(value) {
	if (typeof value !== 'string') return null;
	const text = value.trim().toLowerCase();
	if (/^#[\da-f]{6}$/.test(text) || /^#[\da-f]{3}$/.test(text)) return text;
	// CSS custom properties often resolve to hex with alpha (#rrggbbaa). The
	// native colour input accepts only six digits, so use the painted RGB part.
	if (/^#[\da-f]{8}$/.test(text)) return text.slice(0, 7);
	if (/^#[\da-f]{4}$/.test(text)) return `#${text[1]}${text[1]}${text[2]}${text[2]}${text[3]}${text[3]}`;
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

/**
 * Resolve nested CSS variables such as
 * `var(--node-default-fill, var(--surface-elevated))` to a canonical hex for
 * display only. A missing variable falls through to its inline fallback. The
 * function never writes a computed value back into a document or preference.
 */
export function resolveCssColor(value, root) {
	let source = typeof value === 'string' ? value.trim() : '';
	const direct = colorToHex(source);
	if (direct) return direct;
	const read = root && typeof root.getPropertyValue === 'function' ? (name) => root.getPropertyValue(name).trim() : () => '';
	for (let depth = 0; depth < 8 && source.startsWith('var('); depth += 1) {
		let innerDepth = 0;
		let comma = -1;
		let end = -1;
		for (let index = 4; index < source.length; index += 1) {
			const char = source[index];
			if (char === '(') innerDepth += 1;
			else if (char === ')') {
				if (innerDepth === 0) { end = index; break; }
				innerDepth -= 1;
			} else if (char === ',' && innerDepth === 0 && comma < 0) comma = index;
		}
		if (end < 0) return '';
		const body = source.slice(4, end);
		const name = (comma < 0 ? body : body.slice(0, comma - 4)).trim();
		// `comma` is an offset in `source`, while `body` starts at index 4.
		const fallback = comma < 0 ? '' : body.slice(comma - 3).trim();
		if (!/^--[\w-]+$/.test(name)) return '';
		const fromRoot = read(name);
		if (fromRoot) {
			const hex = colorToHex(fromRoot);
			if (hex) return hex;
			source = fromRoot;
			continue;
		}
		if (!fallback) return '';
		const fallbackHex = colorToHex(fallback);
		if (fallbackHex) return fallbackHex;
		source = fallback;
	}
	return colorToHex(source) || '';
}
