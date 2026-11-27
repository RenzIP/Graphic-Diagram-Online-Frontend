// One source of truth for edge label geometry. Used by both the collision pass
// and the SVG renderer so the displaced box matches the painted text.
export function getEdgeLabelSize(label = '', style = {}) {
	const fontSize = style?.labelFontSize || 11;
	return {
		fontSize,
		width: Math.max(32, String(label).length * fontSize * 0.6 + 12),
		height: Math.max(20, fontSize + 9)
	};
}
