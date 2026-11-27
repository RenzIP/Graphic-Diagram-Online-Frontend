'use client';

import { useCallback, useEffect, useRef } from 'react';
import { documentStore } from '../lib/stores/document.js';

/**
 * One history entry per typing/drag gesture, not one per keystroke/pixel.
 * The batch is opened lazily on the first change so simply focusing a field
 * does not create an empty undo step. Blur (or unmount) closes it.
 */
export function useGestureBatch() {
	const active = useRef(false);
	const start = useCallback(() => {
		if (active.current) return;
		documentStore.beginBatch();
		active.current = true;
	}, []);
	const end = useCallback(() => {
		if (!active.current) return;
		active.current = false;
		documentStore.endBatch();
	}, []);
	useEffect(() => () => {
		if (active.current) {
			active.current = false;
			documentStore.endBatch();
		}
	}, []);
	return { start, end };
}
