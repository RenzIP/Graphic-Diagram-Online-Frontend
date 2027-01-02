const sent = [];
class FakeWebSocket {
	static OPEN = 1;
	constructor(url) {
		this.url = url;
		this.readyState = 0;
		FakeWebSocket.last = this;
	}
	send(data) {
		sent.push(JSON.parse(data));
	}
	close() {
		this.readyState = 3;
	}
}
globalThis.fetch = async (url) => {
	if (String(url).includes('/ws-ticket')) {
		return { ok: true, status: 200, json: async () => ({ ticket: 'test-ticket', expires_in: 30 }) };
	}
	return { ok: true, status: 200, json: async () => ({}) };
};
globalThis.WebSocket = FakeWebSocket;
globalThis.localStorage = { getItem: (key) => (key === 'auth_token' ? 'test-token' : null), setItem() {} };
globalThis.CustomEvent = class CustomEvent {
	constructor(type, options) {
		this.type = type;
		this.detail = options?.detail;
	}
};
globalThis.window = {
	dispatchEvent() {},
	addEventListener() {},
	removeEventListener() {},
	__gradiol_toast() {}
};

const { wsClient } = await import('../lib/ws/client.js');
const { documentStore, buildMoveNodeOrderMessage, toDocumentContent } = await import('../lib/stores/document.js');
const { collaborationStore } = await import('../lib/stores/collaboration.js');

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

console.log('B5 offline queue and replay');
{
	let resyncArgs = null;
	const originalResync = documentStore.resync;
	documentStore.resync = async (id, options) => {
		resyncArgs = { id, options };
		return { version: 9 };
	};

	wsClient.pending = [];
	wsClient.documentId = null;
	wsClient.ws = null;
	assert(wsClient.send({ type: 'add_node', node: { id: 'n9' } }) === false, 'offline durable edit is queued');
	assert(wsClient.send({ type: 'cursor_move', x: 1, y: 1 }) === false, 'ephemeral cursor frame is not queued');
	assert(wsClient.send({ type: 'join_room', room_id: 'doc-1' }) === false, 'handshake is never queued');
	assert(wsClient.pending.length === 1, 'only the durable edit waits offline');

	sent.length = 0;
	wsClient.documentId = 'doc-1';
	wsClient.hasConnected = false;
	await wsClient.doConnect();
	const socket = FakeWebSocket.last;
	socket.readyState = FakeWebSocket.OPEN;
	socket.onopen();
	assert(sent.map((m) => m.type).join(',') === 'join_room,add_node', 'replay follows join_room in order');
	assert(wsClient.pending.length === 0, 'queue is drained after replay');
	assert(resyncArgs?.options?.preserveLocal === true, 'replayed edits keep the local canvas on resync');

	sent.length = 0;
	resyncArgs = null;
	wsClient.pending = [];
	wsClient.ws = null;
	wsClient.hasConnected = true;
	await wsClient.doConnect();
	const reconnectSocket = FakeWebSocket.last;
	reconnectSocket.readyState = FakeWebSocket.OPEN;
	reconnectSocket.onopen();
	assert(sent.map((m) => m.type).join(',') === 'join_room', 'a clean reconnect sends no stale frames');
	assert(resyncArgs?.options?.preserveLocal === false, 'reconnect with no queue reloads the API state');
	documentStore.resync = originalResync;
	wsClient.disconnect();
}

console.log('B5 identity and lock ownership');
{
	wsClient.dispatch({
		type: 'room_state',
		user_id: 'user-real',
		client_id: 'conn-1',
		users: [{ id: 'conn-2', name: 'Rekan' }],
		locks: { n1: 'conn-1' }
	});
	const state = collaborationStore.get();
	assert(state.identity.userId === 'user-real', 'room_state carries the real JWT user id');
	assert(state.identity.clientId === 'conn-1', 'room_state carries the connection id used by locks');
	assert(state.users.length === 1 && state.users[0].name === 'Rekan', 'legacy users list is unchanged');
	assert(state.locks.n1 === 'conn-1', 'legacy locks map is unchanged');
	collaborationStore.leaveRoom();
	assert(collaborationStore.get().identity.userId === null, 'identity is cleared on leave');
}

console.log('B5 layer order wire and remote application');
{
	documentStore.set({ nodes: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }], edges: [] });
	const message = buildMoveNodeOrderMessage(documentStore.get().nodes);
	assert(message.type === 'move_node_order', 'order message uses the new wire type');
	assert(message.node_ids.join(',') === 'n1,n2,n3', 'order message carries the full node sequence');

	let remoteMeta = null;
	const unsubscribe = documentStore.subscribe((_state, meta) => {
		remoteMeta = meta;
	});
	documentStore.reorderNodesRemote(['n3', 'n1', 'n2']);
	assert(documentStore.get().nodes.map((n) => n.id).join(',') === 'n3,n1,n2', 'remote order is applied verbatim');
	assert(remoteMeta?.remote === true, 'remote order never schedules an autosave echo');
	unsubscribe();

	documentStore.reorderNodesRemote(['n2', 'missing']);
	assert(documentStore.get().nodes.map((n) => n.id).join(',') === 'n2,n3,n1', 'unknown ids are ignored without dropping nodes');
	const content = toDocumentContent(documentStore.get());
	assert(content.nodes.map((n) => n.id).join(',') === 'n2,n3,n1', 'saved content keeps the reordered array');
}

console.log(`B5 collaboration: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
