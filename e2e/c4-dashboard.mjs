// C4 nyata-browser: empty state, baris ringkas yang bisa dilipat, dialog
// "Diagram baru" dengan pencarian/filter/proyek, thumbnail malas + fallback,
// dan dokumen yang dibuat dari template nyata. Memakai backend development.
import { writeFileSync } from 'node:fs';
import { launchBrowser, loadE2EEnv } from './env.mjs';

const checks = [];
const resultFile = new URL('c4-dashboard-results.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const summary = () => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	checks
});

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const consoleErrors = [];
const pageErrors = [];
let browser = null;
let page = null;
let projectId = '';
let documentId = '';

function watch(target, label) {
	target.on('pageerror', (error) => pageErrors.push(`${label}: ${error}`));
	target.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(`${label}: ${message.text()}`);
	});
}

async function expectNoOverflow(target, width, prefix) {
	await target.setViewportSize({ width, height: 900 });
	await target.waitForTimeout(150);
	const measured = await target.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth
	}));
	check(`${prefix}.tanpa-overflow-${width}`, measured.scrollWidth <= measured.clientWidth + 1, `${measured.scrollWidth}/${measured.clientWidth}`);
}

async function api(target, path, { method = 'GET', body } = {}) {
	return target.evaluate(async ({ apiUrl, path: endpoint, method: verb, body: payload }) => {
		const token = localStorage.getItem('auth_token');
		const response = await fetch(`${apiUrl}${endpoint}`, {
			method: verb,
			headers: {
				'Content-Type': 'application/json',
				...(token ? { Authorization: `Bearer ${token}` } : {})
			},
			body: payload === undefined ? undefined : JSON.stringify(payload)
		});
		const text = await response.text();
		let json = null;
		try { json = text ? JSON.parse(text) : null; } catch { json = null; }
		return { ok: response.ok, status: response.status, json };
	}, { apiUrl: config.apiUrl, path, method, body });
}

async function closeDialog(target) {
	const dialog = target.locator('[role="dialog"][aria-modal="true"]');
	if (await dialog.count()) {
		await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
		await dialog.waitFor({ state: 'hidden', timeout: 15000 });
	}
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;

	// --- Tamu: empty state memakai enam kartu TemplateCard yang sama. ---
	const guest = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await guest.addInitScript(() => {
		localStorage.removeItem('auth_token');
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
	});
	const guestPage = await guest.newPage();
	watch(guestPage, 'tamu');
	await guestPage.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
	await guestPage.getByTestId('dashboard-empty').waitFor({ state: 'visible', timeout: 20000 });

	const emptyCards = guestPage.locator('[data-testid="dashboard-empty-templates"] > button');
	check('c4.tamu.enam-kartu', (await emptyCards.count()) === 6, `kartu=${await emptyCards.count()}`);
	check('c4.tamu.komponen-sama', (await emptyCards.evaluateAll((items) => items.every((item) => item.classList.contains('web-template-card')))), 'memakai TemplateCard yang sama dengan landing');
	check('c4.tamu.thumbnail-asli', (await emptyCards.locator('svg.diagram-thumbnail').count()) === 6, 'enam pratinjau dari data template');
	check('c4.tamu.deskripsi', (await emptyCards.locator('.web-template-description:not(:empty)').count()) === 6, 'tiap kartu punya deskripsi');
	check('c4.tamu.kanvas-dan-impor', await guestPage.getByTestId('dashboard-empty-canvas').isVisible() && await guestPage.getByTestId('dashboard-empty-import').isVisible(), 'dua jalan lain tetap ada');

	await guestPage.getByTestId('dashboard-empty-import').click();
	await guestPage.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 15000 });
	await closeDialog(guestPage);
	check('c4.tamu.impor-membuka-dialog', true, 'dialog impor nyata');

	await emptyCards.first().click();
	const guestDialog = guestPage.locator('[role="dialog"][aria-modal="true"]');
	await guestDialog.waitFor({ state: 'visible', timeout: 15000 });
	check('c4.tamu.kartu-membuka-dialog', (await guestPage.getByTestId('dashboard-new-template-flowchart').getAttribute('class')).includes('is-active'), 'template dari kartu ikut terpilih');
	await guestPage.getByTestId('dashboard-template-type-filter').selectOption('erd');
	check('c4.tamu.filter-tipe', (await guestPage.locator('[data-testid="dashboard-template-gallery"] > button').count()) === 1 && await guestPage.getByTestId('dashboard-new-template-erd').isVisible(), 'filter erd menyisakan satu kartu');
	await guestPage.getByTestId('dashboard-template-type-filter').selectOption('');
	await guestPage.getByTestId('dashboard-template-search').fill('peta');
	check('c4.tamu.cari', (await guestPage.locator('[data-testid="dashboard-template-gallery"] > button').count()) === 1 && await guestPage.getByTestId('dashboard-new-template-mindmap').isVisible(), 'pencarian menemukan Peta pikiran');
	await guestPage.getByTestId('dashboard-template-search').fill('tidak-ada');
	check('c4.tamu.kosong-jujur', await guestPage.getByTestId('dashboard-template-empty').isVisible(), 'tidak ada hasil dikatakan terus terang');
	await guestPage.getByTestId('dashboard-template-search').fill('');
	await guestPage.getByTestId('diagram-type-blank').click();
	check('c4.tamu.pilihan-kosong', (await guestPage.getByTestId('diagram-type-blank').getAttribute('class')).includes('is-active') && (await guestPage.locator('[data-testid="dashboard-template-gallery"] > button.is-active').count()) === 0, 'kosong membersihkan pilihan template');
	const dialogText = await guestDialog.innerText();
	check('c4.tamu.bahasa', !/\b(Flowchart|Blank Diagram|ER Diagram|Mind Map)\b/.test(dialogText), 'label tipe tidak lagi Inggris');
	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(guestPage, width, 'c4.tamu');
	await closeDialog(guestPage);
	await guest.close();

	// --- Akun nyata pada backend development 8081. ---
	if (!config.email || !config.password) throw new Error('kredensial E2E dev tidak tersedia');
	const session = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await session.addInitScript(() => {
		if (!localStorage.getItem('user_settings')) localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
	});
	page = await session.newPage();
	watch(page, 'akun');
	await page.goto(`${origin}/login`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.fill('input[data-testid="login-identifier"]', config.email);
	await page.fill('input[data-testid="login-password"]', config.password);
	await page.click('button[type="submit"]');
	await page.waitForURL(/\/dashboard(?:\?|$)/, { timeout: 30000 });
	await page.getByTestId('dashboard-template-row').waitFor({ state: 'visible', timeout: 20000 });

	const compact = page.locator('[data-testid="dashboard-compact-templates"] > button');
	check('c4.akun.baris-ringkas', (await compact.count()) === 8, `kartu ringkas=${await compact.count()}`);
	check('c4.akun.kartu-sama', (await compact.evaluateAll((items) => items.every((item) => item.classList.contains('web-template-card') && item.classList.contains('is-compact')))), 'delapan kartu memakai komponen yang sama');
	check('c4.akun.thumbnail-ringkas', (await compact.locator('svg.diagram-thumbnail').count()) === 8, 'pratinjau ringkas nyata');

	const toggle = page.getByTestId('dashboard-template-row-toggle');
	await toggle.click();
	check('c4.akun.lipat', (await toggle.getAttribute('aria-expanded')) === 'false' && !(await page.getByTestId('dashboard-compact-templates').isVisible()), 'baris bisa dilipat');
	await page.reload({ waitUntil: 'networkidle' });
	await page.getByTestId('dashboard-template-row').waitFor({ state: 'visible', timeout: 20000 });
	check('c4.akun.lipat-bertahan', (await page.getByTestId('dashboard-template-row-toggle').getAttribute('aria-expanded')) === 'false', 'pilihan lipat tersimpan lokal');
	await page.getByTestId('dashboard-template-row-toggle').click();
	await page.reload({ waitUntil: 'networkidle' });
	await page.getByTestId('dashboard-template-row').waitFor({ state: 'visible', timeout: 20000 });
	check('c4.akun.buka-bertahan', await page.getByTestId('dashboard-compact-templates').isVisible(), 'pilihan buka tersimpan lokal');

	await page.locator('[data-testid="dashboard-compact-templates"] > button').nth(1).focus();
	await page.keyboard.press('Enter');
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 15000 });
	check('c4.akun.keyboard', (await page.getByTestId('dashboard-new-template-orgchart').getAttribute('class')).includes('is-active'), 'Enter pada kartu memilih template');
	await closeDialog(page);

	const firstCard = page.locator('[data-testid^="dashboard-card-"]').first();
	await firstCard.locator('svg.diagram-thumbnail').waitFor({ state: 'attached', timeout: 20000 });
	check('c4.akun.thumbnail-malas', (await firstCard.getAttribute('data-thumbnail-state')) === 'siap', 'thumbnail malas menjadi siap saat kartu tampil');
	const timeText = await firstCard.locator('.dashboard-card-time').innerText();
	check('c4.akun.waktu-indonesia', /^Diubah (baru saja|\d+ (menit|jam|hari|minggu|bulan|tahun) lalu)$/.test(timeText.trim()), timeText);
	const metaText = await firstCard.locator('.dashboard-card-meta').innerText();
	check('c4.akun.tipe-indonesia', /Diagram alur|Diagram entitas|Diagram urutan|Peta pikiran|Kosong/.test(metaText), metaText);

	const cardId = (await firstCard.getAttribute('data-testid')).replace('dashboard-card-', '');
	let routeHits = 0;
	await page.route(`**/documents/${cardId}`, (route) => {
		routeHits += 1;
		return route.fulfill({ status: 200, contentType: 'application/json', body: '{' });
	});
	await page.reload({ waitUntil: 'networkidle' });
	check('c4.akun.fallback-route', routeHits > 0, `route=${routeHits}`);
	await page.getByTestId(`dashboard-thumbnail-fallback-${cardId}`).waitFor({ state: 'visible', timeout: 20000 });
	check('c4.akun.fallback', (await page.locator(`[data-testid="dashboard-card-${cardId}"]`).getAttribute('data-thumbnail-state')) === 'gagal', 'gagal pratinjau menampilkan ikon, bukan SVG rusak');
	await page.unroute(`**/documents/${cardId}`);
	await page.reload({ waitUntil: 'networkidle' });
	await page.locator(`[data-testid="dashboard-card-${cardId}"] svg.diagram-thumbnail`).waitFor({ state: 'attached', timeout: 20000 });

	await page.getByTestId('dashboard-header-new').click();
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 15000 });
	const workspaceId = await page.getByTestId('diagram-workspace-select').inputValue();
	check('c4.akun.workspace-tersedia', Boolean(workspaceId), `workspace=${workspaceId || 'kosong'}`);
	if (!workspaceId) throw new Error('akun uji tidak memiliki workspace untuk membuat proyek');

	const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
	const projectName = `C4 E2E ${stamp}`;
	const madeProject = await api(page, '/projects', { method: 'POST', body: { name: projectName, description: 'Proyek uji galeri template C4.', workspace_id: workspaceId } });
	projectId = madeProject.json?.id || madeProject.json?.data?.id || '';
	check('c4.akun.proyek-dibuat', madeProject.ok && Boolean(projectId), `status=${madeProject.status}`);
	if (!projectId) throw new Error('proyek uji tidak dapat dibuat');

	await closeDialog(page);
	await page.reload({ waitUntil: 'networkidle' });
	await page.getByTestId('dashboard-header-new').click();
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 15000 });
	await page.getByTestId('diagram-workspace-select').selectOption(workspaceId);
	await page.getByTestId('diagram-project-select').selectOption(projectId);
	check('c4.akun.proyek-dipilih', (await page.getByTestId('diagram-project-select').inputValue()) === projectId, 'proyek baru tersedia di dialog');

	const title = `C4 Template ERD ${stamp}`;
	await page.getByTestId('diagram-title-input').fill(title);
	await page.getByTestId('dashboard-template-search').fill('ERD');
	await page.getByTestId('dashboard-template-type-filter').selectOption('erd');
	const erdCard = page.getByTestId('dashboard-new-template-erd');
	check('c4.akun.filter-gabungan', (await page.locator('[data-testid="dashboard-template-gallery"] > button').count()) === 1 && await erdCard.isVisible(), 'pencarian + filter tipe menyisakan ERD');
	await erdCard.click();
	check('c4.akun.template-aktif', (await erdCard.getAttribute('class')).includes('is-active'), 'ERD ditandai terpilih');
	const meta = await erdCard.locator('.web-template-meta').innerText();
	const expected = (meta.match(/\d+/g) || []).map(Number);
	await page.getByTestId('diagram-create-submit').click();
	await page.waitForURL(/\/editor\/[0-9a-f-]{36}/, { timeout: 30000 });
	documentId = new URL(page.url()).pathname.split('/').pop();
	await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 20000 });
	// Sambungan digambar setelah ukuran node tersedia; beri waktu agar jumlah
	// akhirnya stabil sebelum membandingkan dengan meta kartu.
	await page.waitForFunction((target) => document.querySelectorAll('[data-gradiol-edge-id]').length === target, expected[1], { timeout: 15000 }).catch(() => {});
	const nodeCount = await page.locator('[data-gradiol-node-id]').count();
	const edgeCount = await page.locator('[data-gradiol-edge-id]').count();
	check('c4.akun.struktur-template', expected.length === 2 && nodeCount === expected[0] && edgeCount === expected[1], `meta=${meta}; editor=${nodeCount} node / ${edgeCount} sambungan`);

	await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
	const created = page.getByText(title, { exact: true }).first();
	await created.waitFor({ state: 'visible', timeout: 20000 });
	const createdCard = page.locator('[data-testid^="dashboard-card-"]').filter({ hasText: title }).first();
	const createdMeta = await createdCard.locator('.dashboard-card-meta').innerText();
	check('c4.akun.proyek-pada-kartu', createdMeta.includes(projectName) && createdMeta.includes('Diagram entitas'), createdMeta);
	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(page, width, 'c4.akun');

	check('c4.console-bersih', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | ') || '0 error');
	check('c4.pageerror-bersih', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | ') || '0 error');
} catch (error) {
	let keadaan = '';
	if (page && !page.isClosed()) {
		try {
			keadaan = await page.evaluate(() => ({
				url: window.location.pathname,
				kartu: [...document.querySelectorAll('[data-thumbnail-id]')].map((node) => `${node.getAttribute('data-thumbnail-id')?.slice(0, 8)}:${node.getAttribute('data-thumbnail-state')}`),
				dialog: Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))
			}));
		} catch { keadaan = ''; }
	}
	check('c4.fatal', false, `${String(error?.message || error).slice(0, 300)} | ${JSON.stringify(keadaan)}`);
} finally {
	if (page && !page.isClosed()) {
		for (const [label, path] of [
			['dokumen', documentId ? `/documents/${documentId}` : ''],
			['proyek', projectId ? `/projects/${projectId}` : '']
		]) {
			if (!path) continue;
			try {
				const removed = await api(page, path, { method: 'DELETE' });
				check(`c4.bersih.${label}`, removed.ok, `status=${removed.status}`);
			} catch {
				check(`c4.bersih.${label}`, false, 'gagal menghapus data uji');
			}
		}
	}
	if (browser) await browser.close();
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
	console.log(`C4 dashboard: ${summary().passed}/${summary().total} lulus, ${summary().failed} gagal`);
	if (summary().failed > 0) process.exitCode = 1;
}
