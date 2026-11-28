import { diagnoseDSL } from '../lib/dsl/diagnostics.js';
import { mergeDSL } from '../lib/dsl/merger.js';
import { serializeToText } from '../lib/dsl/serializer.js';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) {
		passed += 1;
		console.log('  ok -', message);
	} else {
		failed += 1;
		console.error('  NOT OK -', message);
	}
}

function node(id, label, type = 'process', extra = {}) {
	return {
		id,
		type,
		label,
		position: { x: 10, y: 20 },
		width: 140,
		height: 60,
		style: { fill: `#${id}` },
		data: { notes: `catatan-${id}` },
		...extra
	};
}

console.log('P9 raw-text diagnostics mark the offending line without touching the parser');
{
	const clean = ['@flowchart "Integritas"', '', 'process "Mulai"', 'decision "Selesai" {', '  Target 1', '}', '', '"Mulai" -> "Selesai" : Jingga'].join('\n');
	assert(diagnoseDSL(clean).length === 0, 'canonical text produces no diagnostics');

	const unclosed = ['@flowchart "Integritas"', '', 'process "Mulai" {', '  Target 1', '', '"Mulai" -> "Selesai"'].join('\n');
	const unclosedIssues = diagnoseDSL(unclosed);
	assert(unclosedIssues.some((issue) => issue.line === 3 && issue.severity === 'error' && issue.message.includes('ditutup')), 'unterminated block reports its opening line');

	const invalidType = diagnoseDSL('@gantt "Jadwal"\nprocess "A"');
	assert(invalidType.some((issue) => issue.line === 1 && issue.severity === 'error'), 'invalid diagram type points at line 1');

	const unknown = diagnoseDSL('@flowchart "A"\nprocess "A"\nbaris yang tidak dikenal');
	assert(unknown.some((issue) => issue.line === 3 && issue.severity === 'error'), 'unknown statement is not silently swallowed');

	const duplicate = diagnoseDSL('@flowchart "A"\nprocess "Sama"\ndecision "sama"');
	assert(duplicate.some((issue) => issue.line === 3 && issue.severity === 'warning'), 'duplicate label warns on the second declaration');

	const dangling = diagnoseDSL('@flowchart "A"\nprocess "A"\n"A" -> "Hantu"');
	assert(dangling.some((issue) => issue.line === 3 && issue.severity === 'warning' && issue.message.includes('Hantu')), 'edge to an undeclared label warns on the edge line');

	const commented = diagnoseDSL('// header\n@flowchart "A" // komentar\n\nprocess "A" // bentuk\n\n"A" -> "A"');
	assert(diagnoseDSL(commented).length === 0 || diagnoseDSL(commented).every((issue) => issue.severity === 'warning'), 'blank lines and inline comments do not create false errors');
}

console.log('P9 duplicate labels keep two distinct identities and both visual states');
{
	const current = {
		nodes: [node('n1', 'Sama'), node('n2', 'sama', 'decision')],
		edges: [
			{ id: 'e1', source: 'n1', target: 'n2', type: 'bezier', waypoints: [{ x: 5, y: 6 }] }
		]
	};
	const merged = mergeDSL('@flowchart "Duplikat"\nprocess "Sama"\ndecision "sama"\n"Sama" -> "sama"', current);
	const ids = merged.nodes.map((item) => item.id);
	assert(ids.length === 2 && new Set(ids).size === 2, 'two duplicate labels produce two unique node ids');
	assert(merged.nodes.some((item) => item.id === 'n1' && item.type === 'process' && item.style.fill === '#n1'), 'first duplicate keeps its identity and style');
	assert(merged.nodes.some((item) => item.id === 'n2' && item.type === 'decision' && item.style.fill === '#n2'), 'second duplicate keeps its identity and style');
	assert(merged.edges[0].id === 'e1' && merged.edges[0].waypoints.length === 1, 'edge between duplicates reuses the existing edge and waypoints');
}

console.log('P9 deleted DSL lines remove only the named node and edge');
{
	const current = {
		nodes: [node('n1', 'A'), node('n2', 'B'), node('n3', 'C')],
		edges: [
			{ id: 'e1', source: 'n1', target: 'n2', type: 'bezier', labelOffset: 0.4, waypoints: [{ x: 1, y: 2 }] },
			{ id: 'e2', source: 'n2', target: 'n3', type: 'smooth' }
		]
	};
	const merged = mergeDSL('@flowchart "Hapus"\nprocess "A"\nprocess "B"\n"A" -> "B"', current);
	assert(merged.nodes.map((item) => item.id).join(',') === 'n1,n2', 'node C is removed while A and B remain');
	assert(merged.edges.length === 1 && merged.edges[0].id === 'e1', 'edge e2 is removed while e1 remains');
	assert(merged.edges[0].type === 'bezier' && merged.edges[0].labelOffset === 0.4 && merged.edges[0].waypoints.length === 1, 'remaining edge keeps its routing and label offset');
	assert(merged.nodes[0].data.notes === 'catatan-n1' && merged.nodes[0].style.fill === '#n1', 'remaining nodes keep visual data');
}

console.log('P9 editing a label adds a new node without damaging unrelated visuals');
{
	const current = {
		nodes: [node('n1', 'A'), node('n2', 'B')],
		edges: [{ id: 'e1', source: 'n1', target: 'n2', type: 'bezier', waypoints: [{ x: 3, y: 4 }] }]
	};
	const merged = mergeDSL('@flowchart "Ganti"\nprocess "A"\nprocess "Baru"\n"A" -> "Baru"', current);
	const renamed = merged.nodes.find((item) => item.label === 'Baru');
	assert(Boolean(renamed) && renamed.id !== 'n2', 'renamed label is a fresh node because DSL has no stable ids');
	assert(merged.nodes.find((item) => item.id === 'n1').style.fill === '#n1', 'untouched node keeps its style');
	assert(merged.edges[0].type === 'step' && merged.edges[0].source === 'n1', 'edge is re-wired to the renamed node');
	assert(merged.nodes.length === 2, 'label edit does not leave an orphan node behind');
}

console.log('P9 one Apply can keep an old edge and add a new one');
{
	const current = {
		nodes: [node('n1', 'A'), node('n2', 'B')],
		edges: [{ id: 'e1', source: 'n1', target: 'n2', type: 'bezier', labelOffset: 0.25, waypoints: [{ x: 7, y: 8 }] }]
	};
	const merged = mergeDSL('@flowchart "Campur"\nprocess "A"\nprocess "B"\nprocess "C"\n"A" -> "B"\n"B" -> "C" : Baru', current);
	const oldEdge = merged.edges.find((item) => item.source === 'n1' && item.target === 'n2');
	const newEdge = merged.edges.find((item) => item.target !== 'n2');
	assert(oldEdge?.id === 'e1' && oldEdge.type === 'bezier' && oldEdge.waypoints.length === 1, 'old edge keeps id, type and waypoints');
	assert(Boolean(newEdge) && newEdge.label === 'Baru' && newEdge.id !== 'e1', 'new edge is added with a distinct id and the DSL label');
	assert(merged.nodes.length === 3 && merged.nodes.filter((item) => item.id.startsWith('n_dsl_')).length === 1, 'only the newly named node is created');
}

console.log('P9 canonical round-trip preserves arrow form, labels and visual state');
{
	const state = {
		nodes: [node('n1', 'A'), node('n2', 'B'), node('n3', 'C')],
		edges: [
			{ id: 'e1', source: 'n1', target: 'n2', label: 'Dua arah', type: 'bezier', markerStart: 'arrowclosed', markerEnd: 'arrowclosed' },
			{ id: 'e2', source: 'n2', target: 'n3', label: 'Putus', type: 'smooth', style: { strokeDasharray: '5,5' }, labelOffset: 0.3, waypoints: [{ x: 9, y: 10 }] }
		]
	};
	const text = serializeToText(state, 'flowchart', 'Putaran');
	assert(text.includes('<->') && text.includes('-..->'), 'serializer keeps bidirectional and dotted arrow forms');
	const applied = mergeDSL(text, state);
	const again = serializeToText(applied, 'flowchart', 'Putaran');
	assert(again === text, 'text -> canvas -> text is byte-stable');
	assert(applied.edges[0].id === 'e1' && applied.edges[0].type === 'bezier', 'old edge type survives the round-trip');
	assert(applied.edges[1].labelOffset === 0.3 && applied.edges[1].waypoints.length === 1, 'waypoints and label offset survive the round-trip');
	assert(applied.nodes.every((item) => item.style.fill && item.data.notes), 'node visual data survives the round-trip');
}

console.log('P9 clearing a DSL edge label clears the stored label but not the routing');
{
	const current = {
		nodes: [node('n1', 'A'), node('n2', 'B')],
		edges: [{ id: 'e1', source: 'n1', target: 'n2', label: 'Lama', type: 'bezier', waypoints: [{ x: 1, y: 1 }] }]
	};
	const merged = mergeDSL('process "A"\nprocess "B"\n"A" -> "B"', current);
	assert(merged.edges[0].label === '', 'label text follows the DSL');
	assert(merged.edges[0].type === 'bezier' && merged.edges[0].waypoints.length === 1, 'routing is untouched when a label is cleared');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
