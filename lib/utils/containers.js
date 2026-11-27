// Optional container/swimlane behaviour. The container, parent and collapsed
// flags live in node.data and are entirely opt-in, so legacy diagrams with a
// `container` or BPMN pool shape keep rendering exactly as before.

import { isNodeHidden } from './nodeStyle.js';

export function isContainerNode(node) {
	return node?.data?.container === true;
}

export function isContainerCollapsed(node) {
	return isContainerNode(node) && node?.data?.collapsed === true;
}

export function getContainerChildIds(nodes, parentId) {
	if (parentId == null) return [];
	return (Array.isArray(nodes) ? nodes : [])
		.filter((node) => node?.data?.parentId === parentId)
		.map((node) => node.id);
}

/** All descendants hidden behind collapsed containers, including nested ones. */
export function getCollapsedContainerHiddenIds(document) {
	const nodes = Array.isArray(document?.nodes) ? document.nodes : [];
	const hidden = new Set();
	for (const container of nodes) {
		if (!isContainerCollapsed(container) || hidden.has(container.id)) continue;
		const queue = getContainerChildIds(nodes, container.id);
		const seen = new Set([container.id]);
		while (queue.length) {
			const id = queue.shift();
			if (seen.has(id)) continue;
			seen.add(id);
			hidden.add(id);
			queue.push(...getContainerChildIds(nodes, id));
		}
	}
	return hidden;
}

export function isEffectivelyHidden(node, document) {
	if (isNodeHidden(node)) return true;
	return getCollapsedContainerHiddenIds(document).has(node?.id);
}

/** Single-pass variant for renderers so nested containers stay cheap. */
export function getVisibleNodes(document) {
	const hidden = getCollapsedContainerHiddenIds(document);
	return (Array.isArray(document?.nodes) ? document.nodes : [])
		.filter((node) => !isNodeHidden(node) && !hidden.has(node.id));
}
