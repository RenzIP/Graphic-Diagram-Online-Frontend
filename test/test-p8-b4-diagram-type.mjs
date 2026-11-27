import { mergeDSL } from '../lib/dsl/merger.js';
import { parseDSL } from '../lib/dsl/parser.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { runCommand } from '../lib/editor/commands.js';
import { buildDocumentSavePayload } from '../lib/stores/document.js';
import { isValidDiagramType } from '../lib/utils/constants.js';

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

console.log('B4 diagram_type metadata');
{
	assert(isValidDiagramType('flowchart') && isValidDiagramType('blank'), 'existing enum stays valid');
	assert(!isValidDiagramType('gantt') && !isValidDiagramType(''), 'unknown types never reach a PUT');

	const ast = parseDSL('@sequence "B4"');
	assert(ast.diagramType === 'sequence' && ast.title === 'B4', 'DSL header is parsed as metadata');
	const serialized = serializeToText({ nodes: [], edges: [] }, 'erd', 'B4');
	assert(serialized.startsWith('@erd "B4"'), 'serializer emits the @meta header');

	const merged = mergeDSL('@erd "B4"\n\nnode "Satu"', { nodes: [], edges: [] });
	assert(merged.diagramType === 'erd' && merged.title === 'B4', 'mergeDSL carries header metadata additively');
	assert(Array.isArray(merged.nodes) && Array.isArray(merged.edges), 'canvas merge shape is unchanged');
}

console.log('B4 save payload');
{
	const state = { nodes: [{ id: 'n1', type: 'process', label: 'Satu', position: { x: 10, y: 20 } }], edges: [] };
	const payload = buildDocumentSavePayload(state, 'Flowmap user', 'erd');
	assert(payload.diagram_type === 'erd', 'valid type is written as top-level PUT metadata');
	assert(!('diagram_type' in payload.content) && !('diagram_type' in payload.view), 'type never pollutes content/view');

	const legacy = buildDocumentSavePayload(state, 'Flowmap user');
	assert(!('diagram_type' in legacy), 'old callers keep the exact previous payload');
	const invalid = buildDocumentSavePayload(state, 'Flowmap user', 'gantt');
	assert(!('diagram_type' in invalid), 'invalid type is not sent to the server');
}

console.log('B4 menu command');
{
	const seen = [];
	const context = { actions: { setDiagramType: (type) => seen.push(type) }, state: {} };
	runCommand('diagram.setUsecase', context);
	runCommand('diagram.setMindmap', context);
	assert(seen.join(',') === 'usecase,mindmap', 'menu commands dispatch real type changes');
}

console.log(`B4 diagram type: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
