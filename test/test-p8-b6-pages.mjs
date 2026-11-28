// B6 unit proof: pages are optional JSON structure. A legacy document must
// keep its exact one-page serialization while multi-page documents round-trip
// pages and pageId through the existing content/view payload.
const sent = [];
class FakeWebSocket {
	static OPEN = 1;
	constructor() { this.readyState = 0; FakeWebSocket.last = this; }
	send(data) { sent.push(JSON.parse(data)); }
	close() { this.readyState = 3; }
}
globalThis.WebSocket = FakeWebSocket;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.CustomEvent = class CustomEvent {
	constructor(type, options) { this.type = type; this.detail = options?.detail; }
};
globalThis.window = { dispatchEvent() {}, addEventListener() {}, removeEventListener() {}, __gradiol_toast() {} };

const { documentStore, fromApiDocument, toDocumentContent, toDocumentView, buildReplaceDocumentMessage } = await import('../lib/stores/document.js');
const { pageStore } = await import('../lib/stores/page.js');
const {
	DEFAULT_PAGE_ID,
	DEFAULT_PAGE_NAME,
	getPageScopedState,
	getPages,
	resolveActivePageId
} = await import('../lib/utils/pages.js');
const { serializeToText } = await import('../lib/dsl/serializer.js');
const { mergeDSL } = await import('../lib/dsl/merger.js');

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) { passed += 1; console.log('  ok -', message); }
	else { failed += 1; console.error('  NOT OK -', message); }
}
function section(name) { console.log(`\n${name}`); }

const legacyContent = {
	nodes: [
		{ id: 'user', type: 'process', label: 'Pengguna', properties: {} },
		{ id: 'email', type: 'process', label: 'Kirim Email', properties: {} }
	],
	edges: [{ id: 'e1', source: 'user', target: 'email', label: 'Email', type: 'default' }]
};
const legacyView = {
	positions: { user: { x: 10, y: 20 }, email: { x: 200, y: 20 } },
	styles: {},
	routing: {}
};

section('B6 legacy documents stay one page');
const legacy = fromApiDocument(legacyContent, legacyView);
assert(!('pages' in legacy), 'legacy state has no pages key');
assert(legacy.nodes.every((node) => !('pageId' in (node.data ?? {}))), 'legacy nodes have no injected pageId');
assert(JSON.stringify(toDocumentContent(legacy)) === JSON.stringify(legacyContent), 'legacy content round-trips byte-for-byte');
assert(JSON.stringify(toDocumentView(legacy)) === JSON.stringify(legacyView), 'legacy view round-trips byte-for-byte');
assert(serializeToText(legacy) === serializeToText(fromApiDocument(legacyContent, legacyView)), 'legacy DSL text is unchanged');
assert(getPages(legacy).length === 0, 'helper reports no stored pages');
assert(getPageScopedState(legacy, DEFAULT_PAGE_ID) === legacy, 'page scoping returns the untouched legacy object');

section('B6 add, rename, move, delete and pageId stamping');
pageStore.reset();
documentStore.set(JSON.parse(JSON.stringify(legacy)));
const second = documentStore.addPage();
const stored = getPages(documentStore.get());
assert(stored.length === 2 && stored[0].name === DEFAULT_PAGE_NAME, 'first stored page is Halaman-1');
assert(second.name === 'Halaman-2' && pageStore.get() === second.id, 'adding a page activates the new tab');
assert(documentStore.get().nodes.every((node) => node.data.pageId === DEFAULT_PAGE_ID), 'existing nodes are stamped to the default page');
assert(getPageScopedState(documentStore.get(), DEFAULT_PAGE_ID).nodes.length === 2, 'default page keeps the original nodes');
assert(getPageScopedState(documentStore.get(), second.id).nodes.length === 0, 'new page starts empty');

documentStore.addNode({ id: 'b6-new', type: 'process', label: 'Halaman Dua', position: { x: 0, y: 0 } });
assert(documentStore.get().nodes.find((node) => node.id === 'b6-new').data.pageId === second.id, 'new node is stamped to the active page');
assert(getPageScopedState(documentStore.get(), DEFAULT_PAGE_ID).nodes.length === 2, 'page one does not show page two nodes');
assert(getPageScopedState(documentStore.get(), second.id).nodes.length === 1, 'page two shows its own node');
assert(getPageScopedState(documentStore.get(), DEFAULT_PAGE_ID).edges.length === 1, 'page one keeps the legacy edge');

assert(documentStore.renamePage(second.id, ' Kedua '), 'rename page succeeds');
assert(getPages(documentStore.get())[1].name === 'Kedua', 'page name is trimmed and stored');
assert(documentStore.movePage(second.id, 'left'), 'move page left succeeds');
assert(getPages(documentStore.get())[0].name === 'Kedua', 'page order changed');
assert(documentStore.movePage(second.id, 'right'), 'move page right succeeds');
assert(getPages(documentStore.get())[1].id === second.id, 'page order restored');

section('B6 serialization, wire and collaboration');
const multi = documentStore.get();
const view = toDocumentView(multi);
const content = toDocumentContent(multi);
assert(Array.isArray(view.pages) && view.pages.length === 2, 'pages are written inside view');
assert(content.nodes.every((node) => typeof node.properties.pageId === 'string'), 'pageId is written inside existing properties');
const message = buildReplaceDocumentMessage(multi, view);
assert(message.type === 'replace_document' && message.state.pages.length === 2, 'replace_document carries page metadata');
assert(message.state.view?.pages?.length === 2, 'legacy view argument still survives the message');

const remoteState = {
	nodes: [{ id: 'p2-node', type: 'process', label: 'Remote', data: { pageId: 'pB' }, position: { x: 1, y: 1 } }],
	edges: [],
	pages: [{ id: 'pB', name: 'Remote page' }]
};
documentStore.replaceRemote(remoteState);
assert(getPages(documentStore.get())[0].id === 'pB', 'remote replace applies pages');
assert(pageStore.get() !== 'pB' && resolveActivePageId(getPages(documentStore.get()), pageStore.get()) === 'pB', 'stale local tab resolves to the first stored page');
documentStore.syncDocument(documentStore.get());
assert(getPages(documentStore.get()).length === 1, 'syncDocument preserves pages');

section('B6 delete and DSL merge');
pageStore.reset();
documentStore.set(JSON.parse(JSON.stringify(legacy)));
const toDelete = documentStore.addPage();
documentStore.addNode({ id: 'b6-gone', type: 'process', label: 'Akan dihapus', position: { x: 0, y: 0 } });
assert(documentStore.deletePage(toDelete.id), 'delete page succeeds');
assert(getPages(documentStore.get()).length === 1, 'last remaining page stays');
assert(!documentStore.get().nodes.some((node) => node.id === 'b6-gone'), 'deleting a page removes its nodes');
assert(!documentStore.deletePage(DEFAULT_PAGE_ID), 'the final page cannot be deleted');

const dslState = {
	nodes: [{ id: 'n1', type: 'process', label: 'A', position: { x: 0, y: 0 }, data: { pageId: 'pB', notes: 'keep' } }],
	edges: []
};
const merged = mergeDSL('process "A"', dslState);
assert(merged.nodes[0].data.pageId === 'pB' && merged.nodes[0].data.notes === 'keep', 'DSL merge preserves pageId and other node data');

console.log(`\nB6 pages: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
