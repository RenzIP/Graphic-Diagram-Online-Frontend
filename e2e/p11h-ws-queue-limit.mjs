// P11H real-backend E2E: prove the 200-message offline queue cap in two real
// browser tabs. A produces 201 durable edits while its socket is down; B must
// receive exactly the newest 200 after reconnect, and A keeps all 201 locally.
// Never point E2E_API_URL at production or Supabase.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const documentId = config.documentId;
const resultFile = new URL('p11h-ws-queue-limit-results.json', import.meta.url);

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
}

if (!config.apiUrl || !config.email || !config.password || !documentId || documentId === 'demo') {
	console.error('P11H queue limit E2E requires real backend settings and E2E_DOCUMENT_ID');
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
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

async function waitFor(checkFn, timeout = 30000) {
	const started = Date.now();
	while (Date.now() - started < timeout) {
		if (await checkFn()) return true;
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	return false;
}

let browser = null;
const tabs = [];
let original = null;

try {
	const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identifier: config.email, password: config.password })
	});
	const session = await loginResponse.json();
	check('p11h.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');
	auth.Authorization = `Bearer ${session.token}`;

	original = await getDocument();
	check('p11h.load-document', Array.isArray(original.content?.nodes) && Number.isFinite(original.version), `version=${original.version}`);
	if (!Array.isArray(original.content?.nodes)) throw new Error('document has no nodes');

	const launched = await launchBrowser();
	browser = launched.browser;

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
		const log = { sent: [], received: [], warnings: [], errors: [], pageError: null };
		page.on('pageerror', (error) => { log.pageError = String(error); });
		page.on('console', (message) => {
			if (message.type() === 'warning') log.warnings.push(message.text());
		});
		page.on('websocket', (socket) => {
			socket.on('framesent', (event) => {
				try {
					const parsed = JSON.parse(event.payload);
					if (parsed.type === 'add_node') log.sent.push(parsed);
				} catch {
					// Ignore non-JSON frames.
				}
			});
			socket.on('framereceived', (event) => {
				try {
					const parsed = JSON.parse(event.payload);
					if (parsed.type === 'node_added') log.received.push(parsed);
				} catch {
					// Ignore non-JSON frames.
				}
			});
		});
		await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
		await page.waitForSelector('.editor-shape-button', { timeout: 20000 });
		tabs.push({ label, context, page, log });
	}

	const [first, second] = tabs;
	const bothLive = await waitFor(async () => {
		for (const tab of tabs) {
			const live = await tab.page.evaluate(() => /Live/.test(document.querySelector('.editor-status-bar')?.textContent || ''));
			if (!live) return false;
		}
		return true;
	}, 15000);
	check('p11h.two-tabs-live', bothLive, 'both tabs show Live');

	const baselineA = await nodeIds(first.page);
	const baselineB = await nodeIds(second.page);
	check('p11h.baseline-matches', baselineA.length === baselineB.length && baselineA.length > 0,
		`A=${baselineA.length}, B=${baselineB.length}`);

	// Close abnormally so the queue is retained, then keep the browser offline
	// so the 3-second reconnect timer cannot flush it while we generate edits.
	await first.page.evaluate(() => window.__gradiol_test_socket?.close(4000));
	const offlineStatus = await waitFor(async () => first.page.evaluate(
		() => /Menghubungkan lagi|reconnecting/i.test(document.querySelector('.editor-status-bar')?.textContent || '')
	), 10000);
	check('p11h.offline-status', offlineStatus, 'offline tab reports reconnecting');
	await first.context.setOffline(true);

	const sentBefore = first.log.sent.length;
	const receivedBefore = second.log.received.length;
	await first.page.evaluate(async () => {
		const button = document.querySelector('.editor-shape-button');
		if (!button) throw new Error('shape button missing');
		for (let index = 0; index < 201; index += 1) {
			button.click();
			await new Promise((resolve) => requestAnimationFrame(resolve));
		}
	});
	const queuedIds = await waitFor(async () => (await nodeCount(first.page)) === baselineA.length + 201, 20000);
	check('p11h.local-edits-201', queuedIds, `A=${await nodeCount(first.page)}, baseline=${baselineA.length}`);
	const afterQueueIds = await nodeIds(first.page);
	const addedIds = afterQueueIds.filter((id) => !baselineA.includes(id));
	check('p11h.201-distinct-ids', addedIds.length === 201 && new Set(addedIds).size === 201,
		`added=${addedIds.length}, unique=${new Set(addedIds).size}`);
	check('p11h.no-overflow-before-201',
		first.log.warnings.filter((line) => /Offline queue full/.test(line)).length === 1,
		`warnings=${first.log.warnings.filter((line) => /Offline queue full/.test(line)).length}`);
	check('p11h.peer-still-baseline',
		(await nodeCount(second.page)) === baselineB.length && second.log.received.length === receivedBefore,
		`B=${await nodeCount(second.page)}, received=${second.log.received.length}`);
	check('p11h.nothing-sent-while-offline', first.log.sent.length === sentBefore, `sent=${first.log.sent.length}`);
	const droppedId = addedIds[0];

	await first.context.setOffline(false);
	const replayed = await waitFor(async () => second.log.received.length === receivedBefore + 200, 40000);
	check('p11h.peer-receives-200', replayed, `B received=${second.log.received.length - receivedBefore}`);
	const sentAfter = first.log.sent.length - sentBefore;
	check('p11h.sender-sends-200', sentAfter === 200, `A sent=${sentAfter}`);
	const peerIds = await nodeIds(second.page);
	check('p11h.oldest-dropped', !peerIds.includes(droppedId), `dropped=${droppedId}`);
	const kept = addedIds.slice(1).every((id) => peerIds.includes(id));
	check('p11h.newest-200-kept', kept, `${addedIds.slice(1).filter((id) => peerIds.includes(id)).length}/200 present`);
	check('p11h.sender-keeps-201', (await nodeCount(first.page)) === baselineA.length + 201,
		`A=${await nodeCount(first.page)}`);
	check('p11h.no-cursor-replay', first.log.sent.filter((frame) => frame.type === 'cursor_move').length === 0, 'cursor frames are not queued');

	await first.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	const saved = await waitFor(async () => (await getDocument()).content?.nodes?.length === baselineA.length + 201, 20000);
	check('p11h.local-edits-saved', saved, `server nodes=${(await getDocument()).content?.nodes?.length ?? 'n/a'}`);
	check('p11h.no-page-errors', tabs.every((tab) => !tab.log.pageError),
		tabs.map((tab) => tab.log.pageError || '').filter(Boolean).join(' | ') || 'none');
} catch (error) {
	check('p11h.run', false, String(error).slice(0, 500));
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
writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
console.log(`P11H queue limit E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
