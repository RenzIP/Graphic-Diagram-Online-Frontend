import { COMMANDS, getCommand, runCommand } from '../lib/editor/commands.js';
import {
	DEFAULT_UI_PREFERENCES,
	DSL_HEIGHT_MAX,
	DSL_HEIGHT_MIN,
	getUIPreference,
	normalizeDslHeight,
	writeUIPreferences
} from '../lib/editor/uiPreferences.js';
import { computeSyncStatus, mergeDSL } from '../lib/dsl/merger.js';
import { parseDSL } from '../lib/dsl/parser.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { documentStore, fromApiDocument, toDocumentContent } from '../lib/stores/document.js';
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

console.log('U6 DSL dock height is browser-local chrome');
{
	assert(DSL_HEIGHT_MIN === 120 && DSL_HEIGHT_MAX === 500, 'dock height bounds are fixed');
	assert(normalizeDslHeight(320) === 320, 'a valid stored height is kept');
	assert(normalizeDslHeight(42) === DSL_HEIGHT_MIN, 'a tiny height is clamped');
	assert(normalizeDslHeight(900) === DSL_HEIGHT_MAX, 'a large height is clamped');
	assert(normalizeDslHeight('280') === 280, 'numeric strings from storage are accepted');
	assert(normalizeDslHeight('invalid') === DEFAULT_UI_PREFERENCES.dslHeight, 'invalid values fall back to the default');
	assert(normalizeDslHeight(null) === DEFAULT_UI_PREFERENCES.dslHeight, 'a null stored height falls back to the default');
	assert(normalizeDslHeight('') === DEFAULT_UI_PREFERENCES.dslHeight, 'an empty stored height falls back to the default');

	const data = new Map();
	globalThis.localStorage = {
		getItem: (key) => (data.has(key) ? data.get(key) : null),
		setItem: (key, value) => data.set(key, String(value)),
		removeItem: (key) => data.delete(key)
	};
	writeUIPreferences({ dslHeight: normalizeDslHeight(900) });
	assert(getUIPreference('dslHeight') === DSL_HEIGHT_MAX, 'the dragged height survives a local storage round-trip');
	delete globalThis.localStorage;
}

console.log('U6 menu entries use the shared command registry');
{
	const editDsl = getCommand('extra.editDsl');
	const viewDsl = getCommand('view.dslPanel');
	assert(editDsl?.label === 'Edit DSL' && editDsl.group === 'ekstra', 'Ekstra menampilkan Edit DSL');
	assert(editDsl?.shortcut === 'Ctrl+Shift+D', 'shortcut ditampilkan pada menu Ekstra');
	assert(viewDsl?.label === 'Panel DSL' && viewDsl.group === 'lihat', 'Lihat menampilkan Panel DSL');

	const calls = [];
	const ctx = { state: {}, actions: { toggleDslPanel: () => { calls.push('toggle'); return true; } } };
	assert(runCommand('extra.editDsl', ctx) === true, 'Ekstra -> Edit DSL menjalankan aksi panel');
	assert(runCommand('view.dslPanel', ctx) === true, 'Lihat -> Panel DSL menjalankan aksi yang sama');
	assert(calls.length === 2, 'kedua entri memakai satu aksi yang sama');

	const berkas = COMMANDS.filter((command) => command.group === 'berkas').map((command) => command.label);
	assert(berkas.some((label) => label.includes('JSON / DSL')), 'Berkas mencantumkan impor JSON / DSL');
	assert(berkas.some((label) => label.includes('ASCII')), 'Berkas mencantumkan impor ASCII');
	assert(berkas.some((label) => label.includes('DSL / JSON')), 'Berkas mencantumkan ekspor DSL / JSON');
}

console.log('U6 typed DSL changes the canvas and canvas changes the DSL');
{
	const dsl = [
		'@flowchart "U6"',
		'',
		'start "Mulai"',
		'process "Langkah"',
		'end "Selesai"',
		'',
		'"Mulai" -> "Langkah"',
		'"Langkah" -> "Selesai"'
	].join('\n');
	const ast = parseDSL(dsl);
	assert(ast.nodes.length === 3 && ast.edges.length === 2, 'parser reads the edited text without changes');

	historyStore.clear();
	documentStore.set({ nodes: [], edges: [] });
	documentStore.replaceDocument(mergeDSL(dsl, { nodes: [], edges: [] }));
	assert(documentStore.get().nodes.length === 3 && documentStore.get().edges.length === 2, 'Apply menulis node dan edge ke kanvas');

	const serialized = serializeToText(documentStore.get(), 'flowchart', 'U6');
	assert(serialized.startsWith('@flowchart "U6"'), 'serializer menulis metadata diagram');
	assert(serialized.includes('process "Langkah"'), 'serializer menulis label node dari kanvas');
	assert(serialized.includes('"Mulai" -> "Langkah"'), 'serializer menulis edge dari kanvas');
	assert(computeSyncStatus(serialized, serialized) === 'synced', 'teks yang sama ditandai sinkron');
	assert(computeSyncStatus(serialized.replace('process "Langkah"', 'process "Langkah 2"'), serialized) === 'modified', 'perubahan teks ditandai belum diterapkan');

	documentStore.replaceDocument(mergeDSL(serialized.replace('process "Langkah"', 'process "Langkah 2"'), documentStore.get()));
	assert(documentStore.get().nodes.some((node) => node.label === 'Langkah 2'), 'Apply berikutnya mengubah kanvas dari DSL');
}

console.log('U6 Apply preserves visual properties from F3, F4a and U5');
{
	const visualNode = {
		id: 'n1',
		type: 'process',
		label: 'Langkah',
		position: { x: 30, y: 40 },
		width: 150,
		height: 70,
		style: { fill: '#123456', stroke: '#abcdef', shadow: true },
		data: { notes: 'jaga', perimeter: 12, visual: { rotation: 45, flipH: true } }
	};
	const targetNode = {
		id: 'n2',
		type: 'process',
		label: 'Selesai',
		position: { x: 300, y: 40 },
		width: 120,
		height: 60,
		style: { fill: '#ffffff' },
		data: { visual: { rotation: 10 } }
	};
	const visualEdge = {
		id: 'e1',
		source: 'n1',
		target: 'n2',
		type: 'bezier',
		label: '',
		style: { stroke: '#ff0000', strokeDasharray: '5,5' },
		waypoints: [{ x: 200, y: 80 }],
		markerEnd: 'arrowclosed'
	};
	const state = { nodes: [visualNode, targetNode], edges: [visualEdge] };
	const dsl = [
		'@flowchart "Visual"',
		'',
		'process "Langkah"',
		'process "Selesai"',
		'',
		'"Langkah" -> "Selesai"'
	].join('\n');
	const applied = mergeDSL(dsl, state);
	const node = applied.nodes.find((candidate) => candidate.id === 'n1');
	const edge = applied.edges.find((candidate) => candidate.id === 'e1');

	assert(node.position.x === 30 && node.width === 150, 'posisi dan ukuran node tidak tertimpa');
	assert(node.style.fill === '#123456' && node.style.shadow === true, 'gaya F4a tidak tertimpa');
	assert(node.data.notes === 'jaga' && node.data.perimeter === 12, 'data node lain tetap ada');
	assert(node.data.visual.rotation === 45 && node.data.visual.flipH === true, 'rotasi U5 dan flip F4b tetap ada');
	assert(edge.type === 'bezier' && edge.style.stroke === '#ff0000', 'tipe dan gaya edge F3 tidak tertimpa');
	assert(edge.style.strokeDasharray === '5,5' && edge.waypoints.length === 1, 'waypoint user tidak hilang');
	assert(edge.markerEnd === 'arrowclosed', 'penanda panah tetap ada');
	assert(Object.keys(node).sort().join(',') === Object.keys(visualNode).sort().join(','), 'Apply tidak menambah field top-level baru');

	const content = toDocumentContent(applied);
	const roundTrip = fromApiDocument(content, {});
	assert(roundTrip.nodes[0].data.visual.rotation === 45, 'rotasi tetap ada setelah simpan/muat DSL');
	assert(!('dslHeight' in content) && !('dslPanel' in content), 'preferensi dock tidak masuk format dokumen');
}

historyStore.clear();
documentStore.clear();

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
