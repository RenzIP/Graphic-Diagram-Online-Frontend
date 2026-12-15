// P6 real-unit proof for the expanded template gallery and render-only themes.
import assert from 'node:assert/strict';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';
import { TEMPLATE_GALLERY, createTemplateState } from '../lib/utils/templateGallery.js';
import { isRegisteredShapeType } from '../lib/utils/shapeCatalog.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { mergeDSL } from '../lib/dsl/merger.js';
import { getDiagramThemeDefaults } from '../lib/utils/nodeStyle.js';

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

console.log('P6 keeps legacy template ids and adds the full requested gallery');
{
	// C1 mengganti isi template agar sesuai judulnya. ID tetap, jumlah node/edge
	// mengikuti representasi baru yang dibuktikan di docs/TEMPLATE-REPORT.md.
	const shapes = { flowchart: [10, 10], erd: [4, 3], usecase: [7, 5], sequence: [16, 6], mindmap: [13, 12] };
	for (const [id, [nodes, edges]] of Object.entries(shapes)) {
		check(DIAGRAM_TEMPLATES[id]?.nodes.length === nodes && DIAGRAM_TEMPLATES[id]?.edges.length === edges, `${id} has the C1 representation`);
	}
	const allIds = ['flowchart', 'orgchart', 'erd', 'network', 'sequence', 'bpmn', 'wireframe', 'mindmap', 'usecase'];
	for (const id of allIds) {
		const template = DIAGRAM_TEMPLATES[id];
		check(template && template.nodes.length >= 4 && template.edges.length >= 3, `${id} is a usable template`);
		const ids = new Set(template.nodes.map((node) => node.id));
		check(ids.size === template.nodes.length, `${id} has unique node ids`);
		check(template.edges.every((edge) => ids.has(edge.source) && ids.has(edge.target)), `${id} edges reference real nodes`);
		check(template.nodes.every((node) => isRegisteredShapeType(node.type)), `${id} uses only registered shapes`);
		check(template.nodes.every((node) => Number.isFinite(node.position?.x) && Number.isFinite(node.position?.y)), `${id} has finite positions`);
	}
	const names = ['flowchart', 'orgchart', 'erd', 'network', 'sequence', 'bpmn', 'wireframe', 'mindmap'];
	check(names.every((id) => TEMPLATE_GALLERY.some((item) => item.id === id)), 'all eight requested gallery entries are listed');
	check(TEMPLATE_GALLERY.length === Object.keys(DIAGRAM_TEMPLATES).length, 'gallery still mirrors the whole registry');
	check(TEMPLATE_GALLERY.every((item) => item.name && item.name !== item.id && item.nodeCount > 0), 'every card has a display name and counts');
}

console.log('P6 templates stay immutable and round-trip through DSL');
{
	const registryBefore = JSON.stringify(DIAGRAM_TEMPLATES);
	for (const id of ['orgchart', 'network', 'bpmn', 'wireframe']) {
		const copy = createTemplateState(id);
		assert.notEqual(copy, DIAGRAM_TEMPLATES[id]);
		copy.nodes[0].position.x = -9999;
		const state = createTemplateState(id);
		const text = serializeToText(state, 'flowchart', id);
		const merged = mergeDSL(text, state);
		const labels = new Set(state.nodes.map((node) => node.label));
		check(merged.nodes.length === state.nodes.length && merged.nodes.every((node) => labels.has(node.label)), `${id} survives serialize → apply DSL`);
	}
	check(JSON.stringify(DIAGRAM_TEMPLATES) === registryBefore, 'applying copies never mutates the registry');
	check(createTemplateState('missing-template') === null, 'unknown ids are still rejected');
}

console.log('P6 themes are render defaults only');
{
	const keys = ['quiet', 'blueprint', 'mono', 'pastel'];
	check(Object.keys(getDiagramThemeDefaults('quiet')).length === 0, 'quiet keeps the frozen legacy palette');
	for (const key of keys.slice(1)) {
		const defaults = getDiagramThemeDefaults(key);
		check(Object.keys(defaults).every((field) => field === 'fill' || field === 'stroke'), `${key} only injects fill/stroke`);
		check(Boolean(defaults.fill && defaults.stroke), `${key} still produces a usable preview`);
	}
	const state = createTemplateState('wireframe');
	const before = JSON.stringify(state.nodes.map((node) => node.style ?? {}));
	getDiagramThemeDefaults('pastel');
	check(JSON.stringify(state.nodes.map((node) => node.style ?? {})) === before, 'theme lookup never writes node styles');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
