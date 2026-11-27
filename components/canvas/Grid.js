'use client';

import { useState, useEffect } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { preferencesStore, DEFAULT_PREFERENCES } from '../../lib/stores/preferences.js';

export default function Grid() {
	const transform = useStore(canvasStore);
	const { gridSize, gridVisible } = useStore(preferencesStore);
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	// Use defaults during SSR/hydration to avoid mismatch, switch to stored values after mount
	const activeGridSize = mounted ? gridSize : DEFAULT_PREFERENCES.gridSize;
	const isGridVisible = mounted ? gridVisible : DEFAULT_PREFERENCES.gridVisible;
	if (!isGridVisible) return null;
	const patternSize = activeGridSize * transform.k;
	const offsetX = transform.x % patternSize;
	const offsetY = transform.y % patternSize;
	return (
		<g data-gradiol-ui="true">
			<defs>
				<pattern id="canvas-grid" width={patternSize} height={patternSize} patternUnits="userSpaceOnUse" x={offsetX} y={offsetY}>
					<circle cx="1" cy="1" r="1" fill="var(--grid-dot)" opacity="1" />
				</pattern>
			</defs>
			<rect width="100%" height="100%" fill="url(#canvas-grid)" />
		</g>
	);
}
