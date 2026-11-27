// Dependency-free F5 layout helpers. They only return new positions; every
// other node field is copied unchanged and the caller writes positions through
// the existing documentStore path (one history step, existing WS messages).

const GAP_X = 80;
const GAP_Y = 100;
const FALLBACK_WIDTH = 120;
const FALLBACK_HEIGHT = 60;

const nodeWidth = (node) => Number(node?.width) || FALLBACK_WIDTH;
const nodeHeight = (node) => Number(node?.height) || FALLBACK_HEIGHT;
const originOf = (nodes) => ({
	x: Math.min(...nodes.map((node) => node.position?.x ?? 0)),
	y: Math.min(...nodes.map((node) => node.position?.y ?? 0))
});
const centerOf = (nodes) => {
	const minX = Math.min(...nodes.map((node) => node.position?.x ?? 0));
	const minY = Math.min(...nodes.map((node) => node.position?.y ?? 0));
	const maxX = Math.max(...nodes.map((node) => (node.position?.x ?? 0) + nodeWidth(node)));
	const maxY = Math.max(...nodes.map((node) => (node.position?.y ?? 0) + nodeHeight(node)));
	return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
};

function buildGraph(nodes, edges) {
	const ids = new Set(nodes.map((node) => node.id));
	const adjacency = new Map();
	const indegree = new Map();
	for (const node of nodes) {
		if (adjacency.has(node.id)) continue;
		adjacency.set(node.id, []);
		indegree.set(node.id, 0);
	}
	for (const edge of Array.isArray(edges) ? edges : []) {
		if (!adjacency.has(edge?.source) || !ids.has(edge?.target)) continue;
		const children = adjacency.get(edge.source);
		if (!children || children.includes(edge.target)) continue;
		children.push(edge.target);
		indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
	}
	const roots = nodes.filter((node) => (indegree.get(node.id) ?? 0) === 0).map((node) => node.id);
	return { adjacency, indegree, roots: roots.length ? roots : nodes.length ? [nodes[0].id] : [] };
}

function orderedLevels(nodes, graph) {
	const { adjacency, indegree } = graph;
	const level = new Map(nodes.map((node) => [node.id, 0]));
	const queue = nodes.filter((node) => (indegree.get(node.id) ?? 0) === 0).map((node) => node.id);
	const seen = new Set();
	while (queue.length) {
		const id = queue.shift();
		if (seen.has(id)) continue;
		seen.add(id);
		for (const child of adjacency.get(id) ?? []) {
			level.set(child, Math.max(level.get(child) ?? 0, (level.get(id) ?? 0) + 1));
			const remaining = (indegree.get(child) ?? 1) - 1;
			indegree.set(child, remaining);
			if (remaining === 0) queue.push(child);
		}
	}
	let fallback = 0;
	for (const value of level.values()) fallback = Math.max(fallback, value);
	for (const node of nodes) if (!seen.has(node.id)) level.set(node.id, fallback + 1);

	const groups = new Map();
	for (const node of nodes) {
		const key = level.get(node.id) ?? 0;
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(node);
	}
	return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([, group]) => group);
}

function withPositions(nodes, positions) {
	return nodes.map((node) => ({ ...node, position: { ...(positions.get(node.id) ?? node.position ?? { x: 0, y: 0 }) } }));
}

function layoutHierarchical(nodes, edges, horizontal) {
	const origin = originOf(nodes);
	const levels = orderedLevels(nodes, buildGraph(nodes, edges));
	const positions = new Map();
	if (horizontal) {
		let x = origin.x;
		for (const group of levels) {
			const span = group.reduce((sum, node) => sum + nodeHeight(node), 0) + GAP_Y * (group.length - 1);
			let y = origin.y - span / 2;
			for (const node of group) {
				positions.set(node.id, { x: Math.round(x), y: Math.round(y) });
				y += nodeHeight(node) + GAP_Y;
			}
			x += Math.max(...group.map(nodeWidth)) + GAP_X;
		}
	} else {
		let y = origin.y;
		for (const group of levels) {
			const span = group.reduce((sum, node) => sum + nodeWidth(node), 0) + GAP_X * (group.length - 1);
			let x = origin.x - span / 2;
			for (const node of group) {
				positions.set(node.id, { x: Math.round(x), y: Math.round(y) });
				x += nodeWidth(node) + GAP_X;
			}
			y += Math.max(...group.map(nodeHeight)) + GAP_Y;
		}
	}
	return withPositions(nodes, positions);
}

function layoutTree(nodes, edges) {
	const { adjacency, roots } = buildGraph(nodes, edges);
	const nodeById = new Map(nodes.map((node) => [node.id, node]));

	const origin = originOf(nodes);
	const positions = new Map();
	const visiting = new Set();
	let cursor = 0;
	const place = (id, depth) => {
		const children = visiting.has(id)
			? []
			: (adjacency.get(id) ?? []).filter((child) => nodeById.has(child) && !positions.has(child) && !visiting.has(child));
		let x;
		if (children.length) {
			visiting.add(id);
			const childXs = children.map((child) => place(child, depth + 1));
			visiting.delete(id);
			x = (childXs[0] + childXs[childXs.length - 1]) / 2;
		} else {
			x = cursor * (FALLBACK_WIDTH + GAP_X);
			cursor += 1;
		}
		positions.set(id, { x: Math.round(x), y: Math.round(depth * (FALLBACK_HEIGHT + GAP_Y)) });
		return x;
	};
	for (const root of roots) if (!positions.has(root)) place(root, 0);
	for (const node of nodes) if (!positions.has(node.id)) place(node.id, 0);
	return withPositions(nodes, new Map([...positions].map(([id, point]) => [id, { x: point.x + origin.x, y: point.y + origin.y }])));
}

function layoutRadial(nodes, edges) {
	const { adjacency, roots } = buildGraph(nodes, edges);
	const center = centerOf(nodes);
	const positions = new Map();
	let ring = [roots[0] ?? nodes[0].id];
	let depth = 0;
	const seen = new Set();
	while (ring.length && depth <= nodes.length) {
		const unique = [...new Set(ring)].filter((id) => !seen.has(id));
		if (!unique.length) break;
		unique.forEach((id) => seen.add(id));
		const radius = depth === 0 ? 0 : depth * (FALLBACK_WIDTH + GAP_X) * 1.2;
		unique.forEach((id, index) => {
			const angle = -Math.PI / 2 + (index * 2 * Math.PI) / unique.length;
			positions.set(id, {
				x: Math.round(center.x + Math.cos(angle) * radius - nodeWidth(nodes.find((node) => node.id === id)) / 2),
				y: Math.round(center.y + Math.sin(angle) * radius - nodeHeight(nodes.find((node) => node.id === id)) / 2)
			});
		});
		ring = unique.flatMap((id) => adjacency.get(id) ?? []);
		depth += 1;
	}
	for (const node of nodes) {
		if (positions.has(node.id)) continue;
		const index = positions.size;
		positions.set(node.id, { x: Math.round(center.x + index * GAP_X), y: Math.round(center.y + index * GAP_Y) });
	}
	return withPositions(nodes, positions);
}

function layoutCircular(nodes) {
	const center = centerOf(nodes);
	const radius = Math.max(FALLBACK_WIDTH * 1.5, (nodes.length * (FALLBACK_WIDTH + GAP_X)) / (2 * Math.PI));
	const positions = new Map();
	nodes.forEach((node, index) => {
		const angle = -Math.PI / 2 + (index * 2 * Math.PI) / nodes.length;
		positions.set(node.id, {
			x: Math.round(center.x + Math.cos(angle) * radius - nodeWidth(node) / 2),
			y: Math.round(center.y + Math.sin(angle) * radius - nodeHeight(node) / 2)
		});
	});
	return withPositions(nodes, positions);
}

function layoutTidy(nodes, horizontal) {
	const origin = originOf(nodes);
	const maxWidth = Math.max(...nodes.map(nodeWidth));
	const maxHeight = Math.max(...nodes.map(nodeHeight));
	const columns = Math.max(1, Math.ceil(Math.sqrt(nodes.length)));
	const sorted = [...nodes].sort((a, b) => {
		const ay = a.position?.y ?? 0;
		const by = b.position?.y ?? 0;
		const ax = a.position?.x ?? 0;
		const bx = b.position?.x ?? 0;
		return horizontal ? ax - bx || ay - by : ay - by || ax - bx;
	});
	const positions = new Map();
	sorted.forEach((node, index) => {
		const row = Math.floor(index / columns);
		const column = index % columns;
		positions.set(node.id, {
			x: Math.round(origin.x + column * (maxWidth + GAP_X)),
			y: Math.round(origin.y + row * (maxHeight + GAP_Y))
		});
	});
	return withPositions(nodes, positions);
}

/** Dispatcher used by the toolbar. Never mutates its inputs. */
export function autoLayout(nodes, edges, type = 'hierarchical-tb') {
	if (!Array.isArray(nodes) || nodes.length < 2) return nodes ?? [];
	switch (type) {
		case 'hierarchical-lr':
		case 'lr':
			return layoutHierarchical(nodes, edges, true);
		case 'tree':
			return layoutTree(nodes, edges);
		case 'radial':
			return layoutRadial(nodes, edges);
		case 'circular':
			return layoutCircular(nodes);
		case 'tidy':
			return layoutTidy(nodes, false);
		case 'tidy-lr':
			return layoutTidy(nodes, true);
		case 'hierarchical-tb':
		case 'tb':
		default:
			return layoutHierarchical(nodes, edges, false);
	}
}

export const AUTO_LAYOUT_TYPES = [
	{ value: 'hierarchical-tb', label: 'Hierarki atas ke bawah' },
	{ value: 'hierarchical-lr', label: 'Hierarki kiri ke kanan' },
	{ value: 'tree', label: 'Pohon' },
	{ value: 'radial', label: 'Radial' },
	{ value: 'circular', label: 'Sirkular' },
	{ value: 'tidy', label: 'Rapikan jarak' }
];
