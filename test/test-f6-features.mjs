import { readFileSync } from 'node:fs';
import {
	COMMANDS,
	KEYBOARD_SHORTCUTS,
	commandsForGroup,
	getCommand,
	runCommand,
	searchCommands
} from '../lib/editor/commands.js';
import { searchObjects } from '../lib/editor/search.js';
import { selectionExportState } from '../lib/utils/exportSelection.js';
import { drawioToDSL, foreignToDSL, mermaidToDSL } from '../lib/utils/foreignImport.js';
import { mergeDSL } from '../lib/dsl/merger.js';
import { documentStore } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';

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

const root = new URL('../', import.meta.url);
const css = readFileSync(new URL('app/globals.css', root), 'utf8');
const toolbar = readFileSync(new URL('components/editor/Toolbar.js', root), 'utf8');
const exportSource = readFileSync(new URL('lib/utils/export.js', root), 'utf8');

console.log('F6 find reads labels without mutating the document');
{
	const state = {
		nodes: [
			{ id: 'n1', label: 'Mulai', data: { notes: 'catatan penting' } },
			{ id: 'n2', label: 'Selesai', data: {} }
		],
		edges: [
			{ id: 'e1', source: 'n1', target: 'n2', label: 'ya' },
			{ id: 'e2', source: 'n1', target: 'n2' }
		]
	};
	const snapshot = JSON.stringify(state);
	assert(searchObjects(state, '').length === 0, 'empty query returns nothing');
	assert(searchObjects(state, 'MULAI').map((m) => m.id).join(',') === 'n1', 'node labels match case-insensitively');
	assert(searchObjects(state, 'penting').map((m) => m.id).join(',') === 'n1', 'node notes are searchable');
	assert(searchObjects(state, 'ya').map((m) => m.id).join(',') === 'e1', 'edge labels are searchable');
	assert(searchObjects(state, 'tidak ada').length === 0, 'no match is empty');
	assert(JSON.stringify(state) === snapshot, 'search does not mutate the document');
}

console.log('F6 Mermaid and draw.io import reuse the DSL pipeline');
{
	const mermaid = [
		'flowchart TD',
		'%% komentar diabaikan',
		'A[Mulai] --> B{Keputusan}',
		'B -- ya --> C[Selesai]',
		'C -.-> A'
	].join('\n');
	const dsl = mermaidToDSL(mermaid);
	assert(dsl.startsWith('@flowchart "Mermaid"'), 'metadata is emitted');
	assert(dsl.includes('process "Mulai"') && dsl.includes('decision "Keputusan"'), 'node shapes map to DSL types');
	assert(dsl.includes('"Mulai" -> "Keputusan"'), 'edges with inline shapes are not lost');
	assert(dsl.includes('"Keputusan" -> "Selesai" : ya'), 'edge labels survive');
	assert(foreignToDSL(mermaid, 'unknown') === '', 'unknown source kind is rejected');

	const xml = [
		'<mxGraphModel><root>',
		'<mxCell id="1" value="Mulai" vertex="1" style="ellipse;"/>',
		'<mxCell id="2" value="Keputusan?" vertex="1" style="rhombus;"/>',
		'<mxCell id="3" edge="1" source="1" target="2" value="ya"/>',
		'</root></mxGraphModel>'
	].join('');
	const drawioDSL = drawioToDSL(xml);
	assert(drawioDSL.includes('start "Mulai"') && drawioDSL.includes('decision "Keputusan?"'), 'mxGraph style maps to node type');
	assert(drawioDSL.includes('"Mulai" -> "Keputusan?" : ya'), 'mxGraph edge maps to DSL');
	assert(mermaidToDSL('just text') === '' && drawioToDSL('') === '', 'empty/unsupported input yields no nodes');

	historyStore.clear();
	documentStore.clear();
	documentStore.replaceDocument(mergeDSL(dsl, { nodes: [], edges: [] }));
	assert(documentStore.get().nodes.length === 3 && documentStore.get().edges.length === 3, 'imported DSL produces a document');
	const saved = JSON.stringify(documentStore.get());
	assert(!('foreign' in documentStore.get()) && saved === JSON.stringify(JSON.parse(saved)), 'no import-only field is added');
	documentStore.clear();
	historyStore.clear();
}

console.log('F6 selection export derives an export-only subset');
{
	const state = {
		nodes: [
			{ id: 'a', label: 'A', position: { x: 0, y: 0 } },
			{ id: 'b', label: 'B', position: { x: 200, y: 0 } },
			{ id: 'c', label: 'C', position: { x: 400, y: 0 } }
		],
		edges: [
			{ id: 'ab', source: 'a', target: 'b' },
			{ id: 'bc', source: 'b', target: 'c' }
		]
	};
	const snapshot = JSON.stringify(state);
	const subset = selectionExportState(state, { nodes: ['a', 'b'], edges: ['ab', 'bc'] });
	assert(subset.state.nodes.map((n) => n.id).join(',') === 'a,b', 'only chosen nodes are exported');
	assert(subset.state.edges.map((e) => e.id).join(',') === 'ab', 'dangling edges are dropped');
	assert(subset.selection.nodes.length === 2 && subset.selection.edges.length === 1, 'DOM filter ids match the data subset');
	assert(JSON.stringify(state) === snapshot, 'subset creation does not mutate the document');
	assert(selectionExportState(state, { nodes: [], edges: [] }).state.nodes.length === 0, 'empty selection stays empty');
	assert(exportSource.includes('filterExportSelection(clone, selection)') && exportSource.includes('data-gradiol-node-id'), 'export filters rendered objects without new selectors');
}

console.log('F6 commands share the registry and are gated honestly');
{
	const calls = [];
	const ctx = {
		state: { hasObjects: true, hasSelection: true },
		actions: new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return true; } })
	};
	assert(getCommand('file.importForeign')?.label === 'Impor Mermaid / .drawio', 'foreign import menu exists');
	assert(getCommand('file.exportSelection')?.label === 'Ekspor seleksi', 'selection export menu exists');
	assert(getCommand('file.print')?.label === 'Cetak / Simpan sebagai PDF', 'print menu is named after the real browser action');
	assert(getCommand('edit.find')?.shortcut === 'Ctrl+F', 'find advertises its shortcut');
	assert(getCommand('view.presentation')?.group === 'lihat', 'presentation lives in the view menu');
	assert(searchCommands('Mermaid', ctx).some((c) => c.id === 'file.importForeign'), 'palette finds foreign import');
	assert(searchCommands('Ctrl+F', ctx).some((c) => c.id === 'edit.find'), 'palette finds find by shortcut');
	assert(commandsForGroup('sunting', ctx).some((c) => c.id === 'edit.find'), 'Sunting menu shows find when objects exist');

	const noSelection = { ...ctx, state: { hasObjects: true, hasSelection: false } };
	const empty = { ...ctx, state: { hasObjects: false, hasSelection: false } };
	assert(!getCommand('file.exportSelection').enabled(noSelection), 'selection export hides without a selection');
	assert(!getCommand('edit.find').enabled(empty), 'find hides on an empty document');
	assert(getCommand('file.print').enabled(empty), 'print remains available for an empty canvas');
	assert(runCommand('file.print', ctx) === true && calls.some((c) => c[0] === 'printDiagram'), 'print runs the injected action');
	assert(runCommand('view.presentation', ctx) === true && calls.some((c) => c[0] === 'togglePresentation'), 'presentation runs the injected action');

	const shortcuts = [...COMMANDS.map((c) => c.shortcut), ...KEYBOARD_SHORTCUTS.map((c) => c.shortcut)].filter(Boolean);
	assert(shortcuts.filter((s) => s === 'Ctrl+F').length === 2, 'find shortcut is declared once in the registry and once in the canvas sheet');
	assert(new Set(COMMANDS.map((c) => c.shortcut).filter(Boolean)).size === COMMANDS.map((c) => c.shortcut).filter(Boolean).length, 'registry shortcuts stay unique');
}

// The F6 decision was "print via the browser dialog, no PDF library". The final
// P7 spec supersedes only the last point: jspdf now powers a SEPARATE direct PDF
// download. This assertion was updated (not removed or weakened) to guard both
// truths; the print/presentation assertions below remain byte-identical.
console.log('F6 print and presentation keep the browser print pipeline');
{
	assert(css.includes('@media print') && css.includes(".editor-root .editor-canvas-surface [data-gradiol-ui='true']"), 'print stylesheet hides canvas chrome');
	assert(css.includes('.editor-root.is-presentation .editor-toolbar-shell'), 'presentation hides the toolbar');
	assert(toolbar.includes('printDiagram: () => window.print()'), 'print uses the browser print pipeline');
	const manifest = readFileSync(new URL('package.json', root), 'utf8');
	assert(/"jspdf"\s*:\s*"\d+\.\d+\.\d+"/.test(manifest), 'P7 pins jspdf to an exact version');
	assert(exportSource.includes('exportPDF') && /import\(['"]jspdf['"]\)/.test(exportSource), 'pdf download is a separate export path, not the print action');
	assert(!/window\.print\(\)/.test(exportSource), 'the PDF exporter never hijacks the print dialog');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
