// Audit konsumen pengaturan: setiap kunci `user_settings` harus dirujuk oleh
// kode aplikasi di luar halaman pengaturan dan definisi skemanya.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SETTINGS_KEYS } from './settingsSchema.js';

const IGNORED_DIRS = new Set(['node_modules', '.next', '.next-e2e', '.git', 'e2e', 'test', 'public']);
const SETTINGS_PAGE = 'app/(app)/settings/page.js';
const SCHEMA_FILE = 'lib/web/settingsSchema.js';

function sourceFiles(root) {
	const files = [];
	function walk(directory) {
		for (const name of readdirSync(directory)) {
			if (IGNORED_DIRS.has(name)) continue;
			const path = join(directory, name);
			if (statSync(path).isDirectory()) walk(path);
			else if (/\.(js|jsx|ts|tsx)$/.test(name)) files.push(path);
		}
	}
	walk(root);
	return files;
}

/** Peta kunci → berkas sumber yang benar-benar menyebut kunci tersebut. */
export function findSettingConsumers(root) {
	const consumers = Object.fromEntries(SETTINGS_KEYS.map((key) => [key, []]));
	for (const file of sourceFiles(root)) {
		const relative = file.slice(root.length + 1).replace(/\\/g, '/');
		if (relative === SETTINGS_PAGE || relative === SCHEMA_FILE) continue;
		const source = readFileSync(file, 'utf8');
		for (const key of SETTINGS_KEYS) {
			if (new RegExp(`\\b${key}\\b`).test(source)) consumers[key].push(relative);
		}
	}
	return consumers;
}

/** Kunci yang tidak punya konsumen nyata di luar halaman pengaturan. */
export function missingSettingConsumers(root) {
	const consumers = findSettingConsumers(root);
	return Object.entries(consumers).filter(([, files]) => files.length === 0).map(([key]) => key);
}

export { SETTINGS_KEYS };
