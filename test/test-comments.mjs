import {
	applyMention,
	findMentionedUserIds,
	getMentionQuery,
	splitMentionSegments
} from '../lib/editor/commentMentions.js';
import { commentsStore } from '../lib/stores/comments.js';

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

const members = [
	{ user_id: 'u1', username: 'andi', name: 'Andi' },
	{ user_id: 'u2', username: 'andika', name: 'Andika' },
	{ user_id: 'u3', username: 'sari.w', name: 'Sari' }
];

console.log('Comments: mention helpers');
{
	assert(findMentionedUserIds('Halo @andi, cek node ini', members).join(',') === 'u1', 'exact @username resolves to the user id');
	assert(findMentionedUserIds('Halo @andika', members).join(',') === 'u2', '@andi does not match inside @andika');
	assert(findMentionedUserIds('@ANDI dan @sari.w', members).join(',') === 'u1,u3', 'mentions are case-insensitive and allow dots');
	assert(findMentionedUserIds('tanpa mention', members).length === 0, 'plain text produces no mentions');
	assert(getMentionQuery('Halo @an', 8) === 'an', 'active query is detected before the caret');
	assert(getMentionQuery('Halo @an selesai', 5) === null, 'query is not detected when caret left the token');
	assert(getMentionQuery('email@andi', 10) === null, 'email-like @ is not treated as a mention');
	const applied = applyMention('Halo @an', members[0]);
	assert(applied.text === 'Halo @andi ' && applied.caret === applied.text.length, 'mention insertion replaces the query token');
	const segments = splitMentionSegments('Halo @andi, cek @sari.w');
	assert(segments.filter((s) => s.mention).map((s) => s.text).join(',') === '@andi,@sari.w', 'rendering marks mention segments');
	assert(segments.map((s) => s.text).join('') === 'Halo @andi, cek @sari.w', 'rendering keeps original body intact');
}

console.log('Comments: store');
{
	commentsStore.reset('doc-1');
	const t1 = '2026-12-27T04:00:00Z';
	const t2 = '2026-12-27T04:01:00Z';
	commentsStore.setItems([
		{ id: 'c2', document_id: 'doc-1', parent_id: null, body: 'kedua', created_at: t2, resolved: false },
		{ id: 'c1', document_id: 'doc-1', parent_id: null, body: 'pertama', created_at: t1, resolved: false }
	]);
	assert(commentsStore.get().items.map((c) => c.id).join(',') === 'c1,c2', 'items are sorted oldest first');
	assert(commentsStore.unresolvedCount() === 2, 'open thread count is computed');

	commentsStore.upsert({ id: 'r1', document_id: 'doc-1', parent_id: 'c1', body: 'balasan', created_at: t2, resolved: false });
	assert(commentsStore.get().items.length === 3, 'reply is added once');
	commentsStore.upsert({ id: 'r1', document_id: 'doc-1', parent_id: 'c1', body: 'balasan', created_at: t2, resolved: false });
	assert(commentsStore.get().items.length === 3, 'duplicate websocket echo does not duplicate a reply');

	commentsStore.upsert({ id: 'c1', document_id: 'doc-1', parent_id: null, body: 'pertama', created_at: t1, resolved: true });
	assert(commentsStore.get().items.find((c) => c.id === 'c1').resolved === true, 'updated root is replaced in place');
	assert(commentsStore.unresolvedCount() === 1, 'resolved thread leaves the open count');

	// A reply on a resolved thread reopens it locally, matching the server.
	commentsStore.upsert({ id: 'r2', document_id: 'doc-1', parent_id: 'c1', body: 'buka lagi', created_at: t2 });
	assert(commentsStore.get().items.find((c) => c.id === 'c1').resolved === false, 'new reply reopens the resolved root');

	commentsStore.upsert({ id: 'c1', document_id: 'doc-1', parent_id: null, body: 'pertama', created_at: t1, resolved: true });
	commentsStore.remove('c1');
	assert(commentsStore.get().items.every((c) => c.id !== 'c1' && c.parent_id !== 'c1'), 'deleting a root cascades to its replies locally');
	assert(commentsStore.get().items.some((c) => c.id === 'c2'), 'other threads are untouched');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
