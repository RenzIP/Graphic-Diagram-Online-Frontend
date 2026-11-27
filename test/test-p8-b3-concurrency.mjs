import { documentStore } from '../lib/stores/document.js';
import {
	backupConflictDraft,
	conflictBackupKey,
	conflictDetails,
	formatIfMatch,
	isConflictError
} from '../lib/utils/concurrency.js';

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

console.log('B3 If-Match and conflict helpers');
{
	assert(formatIfMatch(7) === '"7"', 'revision is formatted as an ETag');
	assert(formatIfMatch(null) === undefined && formatIfMatch(undefined) === undefined, 'no revision sends no If-Match');

	const conflict = {
		status: 409,
		data: {
			code: 'CONFLICT',
			message: 'document changed since revision 7',
			details: { expected_version: 7, current_version: 8 }
		}
	};
	assert(isConflictError(conflict), 'HTTP 409 is recognized as a conflict');
	assert(isConflictError({ data: { code: 'CONFLICT' } }), 'legacy conflict code is recognized');
	assert(!isConflictError({ status: 500, data: { code: 'INTERNAL_ERROR' } }), 'other errors do not open the dialog');

	const details = conflictDetails(conflict);
	assert(details.expected === 7 && details.current === 8, 'both revisions survive the API payload');
	assert(details.message.includes('revision 7'), 'the honest server message is kept');
	assert(conflictDetails({}).expected === null && conflictDetails({}).current === null, 'missing details stay null');

	assert(conflictBackupKey('doc-1') === 'diagram-doc-1-conflict-backup', 'backup key is predictable');
	const previousWindow = globalThis.window;
	const stored = {};
	globalThis.window = { localStorage: { setItem: (key, value) => { stored[key] = value; } } };
	const key = backupConflictDraft('doc-1', { nodes: [{ id: 'kept' }] }, { expected: 7, current: 8 });
	assert(key === conflictBackupKey('doc-1'), 'a deliberate reload writes a local backup');
	const backup = JSON.parse(stored[key]);
	assert(backup.state.nodes[0].id === 'kept', 'the rejected local canvas is preserved');
	assert(backup.expectedVersion === 7 && backup.currentVersion === 8, 'backup records both revisions');
	if (previousWindow === undefined) delete globalThis.window;
	else globalThis.window = previousWindow;
}

console.log('B3 store revision and remote provenance');
{
	documentStore.clear();
	documentStore.setRevision(4);
	assert(documentStore.getRevision() === 4, 'setRevision tracks the loaded revision');
	assert(formatIfMatch(documentStore.getRevision()) === '"4"', 'tracked revision becomes If-Match');

	const seen = [];
	const unsubscribe = documentStore.subscribe((state, meta) => seen.push(Boolean(meta?.remote)));
	documentStore.addNodeRemote({ id: 'remote-1', type: 'process', position: { x: 0, y: 0 } });
	documentStore.addNode({ id: 'local-1', type: 'process', position: { x: 0, y: 0 } });

	assert(seen[seen.length - 2] === true, 'inbound remote edit is marked remote');
	assert(seen[seen.length - 1] === false, 'local edit stays local and may autosave');
	unsubscribe();

	documentStore.replaceDocument({ nodes: [], edges: [] }, {}, 9);
	assert(documentStore.getRevision() === 9, 'version restore advances the tracked revision');
	documentStore.setRevision(null);
	assert(documentStore.getRevision() === null, 'local documents have no server revision');
	documentStore.clear();
}

console.log(`B3 concurrency: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
