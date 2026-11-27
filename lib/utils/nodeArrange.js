import { getNodeGroupId } from './nodeStyle.js';

/** Move one node one slot toward the front ('up') or back ('down'). Pure. */
export function stepNodeOrder(nodes, id, direction) {
	const list = Array.isArray(nodes) ? nodes : [];
	const index = list.findIndex((node) => node.id === id);
	if (index === -1) return list;
	const target = direction === 'up' ? Math.min(list.length - 1, index + 1) : Math.max(0, index - 1);
	if (target === index) return list;
	const next = [...list];
	const [node] = next.splice(index, 1);
	next.splice(target, 0, node);
	return next;
}

/** One history step per group action: only the selected nodes receive the id. */
export function assignGroup(nodes, groupId) {
	if (!groupId || !Array.isArray(nodes)) return [];
	return nodes.map((node) => ({ id: node.id, data: { groupId } }));
}

/** Build updates whose data bags no longer contain groupId. Pure. */
export function removeGroup(nodes) {
	if (!Array.isArray(nodes)) return [];
	return nodes.map((node) => {
		const data = { ...(node.data ?? {}) };
		delete data.groupId;
		return { id: node.id, data };
	});
}

export function groupMemberIds(nodes, groupId) {
	if (!groupId || !Array.isArray(nodes)) return [];
	return nodes.filter((node) => getNodeGroupId(node) === groupId).map((node) => node.id);
}
