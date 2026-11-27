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
run(process.execPath, ['e2e/control-tour.mjs']);
