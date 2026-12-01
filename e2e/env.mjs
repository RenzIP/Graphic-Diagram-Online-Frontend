// Shared browser test setup. Browser-only module: never imported by the app bundle.
// Credentials come from environment variables or an ignored .env.e2e file.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const TEMP_ROOT = 'D:\\gradiol-temp';
mkdirSync(TEMP_ROOT, { recursive: true });
process.env.TEMP = TEMP_ROOT;
process.env.TMP = TEMP_ROOT;
process.env.npm_config_cache = `${TEMP_ROOT}\\npm-cache`;
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --max-old-space-size=4096`.trim();

const DEFAULT_EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

function parseEnvFile(file) {
	const values = {};
	if (!existsSync(file)) return values;
	for (const rawLine of readFileSync(file, 'utf8').split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith('#')) continue;
		const separator = line.indexOf('=');
		if (separator < 1) continue;
		const key = line.slice(0, separator).trim();
		let value = line.slice(separator + 1).trim();
		if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
			value = value.slice(1, -1);
		}
		values[key] = value;
	}
	return values;
}

export function loadE2EEnv(envFile = new URL('../.env.e2e', import.meta.url)) {
	const fromFile = parseEnvFile(envFile);
	const get = (key, fallback = '') => (process.env[key] ?? fromFile[key] ?? fallback);
	return {
		baseUrl: get('E2E_BASE_URL', 'http://localhost:3000/editor/demo'),
		email: get('E2E_EMAIL'),
		password: get('E2E_PASSWORD'),
		apiUrl: get('E2E_API_URL', ''),
		wsUrl: get('E2E_WS_URL', ''),
		browserPath: get('E2E_BROWSER_PATH', DEFAULT_EDGE),
		documentId: get('E2E_DOCUMENT_ID', 'demo'),
		// ADM-0: akun admin development. Kata sandi hanya dibaca dari lingkungan
		// proses atau .env.e2e.backend yang git-ignored, tidak pernah dicetak.
		adminEmail: get('E2E_ADMIN_EMAIL', 'gradiol-e2e-admin@example.invalid'),
		adminPassword: get('E2E_ADMIN_PASSWORD')
	};
}

export async function launchBrowser() {
	const config = loadE2EEnv();
	const options = { headless: true };
	if (process.env.E2E_BROWSER === 'chrome') {
		options.channel = 'chrome';
	} else if (existsSync(config.browserPath)) {
		options.executablePath = config.browserPath;
	} else {
		options.channel = 'msedge';
	}
	return { browser: await chromium.launch(options), config };
}

export function textOf(element) {
	return (element?.textContent || '').replace(/\s+/g, ' ').trim();
}
