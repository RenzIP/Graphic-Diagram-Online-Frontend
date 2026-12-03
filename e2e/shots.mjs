// W6: hasilkan tangkapan layar nyata untuk penilaian visual.
// Hanya memakai browser yang sudah terpasang lewat e2e/env.mjs. Semua berkas
// masuk e2e/screens/ yang git-ignored. Akun kosong dibuat di backend DEVELOPMENT
// bila belum ada. Untuk kondisi berisi, skrip membuat dokumen berisi dua node
// nyata lewat API development lalu menghapusnya (dan workspace bila dibuat)
// di blok finally, bahkan bila tangkapan gagal di tengah.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launchBrowser, loadE2EEnv } from './env.mjs';

const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
if (!config.apiUrl) throw new Error('E2E_API_URL harus diisi untuk tangkapan dashboard kosong dan berisi');

const origin = new URL(config.baseUrl).origin;
const screenDir = new URL('./screens/', import.meta.url);
const accountFile = new URL('./empty-account.json', screenDir);
mkdirSync(screenDir, { recursive: true });

const widths = [375, 768, 1440];
const themes = [
	{ label: 'gelap', value: 'dark' },
	{ label: 'terang', value: 'light' }
];
// W12: tiga posisi gulir nyata pada /settings. Screenshot hanya pelengkap
// visual; bukti struktural ada pada pengukuran DOM di e2e/w12-scroll.mjs.
const scrollStates = [
	{ key: 'awal', fraction: 0 },
	{ key: 'tengah', fraction: 0.5 },
	{ key: 'akhir', fraction: 1 }
];

const manifest = {
	dibuat: new Date().toISOString(),
	asal: origin,
	api: config.apiUrl,
	lebar: widths,
	tema: themes.map((item) => item.label),
	berkas: []
};
const problems = [];
let browser = null;
let filledToken = null;
let temporaryDocumentId = null;
let temporaryWorkspaceId = null;

function watch(page, label) {
	page.on('pageerror', (error) => problems.push(`${label}: ${error.message || error}`));
	page.on('console', (message) => {
		if (message.type() === 'error') problems.push(`${label}: ${message.text()}`);
	});
}

async function api(path, { method = 'GET', body, token } = {}) {
	const headers = { 'Content-Type': 'application/json' };
	if (token) headers.Authorization = `Bearer ${token}`;
	const response = await fetch(`${config.apiUrl}${path}`, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const raw = await response.text();
	let payload = null;
	try {
		payload = raw ? JSON.parse(raw) : null;
	} catch {
		payload = null;
	}
	if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status}`);
	return payload;
}

function tokenFrom(payload) {
	return payload?.token || payload?.data?.token || null;
}

async function login(identifier, password) {
	const payload = await api('/auth/login', { method: 'POST', body: { identifier, password } });
	const token = tokenFrom(payload);
	if (!token) throw new Error('login tidak mengembalikan token');
	return token;
}

async function emptyAccountToken() {
	let account = null;
	if (existsSync(accountFile)) {
		try {
			account = JSON.parse(readFileSync(accountFile, 'utf8'));
		} catch {
			account = null;
		}
	}
	if (account?.email && account?.password) {
		try {
			return await login(account.email, account.password);
		} catch {
			account = null;
		}
	}
	const stamp = Date.now().toString(36);
	account = {
		email: `shots-kosong-${stamp}@example.test`,
		username: `shots${stamp}`,
		name: 'Uji Tangkapan Layar',
		password: `Shots-${stamp}-${Math.random().toString(36).slice(2, 10)}`
	};
	await api('/auth/register', { method: 'POST', body: account });
	const token = await login(account.email, account.password);
	writeFileSync(accountFile, `${JSON.stringify(account, null, 2)}\n`);
	return token;
}

async function filledAccountToken() {
	if (filledToken) return filledToken;
	if (!config.email || !config.password) throw new Error('kredensial E2E dev tidak tersedia');
	filledToken = await login(config.email, config.password);
	return filledToken;
}

async function adminAccountToken() {
	if (!config.adminEmail || !config.adminPassword) throw new Error('kredensial admin E2E dev tidak tersedia');
	return login(config.adminEmail, config.adminPassword);
}

async function makeContext(theme, token = null) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
	if (token) {
		await context.addCookies([{ name: 'auth_token', value: token, url: origin, sameSite: 'Lax' }]);
	}
	await context.addInitScript(({ themeValue, authToken }) => {
		if (authToken) {
			localStorage.setItem('auth_token', authToken);
		} else {
			localStorage.removeItem('auth_token');
		}
		const stored = JSON.parse(localStorage.getItem('user_settings') || '{}');
		localStorage.setItem('user_settings', JSON.stringify({ ...stored, schemaVersion: 1, theme: themeValue }));
	}, { themeValue: theme.value, authToken: token });
	return context;
}

async function waitTheme(page, theme) {
	await page.waitForFunction((expected) => {
		const actual = document.documentElement.getAttribute('data-theme');
		return expected === 'light' ? actual === 'light' : actual === null;
	}, theme.value, { timeout: 20000 });
}

async function capture(page, name, state, width, theme) {
	await page.setViewportSize({ width, height: 900 });
	await waitTheme(page, theme);
	await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
	await page.waitForTimeout(180);
	const file = `${name}-${state}-${width}-${theme.label}.png`;
	// The app shell is viewport-locked and settings uses an inner scroller.
	// A full-page capture would add thousands of uniform blank rows below it.
	await page.screenshot({ path: fileURLToPath(new URL(file, screenDir)), fullPage: false });
	manifest.berkas.push({
		berkas: `e2e/screens/${file}`,
		halaman: name,
		keadaan: state,
		lebar: width,
		tema: theme.label,
		penuh: false
	});
	console.log(`Tangkapan: ${file}`);
}

async function captureSurface(name, path, ready, token = null, afterReady = null, state = name) {
	for (const theme of themes) {
		const context = await makeContext(theme, token);
		try {
			const page = await context.newPage();
			watch(page, `${name}.${theme.label}`);
			await page.goto(`${origin}${path}`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId(ready).waitFor({ state: 'visible', timeout: 30000 });
			if (afterReady) await afterReady(page);
			for (const width of widths) await capture(page, name, state, width, theme);
		} finally {
			await context.close();
		}
	}
}

// C5: bagian template landing, dialog "Diagram baru", dan editor dengan node
// terpilih pada tiga zoom. Semua tangkapan tetap masuk e2e/screens/ yang
// git-ignored; bukti struktural ada pada e2e/c5-templates.mjs.
const c5Widths = [1440, 375];
const c5Zooms = [66, 100, 150];

async function captureLandingSection() {
	for (const theme of themes) {
		const context = await makeContext(theme, null);
		try {
			const page = await context.newPage();
			watch(page, `landing-templat.${theme.label}`);
			await page.goto(`${origin}/`, { waitUntil: 'networkidle', timeout: 60000 });
			const section = page.locator('#template');
			await section.waitFor({ state: 'visible', timeout: 30000 });
			for (const width of c5Widths) {
				await page.setViewportSize({ width, height: 900 });
				await waitTheme(page, theme);
				await section.scrollIntoViewIfNeeded();
				await page.waitForFunction(() => document.querySelector('[data-testid="reveal-template"]')?.classList.contains('is-revealed'), null, { timeout: 15000 });
				await page.waitForTimeout(760);
				const file = `landing-templat-${width}-${theme.label}.png`;
				await section.screenshot({ path: fileURLToPath(new URL(file, screenDir)) });
				manifest.berkas.push({
					berkas: `e2e/screens/${file}`,
					halaman: 'landing-templat',
					keadaan: 'galeri',
					lebar: width,
					tema: theme.label,
					penuh: false
				});
				console.log(`Tangkapan: ${file}`);
			}
		} finally {
			await context.close();
		}
	}
}

// C8b: pasangan before/after untuk membuktikan scroll-reveal. `sesudah`
// diambil setelah IntersectionObserver menambah `is-revealed` dan animasi
// selesai. `sebelum` memaksa ulang kelas lalu mempause semua animasi di frame
// pertama; ini satu-satunya cara menangkap keadaan awal karena menggulir elemen
// untuk tangkapan layar justru memicu observer. Animasi kemudian diselesaikan
// agar keadaan akhir tetap terlihat untuk pengukuran berikutnya.
const revealSections = [
	{ key: 'fitur', testId: 'reveal-fitur', name: 'landing-fitur' },
	{ key: 'template', testId: 'reveal-template', name: 'landing-template' }
];

async function captureRevealBeforeAfter() {
	for (const theme of themes) {
		const context = await makeContext(theme, null);
		try {
			const page = await context.newPage();
			watch(page, `landing-reveal.${theme.label}`);
			await page.goto(`${origin}/`, { waitUntil: 'networkidle', timeout: 60000 });
			for (const width of c7Widths) {
				await page.setViewportSize({ width, height: 900 });
				await waitTheme(page, theme);
				for (const state of revealSections) {
					const wrapper = page.getByTestId(state.testId);
					await page.locator(`#${state.key}`).scrollIntoViewIfNeeded();
					await page.waitForFunction((testId) => document.querySelector(`[data-testid="${testId}"]`)?.classList.contains('is-revealed'), state.testId, { timeout: 15000 });
					await page.waitForTimeout(820);

					const afterFile = `${state.name}-sesudah-${width}-${theme.label}.png`;
					await page.locator(`#${state.key}`).screenshot({ path: fileURLToPath(new URL(afterFile, screenDir)) });
					manifest.berkas.push({
						berkas: `e2e/screens/${afterFile}`,
						halaman: state.name,
						keadaan: 'sesudah-reveal',
						lebar: width,
						tema: theme.label,
						penuh: false
					});
					console.log(`Tangkapan: ${afterFile}`);

					await wrapper.evaluate((node) => {
						node.classList.remove('is-revealed');
						void node.offsetWidth;
						node.classList.add('is-revealed');
						for (const animation of node.getAnimations({ subtree: true })) {
							try {
								animation.pause();
								// 180ms: keadaan di tengah reveal - kartu pertama sudah
								// memudar masuk, kartu berjeda masih transparan, jadi
								// pasangan sebelum/sesudah memperlihatkan efeknya.
								animation.currentTime = 180;
							} catch {
								// Animasi yang sudah selesai/dibatalkan tidak perlu dipause.
							}
						}
					});
					await page.waitForTimeout(80);

					const beforeFile = `${state.name}-sebelum-${width}-${theme.label}.png`;
					await page.locator(`#${state.key}`).screenshot({ path: fileURLToPath(new URL(beforeFile, screenDir)) });
					manifest.berkas.push({
						berkas: `e2e/screens/${beforeFile}`,
						halaman: state.name,
						keadaan: 'sebelum-reveal',
						lebar: width,
						tema: theme.label,
						penuh: false
					});
					console.log(`Tangkapan: ${beforeFile}`);

					await wrapper.evaluate((node) => {
						for (const animation of node.getAnimations({ subtree: true })) {
							try {
								animation.finish();
							} catch {
								// Biarkan keadaan akhir bila animasi tidak bisa diselesaikan.
							}
						}
					});
				}
			}
		} finally {
			await context.close();
		}
	}
}

async function captureNewDiagramDialog() {	for (const theme of themes) {
		const context = await makeContext(theme, null);
		try {
			const page = await context.newPage();
			watch(page, `dialog-diagram-baru.${theme.label}`);
			await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-empty').waitFor({ state: 'visible', timeout: 30000 });
			for (const width of c5Widths) {
				await page.setViewportSize({ width, height: 900 });
				await waitTheme(page, theme);
				await page.getByTestId('dashboard-empty-template-flowchart').click();
				const dialog = page.locator('[role="dialog"][aria-modal="true"]');
				await dialog.waitFor({ state: 'visible', timeout: 15000 });
				await page.waitForTimeout(180);
				const file = `dialog-diagram-baru-${width}-${theme.label}.png`;
				await dialog.screenshot({ path: fileURLToPath(new URL(file, screenDir)) });
				manifest.berkas.push({
					berkas: `e2e/screens/${file}`,
					halaman: 'dialog-diagram-baru',
					keadaan: 'galeri',
					lebar: width,
					tema: theme.label,
					penuh: false
				});
				console.log(`Tangkapan: ${file}`);
				await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
				await dialog.waitFor({ state: 'hidden', timeout: 15000 });
			}
		} finally {
			await context.close();
		}
	}
}

async function captureEditorSelectedZoom() {
	for (const theme of themes) {
		const context = await makeContext(theme, null);
		try {
			const page = await context.newPage();
			watch(page, `editor-terpilih.${theme.label}`);
			await page.goto(`${origin}/editor/demo`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 30000 });
			const outline = page.locator('[data-gradiol-node-id] path.editor-node-outline, [data-gradiol-node-id] rect.editor-node-outline').first();
			await outline.click({ timeout: 15000 });
			for (const width of c5Widths) {
				await page.setViewportSize({ width, height: 900 });
				await waitTheme(page, theme);
				for (const zoom of c5Zooms) {
					const field = page.getByTestId('editor-toolbar-zoom-input');
					await field.click();
					await field.fill(String(zoom));
					await field.press('Enter');
					await page.waitForTimeout(220);
					const file = `editor-terpilih-${zoom}-${width}-${theme.label}.png`;
					await page.screenshot({ path: fileURLToPath(new URL(file, screenDir)), fullPage: false });
					manifest.berkas.push({
						berkas: `e2e/screens/${file}`,
						halaman: 'editor-terpilih',
						keadaan: `zoom-${zoom}`,
						lebar: width,
						tema: theme.label,
						penuh: false
					});
					console.log(`Tangkapan: ${file}`);
				}
			}
		} finally {
			await context.close();
		}
	}
}

async function captureSettingsScroll() {
	for (const theme of themes) {
		const context = await makeContext(theme, null);
		try {
			const page = await context.newPage();
			watch(page, `settings-scroll.${theme.label}`);
			await page.goto(`${origin}/settings`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('settings-section-tampilan').waitFor({ state: 'visible', timeout: 30000 });
			for (const width of widths) {
				await page.setViewportSize({ width, height: 900 });
				await waitTheme(page, theme);
				await page.waitForTimeout(180);
				const positions = [];
				for (const state of scrollStates) {
					const scrollTop = await page.evaluate((fraction) => {
						const main = document.querySelector('.page-main');
						const max = Math.max(0, main.scrollHeight - main.clientHeight);
						main.scrollTop = Math.round(max * fraction);
						return main.scrollTop;
					}, state.fraction);
					positions.push(scrollTop);
					await page.waitForTimeout(120);
					const file = `settings-scroll-${state.key}-${width}-${theme.label}.png`;
					await page.screenshot({ path: fileURLToPath(new URL(file, screenDir)), fullPage: false });
					manifest.berkas.push({
						berkas: `e2e/screens/${file}`,
						halaman: 'settings-scroll',
						keadaan: state.key,
						lebar: width,
						tema: theme.label,
						penuh: false,
						scrollTop
					});
					console.log(`Tangkapan: ${file} (scrollTop ${scrollTop})`);
				}
				if (!(positions[0] === 0 && positions[1] > 0 && positions[2] > positions[1])) {
					throw new Error(`posisi gulir /settings tidak berbeda pada ${width}px ${theme.label}: ${positions.join(',')}`);
				}
			}
		} finally {
			await context.close();
		}
	}
}

// C7: potongan ringkasan (angka + sparkline) dan kepala halaman (sapaan)
// diambil terpisah supaya kondisi before/after micro-polish bisa dinilai tanpa
// menebak dari tangkapan satu layar penuh.
const c7Widths = [1440, 375];

async function captureFragment(name, path, ready, locator, token = null) {
	for (const theme of themes) {
		const context = await makeContext(theme, token);
		try {
			const page = await context.newPage();
			watch(page, `${name}.${theme.label}`);
			await page.goto(`${origin}${path}`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId(ready).waitFor({ state: 'visible', timeout: 30000 });
			for (const width of c7Widths) {
				await page.setViewportSize({ width, height: 900 });
				await waitTheme(page, theme);
				await page.waitForTimeout(220);
				const target = page.locator(locator).first();
				if (await target.count()) {
					const file = `${name}-${width}-${theme.label}.png`;
					await target.screenshot({ path: fileURLToPath(new URL(file, screenDir)) });
					manifest.berkas.push({ berkas: `e2e/screens/${file}`, halaman: name, keadaan: name, lebar: width, tema: theme.label, penuh: false });
					console.log(`Tangkapan: ${file}`);
				}
			}
		} finally {
			await context.close();
		}
	}
}

// Catatan C7: garis sparkline hanya tampil bila dokumen nyata tersebar di
// minimal dua hari berbeda. Akun uji tangkapan layar membuat dokumennya pada
// hari yang sama, sehingga tangkapan ringkasan memang menampilkan kondisi
// "tidak ada tren" (tanpa data palsu). Kondisi garis tergambar dibuktikan
// terukur di e2e/c7-polish.mjs yang mencatat hasilnya di
// e2e/c7-polish-results.json, bukan di skrip tangkapan layar ini.
async function ensureFilledState(token) {
	// ID dicatat segera setelah respons API diterima, sehingga pembersihan di
	// finally tetap berjalan walaupun PUT konten atau browser gagal setelahnya.
	const workspacesPayload = await api('/workspaces?per_page=50', { token });
	const workspaces = Array.isArray(workspacesPayload) ? workspacesPayload : (workspacesPayload?.data ?? []);
	let workspaceId = workspaces[0]?.id ?? null;
	if (!workspaceId) {
		const createdWorkspace = await api('/workspaces', {
			method: 'POST',
			token,
			body: { name: `W6 Sementara ${Date.now()}`, description: 'Workspace uji tangkapan layar, dihapus setelahnya.' }
		});
		temporaryWorkspaceId = createdWorkspace?.id ?? createdWorkspace?.data?.id ?? null;
		if (!temporaryWorkspaceId) throw new Error('workspace sementara tidak mengembalikan id');
		workspaceId = temporaryWorkspaceId;
	}
	const created = await api('/documents', {
		method: 'POST',
		token,
		body: { workspace_id: workspaceId, title: `Tangkapan W6 ${Date.now()}`, diagram_type: 'flowchart' }
	});
	temporaryDocumentId = created?.id ?? created?.data?.id ?? null;
	if (!temporaryDocumentId) throw new Error('dokumen sementara tidak mengembalikan id');
	await api(`/documents/${temporaryDocumentId}`, {
		method: 'PUT',
		token,
		body: {
			content: {
				nodes: [
					{ id: 'w6-mulai', type: 'process', position: { x: 0, y: 0 }, label: 'Mulai' },
					{ id: 'w6-keputusan', type: 'decision', position: { x: 220, y: 0 }, label: 'Keputusan' }
				],
				edges: [{ id: 'w6-sambung', source: 'w6-mulai', target: 'w6-keputusan' }]
			},
			view: {}
		}
	});
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;

	await captureSurface('landing', '/', 'landing-features', null, null, 'landing');
	await captureSurface('dashboard-tamu', '/dashboard', 'dashboard-guest-banner', null, null, 'tamu');

	const emptyToken = await emptyAccountToken();
	await captureSurface('dashboard-kosong', '/dashboard', 'dashboard-empty', emptyToken, null, 'kosong');

	const tokenBerisi = await filledAccountToken();
	await ensureFilledState(tokenBerisi);
	// Bukti thumbnail benar-benar berasal dari konten: kartu dokumen sementara
	// harus memuat node hasil render, bukan SVG placeholder "Diagram kosong".
	const selectorKartu = `[data-testid="dashboard-card-${temporaryDocumentId}"]`;
	await captureSurface('dashboard-berisi', '/dashboard', 'dashboard-grid', tokenBerisi, async (page) => {
		await page.locator(selectorKartu).waitFor({ state: 'visible', timeout: 30000 });
		await page.locator(`${selectorKartu} svg.diagram-thumbnail g.dt-node`).first().waitFor({ state: 'attached', timeout: 30000 });
		const placeholder = await page.locator(`${selectorKartu} svg.diagram-thumbnail rect.dt-fallback`).count();
		if (placeholder !== 0) throw new Error('thumbnail dokumen sementara masih placeholder');
	}, 'berisi');

	await captureSurface('pengaturan', '/settings', 'settings-section-tampilan', null, null, 'pengaturan');
	await captureSurface('admin', '/admin', 'admin-overview', await adminAccountToken(), null, 'ringkasan');
	// C7: ringkasan memakai akun berisi (sparkline hanya muncul bila ada tren).
	await captureFragment('dashboard-ringkasan', '/dashboard', 'dashboard-grid', '[data-testid="dashboard-metrics"]', tokenBerisi);
	// Kepala halaman: sapaan personal (berisi) dan sapaan tanpa nama (tamu).
	await captureFragment('dashboard-sapaan-akun', '/dashboard', 'dashboard-grid', '.dashboard-header', tokenBerisi);
	await captureFragment('dashboard-sapaan-tamu', '/dashboard', 'dashboard-guest-banner', '.dashboard-header', null);
	await captureSettingsScroll();
	await captureLandingSection();
	await captureRevealBeforeAfter();
	await captureNewDiagramDialog();
	await captureEditorSelectedZoom();
} catch (error) {
	problems.push(`fatal: ${error?.message || error}`);
} finally {
	let dokumenBersih = false;
	let workspaceBersih = false;
	if (temporaryDocumentId) {
		try {
			await api(`/documents/${temporaryDocumentId}`, { method: 'DELETE', token: await filledAccountToken() });
			dokumenBersih = true;
		} catch (error) {
			problems.push(`pembersihan dokumen: ${error?.message || error}`);
		}
	}
	if (temporaryWorkspaceId) {
		try {
			await api(`/workspaces/${temporaryWorkspaceId}`, { method: 'DELETE', token: await filledAccountToken() });
			workspaceBersih = true;
		} catch (error) {
			problems.push(`pembersihan workspace: ${error?.message || error}`);
		}
	}
	manifest.pembersihan = {
		dokumen: temporaryDocumentId ? (dokumenBersih ? 'dihapus' : 'gagal dihapus') : 'tidak dibuat',
		workspace: temporaryWorkspaceId ? (workspaceBersih ? 'dihapus' : 'gagal dihapus') : 'tidak dibuat'
	};
	if (browser) await browser.close();
	writeFileSync(new URL('./manifest.json', screenDir), `${JSON.stringify({ ...manifest, masalah: problems }, null, 2)}\n`);
	console.log(`W6 tangkapan layar: ${manifest.berkas.length} berkas, ${problems.length} masalah`);
	// 30 tangkapan permukaan lama + 6 tangkapan /admin + 18 gulir
	// + 4 bagian template + 4 dialog + 12 editor (2 tema x 2 lebar x 3 zoom).
	// 3 fragmen C7 (ringkasan, sapaan akun, sapaan tamu) x 2 tema x 2 lebar.
	// C8b: 2 bagian (fitur, template) x 2 keadaan (sebelum/sesudah) x 2 tema x 2 lebar.
	const expectedFiles = 30 + widths.length * themes.length
		+ widths.length * themes.length * scrollStates.length
		+ themes.length * c5Widths.length * 2 + themes.length * c5Widths.length * c5Zooms.length
		+ themes.length * c7Widths.length * 3
		+ themes.length * c7Widths.length * revealSections.length * 2;
	if (problems.length > 0 || manifest.berkas.length !== expectedFiles) {
		for (const problem of problems.slice(0, 5)) console.error(problem);
		process.exitCode = 1;
	}
}
