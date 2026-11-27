import { extractVersionList, extractRestoredDocument } from '../lib/utils/versionHistory.js';
import { documentStore, fromApiDocument, buildReplaceDocumentMessage } from '../lib/stores/document.js';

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

console.log('B2 version response envelopes');
{
	const versions = [{ id: 'v1', version: 3, content: { nodes: [], edges: [] }, view: {} }];
	assert(extractVersionList({ data: versions }).length === 1, 'unwrapped API body keeps its data array');
	assert(extractVersionList(versions).length === 1, 'bare array is accepted');
	assert(extractVersionList({ data: { data: versions } }).length === 1, 'legacy double envelope is accepted');
	assert(extractVersionList({ message: 'no versions' }).length === 0, 'junk gives an empty list, not a crash');

	const restored = { id: 'doc', version: 4, content: { nodes: [], edges: [] }, view: { positions: {} } };
	assert(extractRestoredDocument(restored) === restored, 'restore response is already unwrapped');
	assert(extractRestoredDocument({ data: restored }) === restored, 'legacy wrapped restore response is accepted');
	assert(extractRestoredDocument({ message: 'missing' }) === null, 'missing document is reported as null');
}

console.log('B2 restore maps content and view through the shared pipeline');
{
	const content = { nodes: [{ id: 'n1', type: 'process', label: 'Node', properties: { locked: true } }], edges: [] };
	const view = {
		positions: { n1: { x: 321, y: 654 } },
		styles: { n1: { fill: '#123456' } },
		routing: {}
	};
	const next = fromApiDocument(content, view);
	assert(next.nodes[0].position.x === 321 && next.nodes[0].position.y === 654, 'position from view is restored');
	assert(next.nodes[0].style?.fill === '#123456', 'style from view is restored');
	assert(next.nodes[0].locked === true, 'node property survives the round trip');

	const message = buildReplaceDocumentMessage(next, view);
	assert(message.type === 'replace_document', 'broadcast keeps the legacy message type');
	assert(message.state.view === view, 'view is included in replace_document when available');
	assert(message.state.nodes[0].position.x === 321, 'broadcast state keeps restored positions');

	const legacy = buildReplaceDocumentMessage(next);
	assert(legacy.state.view === undefined, 'callers without a view keep the old message shape');

	documentStore.clear();
	documentStore.replaceDocument(next, view);
	assert(documentStore.get().nodes[0].position.x === 321, 'store applies restored position locally');
	documentStore.clear();
}

console.log(`B2 version history: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
