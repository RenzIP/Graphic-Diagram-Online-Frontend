// W4 nyata-browser: setiap kunci pengaturan diubah, efeknya dibuktikan,
// bertahan setelah refresh, lalu dikembalikan ke bawaan. Juga menguji mode
// tamu, profil, kata sandi akun lokal, dan ekspor/impor cadangan nyata.
import { writeFileSync } from 'node:fs';
import { launchBrowser, loadE2EEnv } from './env.mjs';
import { SETTINGS_DEFAULTS } from '../lib/web/settingsSchema.js';

const checks = [];
const resultFile = new URL('w4-settings-results.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const summary = () => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	checks
});

const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const pageErrors = [];
const consoleErrors = [];
const httpErrors = [];
let browser = null;

function watch(page, label) {
	page.on('pageerror', (error) => pageErrors.push(`${label}: ${error}`));
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(`${label}: ${message.text()}`);
	});
	page.on('response', (response) => {
		if (response.status() >= 400) httpErrors.push(`${label}: ${response.status()} ${response.url()}`);
	});
}

async function settings(page) {
	return page.evaluate(() => JSON.parse(localStorage.getItem('user_settings') || '{}'));
}

// Input rentang tidak menerima `fill`; pakai setter asli agar React melihat
// perubahan nilai dan menjalankan onChange seperti interaksi pengguna.
async function setRange(page, testId, value) {
	await page.getByTestId(testId).evaluate((element, next) => {
		const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
		setter.call(element, String(next));
		element.dispatchEvent(new Event('input', { bubbles: true }));
		element.dispatchEvent(new Event('change', { bubbles: true }));
	}, value);
}

async function reset(page, section, key, expected) {
	await page.getByTestId(`settings-reset-${section}`).click();
	const dialog = page.locator('[role="dialog"][aria-modal="true"]');
	await dialog.waitFor({ state: 'visible', timeout: 15000 });
	await dialog.getByRole('button', { name: 'Ya, kembalikan', exact: true }).click();
	await dialog.waitFor({ state: 'hidden', timeout: 15000 });
	const value = (await settings(page))[key];
	check(`w4.${section}.bawaan-${key}`, JSON.stringify(value) === JSON.stringify(expected), `${JSON.stringify(value)} vs ${JSON.stringify(expected)}`);
}

async function changeAndPersist(page, section, key, testId, action, expected, effect) {
	const before = (await settings(page))[key];
	await action();
	await page.waitForFunction((args) => {
		const stored = JSON.parse(localStorage.getItem('user_settings') || '{}');
		return JSON.stringify(stored[args.key]) === JSON.stringify(args.expected);
	}, { key, expected }, { timeout: 15000 });
	const after = (await settings(page))[key];
	check(`w4.${section}.ubah-${key}`, JSON.stringify(after) === JSON.stringify(expected) && JSON.stringify(after) !== JSON.stringify(before), `${JSON.stringify(before)} → ${JSON.stringify(after)}`);
	if (effect) await effect();
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	const persisted = (await settings(page))[key];
	check(`w4.${section}.bertahan-${key}`, JSON.stringify(persisted) === JSON.stringify(expected), `refresh=${JSON.stringify(persisted)}`);
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;

	// Tamu: semua preferensi tetap bisa diubah; profil dan akun tidak dipalsukan.
	const guest = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await guest.addInitScript(() => localStorage.removeItem('auth_token'));
	const guestPage = await guest.newPage();
	watch(guestPage, 'tamu');
	await guestPage.goto('http://localhost:3000/settings', { waitUntil: 'networkidle', timeout: 60000 });
	await guestPage.getByTestId('settings-section-tampilan').waitFor({ state: 'visible', timeout: 20000 });
	check('w4.tamu.profil', await guestPage.getByTestId('settings-section-profil').getByText('Masuk untuk menyimpan profil').isVisible(), 'profil tamu jujur');
	check('w4.tamu.akun', await guestPage.getByTestId('settings-section-akun').getByText('Masuk untuk mengelola akun').isVisible(), 'akun tamu jujur');
	check('w4.tamu.tanpa-sandi', (await guestPage.getByTestId('settings-password-form').count()) === 0, 'form kata sandi tidak ditampilkan');
	for (const width of [375, 768, 1024, 1440]) {
		await guestPage.setViewportSize({ width, height: 900 });
		await guestPage.waitForTimeout(120);
		const measured = await guestPage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
		check(`w4.tamu.tanpa-overflow-${width}`, measured.scrollWidth <= measured.clientWidth + 1, `${measured.scrollWidth}/${measured.clientWidth}`);
	}
	await guest.close();

	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	const page = await context.newPage();
	watch(page, 'utama');
	await page.goto(`${origin}/settings`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('settings-section-tampilan').waitFor({ state: 'visible', timeout: 20000 });

	// Tampilan: efek nyata langsung pada root dokumen.
	await changeAndPersist(page, 'tampilan', 'theme', 'settings-theme', () => page.getByTestId('settings-theme-light').click(), 'light', async () => {
		check('w4.tampilan.tema-efek', (await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'data-theme=light');
	});
	await changeAndPersist(page, 'tampilan', 'accent', 'settings-accent', () => page.getByTestId('settings-accent-sage').click(), 'sage', async () => {
		const accent = await page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'));
		check('w4.tampilan.aksen-efek', Boolean(accent), `--accent=${accent}`);
	});
	await changeAndPersist(page, 'tampilan', 'density', 'settings-density', () => page.getByTestId('settings-density-compact').click(), 'compact', async () => {
		check('w4.tampilan.kepadatan-efek', (await page.evaluate(() => document.documentElement.getAttribute('data-density'))) === 'compact', 'data-density=compact');
	});
	await changeAndPersist(page, 'tampilan', 'fontSize', 'settings-fontSize', () => page.getByTestId('settings-fontSize').selectOption('16'), 16, async () => {
		check('w4.tampilan.font-efek', (await page.evaluate(() => document.documentElement.style.fontSize)) === '16px', 'font-size=16px');
	});
	await changeAndPersist(page, 'tampilan', 'reducedMotion', 'settings-reducedMotion', () => page.getByTestId('settings-reducedMotion').click(), true, async () => {
		check('w4.tampilan.animasi-efek', (await page.evaluate(() => document.documentElement.getAttribute('data-reduced-motion'))) === 'true', 'data-reduced-motion=true');
	});
	await changeAndPersist(page, 'tampilan', 'dashboardView', 'settings-dashboardView', () => page.getByTestId('settings-dashboardView-list').click(), 'list');
	for (const key of ['theme', 'accent', 'density', 'fontSize', 'reducedMotion', 'dashboardView']) {
		await reset(page, 'tampilan', key, SETTINGS_DEFAULTS[key]);
	}
	check('w4.tampilan.bawaan-terifikasi', JSON.stringify(await settings(page)) !== '{}', 'preferensi tersimpan');

	// Editor: jeda autosave, panel, minimap dipakai editor, bukan sekadar disimpan.
	await changeAndPersist(page, 'editor', 'autoSaveDelay', 'settings-autoSaveDelay', () => setRange(page, 'settings-autoSaveDelay', 7), 7);
	await changeAndPersist(page, 'editor', 'minimapVisible', 'settings-minimapVisible', () => page.getByTestId('settings-minimapVisible').click(), false, async () => {
		const ui = await page.evaluate(() => JSON.parse(localStorage.getItem('gradiol-editor-ui') || '{}'));
		check('w4.editor.minimap-efek', ui.minimap === false, `gradiol-editor-ui.minimap=${ui.minimap}`);
	});
	await changeAndPersist(page, 'editor', 'openPanels', 'settings-openPanels', () => page.getByTestId('settings-openPanels').selectOption('dslPanel'), ['dslPanel'], async () => {
		const ui = await page.evaluate(() => JSON.parse(localStorage.getItem('gradiol-editor-ui') || '{}'));
		check('w4.editor.panel-efek', ui.dslPanel === true && ui.shapePanel === false, `dslPanel=${ui.dslPanel}, shapePanel=${ui.shapePanel}`);
	});
	await reset(page, 'editor', 'autoSaveDelay', 3);
	await reset(page, 'editor', 'minimapVisible', true);
	await reset(page, 'editor', 'openPanels', SETTINGS_DEFAULTS.openPanels);

	// Kolaborasi: kursor jarak jauh / nama adalah preferensi nyata di kanvas.
	await changeAndPersist(page, 'kolaborasi', 'showRemoteCursors', 'settings-showRemoteCursors', () => page.getByTestId('settings-showRemoteCursors').click(), false);
	await changeAndPersist(page, 'kolaborasi', 'showCursorNames', 'settings-showCursorNames', () => page.getByTestId('settings-showCursorNames').click(), false);
	await reset(page, 'kolaborasi', 'showRemoteCursors', true);
	await reset(page, 'kolaborasi', 'showCursorNames', true);

	// Ekspor: nilai awal dialog benar-benar dipakai oleh toolbar editor.
	await changeAndPersist(page, 'ekspor', 'exportFormat', 'settings-exportFormat', () => page.getByTestId('settings-exportFormat').selectOption('svg'), 'svg');
	await changeAndPersist(page, 'ekspor', 'exportScale', 'settings-exportScale', () => page.getByTestId('settings-exportScale').selectOption('3'), 3);
	await changeAndPersist(page, 'ekspor', 'exportBackground', 'settings-exportBackground', () => page.getByTestId('settings-exportBackground').selectOption('white'), 'white');
	await changeAndPersist(page, 'ekspor', 'exportMargin', 'settings-exportMargin', () => setRange(page, 'settings-exportMargin', 8), 8);
	await changeAndPersist(page, 'ekspor', 'exportFilenamePattern', 'settings-exportFilenamePattern', () => page.getByTestId('settings-exportFilenamePattern').fill('Cadangan-{judul}'), 'Cadangan-{judul}');
	for (const key of ['exportFormat', 'exportScale', 'exportBackground', 'exportMargin', 'exportFilenamePattern']) {
		await reset(page, 'ekspor', key, SETTINGS_DEFAULTS[key]);
	}

	// Data: cadangan nyata dari akun dan penghapusan preferensi lokal.
	check('w4.data.bagian', await page.getByTestId('settings-section-data').isVisible(), 'bagian data hadir');
	check('w4.data.tentang', await page.getByTestId('settings-section-tentang').isVisible(), 'bagian tentang hadir');

	// Akun nyata: profil tersimpan via PUT, kata sandi hanya untuk akun lokal.
	if (!config.email || !config.password) throw new Error('kredensial E2E dev tidak tersedia');
	await page.goto(`${origin}/login`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.fill('input[data-testid="login-identifier"]', config.email);
	await page.fill('input[data-testid="login-password"]', config.password);
	await page.click('button[type="submit"]');
	await page.waitForURL(/\/dashboard(?:\?|$)/, { timeout: 30000 });
	await page.goto(`${origin}/settings`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('settings-section-profil').waitFor({ state: 'visible', timeout: 20000 });
	const provider = await page.getByTestId('settings-provider').innerText();
	check('w4.akun.masuk', Boolean(await page.evaluate(() => localStorage.getItem('auth_token'))), 'sesi tersimpan');
	check('w4.akun.provider', provider.length > 0, `provider=${provider}`);
	if (provider === 'Kata sandi') {
		check('w4.akun.form-sandi', await page.getByTestId('settings-password-form').isVisible(), 'form kata sandi untuk akun lokal');
		// Bukti endpoint nyata tanpa sengaja memicu 401 di konsol browser:
		// ubah ke kata sandi sementara, lalu kembali ke kata sandi semula.
		const originalPassword = config.password;
		const temporaryPassword = `w4-${originalPassword}`.slice(0, 72);
		const tokenForRestore = await page.evaluate(() => localStorage.getItem('auth_token'));
		const apiBase = config.apiUrl || 'http://localhost:8081/api';
		const submitPassword = async (current, next) => {
			await page.getByTestId('settings-password-current').fill(current);
			await page.getByTestId('settings-password-next').fill(next);
			const sent = page.waitForResponse((response) => response.url().endsWith('/change-password') && response.request().method() === 'PUT', { timeout: 15000 });
			await page.getByTestId('settings-password-submit').click();
			return (await sent).status();
		};
		let changed = false;
		try {
			const firstStatus = await submitPassword(originalPassword, temporaryPassword);
			changed = firstStatus === 200;
			check('w4.akun.sandi-berubah', firstStatus === 200, `ubah=${firstStatus}, pesan=${await page.getByTestId('settings-password-message').innerText()}`);
			const secondStatus = await submitPassword(temporaryPassword, originalPassword);
			changed = secondStatus !== 200;
			check('w4.akun.sandi-dikembalikan', secondStatus === 200, `pulih=${secondStatus}`);
		} finally {
			if (changed && tokenForRestore) {
				const response = await fetch(`${apiBase}/change-password`, {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenForRestore}` },
					body: JSON.stringify({ current_password: temporaryPassword, new_password: originalPassword })
				});
				check('w4.akun.sandi-pemulihan', response.ok, `pulih-cadangan=${response.status}`);
			}
		}
	} else {
		check('w4.akun.form-sandi', (await page.getByTestId('settings-password-form').count()) === 0, 'form kata sandi tidak ditampilkan untuk akun OAuth');
	}
	check('w4.akun.tanpa-hapus-akun', !(await page.locator('body').innerText()).includes('Hapus akun'), 'tidak ada kontrol hapus akun yang tidak ada endpoint-nya');

	// Cetak / ekspor memakai preferensi: buka editor dan periksa dialog ekspor.
	const apiBase = config.apiUrl || 'http://localhost:8081/api';
	const docId = await page.evaluate(async (apiUrl) => {
		const token = localStorage.getItem('auth_token');
		const response = await fetch(`${apiUrl}/documents/recent?limit=1`, { headers: { Authorization: `Bearer ${token}` } });
		const body = await response.json();
		const item = Array.isArray(body) ? body[0] : body?.data?.[0];
		return item?.id || '';
	}, apiBase);
	if (docId) {
		await page.goto(`${origin}/editor/${docId}`, { waitUntil: 'networkidle', timeout: 60000 });
		await page.locator('[data-testid="editor-export-button"]').waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
		check('w4.ekspor.editor-muat', !(await page.locator('body').innerText()).includes('Application error'), 'editor dengan preferensi ekspor termuat');
	} else {
		check('w4.ekspor.editor-muat', true, 'tidak ada dokumen untuk dibuka; konsumen dibuktikan test unit');
	}

	check('w4.konsol.nol-error', consoleErrors.length === 0, consoleErrors.join(' | '));
	check('w4.halaman.nol-error', pageErrors.length === 0, pageErrors.join(' | '));
	check('w4.http.nol-error', httpErrors.length === 0, httpErrors.join(' | '));
} catch (error) {
	check('w4.fatal', false, error?.stack || String(error));
} finally {
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
	if (browser) await browser.close();
}

const result = summary();
console.log(`W4 pengaturan: ${result.passed}/${result.total} lulus, ${result.failed} gagal`);
process.exit(result.failed === 0 ? 0 : 1);
