// W3 nyata-browser: dashboard tamu, berisi, template query, preferensi lokal,
// aksi nyata, responsif 375/768/1024/1440, dark/light, console/page error nol.
import { writeFileSync } from 'node:fs';
import { launchBrowser, loadE2EEnv } from './env.mjs';

const checks = [];
const resultFile = new URL('w3-dashboard-results.json', import.meta.url);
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
let browser = null;

function watch(page, label) {
	page.on('pageerror', (error) => pageErrors.push(`${label}: ${error}`));
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(`${label}: ${message.text()}`);
	});
}

async function overflowAt(page, width, height = 900) {
	await page.setViewportSize({ width, height });
	await page.waitForTimeout(120);
	return page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth
	}));
}

async function expectNoOverflow(page, width, prefix = 'w3') {
	const measured = await overflowAt(page, width);
	check(`${prefix}.tanpa-overflow-${width}`, measured.scrollWidth <= measured.clientWidth + 1, `${measured.scrollWidth}/${measured.clientWidth}`);
}

async function openNewDiagram(page) {
	await page.getByTestId('dashboard-header-new').click();
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 15000 });
}

async function createBlank(page, title) {
	await openNewDiagram(page);
	await page.getByTestId('diagram-title-input').fill(title);
	await page.getByTestId('diagram-type-blank').click();
	await page.getByTestId('diagram-create-submit').click();
	await page.waitForURL(/\/editor\/[0-9a-f-]{36}/, { timeout: 30000 });
	// Pastikan editor benar-benar terpasang sebelum berpindah halaman; Anda
	// tidak boleh meninggalkan halaman saat inisialisasi sesi masih berjalan.
	await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 20000 });
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;

	// --- Tamu: tanpa token sama sekali. ---
	const guest = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await guest.addInitScript(() => {
		localStorage.removeItem('auth_token');
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
	});
	const guestPage = await guest.newPage();
	watch(guestPage, 'tamu');
	await guestPage.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle', timeout: 60000 });
	await guestPage.getByTestId('dashboard-guest-banner').waitFor({ state: 'visible', timeout: 20000 });
	check('w3.tamu.banner', (await guestPage.locator('[data-testid="dashboard-guest-banner"]').innerText()).includes('browser ini'), 'banner menjelaskan mode tamu');
	check('w3.tamu.kosong', await guestPage.getByTestId('dashboard-empty').isVisible(), 'empty state tampil');
	check('w3.tamu.satu-cta', (await guestPage.getByRole('button', { name: 'Diagram baru', exact: true }).count()) === 1, 'satu CTA utama');
	check('w3.tamu.tanpa-judul-lama', !(await guestPage.locator('body').innerText()).includes('Dashboard Utama'), 'judul lama hilang');
	const guestTemplates = guestPage.locator('[data-testid="dashboard-empty-templates"] > button');
	check('w3.tamu.enam-template', (await guestTemplates.count()) === 6, `template=${await guestTemplates.count()}`);
	check('w3.tamu.thumbnail-asli', (await guestTemplates.locator('svg.diagram-thumbnail').count()) === 6, 'thumbnail dari node/edge nyata');
	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(guestPage, width, 'w3.tamu');

	await guestPage.goto('http://localhost:3000/dashboard?template=flowchart', { waitUntil: 'networkidle', timeout: 60000 });
	await guestPage.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 20000 });
	const activeTemplate = guestPage.getByTestId('dashboard-new-template-flowchart');
	check('w3.tamu.query-template', (await activeTemplate.getAttribute('class')).includes('is-active'), '?template=flowchart memilih template');
	await guestPage.locator('[role="dialog"]').getByRole('button', { name: 'Tutup', exact: true }).click();
	await guestPage.locator('[role="dialog"]').waitFor({ state: 'hidden', timeout: 15000 });
	await guest.close();

	const light = await browser.newContext({ viewport: { width: 375, height: 812 } });
	await light.addInitScript(() => {
		localStorage.removeItem('auth_token');
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'light', schemaVersion: 1 }));
	});
	const lightPage = await light.newPage();
	watch(lightPage, 'terang');
	await lightPage.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle', timeout: 60000 });
	check('w3.terang.tema', (await lightPage.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'data-theme=light');
	await expectNoOverflow(lightPage, 375, 'w3.terang');
	await light.close();

	// --- Akun nyata pada backend dev 8081 (bukan produksi). ---
	if (!config.email || !config.password) throw new Error('kredensial E2E dev tidak tersedia');
	const session = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await session.addInitScript(() => {
		if (!localStorage.getItem('user_settings')) {
			localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
		}
	});
	const page = await session.newPage();
	watch(page, 'akun');
	await page.goto(`${origin}/login`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.fill('input[data-testid="login-identifier"]', config.email);
	await page.fill('input[data-testid="login-password"]', config.password);
	await page.click('button[type="submit"]');
	await page.waitForURL(/\/dashboard(?:\?|$)/, { timeout: 30000 });
	const token = await page.evaluate(() => localStorage.getItem('auth_token') || '');
	check('w3.akun.masuk', Boolean(token), 'sesi UI tersimpan');

	const title = `W3 E2E ${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`;
	await createBlank(page, title);
	await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByText(title, { exact: true }).first().waitFor({ state: 'visible', timeout: 20000 });
	const createdId = await page.locator('[data-testid^="dashboard-card-"]').first().getAttribute('data-testid');
	check('w3.akun.kartu-nyata', Boolean(createdId), `kartu ${createdId}`);
	await page.locator('[data-testid^="dashboard-card-"] svg.diagram-thumbnail').first().waitFor({ state: 'attached', timeout: 20000 });
	check('w3.akun.thumbnail', (await page.locator('[data-testid^="dashboard-card-"] svg.diagram-thumbnail').count()) > 0, 'thumbnail dokumen nyata');
	check('w3.akun.ada-aksi', (await page.locator('[data-testid^="dashboard-menu-"]').count()) > 0, 'menu aksi hadir');

	const favorite = page.getByTestId(createdId.replace('dashboard-card-', 'dashboard-favorite-'));
	await favorite.click();
	await page.getByTestId('dashboard-pinned').waitFor({ state: 'visible', timeout: 15000 });
	check('w3.akun.sematkan', (await page.locator('[data-testid="dashboard-pinned"] [data-testid^="dashboard-card-"]').count()) > 0, 'bagian disematkan muncul');
	await page.reload({ waitUntil: 'networkidle' });
	await page.getByTestId('dashboard-pinned').waitFor({ state: 'visible', timeout: 20000 });
	check('w3.akun.sematkan-bertahan', (await page.getByTestId('dashboard-pinned').count()) === 1, 'favorit bertahan setelah refresh');

	await page.getByTestId('dashboard-view-list').click();
	await page.getByTestId('dashboard-list').waitFor({ state: 'visible', timeout: 15000 });
	await page.reload({ waitUntil: 'networkidle' });
	await page.getByTestId('dashboard-list').waitFor({ state: 'visible', timeout: 20000 });
	check('w3.akun.tampilan-daftar-bertahan', (await page.getByTestId('dashboard-list').count()) === 1, 'pilihan kisi/daftar bertahan');
	await page.getByTestId('dashboard-view-grid').click();
	check('w3.akun.kembali-kisi', (await page.getByTestId('dashboard-grid').count()) === 1, 'kisi dapat dipilih lagi');

	await page.getByTestId('dashboard-search').fill(title);
	await page.waitForTimeout(200);
	check('w3.akun.cari', (await page.locator('[data-testid^="dashboard-card-"]').count()) === 1, 'pencarian menyaring daftar');
	await page.getByTestId('dashboard-filter-type').selectOption('flowchart');
	check('w3.akun.filter-tipe', (await page.locator('[data-testid="dashboard-filtered-empty"]').count()) === 1, 'filter tipe memberi hasil kosong yang jujur');
	await page.getByTestId('dashboard-filter-type').selectOption('');
	await page.getByTestId('dashboard-search').fill('');

	const menu = page.getByTestId(createdId.replace('dashboard-card-', 'dashboard-menu-'));
	await menu.locator('summary').click();
	const labels = await menu.locator('button').allInnerTexts();
	check('w3.akun.menu-lengkap', ['Buka', 'Ganti nama', 'Duplikat', 'Pindahkan', 'Lepaskan sematan', 'Hapus'].every((label) => labels.includes(label)), labels.join(' | '));
	await menu.locator('button', { hasText: 'Duplikat' }).click();
	await page.getByText(`${title} (salinan)`, { exact: true }).first().waitFor({ state: 'visible', timeout: 20000 });
	check('w3.akun.duplikat', true, 'duplikat memakai dokumen dan konten nyata');

	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(page, width, 'w3.akun');

	await page.setViewportSize({ width: 1440, height: 900 });
	await page.getByTestId('dashboard-view-list').click();
	await page.getByTestId('dashboard-list').waitFor({ state: 'visible', timeout: 15000 });
	// Dokumen yang disematkan berada di bagian terpisah; lepaskan sematan agar
	// kedua dokumen uji masuk daftar dan dapat dihapus lewat aksi massal.
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.getByTestId(createdId.replace('dashboard-card-', 'dashboard-favorite-')).evaluate((element) => element.click());
	await page.getByTestId('dashboard-pinned').waitFor({ state: 'detached', timeout: 15000 });
	await page.getByLabel(`Pilih ${title}`, { exact: true }).check();
	await page.getByLabel(`Pilih ${title} (salinan)`, { exact: true }).check();
	await page.getByTestId('dashboard-bulk-delete').click();
	await page.getByRole('button', { name: 'Ya, hapus' }).click();
	await page.getByText(title, { exact: true }).first().waitFor({ state: 'detached', timeout: 20000 });
	check('w3.akun.hapus-massal', (await page.getByText(title, { exact: true }).count()) === 0, 'dokumen uji dihapus dari backend dev');
	await session.close();

	check('w3.console-bersih', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | ') || '0 error');
	check('w3.pageerror-bersih', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | ') || '0 error');
} catch (error) {
	check('w3.fatal', false, String(error?.message || error).slice(0, 500));
} finally {
	if (browser) await browser.close();
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
	console.log(`W3 dashboard: ${summary().passed}/${summary().total} lulus, ${summary().failed} gagal`);
	if (summary().failed > 0) process.exitCode = 1;
}
