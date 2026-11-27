// B5 real-backend E2E: two live tabs prove real identity, layer-order relay,
// an offline mutation queue replayed on reconnect, and API resync for edits
// missed while offline. Never point E2E_API_URL at a production database.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const documentId = config.documentId;

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
}

if (!config.apiUrl || !config.email || !config.password || !documentId || documentId === 'demo') {
	console.error('B5 collaboration E2E requires real backend settings and E2E_DOCUMENT_ID');
	writeFileSync(new URL('b5-collaboration-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
	process.exit(1);
}

const auth = { Authorization: '' };
const documentUrl = `${config.apiUrl}/documents/${documentId}`;
const getDocument = async () => (await fetch(documentUrl, { headers: auth })).json();
const putDocument = (body) => fetch(documentUrl, {
	method: 'PUT',
	headers: { ...auth, 'Content-Type': 'application/json' },
	body: JSON.stringify(body)
});
const nodeIds = (page) => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.map((element) => element.getAttribute('data-gradiol-node-id')));
const nodeCount = (page) => page.locator('[data-gradiol-node-id]').count();

async function waitFor(checkFn, timeout = 18000) {
	const started = Date.now();
	while (Date.now() - started < timeout) {
		if (await checkFn()) return true;
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	return false;
}

let browser = null;
let tabs = [];
let original = null;

try {
	const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identifier: config.email, password: config.password })
	});
	const session = await loginResponse.json();
	check('b5.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');
	auth.Authorization = `Bearer ${session.token}`;

	const meResponse = await fetch(`${config.apiUrl}/auth/me`, { headers: auth });
	const me = await meResponse.json();
	const userId = me.id ?? me.user?.id ?? me.data?.id;
	check('b5.identity-available', meResponse.ok && !!userId, `status=${meResponse.status}`);

	const base = await getDocument();
	check('b5.load-document', Array.isArray(base.content?.nodes) && Number.isFinite(base.version), `version=${base.version}`);
	if (!Array.isArray(base.content?.nodes)) throw new Error('document has no nodes');
	original = base;

	const launched = await launchBrowser();
	browser = launched.browser;
	const frames = [];

	for (let index = 0; index < 2; index += 1) {
		const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
		await context.addCookies([{
			name: 'auth_token',
			value: session.token,
			url: new URL(config.baseUrl).origin,
			sameSite: 'Lax'
		}]);
		await context.addInitScript((token) => {
			localStorage.setItem('auth_token', token);
			localStorage.setItem('user_settings', JSON.stringify({ autoSave: false, notifications: false }));
			// Harness-only wrapper: lets the test close the real socket without
			// touching app code or faking any collaboration state.
			const NativeWebSocket = window.WebSocket;
			window.WebSocket = class extends NativeWebSocket {
				constructor(...args) {
					super(...args);
					window.__gradiol_test_socket = this;
				}
			};
		}, session.token);
		const page = await context.newPage();
		const label = index === 0 ? 'A' : 'B';
		const log = { received: [], sent: [], requests: [] };
		page.on('pageerror', (error) => log.error = String(error));
		page.on('websocket', (socket) => {
			socket.on('framereceived', (event) => {
				try {
					const parsed = JSON.parse(event.payload);
					log.received.push(parsed);
					if (['room_state', 'error', 'move_node_order'].includes(parsed.type)) frames.push({ label, parsed });
				} catch {
					// Ignore non-JSON WebSocket frames from unrelated tooling.
				}
			});
			socket.on('framesent', (event) => {
				try {
					const parsed = JSON.parse(event.payload);
					log.sent.push(parsed);
					if (parsed.type === 'move_node_order' || parsed.type === 'add_node') frames.push({ label, parsed });
				} catch {
					// Ignore non-JSON frames.
				}
			});
		});
		page.on('request', (request) => {
			if (request.method() === 'GET' && request.url().includes(`/api/documents/${documentId}`)) log.requests.push('GET');
			if (request.method() === 'PUT' && request.url().includes(`/api/documents/${documentId}`)) log.requests.push('PUT');
		});
		await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
		tabs.push({ label, context, page, log });
	}

	const [first, second] = tabs;
	const bothLive = await waitFor(async () => {
		for (const tab of tabs) {
			const live = await tab.page.evaluate(() => /Live/.test(document.querySelector('.editor-status-bar')?.textContent || ''));
			if (!live) return false;
		}
		return true;
	});
	check('b5.two-tabs-live', bothLive, 'both tabs show Live');

	const gotIdentity = await waitFor(() => frames.some((frame) => frame.label === 'A' && frame.parsed.type === 'room_state'));
	const roomStates = frames.filter((frame) => frame.parsed.type === 'room_state');
	check('b5.room-state-identity', gotIdentity && roomStates.some((frame) => frame.parsed.user_id === userId && !!frame.parsed.client_id),
		`user_id matched=${roomStates.some((frame) => frame.parsed.user_id === userId)}, client_id present=${roomStates.some((frame) => !!frame.parsed.client_id)}`);
	check('b5.join-room-not-an-error', !frames.some((frame) => frame.parsed.type === 'error' && /join_room/.test(frame.parsed.message || '')),
		'no server error frame for join_room');
	const presence = await waitFor(async () => {
		for (const tab of tabs) {
			const count = Number(((await tab.page.locator('.editor-presence-count').textContent()) || '').match(/\d+/)?.[0] || 0);
			if (count < 1) return false;
		}
		return true;
	});
	check('b5.two-connections-presence', presence, 'each tab sees the other connection');

	// Layer order: move the top row down one step in A, then watch B converge.
	const orderBefore = await nodeIds(second.page);
	await first.page.locator('button[title="Panel Lapisan"]').click();
	await first.page.waitForSelector('.editor-layer-row', { timeout: 10000 });
	await first.page.locator('.editor-layer-row').first().locator('button[aria-label="Mundur satu langkah"]').click();
	const orderChanged = await waitFor(async () => (await nodeIds(first.page)).join(',') !== orderBefore.join(','));
	const orderAfter = orderChanged ? await nodeIds(first.page) : [];
	check('b5.local-layer-order', orderChanged, `before=${orderBefore.join(',')} after=${orderAfter.join(',') || 'none'}`);
	const peerConverged = await waitFor(async () => (await nodeIds(second.page)).join(',') === orderAfter.join(','));
	check('b5.remote-layer-order', orderChanged && peerConverged, 'second tab follows the reordered nodes');
	const orderMessage = frames.find((frame) => frame.label === 'B' && frame.parsed.type === 'move_node_order');
	check('b5.order-wire-relay', !!orderMessage && Array.isArray(orderMessage.parsed.node_ids),
		orderMessage ? `${orderMessage.parsed.node_ids.length} ids relayed` : 'no move_node_order frame');

	// Offline queue: add a node in A while its socket is down. B must receive
	// it only after A reconnects, and A must keep the local edit on resync.
	await first.page.evaluate(() => window.__gradiol_test_socket?.close(4000));
	const offlineStatus = await waitFor(async () => first.page.evaluate(
		() => /Menghubungkan lagi|reconnecting/i.test(document.querySelector('.editor-status-bar')?.textContent || '')
	), 10000);
	check('b5.offline-status', offlineStatus, 'offline tab reports reconnecting');
	const beforeOffline = await nodeCount(second.page);
	const beforeOfflineA = await nodeCount(first.page);
	await first.page.locator('.editor-shape-button').first().click();
	await waitFor(async () => (await nodeCount(first.page)) === beforeOfflineA + 1);
	check('b5.offline-local-edit', (await nodeCount(first.page)) === beforeOfflineA + 1, 'local edit applies while offline');
	await new Promise((resolve) => setTimeout(resolve, 1200));
	check('b5.offline-no-peer-frame', (await nodeCount(second.page)) === beforeOffline, 'peer does not see the queued frame yet');

	// The client reconnects on its own timer; no network toggle is needed.
	const replayed = await waitFor(async () => (await nodeCount(second.page)) === beforeOffline + 1, 20000);
	check('b5.queued-replay', replayed, `peer ${beforeOffline} -> ${beforeOffline + 1} after reconnect`);
	check('b5.replay-keeps-local', (await nodeCount(first.page)) === beforeOfflineA + 1, 'resync did not discard replayed local edit');
	const sentAfterReconnect = first.log.sent.filter((frame) => frame.type === 'add_node');
	check('b5.queue-was-sent', sentAfterReconnect.length >= 1, `${sentAfterReconnect.length} add_node frame(s) sent`);

	await first.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	const savedOnce = await waitFor(async () => (await getDocument()).content?.nodes?.length === beforeOfflineA + 1);
	check('b5.replayed-edit-saved', savedOnce, 'replayed local edit persists through manual save');

	// Resync: change the document through the API while A is offline. No WS
	// frame is sent, so only the reconnect resync GET can bring it back.
	await first.page.evaluate(() => window.__gradiol_test_socket?.close(4000));
	const offlineAgain = await waitFor(async () => first.page.evaluate(
		() => /Menghubungkan lagi|reconnecting/i.test(document.querySelector('.editor-status-bar')?.textContent || '')
	), 10000);
	check('b5.second-offline-status', offlineAgain, 'offline tab reports reconnecting again');
	const beforeResyncA = await nodeCount(first.page);
	const getBefore = first.log.requests.filter((entry) => entry === 'GET').length;
	const external = await getDocument();
	const externalId = 'b5-api-only';
	const nextContent = {
		...external.content,
		nodes: [...external.content.nodes, { id: externalId, type: 'process', label: 'B5 API', properties: {} }]
	};
	const nextView = {
		...(external.view || {}),
		positions: { ...(external.view?.positions || {}), [externalId]: { x: 720, y: 220 } }
	};
	const externalPut = await putDocument({
		content: nextContent,
		view: nextView,
		title: external.title,
		diagram_type: external.diagram_type
	});
	const externalDoc = await getDocument();
	check('b5.api-only-change', externalPut.ok && externalDoc.content?.nodes?.length === beforeResyncA + 1,
		`api nodes=${externalDoc.content?.nodes?.length ?? 'n/a'}, status=${externalPut.status}`);

	// The client reconnects on its own timer; no network toggle is needed.
	const resynced = await waitFor(async () => (await nodeCount(first.page)) === beforeResyncA + 1, 20000);
	check('b5.reconnect-resync', resynced, `offline tab ${beforeResyncA} -> ${beforeResyncA + 1} nodes`);
	check('b5.resync-was-get', first.log.requests.filter((entry) => entry === 'GET').length > getBefore, 'reconnect performed a document GET');
	const putsAfterResync = first.log.requests.filter((entry) => entry === 'PUT').length;
	await new Promise((resolve) => setTimeout(resolve, 1200));
	check('b5.no-autosave-echo', first.log.requests.filter((entry) => entry === 'PUT').length === putsAfterResync,
		'remote resync did not trigger an autosave echo');
	check('b5.no-page-errors', tabs.every((tab) => !tab.log.error), tabs.map((tab) => tab.log.error || '').filter(Boolean).join(' | ') || 'none');
} catch (error) {
	check('b5.run', false, String(error).slice(0, 500));
} finally {
	for (const tab of tabs) await tab.context.close().catch(() => {});
	if (browser) await browser.close().catch(() => {});
	if (original && auth.Authorization) {
		try {
			await putDocument({ content: original.content, view: original.view, title: original.title, diagram_type: original.diagram_type });
		} catch {
			// Best effort: keeps the local seed repeatable across runs.
		}
	}
}

const result = summary();
writeFileSync(new URL('b5-collaboration-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`B5 collaboration E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
