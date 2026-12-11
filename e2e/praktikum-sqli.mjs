// Praktikum SQL Injection: observasi non-destruktif pada endpoint admin/users.
// Hanya memakai backend development 8081 dan database lokal.
// Kata sandi dibaca dari .env.e2e.backend yang git-ignored; tidak dicetak.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const outDir = new URL('./screens/praktikum-sqli/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const fase = process.env.SQLI_FASE === 'retest' ? 'retest' : 'awal';
const evidence = { dibuat: new Date().toISOString(), fase, api: config.apiUrl, versi: 'badge-1', kasus: [], tangkapan: [] };

if (!config.apiUrl || !config.adminPassword) {
	console.error('Konfigurasi admin tidak lengkap.');
	process.exit(1);
}

async function api(path, { method = 'GET', body, token } = {}) {
	const headers = { 'Content-Type': 'application/json' };
	if (token) headers.Authorization = `Bearer ${token}`;
	const started = Date.now();
	const response = await fetch(`${config.apiUrl}${path}`, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const raw = await response.text();
	let data = null;
	try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
	return { status: response.status, ok: response.ok, data, ms: Date.now() - started, rawLength: raw.length };
}

const login = await api('/auth/login', {
	method: 'POST',
	body: { identifier: config.adminEmail, password: config.adminPassword }
});
const token = login.data?.token || login.data?.data?.token;
if (!token) {
	console.error(`Login admin gagal: HTTP ${login.status}`);
	process.exit(1);
}

async function listUsers(query) {
	const params = new URLSearchParams(query);
	const result = await api(`/admin/users?${params.toString()}`, { token });
	const payload = result.data?.data ?? result.data;
	const rows = Array.isArray(payload) ? payload : [];
	const total = result.data?.total ?? rows.length;
	return {
		status: result.status,
		ok: result.ok,
		total: Number(total),
		rows: rows.length,
		code: result.data?.code || null,
		message: result.data?.message || null,
		ms: result.ms
	};
}

const baseline = await listUsers({ limit: '1', offset: '0' });
evidence.baseline = baseline;

const cases = [
	{
		id: 'TC-01',
		jenis: 'Positive Test',
		input: 'admin',
		query: { q: 'admin', limit: '5', offset: '0', sort: 'username', order: 'asc' }
	},
	{
		id: 'TC-02',
		jenis: 'Negative Test',
		input: 'zzz-tidak-ada-9f3c',
		query: { q: 'zzz-tidak-ada-9f3c', limit: '5', offset: '0' }
	},
	{
		id: 'TC-03',
		jenis: 'Special Character Test',
		input: "'",
		query: { q: "'", limit: '5', offset: '0' }
	},
	{
		id: 'TC-04',
		jenis: 'Boolean-Oriented Injection Test',
		input: "' OR '1'='1' --",
		query: { q: "' OR '1'='1' --", limit: '5', offset: '0' }
	},
	{
		id: 'TC-05',
		jenis: 'Tambahan: wildcard %',
		input: '%',
		query: { q: '%', limit: '5', offset: '0' }
	},
	{
		id: 'TC-06',
		jenis: 'Tambahan: wildcard _',
		input: '_',
		query: { q: '_', limit: '5', offset: '0' }
	}
];

for (const item of cases) {
	const result = await listUsers(item.query);
	evidence.kasus.push({ ...item, hasil: result });
}

// Tangkapan layar halaman /admin dengan field pencarian yang diuji.
const { browser } = await launchBrowser();
try {
	const origin = new URL(config.baseUrl).origin;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addCookies([{ name: 'auth_token', value: token, url: origin, sameSite: 'Lax' }]);
	await context.addInitScript((value) => localStorage.setItem('auth_token', value), token);
	const page = await context.newPage();
	await page.goto(`${origin}/admin`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('admin-overview').waitFor({ state: 'visible', timeout: 30000 });
	await page.getByTestId('admin-tab-users').click();
	await page.locator('[data-testid="admin-search"]').waitFor({ state: 'visible', timeout: 20000 });
	await page.waitForTimeout(800);

	const shot = async (name, input) => {
		const search = page.locator('[data-testid="admin-search"]');
		await search.fill(input);
		await page.waitForTimeout(1200);
		const badge = await stampBadge(name);
		const target = fileURLToPath(new URL(name, outDir));
		await page.screenshot({ path: target, fullPage: true });
		const sha256 = createHash('sha256').update(readFileSync(target)).digest('hex');
		const rows = await page.locator('[data-testid^="admin-row-users-"]').count();
		const empty = await page.locator('[data-testid="admin-empty-state"]').count();
		evidence.tangkapan.push({ berkas: `e2e/screens/praktikum-sqli/${name}`, input, baris: rows, keadaanKosong: empty > 0, badge, waktu: new Date().toISOString(), sha256 });
	};

	// Overlay bukti: menandai setiap tangkapan layar dengan fase dan waktu eksekusi
	// yang sebenarnya, sehingga hasil retest tidak dapat tertukar dengan hasil awal.
	const stampBadge = async (label) => {
		const now = new Date();
		const stamp = `${now.toISOString().slice(0, 19).replace('T', ' ')}.${String(now.getMilliseconds()).padStart(3, '0')} UTC`;
		const text = `PRAKTIKUM SQLi • FASE ${fase.toUpperCase()}\n${label}\nDIAMBIL ${stamp}`;
		await page.evaluate((value) => {
			let badge = document.getElementById('sqli-evidence-badge');
			if (!badge) {
				badge = document.createElement('div');
				badge.id = 'sqli-evidence-badge';
				badge.setAttribute('aria-hidden', 'true');
				badge.style.cssText = 'position:fixed;right:24px;bottom:24px;z-index:2147483647;pointer-events:none;background:#111827;color:#f9fafb;font:600 11px/1.6 ui-monospace,Consolas,monospace;padding:8px 12px;border-radius:6px;border:1px solid #4b5563;white-space:pre;text-align:right;box-shadow:0 4px 12px rgba(0,0,0,.45)';
				document.body.appendChild(badge);
			}
			badge.textContent = value;
		}, text);
		return text;
	};

	await stampBadge('00-fitur-admin-users.png');
	await page.screenshot({ path: fileURLToPath(new URL('00-fitur-admin-users.png', outDir)), fullPage: true });
	evidence.tangkapan.push({ berkas: 'e2e/screens/praktikum-sqli/00-fitur-admin-users.png', input: '(kosong)', baris: await page.locator('[data-testid^="admin-row-users-"]').count(), badge: await page.evaluate(() => document.getElementById('sqli-evidence-badge')?.textContent || ''), waktu: new Date().toISOString(), sha256: createHash('sha256').update(readFileSync(fileURLToPath(new URL('00-fitur-admin-users.png', outDir)))).digest('hex') });
	if (fase === 'retest') {
		await shot('rt-01-positif.png', 'admin');
		await shot('rt-02-negatif.png', 'zzz-tidak-ada-9f3c');
		await shot('rt-03-apostrof.png', "'");
		await shot('rt-04-injeksi.png', "' OR '1'='1' --");
	} else {
		await shot('01-tc01-positif.png', 'admin');
		await shot('02-tc02-negatif.png', 'zzz-tidak-ada-9f3c');
		await shot('03-tc03-apostrof.png', "'");
		await shot('04-tc04-injeksi.png', "' OR '1'='1' --");
	}
	await context.close();
} finally {
	await browser.close();
}

// Bukti bahwa retest benar-benar eksekusi terpisah: bandingkan hash TC dan RT.
if (fase === 'retest') {
	const awalPath = fileURLToPath(new URL('hasil-awal.json', outDir));
	if (existsSync(awalPath)) {
		const awal = JSON.parse(readFileSync(awalPath, 'utf8'));
		const awalCapture = Array.isArray(awal.tangkapan) ? awal.tangkapan : [];
		evidence.perbandingan = evidence.tangkapan.map((item, index) => {
			const pair = awalCapture[index] || {};
			return {
				tc: pair.berkas || null,
				rt: item.berkas,
				input: item.input,
				hashTc: pair.sha256 || null,
				hashRt: item.sha256 || null,
				hashBerbeda: Boolean(pair.sha256) && pair.sha256 !== item.sha256
			};
		});
	}
}

writeFileSync(fileURLToPath(new URL(`hasil-${fase}.json`, outDir)), `${JSON.stringify(evidence, null, 2)}\n`);
console.log(JSON.stringify({
	login: login.status,
	baseline,
	kasus: evidence.kasus.map((item) => ({
		id: item.id,
		input: item.input,
		status: item.hasil.status,
		total: item.hasil.total,
		rows: item.hasil.rows,
		message: item.hasil.message
	})),
	tangkapan: evidence.tangkapan
}, null, 2));
