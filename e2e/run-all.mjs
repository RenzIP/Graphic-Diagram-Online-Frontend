// Sequential gate runner without shell && (PowerShell compatibility).
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

function run(command, args) {
	console.log(`\n> ${command} ${args.join(' ')}`);
	const result = spawnSync(command, args, { stdio: 'inherit', shell: false });
	if (result.error) throw result.error;
	if (result.status !== 0) process.exit(result.status ?? 1);
}

const unitTests = readdirSync(new URL('../test/', import.meta.url))
	.filter((name) => name.endsWith('.mjs'))
	.sort()
	.map((name) => `test/${name}`);
run(process.execPath, ['--test', ...unitTests]);

const browserTests = readdirSync(new URL('./', import.meta.url))
	.filter((name) => name.endsWith('.mjs') && /^(c[3-5]-|control-tour|k\d+-|p\d+-|w\d+-)/.test(name))
	.sort()
	.map((name) => `e2e/${name}`);
for (const test of browserTests) run(process.execPath, [test]);

// Opt-in because it needs the separate development backend/frontend on
// 8081/3001. See docs/RUNBOOK.md and e2e/backend-real.mjs.
if (process.env.E2E_BACKEND === '1') {
	run(process.execPath, ['e2e/auth-cors.mjs']);
	run(process.execPath, ['e2e/admin-real.mjs']);
	run(process.execPath, ['e2e/backend-real.mjs']);
	run(process.execPath, ['e2e/b1-contract.mjs']);
	run(process.execPath, ['e2e/b2-restore.mjs']);
	run(process.execPath, ['e2e/b3-conflict.mjs']);
	run(process.execPath, ['e2e/b4-diagram-type.mjs']);
	run(process.execPath, ['e2e/b5-collaboration.mjs']);
	run(process.execPath, ['e2e/b6-pages.mjs']);
	run(process.execPath, ['e2e/p11h-conflict-reload.mjs']);
	run(process.execPath, ['e2e/p11h-multi-page-restore.mjs']);
	run(process.execPath, ['e2e/p11h-ws-queue-limit.mjs']);
	run(process.execPath, ['e2e/p11i-shortcuts.mjs']);
	run(process.execPath, ['e2e/p11j-menu-dialogs.mjs']);
	run(process.execPath, ['e2e/p11k-layers-retry.mjs']);
	run(process.execPath, ['e2e/p11l-control-matrix.mjs']);
	run(process.execPath, ['e2e/p11m-focus-audit.mjs']);
	run(process.execPath, ['e2e/oauth-smoke.mjs']);
}
