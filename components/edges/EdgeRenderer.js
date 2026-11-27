'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { getEdgeLabelLayout } from '../../lib/utils/edgeLabelLayout.js';
import BaseEdge from './BaseEdge';

export default function EdgeRenderer() {
	const document = useStore(documentStore);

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
					jumpMarks={layout.jumpMarks.get(edge.id) ?? []}
				/>
			))}
		</>
	);
}
