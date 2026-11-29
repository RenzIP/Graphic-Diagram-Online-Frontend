// Local diagnostic only: inspect development documents without printing secrets.
import { loadE2EEnv } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const targetId = '1f3e02a8-9203-4ec5-946c-f87d34061b41';
const response = await fetch(`${config.apiUrl}/auth/login`, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({ identifier: config.email, password: config.password })
});
const session = await response.json();
if (!response.ok || !session.token) {
	console.log(`login status=${response.status}, token=${Boolean(session.token)}`);
	process.exit(1);
}
const headers = { Authorization: `Bearer ${session.token}` };
const listResponse = await fetch(`${config.apiUrl}/documents?per_page=100`, { headers });
const listJson = await listResponse.json();
const docs = Array.isArray(listJson) ? listJson : (listJson?.data ?? []);
console.log('documents=' + JSON.stringify(docs.map((doc) => ({ id: doc.id, title: doc.title, nodes: doc.content?.nodes?.length ?? null, edges: doc.content?.edges?.length ?? null }))));
for (const id of [targetId, config.documentId]) {
	const result = await fetch(`${config.apiUrl}/documents/${id}`, { headers });
	const json = await result.json();
	const content = json?.content || json?.data?.content || {};
	console.log(JSON.stringify({
		id,
		status: result.status,
		name: json?.name || json?.data?.name || json?.title || null,
		nodes: Array.isArray(content.nodes) ? content.nodes.length : null,
		edges: Array.isArray(content.edges) ? content.edges.length : null,
		pages: Array.isArray(content.pages) ? content.pages.length : null,
		topKeys: Object.keys(json || {}),
		contentKeys: Object.keys(content || {}),
		nodeTypes: [...new Set((content.nodes || []).map((node) => node.type))].slice(0, 20)
	}));
}
