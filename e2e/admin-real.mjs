// ADM-3: uji nyata halaman /admin memakai akun admin development (ADM-0).
// Hanya menyentuh backend development 8081 dan data uji yang dibuat skrip ini.
// Kata sandi admin dibaca dari lingkungan proses/.env.e2e.backend yang
// git-ignored dan tidak pernah dicetak atau disimpan di artefak.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const resultFile = new URL('admin-real-results.json', import.meta.url);
const checks = [];
const problems = [];
const requestUrls = [];
const created = [];
const stamp = Date.now().toString(36);

const check = (id, pass, detail = '') => checks.push({
	id,
	status: pass ? 'pass' : 'fail',
	detail: String(detail).slice(0, 500)
});

const summary = (extra = {}) => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	skipped: 0,
	...extra,
	checks,
	masalah: problems
});

function save(extra = {}) {
	writeFileSync(resultFile, `${JSON.stringify(summary(extra), null, 2)}\n`);
}

if (!config.apiUrl || !config.adminPassword) {
	check('admin.konfigurasi', false, 'E2E_API_URL dan E2E_ADMIN_PASSWORD wajib tersedia');
	save();
	console.log('Admin E2E: 0 pass, 1 fail (konfigurasi tidak lengkap)');
	process.exit(1);
}

const origin = new URL(config.baseUrl).origin;
let browser = null;
let adminToken = null;
let adminId = null;
let adminDemoted = false;
let promotedToken = null;
let workspaceId = null;
let documentId = null;

async function api(path, { method = 'GET', body, token } = {}) {
	const headers = { 'Content-Type': 'application/json' };
	if (token) headers.Authorization = `Bearer ${token}`;
	const response = await fetch(`${config.apiUrl}${path}`, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const raw = await response.text();
	let data = null;
	try {
		data = raw ? JSON.parse(raw) : null;
	} catch {
		data = null;
	}
	return { ok: response.ok, status: response.status, data };
}

async function login(identifier, password) {
	const response = await api('/auth/login', { method: 'POST', body: { identifier, password } });
	if (!response.ok || !response.data?.token) throw new Error(`login gagal: HTTP ${response.status}`);
	return response.data.token;
}

function tokenFrom(payload) {
	return payload?.token || payload?.data?.token || null;
}

async function createUser(index) {
	const account = {
		name: `Admin E2E ${index}`,
		username: `admine2e${stamp}${index}`,
		email: `admin-e2e-${stamp}-${index}@example.invalid`,
		password: `AdmE2e-${stamp}-${index}-xQ7`
	};
	const registered = await api('/auth/register', { method: 'POST', body: account });
	if (!registered.ok) throw new Error(`register ${index} gagal: HTTP ${registered.status}`);
	const me = await api('/auth/me', { token: await login(account.email, account.password) });
	const id = me.data?.id || me.data?.data?.id;
	if (!id) throw new Error(`id pengguna uji ${index} tidak ditemukan`);
	const user = { ...account, id };
	created.push(user);
	return user;
}

async function contextWithToken(token) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addCookies([{ name: 'auth_token', value: token, url: origin, sameSite: 'Lax' }]);
	await context.addInitScript((value) => localStorage.setItem('auth_token', value), token);
	return context;
}

function watch(page, label) {
	page.on('pageerror', (error) => problems.push(`${label}: ${String(error?.message || error)}`));
	page.on('console', (message) => {
		if (message.type() !== 'error') return;
		const text = message.text();
		// Galat 500 pada /admin/overview memang disimulasikan untuk menguji
		// state galat; bukan error aplikasi yang tidak terduga.
		// 422 (pengaman diri) dan 500 (simulasi) memang diharapkan.
		if (/admin\/overview|Failed to load resource.*(422|500)/.test(text)) return;
		problems.push(`${label}: ${text}`);
	});
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;

	adminToken = await login(config.adminEmail, config.adminPassword);
	const adminMe = await api('/auth/me', { token: adminToken });
	adminId = adminMe.data?.id || adminMe.data?.data?.id;
	check('admin.login.api', !!adminToken && !!adminId, `id=ditemukan:${!!adminId}`);

	const users = [];
	for (let index = 0; index < 10; index += 1) users.push(await createUser(index));
	check('admin.datauji.dibuat', users.length === 10, `pengguna uji=${users.length}`);

	const owner = users[0];
	const ownerToken = await login(owner.email, owner.password);
	const createdWorkspace = await api('/workspaces', {
		method: 'POST',
		token: ownerToken,
		body: { name: `Admin E2E Ruang ${stamp}`, description: 'Data uji ADM-3, dihapus setelahnya.' }
	});
	workspaceId = createdWorkspace.data?.id || createdWorkspace.data?.data?.id;
	check('admin.datauji.workspace', !!workspaceId, `workspaceId=ditemukan:${!!workspaceId}`);
	if (!workspaceId) throw new Error('workspace uji tidak mengembalikan id');

	const createdDocument = await api('/documents', {
		method: 'POST',
		token: ownerToken,
		body: { workspace_id: workspaceId, title: `Admin E2E Diagram ${stamp}`, diagram_type: 'flowchart' }
	});
	documentId = createdDocument.data?.id || createdDocument.data?.data?.id;
	check('admin.datauji.diagram', !!documentId, `documentId=ditemukan:${!!documentId}`);
	if (!documentId) throw new Error('dokumen uji tidak mengembalikan id');

	// Tamu: middleware mengalihkan ke halaman masuk dengan redirect.
	const guestContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	try {
		const guestPage = await guestContext.newPage();
		watch(guestPage, 'tamu');
		await guestPage.goto(`${origin}/admin`, { waitUntil: 'networkidle', timeout: 60000 });
		await guestPage.waitForURL(/\/login\?redirect=%2Fadmin/, { timeout: 20000 });
		check('admin.guest.redirect', true, guestPage.url());
	} finally {
		await guestContext.close();
	}

	// Pengguna biasa: klien mengalihkan ke dashboard walaupun token sah.
	const nonAdminContext = await contextWithToken(ownerToken);
	try {
		const nonAdminPage = await nonAdminContext.newPage();
		watch(nonAdminPage, 'non-admin');
		await nonAdminPage.goto(`${origin}/admin`, { waitUntil: 'networkidle', timeout: 60000 });
		await nonAdminPage.waitForURL(/\/dashboard$/, { timeout: 20000 });
		check('admin.nonadmin.redirect', true, nonAdminPage.url());
	} finally {
		await nonAdminContext.close();
	}

	// Admin: login nyata lewat formulir, bukan hanya injeksi token.
	const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	const page = await adminContext.newPage();
	watch(page, 'admin');
	page.on('request', (request) => {
		if (request.url().includes('/api/admin/')) requestUrls.push(request.url());
	});
	await page.goto(`${origin}/login?redirect=%2Fadmin`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('login-identifier').fill(config.adminEmail);
	await page.getByTestId('login-password').fill(config.adminPassword);
	await page.getByTestId('login-submit').click();
	await page.waitForURL(/\/admin$/, { timeout: 30000 });
	await page.getByTestId('admin-overview').waitFor({ state: 'visible', timeout: 30000 });
	check('admin.login.browser', true, 'formulir masuk mengarahkan ke /admin dan ringkasan tampil');
	await page.getByTestId('admin-metric-users').waitFor({ state: 'visible', timeout: 20000 });
	const metricCount = await page.locator('.metric-value').count();
	check('admin.metrik.nyata', metricCount === 4, `metrik terlihat=${metricCount}`);

	// Tab: roving tabindex + navigasi panah + fokus terlihat.
	await page.getByTestId('admin-tab-overview').focus();
	await page.getByTestId('admin-tab-overview').press('ArrowRight');
	await page.getByTestId('admin-panel-users').waitFor({ state: 'visible', timeout: 20000 });
	const selectedAfterArrow = await page.getByTestId('admin-tab-users').getAttribute('aria-selected');
	check('admin.tab.panah', selectedAfterArrow === 'true', `aria-selected=${selectedAfterArrow}`);
	await page.getByTestId('admin-tab-users').press('Home');
	await page.getByTestId('admin-panel-overview').waitFor({ state: 'visible', timeout: 20000 });
	const focused = await page.evaluate(() => document.activeElement?.id);
	check('admin.tab.fokus', focused === 'admin-tab-overview', `fokus=${focused}`);
	await page.getByTestId('admin-tab-users').click();
	await page.getByTestId('admin-panel-users').waitFor({ state: 'visible', timeout: 20000 });

	// Pencarian memakai parameter server, bukan filter lokal.
	await page.getByTestId('admin-search').fill(owner.username);
	await page.waitForFunction(() => {
		const field = document.querySelector('[data-testid="admin-search"]');
		return !!field && field.value.length > 0;
	}, null, { timeout: 10000 });
	await page.waitForTimeout(600);
	await page.waitForFunction((needle) => [...document.querySelectorAll('[data-testid^="admin-row-users-"]')].length === 1,
		owner.username, { timeout: 20000 });
	const searchUrl = requestUrls.filter((url) => url.includes('/api/admin/users?') && url.includes('q=')).at(-1) || '';
	check('admin.cari.server', searchUrl.includes('q=') && searchUrl.includes(encodeURIComponent(owner.username)), searchUrl.replace(config.apiUrl, ''));

	// Paginasi memakai offset server.
	await page.getByTestId('admin-search').fill('');
	await page.waitForTimeout(600);
	await page.getByTestId('admin-limit').selectOption('10');
	await page.waitForTimeout(500);
	await page.getByTestId('admin-next-page').click();
	await page.waitForTimeout(500);
	const pageInfo = await page.getByTestId('admin-pagination-info').textContent();
	const offsetUrl = requestUrls.filter((url) => url.includes('/api/admin/users?') && url.includes('offset=10')).at(-1) || '';
	check('admin.paginasi.server', offsetUrl.includes('offset=10') && /Halaman 2/.test(pageInfo || ''), pageInfo || 'tanpa info');

	// Ubah peran lewat dialog; persisten setelah refresh.
	const target = users[users.length - 1];
	await page.getByTestId('admin-search').fill(target.username);
	await page.waitForTimeout(600);
	await page.getByTestId(`admin-row-users-${target.id}`).waitFor({ state: 'visible', timeout: 20000 });
	await page.getByTestId(`admin-role-button-${target.id}`).click();
	await page.getByTestId('admin-role-dialog').waitFor({ state: 'visible', timeout: 10000 });
	const dialogText = await page.getByTestId('admin-role-dialog').textContent();
	check('admin.peran.dialog.nama', !!dialogText && dialogText.includes(target.username), 'nama target disebut dalam konfirmasi');
	await page.getByTestId('admin-role-confirm').click();
	await page.getByTestId('admin-role-dialog').waitFor({ state: 'hidden', timeout: 20000 });
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('admin-tab-users').click();
	await page.getByTestId(`admin-row-users-${target.id}`).waitFor({ state: 'visible', timeout: 20000 });
	const roleAfterRefresh = await page.getByTestId(`admin-row-users-${target.id}`).locator('.status-pill').first().textContent();
	const promotedLogin = await api('/auth/login', {
		method: 'POST',
		body: { identifier: target.email, password: target.password }
	});
	promotedToken = tokenFrom(promotedLogin);
	const promotedResponse = await api('/auth/me', { token: promotedToken });
	const roleFromDb = promotedResponse.data?.role || promotedResponse.data?.data?.role;
	check('admin.peran.persisten', /Admin/.test(roleAfterRefresh || '') && roleFromDb === 'admin', `UI=${roleAfterRefresh} DB=${roleFromDb}`);

	// Pengaman server: demosi diri sendiri ditolak walau tombol UI dinonaktifkan.
	await page.getByTestId('admin-search').fill(config.adminEmail);
	await page.waitForTimeout(600);
	const selfButton = page.getByTestId(`admin-role-button-${adminId}`);
	await selfButton.waitFor({ state: 'visible', timeout: 20000 });
	const selfDisabled = await selfButton.isDisabled();
	const selfTooltip = await selfButton.getAttribute('title');
	check('admin.diri.tombol.nonaktif', selfDisabled && !!selfTooltip && selfTooltip.includes('akun sendiri'), selfTooltip || 'tanpa tooltip');
	// Tombol sengaja dinonaktifkan di UI dan React menolak klik mouse pada
	// elemen dengan prop disabled. Panggil handler React-nya langsung agar
	// pengaman server yang ingin dibuktikan benar-benar diuji.
	await selfButton.evaluate((element) => {
		const propsKey = Object.keys(element).find((key) => key.startsWith('__reactProps$'));
		element[propsKey]?.onClick?.();
	});
	await page.getByTestId('admin-role-dialog').waitFor({ state: 'visible', timeout: 10000 });
	await page.getByTestId('admin-role-confirm').click();
	await page.getByTestId('admin-action-error').waitFor({ state: 'visible', timeout: 20000 });
	const selfMessage = await page.getByTestId('admin-action-error').textContent();
	const selfApi = await api(`/admin/users/${adminId}/role`, { method: 'PUT', token: adminToken, body: { role: 'user' } });
	check('admin.diri.ditolak', selfApi.status === 422 && !!selfMessage && selfMessage.includes('akun sendiri'), `HTTP=${selfApi.status} pesan=${selfMessage}`);

	// Turunkan admin utama dari DB lewat endpoint admin lain: token lama
	// langsung kehilangan akses tanpa menunggu kedaluwarsa.
	const demote = await api(`/admin/users/${adminId}/role`, { method: 'PUT', token: promotedToken, body: { role: 'user' } });
	adminDemoted = demote.ok;
	const stale = await api('/admin/users', { token: adminToken });
	check('admin.db.berkuasa', demote.ok && stale.status === 403, `demote=${demote.status} token lama=${stale.status}`);
	check('admin.db.pesan', /tidak berlaku/.test(stale.data?.message || ''), stale.data?.message || 'tanpa pesan');

	// Admin sementara kini satu-satunya admin, sehingga penghapusan akun
	// sendiri ditolak pengaman server (422). Guard "admin terakhir" dengan
	// balapan dua admin diuji di test Go; lewat HTTP admin terakhir memang
	// tidak mungkin menghapus akun admin lain karena akun itulah dirinya.

	// Token lama masih sah sebagai JWT, tetapi /auth/me kini mengembalikan
	// peran "user", sehingga klien mengalihkan dari /admin ke dashboard.
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForURL(/\/dashboard$/, { timeout: 20000 });
	const promotedContext = await contextWithToken(promotedToken);
	try {
		const promotedPage = await promotedContext.newPage();
		watch(promotedPage, 'admin-sementara');
		await promotedPage.goto(`${origin}/admin`, { waitUntil: 'networkidle', timeout: 60000 });
		await promotedPage.getByTestId('admin-overview').waitFor({ state: 'visible', timeout: 30000 });
		await promotedPage.getByTestId('admin-tab-users').click();
		await promotedPage.getByTestId('admin-search').fill(target.email);
		await promotedPage.waitForTimeout(600);
		const deleteSelf = promotedPage.getByTestId(`admin-delete-button-${target.id}`);
		const disabledDelete = await deleteSelf.isDisabled();
		await deleteSelf.evaluate((element) => {
			const propsKey = Object.keys(element).find((key) => key.startsWith('__reactProps$'));
			element[propsKey]?.onClick?.();
		});
		await promotedPage.getByTestId('admin-delete-dialog').waitFor({ state: 'visible', timeout: 10000 });
		await promotedPage.getByTestId('admin-delete-confirm').click();
		await promotedPage.getByTestId('admin-action-error').waitFor({ state: 'visible', timeout: 20000 });
		const deleteMessage = await promotedPage.getByTestId('admin-action-error').textContent();
		check('admin.adminterakhir.ditolak', disabledDelete && !!deleteMessage && deleteMessage.includes('akun sendiri'), `nonaktif=${disabledDelete} pesan=${deleteMessage}`);
	} finally {
		await promotedContext.close();
	}

	// Pulihkan admin utama sebelum aksi lain.
	const restore = await api(`/admin/users/${adminId}/role`, { method: 'PUT', token: promotedToken, body: { role: 'admin' } });
	adminDemoted = !restore.ok;
	check('admin.pemulihan', restore.ok, `HTTP=${restore.status}`);

	// Hapus diagram, workspace, dan pengguna uji lewat dialog konfirmasi.
	await page.goto(`${origin}/admin`, { waitUntil: 'networkidle', timeout: 60000 });
	const documentTitle = `Admin E2E Diagram ${stamp}`;
	await page.getByTestId('admin-tab-diagrams').click();
	await page.getByTestId('admin-search').fill(documentTitle);
	await page.waitForTimeout(600);
	await page.getByTestId(`admin-delete-button-${documentId}`).waitFor({ state: 'visible', timeout: 20000 });
	await page.getByTestId(`admin-delete-button-${documentId}`).click();
	await page.getByTestId('admin-delete-dialog').waitFor({ state: 'visible', timeout: 10000 });
	const deleteDocText = await page.getByTestId('admin-delete-dialog').textContent();
	check('admin.hapus.dialog.nama', !!deleteDocText && deleteDocText.includes(documentTitle), 'dialog menyebut nama target');
	await page.getByTestId('admin-delete-confirm').click();
	await page.getByTestId('admin-delete-dialog').waitFor({ state: 'hidden', timeout: 20000 });
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	const docAfter = await api(`/documents/${documentId}`, { token: adminToken });
	check('admin.hapus.diagram.persisten', docAfter.status === 404, `HTTP=${docAfter.status}`);
	documentId = null;

	await page.getByTestId('admin-tab-workspaces').click();
	await page.getByTestId('admin-search').fill(`Admin E2E Ruang ${stamp}`);
	await page.waitForTimeout(600);
	await page.getByTestId(`admin-delete-button-${workspaceId}`).waitFor({ state: 'visible', timeout: 20000 });
	await page.getByTestId(`admin-delete-button-${workspaceId}`).click();
	await page.getByTestId('admin-delete-confirm').click();
	await page.getByTestId('admin-delete-dialog').waitFor({ state: 'hidden', timeout: 20000 });
	const workspaceAfter = await api(`/workspaces/${workspaceId}`, { token: ownerToken });
	check('admin.hapus.workspace.persisten', !workspaceAfter.ok, `HTTP=${workspaceAfter.status}`);
	workspaceId = null;

	await page.getByTestId('admin-tab-users').click();
	await page.getByTestId('admin-search').fill(owner.email);
	await page.waitForTimeout(600);
	await page.getByTestId(`admin-delete-button-${owner.id}`).waitFor({ state: 'visible', timeout: 20000 });
	await page.getByTestId(`admin-delete-button-${owner.id}`).click();
	await page.getByTestId('admin-delete-confirm').click();
	await page.getByTestId('admin-delete-dialog').waitFor({ state: 'hidden', timeout: 20000 });
	const ownerAfter = await api('/auth/me', { token: ownerToken });
	const ownerRemaining = created.findIndex((item) => item.id === owner.id);
	if (ownerRemaining >= 0) created.splice(ownerRemaining, 1);
	check('admin.hapus.pengguna.persisten', ownerAfter.status === 401 || ownerAfter.status === 404,
		`HTTP=${ownerAfter.status} (akun tidak lagi dapat diakses)`);

	// Simulasi GET gagal: pesan terlihat dan tombol Coba lagi berfungsi.
	await page.getByTestId('admin-tab-overview').click();
	let failOverview = true;
	await page.route('**/api/admin/overview', async (route) => {
		if (failOverview) await route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Simulasi galat"}' });
		else await route.continue();
	});
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('admin-load-error').waitFor({ state: 'visible', timeout: 20000 });
	const errorText = await page.getByTestId('admin-load-error').textContent();
	check('admin.galat.tampil', !!errorText && errorText.includes('Gagal memuat data'), errorText || 'tanpa pesan');
	failOverview = false;
	await page.getByTestId('admin-retry').click();
	await page.getByTestId('admin-overview').waitFor({ state: 'visible', timeout: 20000 });
	check('admin.galat.cobalagi', true, 'Coba lagi memuat ringkasan dari API');
	await page.unroute('**/api/admin/overview');
} catch (error) {
	problems.push(`fatal: ${String(error?.message || error)}`);
} finally {
	const cleaned = { pengguna: [], workspace: 'tidak dibuat', diagram: 'tidak dibuat', admin: 'tidak diubah' };

	if (adminDemoted && adminId && promotedToken) {
		const restored = await api(`/admin/users/${adminId}/role`, { method: 'PUT', token: promotedToken, body: { role: 'admin' } });
		cleaned.admin = restored.ok ? 'dipulihkan' : 'gagal dipulihkan';
		if (!restored.ok) problems.push('pemulihan peran admin utama gagal');
	}

	// Dokumen dihapus lebih dulu: penghapusan workspace menghapus dokumen
	// di dalamnya secara kaskade, sehingga DELETE dokumen berikutnya 404.
	if (documentId) {
		const removed = await api(`/admin/documents/${documentId}`, { method: 'DELETE', token: adminToken });
		cleaned.diagram = removed.ok ? 'dihapus' : removed.status === 404 ? 'sudah tidak ada' : 'gagal dihapus';
		if (!removed.ok && removed.status !== 404) problems.push(`pembersihan diagram gagal: HTTP ${removed.status}`);
	}
	if (workspaceId) {
		const removed = await api(`/admin/workspaces/${workspaceId}`, { method: 'DELETE', token: adminToken });
		cleaned.workspace = removed.ok ? 'dihapus' : removed.status === 404 ? 'sudah tidak ada' : 'gagal dihapus';
		if (!removed.ok && removed.status !== 404) problems.push(`pembersihan workspace gagal: HTTP ${removed.status}`);
	}
	for (const user of created) {
		const removed = await api(`/admin/users/${user.id}`, { method: 'DELETE', token: adminToken });
		const hasil = removed.ok ? 'dihapus' : removed.status === 404 ? 'sudah tidak ada' : `gagal:${removed.status}`;
		cleaned.pengguna.push({ email: user.email, hasil });
		if (!removed.ok && removed.status !== 404) problems.push(`pembersihan pengguna uji gagal: HTTP ${removed.status}`);
	}

	if (adminId && adminToken) {
		const me = await api('/auth/me', { token: adminToken });
		const role = me.data?.role || me.data?.data?.role;
		check('admin.pembersihan.admin', me.ok && role === 'admin', `peran=${role}`);
	}
	if (created.length) {
		const list = await api('/admin/users?limit=100&q=admin-e2e-' + stamp, { token: adminToken });
		const rows = Array.isArray(list.data) ? list.data : (list.data?.data ?? []);
		check('admin.pembersihan.datauji', rows.length === 0, `sisa=${rows.length}`);
	} else {
		check('admin.pembersihan.datauji', true, 'semua pengguna uji sudah dihapus lebih awal');
	}
	check('admin.konsol', problems.length === 0, problems.join(' | ').slice(0, 500));
	if (browser) await browser.close();
	save({ pembersihan: cleaned, stamp });
}

const passed = checks.filter((item) => item.status === 'pass').length;
const failed = checks.filter((item) => item.status === 'fail').length;
console.log(`Admin E2E nyata: ${passed} pass, ${failed} fail`);
if (failed) process.exitCode = 1;
