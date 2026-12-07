'use client';

import { useEffect, useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { getEdgeLabelLayout } from '../../lib/utils/edgeLabelLayout.js';
import { findInvalidEdges } from '../../lib/utils/edgeValidation.js';
import BaseEdge from './BaseEdge';

// Stable empty value: an inline `?? []` would create a new array on every
// render and defeat BaseEdge's memoisation (P10).
const NO_JUMP_MARKS = [];

export default function EdgeRenderer() {
	const storedDocument = useStore(documentStore);
	const activePage = useStore(pageStore);
	const invalidEdges = useMemo(
		() => findInvalidEdges(storedDocument?.edges, storedDocument?.nodes),
		[storedDocument?.edges, storedDocument?.nodes]
	);
	const document = useMemo(() => {
		const scoped = getPageScopedState(storedDocument, activePage);
		if (invalidEdges.length === 0) return scoped;
		const invalidIds = new Set(invalidEdges.map((edge) => edge.id));
		return { ...scoped, edges: scoped.edges.filter((edge) => !invalidIds.has(edge.id)) };
	}, [storedDocument, activePage, invalidEdges]);

	useEffect(() => {
		if (process.env.NODE_ENV === 'production' || invalidEdges.length === 0) return;
		// The stored document is deliberately untouched: only drawing skips them.
		console.warn(`[GradiOl] ${invalidEdges.length} sambungan tanpa sumber atau tujuan valid dilewati`, invalidEdges.map((edge) => edge.id));
	}, [invalidEdges]);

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
					labelPosition={edge.labelAuto === false ? null : (layout.labelPositions[edge.id] ?? null)}
					jumpMarks={layout.jumpMarks.get(edge.id) ?? NO_JUMP_MARKS}
				/>
			))}
		</>
	);
}
