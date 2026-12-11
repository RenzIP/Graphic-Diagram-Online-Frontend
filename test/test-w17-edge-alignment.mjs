/**
 * W17 — konektor vertikal/horizontal yang hampir sejajar harus lurus dan
 * berada pada satu sumbu yang sama sepanjang rantai.
 *
 * Bug lama 1: dua node bertumpuk vertikal dengan selisih pusat X beberapa px
 * menghasilkan lompatan horizontal di tengah ("belok kanan" / garis terpotong).
 * Bug lama 2: setiap edge menghitung rata-rata X-nya sendiri, sehingga edge
 * masuk dan edge keluar pada satu node bisa tidak segaris. Perbaikan memakai
 * satu sumbu kanonik per rantai (`getAlignedAxes`).
 */
import { getAlignedAxes, getConnectorAlignmentTolerance, getEdgeGeometry, getEdgePreviewPath, getHandlePoint, straightenConnectorAnchors } from '../lib/utils/geometry.js';

let passed = 0;
let failed = 0;
function assert(cond, msg) {
	if (cond) {
		passed += 1;
		console.log('  ok -', msg);
	} else {
		failed += 1;
		console.error('  NOT OK -', msg);
	}
}

function node(id, type, x, y, w, h, label = id) {
	return { id, type, position: { x, y }, data: {}, label, width: w, height: h };
}

const saveToDb = node('save', 'process', 400, 100, 180, 64, 'Save to DB'); // center x 490
const finishNear = node('finish', 'start-end', 400, 300, 150, 56, 'Finish'); // center x 475 (15px off)
const finishFar = node('finish', 'start-end', 460, 300, 150, 56, 'Finish'); // center x 535 (45px off)
const other = node('other', 'process', 950, 100, 180, 64, 'Other');

console.log('W17 near-aligned connectors render as one straight segment');

{
	const e = getEdgeGeometry(saveToDb, finishNear, { type: 'orthogonal-rounded', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' }, { index: 0, total: 1 }, [saveToDb, finishNear, other]);
	assert(e.sourceHandle === 'bottom' && e.targetHandle === 'top', 'facing sides chosen: bottom -> top');
	assert(e.source.x === e.target.x, `anchors share one X axis (${e.source.x} vs ${e.target.x})`);
	assert(Math.abs(e.source.x - 482.5) < 0.11, `straightened X is the midpoint (${e.source.x})`);
	assert(!e.path.includes(' Q '), 'no rounded midpoint jog');
	assert(e.path === `M ${e.source.x} ${e.source.y} L ${e.target.x} ${e.target.y}`, 'path is a single vertical segment');
	assert(!e.path.includes('NaN'), 'path has no NaN');
}

{
	const e = getEdgeGeometry(saveToDb, finishNear, { type: 'step', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' }, { index: 0, total: 1 }, [saveToDb, finishNear, other]);
	assert(e.source.x === e.target.x, 'step edge is straightened too');
	assert(!e.path.includes(' Q '), 'step edge has no midpoint jog');
}

{
	const e = getEdgeGeometry(saveToDb, finishFar, { type: 'orthogonal-rounded', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' }, { index: 0, total: 1 }, [saveToDb, finishFar, other]);
	assert(e.source.x !== e.target.x, 'a real 45px offset is not forced straight');
	assert(e.path.includes(' Q '), 'a real offset keeps a clean orthogonal elbow');
	assert(!e.path.includes('NaN'), 'offset path has no NaN');
}

{
	const left = node('l', 'process', 100, 200, 160, 64, 'A'); // center y 232
	const right = node('r', 'process', 400, 210, 160, 64, 'B'); // center y 242 (10px off)
	const e = getEdgeGeometry(left, right, { type: 'orthogonal-rounded', sourceHandle: 'right', targetHandle: 'left', markerEnd: 'arrow' }, { index: 0, total: 1 }, [left, right, other]);
	assert(e.source.y === e.target.y, 'horizontal pair shares one Y axis');
	assert(!e.path.includes(' Q '), 'horizontal pair has no midpoint jog');
}

{
	// Auto handles: a node almost directly below another must still go bottom->top.
	const e = getEdgeGeometry(saveToDb, finishNear, { type: 'orthogonal-rounded', markerEnd: 'arrow' }, { index: 0, total: 1 }, [saveToDb, finishNear, other]);
	assert(e.sourceHandle === 'bottom' && e.targetHandle === 'top', 'auto handles prefer bottom -> top inside tolerance');
	assert(e.source.x === e.target.x, 'auto-handle near-aligned edge is straightened');
}

console.log('\nW17 a vertical chain shares one canonical X for every edge');

// Rantai 3 node dengan lebar berbeda: pusat X 490, 475, 500.
const chainA = node('a', 'process', 400, 40, 180, 64, 'A'); // center x 490
const chainB = node('b', 'process', 400, 130, 150, 64, 'B'); // center x 475
const chainC = node('c', 'process', 400, 220, 200, 64, 'C'); // center x 500
const chainEdges = [
	{ id: 'e1', source: 'a', target: 'b', type: 'orthogonal-rounded', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' },
	{ id: 'e2', source: 'b', target: 'c', type: 'orthogonal-rounded', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' }
];
const chainNodes = [chainA, chainB, chainC];
const axes = getAlignedAxes(chainNodes, chainEdges);
const chainAxis = axes.x.get('a');
assert(chainAxis === 490, `chain canonical X is the median center (${chainAxis})`);
assert(axes.x.get('b') === chainAxis && axes.x.get('c') === chainAxis, 'every node in the chain maps to the same X');

const g1 = getEdgeGeometry(chainA, chainB, chainEdges[0], { index: 0, total: 1 }, chainNodes, { axes });
const g2 = getEdgeGeometry(chainB, chainC, chainEdges[1], { index: 0, total: 1 }, chainNodes, { axes });
assert(g1.source.x === chainAxis && g1.target.x === chainAxis, 'upper edge sits on the chain X');
assert(g2.source.x === chainAxis && g2.target.x === chainAxis, 'lower edge sits on the chain X');
assert(g1.target.x === g2.source.x, 'the two edges meet on the same X at the shared node');
assert(g1.path === `M ${chainAxis} ${g1.source.y} L ${chainAxis} ${g1.target.y}`, 'upper edge is one vertical segment');
assert(g2.path === `M ${chainAxis} ${g2.source.y} L ${chainAxis} ${g2.target.y}`, 'lower edge is one vertical segment');

// Tanpa sumbu rantai, midpoint per-edge akan berbeda (bukti bug lama).
const legacy1 = getEdgeGeometry(chainA, chainB, chainEdges[0], { index: 0, total: 1 }, chainNodes);
const legacy2 = getEdgeGeometry(chainB, chainC, chainEdges[1], { index: 0, total: 1 }, chainNodes);
assert(legacy1.target.x !== legacy2.source.x, `without the chain axis the per-edge midpoints differ (${legacy1.target.x} vs ${legacy2.source.x})`);

console.log('\nW17 the drag preview uses the same chain axis');

{
	const start = getHandlePoint(chainB, 'bottom'); // x 475
	const end = getHandlePoint(chainC, 'top'); // x 500
	const tolerance = getConnectorAlignmentTolerance(chainB, chainC);
	assert(tolerance >= 75, `width-aware tolerance spans differing widths (${tolerance})`);
	const previewNoAxis = getEdgePreviewPath(start, end, 'bottom', 'top', { type: 'orthogonal-rounded', radius: 8, fullRadius: true, tolerance });
	const previewWithAxis = getEdgePreviewPath(start, end, 'bottom', 'top', { type: 'orthogonal-rounded', radius: 8, fullRadius: true, axisX: chainAxis, tolerance });
	assert(previewNoAxis === `M 487.5 ${start.y} L 487.5 ${end.y}`, 'preview without axis falls back to the per-edge midpoint (487.5)');
	assert(previewWithAxis === `M ${chainAxis} ${start.y} L ${chainAxis} ${end.y}`, 'preview snaps to the chain X (490)');
	assert(g2.source.x === chainAxis && g2.target.x === chainAxis, 'the committed lower edge sits on the same X as the preview');
	assert(!previewWithAxis.includes(' Q ') && !previewWithAxis.includes('NaN'), 'preview is a clean straight segment');
}

{
	const [s, t] = straightenConnectorAnchors({ x: 10, y: 0 }, { x: 20, y: 100 }, 'bottom', 'top');
	assert(s.x === 15 && t.x === 15, 'helper snaps both anchors to the shared midpoint');
	const [fs, ft] = straightenConnectorAnchors({ x: 10, y: 0 }, { x: 60, y: 100 }, 'bottom', 'top');
	assert(fs.x === 10 && ft.x === 60, 'helper leaves offsets beyond tolerance untouched');
	const [as, at] = straightenConnectorAnchors({ x: 10, y: 0 }, { x: 20, y: 100 }, 'bottom', 'top', undefined, 33);
	assert(as.x === 33 && at.x === 33, 'helper honours an explicit chain axis');
}

console.log('\nW17 short default (bezier) edges do not double back');
{
	// Gap of only 27px: a fixed 20px reach would put cp1 below cp2 and draw
	// the same span twice. The control points must stay monotonic.
	const a = node('a', 'process', 400, 50, 140, 60, 'A');
	const b = node('b', 'process', 400, 137, 140, 60, 'B');
	const g = getEdgeGeometry(a, b, { type: 'default', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' }, { index: 0, total: 1 }, [a, b]);
	const m = /^M ([-0-9.]+) ([-0-9.]+) C ([-0-9.]+) ([-0-9.]+), ([-0-9.]+) ([-0-9.]+), ([-0-9.]+) ([-0-9.]+)$/.exec(g.path);
	assert(m, 'default edge renders a cubic path');
	if (m) {
		const [, x0, y0, c1x, c1y, c2x, c2y, x1, y1] = m.map(Number);
		assert(x0 === c1x && c1x === c2x && c2x === x1, 'all four control x values share one axis');
		assert(y0 <= c1y && c1y <= c2y && c2y <= y1, 'control points are monotonic (no forward-back-forward doubling)');
	}
}

console.log('\nW17 the canonical chain axis prefers a centre that nodes actually share');
{
	// Four of five nodes share centre 500; the fifth is at 520. The majority
	// centre should win so most shapes are pixel-centred.
	const mk = (id, x, w) => node(id, 'process', x, 0, w, 60, id);
	const n1 = mk('n1', 440, 120); // 500
	const n2 = mk('n2', 440, 120); // 500
	const n3 = mk('n3', 440, 120); // 500
	const n4 = mk('n4', 440, 120); // 500
	const n5 = mk('n5', 460, 120); // 520
	const edges = [
		{ id: 'x1', source: 'n1', target: 'n2', type: 'default', sourceHandle: 'bottom', targetHandle: 'top' },
		{ id: 'x2', source: 'n2', target: 'n3', type: 'default', sourceHandle: 'bottom', targetHandle: 'top' },
		{ id: 'x3', source: 'n3', target: 'n4', type: 'default', sourceHandle: 'bottom', targetHandle: 'top' },
		{ id: 'x4', source: 'n4', target: 'n5', type: 'default', sourceHandle: 'bottom', targetHandle: 'top' }
	];
	// Stack them vertically so the edges are vertical links.
	const stack = [n1, n2, n3, n4, n5].map((n, i) => ({ ...n, position: { x: n.position.x, y: i * 100 } }));
	const axes = getAlignedAxes(stack, edges);
	assert(axes.x.get('n1') === 500 && axes.x.get('n4') === 500, 'majority centre 500 is used exactly');
	assert(axes.x.get('n5') === 500, 'the odd node joins the majority axis');
}

{
	// A tie (two centres, equal counts) falls back to the median so neither
	// side is favoured and the worst-case offset is minimised.
	const mk = (id, x) => node(id, 'process', x, 0, 140, 60, id);
	const a = mk('a', 400); // 470
	const b = mk('b', 410); // 480
	const c = mk('c', 400); // 470
	const d = mk('d', 410); // 480
	const stack = [a, b, c, d].map((n, i) => ({ ...n, position: { x: n.position.x, y: i * 100 } }));
	const edges = [
		{ id: 'e1', source: 'a', target: 'b', sourceHandle: 'bottom', targetHandle: 'top' },
		{ id: 'e2', source: 'b', target: 'c', sourceHandle: 'bottom', targetHandle: 'top' },
		{ id: 'e3', source: 'c', target: 'd', sourceHandle: 'bottom', targetHandle: 'top' }
	];
	const axes = getAlignedAxes(stack, edges);
	assert(axes.x.get('a') === 475, `tie falls back to the median (${axes.x.get('a')})`);
}

console.log(`\nW17 edge alignment: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
