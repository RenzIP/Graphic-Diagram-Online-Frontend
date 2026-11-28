'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { getContainerChildIds, getVisibleNodes } from '../../lib/utils/containers.js';
import NodeItem from './NodeItem.js';
import ShapeNode from './ShapeNode';

export default function NodeRenderer() {
	const document = useStore(documentStore);
	const selection = useStore(selectionStore);
	const activePage = useStore(pageStore);
	const scoped = useMemo(() => getPageScopedState(document, activePage), [document, activePage]);
	const nodes = useMemo(() => getVisibleNodes(scoped), [scoped]);
	const childCounts = useMemo(() => {
		const counts = new Map();
		for (const node of nodes) counts.set(node.id, getContainerChildIds(scoped.nodes, node.id).length);
		return counts;
	}, [scoped, nodes]);
	return (
		<>
			{nodes.map((node) => (
				<NodeItem key={node.id} node={node} isSelected={selection.nodes.includes(node.id)} containerChildCount={childCounts.get(node.id) ?? 0}>
					<ShapeNode node={node} />
				</NodeItem>
			))}
		</>
	);
}
