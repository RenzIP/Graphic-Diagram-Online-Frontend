'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { getEdgeLabelLayout } from '../../lib/utils/edgeLabelLayout.js';
import BaseEdge from './BaseEdge';

// Stable empty value: an inline `?? []` would create a new array on every
// render and defeat BaseEdge's memoisation (P10).
const NO_JUMP_MARKS = [];

export default function EdgeRenderer() {
	const storedDocument = useStore(documentStore);
	const activePage = useStore(pageStore);
	const document = useMemo(() => getPageScopedState(storedDocument, activePage), [storedDocument, activePage]);

	// One layout pass is shared with EdgeHandleRenderer so the visible label and
	// its drag handle always agree, including after collision avoidance shifted
	// the label away from the raw geometry midpoint.
	const layout = useMemo(() => getEdgeLabelLayout(document), [document]);

	return (
		<>
			{layout.prepared.map(({ edge, sourceNode, targetNode, bundle, geometry }) => (
				<BaseEdge
					key={edge.id}
					edge={edge}
					sourceNode={sourceNode}
					targetNode={targetNode}
					bundle={bundle}
					allNodes={document.nodes}
					geometry={geometry}
					labelPosition={layout.labelPositions[edge.id] ?? null}
					jumpMarks={layout.jumpMarks.get(edge.id) ?? NO_JUMP_MARKS}
				/>
			))}
		</>
	);
}
