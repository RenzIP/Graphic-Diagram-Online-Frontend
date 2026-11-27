// Auto-layout helpers. Hierarchical and tree modes use the pinned dagre@0.8.5
// engine for deterministic ranks/ordering; radial, circular and tidy stay
// dependency-free. Every mode returns new nodes with positions only, so the
// caller can write them through documentStore in a single undoable step.

import dagre from 'dagre';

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

/** Dagre works in node centres; convert back to the document's top-left origin. */
function layoutWithDagre(nodes, edges, rankdir, treeMode = false) {
	const graph = new dagre.graphlib.Graph();
	graph.setGraph({
		rankdir,
		ranker: treeMode ? 'tight-tree' : 'network-simplex',
		ranksep: rankdir === 'LR' ? GAP_X : GAP_Y,
		nodesep: rankdir === 'LR' ? GAP_Y : GAP_X,
		marginx: 0,
		marginy: 0
	});
	graph.setDefaultEdgeLabel(() => ({}));

	const ids = new Set(nodes.map((node) => node.id));
	for (const node of nodes) {
		graph.setNode(node.id, { width: nodeWidth(node), height: nodeHeight(node) });
	}
	const seen = new Set();
	for (const edge of Array.isArray(edges) ? edges : []) {
		if (!ids.has(edge?.source) || !ids.has(edge?.target)) continue;
		const key = `${String(edge.source)}>${String(edge.target)}`;
		if (seen.has(key)) continue;
		seen.add(key);
		graph.setEdge(edge.source, edge.target);
	}

	dagre.layout(graph);
	const raw = new Map(nodes.map((node) => {
		const point = graph.node(node.id) ?? {};
		return [node.id, {
			x: Math.round((point.x ?? node.position?.x ?? 0) - nodeWidth(node) / 2),
			y: Math.round((point.y ?? node.position?.y ?? 0) - nodeHeight(node) / 2)
		}];
	}));
	const rawValues = [...raw.values()];
	const shiftX = originOf(nodes).x - Math.min(...rawValues.map((point) => point.x));
	const shiftY = originOf(nodes).y - Math.min(...rawValues.map((point) => point.y));
	for (const point of raw.values()) {
		point.x += shiftX;
		point.y += shiftY;
	}
	return withPositions(nodes, raw);
}

function withPositions(nodes, positions) {
	return nodes.map((node) => ({ ...node, position: { ...(positions.get(node.id) ?? node.position ?? { x: 0, y: 0 }) } }));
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
			const node = nodes.find((item) => item.id === id);
			const angle = -Math.PI / 2 + (index * 2 * Math.PI) / unique.length;
			positions.set(id, {
				x: Math.round(center.x + Math.cos(angle) * radius - nodeWidth(node) / 2),
				y: Math.round(center.y + Math.sin(angle) * radius - nodeHeight(node) / 2)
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
			return layoutWithDagre(nodes, edges, 'LR');
		case 'tree':
			return layoutWithDagre(nodes, edges, 'TB', true);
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
			return layoutWithDagre(nodes, edges, 'TB');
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
