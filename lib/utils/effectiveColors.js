// Display-only resolution of the colours ShapeNode actually renders. The
// stored document is never changed: these tokens are identical to the
// renderer's fallbacks (legacy palette, F2b shape defaults, theme defaults).

import { resolveCssColor } from './colorDisplay.js';
import { getShapeDefaultFill } from './shapeRegistry.js';
import {
	getDiagramThemeDefaults,
	NODE_COLOR_STYLE_MAP,
	resolveNodeStyle
} from './nodeStyle.js';

export function resolveNodeColorTokens(node, theme) {
	const style = resolveNodeStyle(node);
	const palette = node?.color ? NODE_COLOR_STYLE_MAP[node.color] : null;
	const defaults = getDiagramThemeDefaults(theme);
	return {
		fill: style.fill || getShapeDefaultFill(node?.type) || palette?.fill || defaults.fill || 'var(--node-default-fill, var(--surface-elevated))',
		stroke: style.stroke || palette?.stroke || defaults.stroke || 'var(--node-default-stroke, var(--border-strong))'
	};
}

/** Hex colours for the Inspector swatches; `root` is a CSSStyleDeclaration. */
export function resolveEffectiveNodeColors(node, theme, root) {
	const tokens = resolveNodeColorTokens(node, theme);
	return {
		fill: resolveCssColor(tokens.fill, root),
		stroke: resolveCssColor(tokens.stroke, root)
	};
}
