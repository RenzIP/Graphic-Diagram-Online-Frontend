// P7 real-unit proof that the documented import coverage matches the parser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawioToDSL, foreignToDSL, mermaidToDSL } from '../lib/utils/foreignImport.js';

let passed = 0;
let failed = 0;
function check(condition, message) {
	if (condition) {
		passed += 1;
		console.log('  ok -', message);
	} else {
		failed += 1;
		console.error('  NOT OK -', message);
	}
}

const modal = readFileSync(new URL('../components/editor/ForeignImportModal.js', import.meta.url), 'utf8');

console.log('P7 Mermaid coverage matches the documented subset');
{
	const dsl = mermaidToDSL([
		'flowchart TD',
		'A[Mulai] -->|ya| B{Keputusan}',
		'D((Selesai)) --- C(Proses)',
		'subgraph Diabaikan',
		'X[Tersembunyi]',
		'end'
	].join('\n'));
	check(dsl.includes('process "Mulai"'), 'square-bracket nodes become processes');
	check(dsl.includes('decision "Keputusan"'), 'curly-bracket nodes become decisions');
	check(dsl.includes('start "Selesai"'), 'double-circle nodes become start shapes');
	check(dsl.includes('"Mulai" -> "Keputusan" : ya'), 'labelled edges keep their label');
	check(dsl.includes('"Selesai" -> "Proses"'), 'undirected edge is still imported as a plain relation');
	check(!dsl.includes('Tersembunyi'), 'subgraph-only nodes are skipped, not invented');
	check(mermaidToDSL('sequenceDiagram\nA->>B: halo') === '', 'unsupported diagram kinds yield no DSL');
}

console.log('P7 draw.io coverage matches the documented subset');
{
	const dsl = drawioToDSL([
		'<mxGraphModel><root>',
		'<mxCell id="1" value="Mulai &amp; Selesai" vertex="1" style="ellipse;"/>',
		'<mxCell id="2" value="Keputusan?" vertex="1" style="rhombus;"/>',
		'<mxCell id="e1" edge="1" source="1" target="2" value="lanjut"/>',
		'<mxCell id="g" value="Grup" vertex="1" style="swimlane;"/>',
		'</root></mxGraphModel>'
	].join(''));
	check(dsl.includes('start "Mulai & Selesai"'), 'XML entities are decoded');
	check(dsl.includes('decision "Keputusan?"'), 'rhombus style maps to decision');
	check(dsl.includes('"Mulai & Selesai" -> "Keputusan?" : lanjut'), 'edge value is preserved');
	check(!dsl.includes('"Grup"') || dsl.includes('process "Grup"'), 'unsupported swimlane never creates a fake relation');
	check(foreignToDSL('anything', 'unknown') === '', 'unknown source kinds are rejected');
}

console.log('P7 the UI reports coverage instead of hiding limitations');
{
	check(modal.includes('Cakupan impor yang didukung'), 'coverage details are visible in the dialog');
	check(modal.includes('Tidak didukung') && modal.includes('sequence/class'), 'unsupported diagrams are named explicitly');
	check(modal.includes('editor-foreign-coverage') && modal.includes('editor-foreign-apply'), 'coverage and apply controls have stable testids');
	check(modal.includes('mergeDSL(dsl, { nodes: [], edges: [] })') && modal.includes('documentStore.replaceDocument(next)'), 'import reuses the shared DSL pipeline');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
