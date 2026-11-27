import { getEdgeLabelSize } from '../lib/utils/edgeLabelSize.js';
import { getEdgeGeometry } from '../lib/utils/geometry.js';
import { getCachedEdgeLabelLayout, resolveEdgeLabelLayout } from '../lib/utils/labelLayout.js';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) { passed += 1; console.log('  ok -', message); }
	else { failed += 1; console.error('  NOT OK -', message); }
}

const box = (entry, y = entry.y) => ({
	left: entry.x - entry.width / 2,
	right: entry.x + entry.width / 2,
	top: y - entry.height / 2,
	bottom: y + entry.height / 2
});
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

console.log('K5 label geometry has a single source of truth');
{
	const email = getEdgeLabelSize('Email', {});
	const google = getEdgeLabelSize('Google atau GitHub', {});
	assert(email.width === 45 && email.height === 20, 'Email label metrics match the SVG renderer');
	assert(google.width === 130.8 && google.height === 20, 'long label metrics match the SVG renderer');
	const custom = getEdgeLabelSize('Email', { labelFontSize: 16 });
	assert(custom.width === 60 && custom.height === 25, 'custom label font size is honoured by both pass and render');
}

console.log('K5 candidate boxes keep the label size and clear one another');
{
	const entries = [
		{ id: 'email', x: 100, y: 100, width: 45, height: 20 },
		{ id: 'google', x: 108, y: 102, width: 130.8, height: 20 }
	];
	const layout = resolveEdgeLabelLayout(entries, []);
	const boxes = entries.map((entry) => box(entry, layout[entry.id].y));
	assert(!overlaps(boxes[0], boxes[1]), 'Email and Google atau GitHub no longer overlap');
	assert(Math.abs(layout.email.y - layout.google.y) >= 24, 'separation is at least label height plus padding');
	assert(layout.email.x === 100 && layout.google.x === 108, 'the collision pass only moves labels vertically');
	assert(entries[0].y === 100 && entries[1].y === 102, 'the pure pass never mutates the source document');
}

console.log('K5 Flowmap-user style edges from one source avoid node obstacles');
{
	const nodes = [
		{ id: 'user', type: 'process', label: 'user', position: { x: 0, y: 0 }, width: 120, height: 60 },
		{ id: 'emailNode', type: 'process', label: 'Email', position: { x: 420, y: 20 }, width: 120, height: 60 },
		{ id: 'googleNode', type: 'process', label: 'Google', position: { x: 420, y: 180 }, width: 120, height: 60 }
	];
	const edges = [
		{ id: 'e-email', source: 'user', target: 'emailNode', type: 'step', label: 'Email', labelOffset: 0.3 },
		{ id: 'e-google', source: 'user', target: 'googleNode', type: 'step', label: 'Google atau GitHub', labelOffset: 0.3 }
	];
	const entries = edges.map((edge) => {
		const source = nodes.find((node) => node.id === edge.source);
		const target = nodes.find((node) => node.id === edge.target);
		const geometry = getEdgeGeometry(source, target, edge, { index: 0, total: 1 }, nodes);
		const point = geometry.labelPoint ?? geometry.midPoint;
		const size = getEdgeLabelSize(edge.label, edge.style);
		return { id: edge.id, x: point.x, y: point.y, width: size.width, height: size.height };
	});
	const obstacles = nodes.map((node) => ({
		left: node.position.x, top: node.position.y,
		right: node.position.x + node.width, bottom: node.position.y + node.height
	}));
	const layout = resolveEdgeLabelLayout(entries, obstacles);
	const placed = entries.map((entry) => box(entry, layout[entry.id].y));
	assert(!overlaps(placed[0], placed[1]), 'both labels from the same source stay visually separated');
	assert(placed.every((item) => !obstacles.some((obstacle) => overlaps(item, obstacle))), 'no label is pushed onto a node');
	assert(getCachedEdgeLabelLayout(entries, obstacles) === getCachedEdgeLabelLayout([...entries], obstacles), 'collision pass stays memoized');
}

console.log(`K5 label collision: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
