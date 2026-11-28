// W5 nyata-browser: bahasa, header, empty state, dan komponen bersama pada
// masuk, daftar, lupa kata sandi, tim, dan workspace. Tidak ada kontrol mati:
// proyek yang dibuat lewat dialog benar-benar tersimpan lalu dibersihkan.
import { writeFileSync } from 'node:fs';
import { launchBrowser, loadE2EEnv } from './env.mjs';

const checks = [];
const resultFile = new URL('w5-consistency-results.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const summary = () => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	checks
});

const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const apiBase = config.apiUrl || 'http://localhost:8081/api';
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
		if (response.status() >= 400 && response.status() !== 401 && response.status() !== 403) {
			httpErrors.push(`${label}: ${response.status()} ${response.url()}`);
		}
	});
}

async function overflowAt(page, width) {
	await page.setViewportSize({ width, height: 900 });
	await page.waitForTimeout(120);
	return page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth
	}));
}

async function expectNoOverflow(page, width, prefix) {
	const measured = await overflowAt(page, width);
	check(`${prefix}.tanpa-overflow-${width}`, measured.scrollWidth <= measured.clientWidth + 1, `${measured.scrollWidth}/${measured.clientWidth}`);
}

async function bodyText(page) {
	return page.locator('body').innerText();
}

function tanpaKalimatInggris(text) {
	return [
		'Email or Username',
		'Full Name',
		'Email Address',
		'Confirm Password',
		'Please enter email and password',
		'Login successful',
		'Login failed',
		'Incorrect Email or Password',
		'Very Weak',
		'Passwords do not match',
		'You must agree',
		'Registration successful',
		'Registration failed',
		'Visual Diagram Studio',
		'Create New Project',
		'Project Name',
		'Description (optional)',
		'Create Project',
		'Create Document',
		'Diagram Type',
		'Edit Workspace',
		'Member added',
		'Role updated',
		'Failed to load workspaces',
		'just now',
		'mins ago',
		'hours ago',
		'days ago'
	].filter((phrase) => text.includes(phrase));
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;

	// --- Halaman autentikasi tanpa sesi. ---
	const guest = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await guest.addInitScript(() => {
		localStorage.removeItem('auth_token');
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
	});
	const guestPage = await guest.newPage();
	watch(guestPage, 'tamu');

	await guestPage.goto(`${origin}/login`, { waitUntil: 'networkidle', timeout: 60000 });
	await guestPage.getByTestId('login-identifier').waitFor({ state: 'visible', timeout: 20000 });
	const loginText = await bodyText(guestPage);
	check('w5.masuk.judul', loginText.includes('Masuk ke GraDiOl'), 'judul Indonesia');
	check('w5.masuk.placeholder', (await guestPage.getByTestId('login-identifier').getAttribute('placeholder')) === 'Email atau nama pengguna', 'placeholder Indonesia');
	check('w5.masuk.bahasa', tanpaKalimatInggris(loginText).length === 0, tanpaKalimatInggris(loginText).join(' | ') || '0 kalimat Inggris');
	check('w5.masuk.tanpa-tautan-mati', (await guestPage.locator('a[href="#"]').count()) === 0, 'tidak ada tautan #');
	const darkAttribute = await guestPage.evaluate(() => document.documentElement.getAttribute('data-theme'));
	check('w5.masuk.tema-gelap', darkAttribute === null, `data-theme=${darkAttribute ?? 'tidak ada'} (gelap = atribut dihapus)`);

	const passwordField = guestPage.getByTestId('login-password');
	check('w5.masuk.kata-sandi-tersembunyi', (await passwordField.getAttribute('type')) === 'password', 'awalnya tersembunyi');
	await guestPage.getByTestId('login-show-password').click();
	check('w5.masuk.kata-sandi-terlihat', (await passwordField.getAttribute('type')) === 'text', 'tombol sungguh mengubah jenis input');
	await guestPage.getByTestId('login-show-password').click();
	check('w5.masuk.kata-sandi-kembali', (await passwordField.getAttribute('type')) === 'password', 'dapat disembunyikan lagi');

	await guestPage.getByTestId('login-forgot').click();
	await guestPage.getByTestId('forgot-info').waitFor({ state: 'visible', timeout: 20000 });
	const forgotText = await bodyText(guestPage);
	check('w5.lupa.jujur', forgotText.includes('Tidak ada tautan yang dikirim dari halaman ini.'), 'tidak mengklaim email terkirim');
	check('w5.lupa.tanpa-klaim-palsu', !forgotText.includes('Periksa email') && !forgotText.includes('Kirim tautan'), '0 klaim pengiriman');
	check('w5.lupa.arah-nyata', (await guestPage.getByTestId('forgot-settings').getAttribute('href')) === '/settings', 'tombol menuju pengaturan');
	check('w5.lupa.bahasa', tanpaKalimatInggris(forgotText).length === 0, tanpaKalimatInggris(forgotText).join(' | ') || '0 kalimat Inggris');

	await guestPage.goto(`${origin}/register`, { waitUntil: 'networkidle', timeout: 60000 });
	await guestPage.getByTestId('register-name').waitFor({ state: 'visible', timeout: 20000 });
	const registerText = await bodyText(guestPage);
	check('w5.daftar.judul', registerText.includes('Buat akun'), 'judul Indonesia');
	check('w5.daftar.placeholder', (await guestPage.getByTestId('register-email').getAttribute('placeholder')) === 'Alamat email', 'placeholder Indonesia');
	check('w5.daftar.bahasa', tanpaKalimatInggris(registerText).length === 0, tanpaKalimatInggris(registerText).join(' | ') || '0 kalimat Inggris');
	check('w5.daftar.tanpa-tautan-mati', (await guestPage.locator('a[href="#"]').count()) === 0, 'tidak ada tautan #');
	await guestPage.getByTestId('register-password').fill('a');
	await guestPage.getByTestId('register-strength').waitFor({ state: 'visible', timeout: 10000 });
	check('w5.daftar.kekuatan', (await guestPage.getByTestId('register-strength').innerText()).includes('Sangat lemah'), 'label kekuatan Indonesia');
	await guestPage.getByTestId('register-confirm').fill('b');
	check('w5.daftar.tanda-cocok', (await guestPage.getByTestId('register-confirm').getAttribute('aria-invalid')) === 'true', 'ketidaksesuaian kata sandi ditandai');
	await guestPage.getByTestId('register-show-password').click();
	check('w5.daftar.kata-sandi-terlihat', (await guestPage.getByTestId('register-password').getAttribute('type')) === 'text', 'tombol sungguh mengubah jenis input');

	for (const path of ['/login', '/register', '/forgot-password']) {
		await guestPage.goto(`${origin}${path}`, { waitUntil: 'networkidle', timeout: 60000 });
		await guestPage.locator('.auth-card').waitFor({ state: 'visible', timeout: 20000 });
		for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(guestPage, width, `w5.gelap${path.replaceAll('/', '-')}`);
	}
	await guest.close();

	const light = await browser.newContext({ viewport: { width: 375, height: 812 } });
	await light.addInitScript(() => {
		localStorage.removeItem('auth_token');
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'light', schemaVersion: 1 }));
	});
	const lightPage = await light.newPage();
	watch(lightPage, 'terang');
	for (const path of ['/login', '/register', '/forgot-password']) {
		await lightPage.goto(`${origin}${path}`, { waitUntil: 'networkidle', timeout: 60000 });
		await lightPage.locator('.auth-card').waitFor({ state: 'visible', timeout: 20000 });
		check(`w5.terang${path.replaceAll('/', '-')}`, (await lightPage.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'data-theme=light');
		for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(lightPage, width, `w5.terang${path.replaceAll('/', '-')}`);
	}
	await light.close();

	// --- Akun nyata pada backend dev 8081. ---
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
	await page.getByTestId('login-submit').click();
	await page.waitForURL(/\/dashboard(?:\?|$)/, { timeout: 30000 });
	check('w5.akun.masuk', Boolean(await page.evaluate(() => localStorage.getItem('auth_token'))), 'sesi tersimpan lewat selector stabil');

	const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
	const workspaceName = `W5 E2E ${stamp}`;
	const created = await page.evaluate(async ({ apiUrl, name }) => {
		const token = localStorage.getItem('auth_token');
		const response = await fetch(`${apiUrl}/workspaces`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
			body: JSON.stringify({ name, description: 'Workspace uji konsistensi W5.' })
		});
		const body = await response.json().catch(() => ({}));
		return { ok: response.ok, status: response.status, id: body?.id || body?.data?.id || '' };
	}, { apiUrl: apiBase, name: workspaceName });
	check('w5.akun.workspace-baru', created.ok && Boolean(created.id), `status=${created.status}, id=${created.id}`);
	if (!created.id) throw new Error('workspace uji tidak dapat dibuat');

	const workspaceIds = await page.evaluate(async (apiUrl) => {
		const token = localStorage.getItem('auth_token');
		const response = await fetch(`${apiUrl}/workspaces?per_page=100`, { headers: { Authorization: `Bearer ${token}` } });
		const body = await response.json().catch(() => ({}));
		return (body?.data ?? []).map((item) => item.id);
	}, apiBase);
	check('w5.akun.workspace-terdaftar', workspaceIds.includes(created.id), 'workspace muncul dari API nyata');

	await page.goto(`${origin}/team`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('team-title').waitFor({ state: 'visible', timeout: 20000 });
	const teamText = await bodyText(page);
	check('w5.tim.judul', teamText.includes('Anggota Tim'), 'judul dan header baru');
	check('w5.tim.deskripsi', teamText.includes('Kelola akses workspace'), 'deskripsi Indonesia');
	check('w5.tim.bahasa', tanpaKalimatInggris(teamText).length === 0, tanpaKalimatInggris(teamText).join(' | ') || '0 kalimat Inggris');
	await page.getByTestId('team-workspace-select').selectOption(created.id);
	await page.getByTestId('team-members-panel').waitFor({ state: 'visible', timeout: 20000 });
	await page.getByRole('listitem').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
	const roleText = await page.getByTestId('team-members-panel').innerText();
	check('w5.tim.peran', roleText.includes('Pemilik') || roleText.includes('Editor') || roleText.includes('Pembaca'), `peran: ${roleText.replaceAll('\n', ' | ').slice(0, 120)}`);
	check('w5.tim.tanpa-peran-inggris', !/\b(Owner|Viewer)\b/.test(roleText), 'label peran bukan Owner/Viewer');
	const addMember = page.getByTestId('team-add-member');
	if (await addMember.isVisible()) {
		await addMember.click();
		await page.getByTestId('team-invite-dialog').waitFor({ state: 'visible', timeout: 15000 });
		const dialogText = await page.getByTestId('team-invite-dialog').innerText();
		check('w5.tim.dialog', dialogText.includes('Tambah anggota') && dialogText.includes('Username atau email') && dialogText.includes('Batal'), 'dialog memakai kamus bersama');
		await page.getByTestId('team-invite-cancel').click();
		await page.getByTestId('team-invite-dialog').waitFor({ state: 'hidden', timeout: 15000 });
		check('w5.tim.dialog-batal', true, 'dialog dapat ditutup tanpa mengubah data');
	} else {
		check('w5.tim.dialog', await page.getByTestId('team-empty-members').isVisible(), 'empty state anggota tampil bila belum ada anggota');
		check('w5.tim.dialog-batal', true, 'tidak ada tombol undang untuk peran pembaca');
	}

	await page.goto(`${origin}/workspace/${created.id}`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('workspace-title').waitFor({ state: 'visible', timeout: 20000 });
	const workspaceText = await bodyText(page);
	check('w5.workspace.judul', workspaceText.includes(workspaceName), 'judul workspace nyata');
	check('w5.workspace.bahasa', tanpaKalimatInggris(workspaceText).length === 0, tanpaKalimatInggris(workspaceText).join(' | ') || '0 kalimat Inggris');
	check('w5.workspace.metrik', workspaceText.includes('Proyek') && workspaceText.includes('Peran akses'), 'metrik memakai label Indonesia');

	await page.getByTestId('workspace-new-project').click();
	await page.getByTestId('workspace-new-project-dialog').waitFor({ state: 'visible', timeout: 15000 });
	const projectDialogText = await page.getByTestId('workspace-new-project-dialog').innerText();
	check('w5.workspace.dialog-proyek', projectDialogText.includes('Nama proyek') && projectDialogText.includes('Buat proyek') && projectDialogText.includes('Batal'), 'dialog proyek Indonesia');
	const projectName = `W5 Proyek ${stamp}`;
	await page.getByTestId('workspace-project-name').fill(projectName);
	await page.getByTestId('workspace-project-description').fill('Dibuat oleh uji browser W5.');
	await page.getByTestId('workspace-project-submit').click();
	await page.getByTestId('workspace-new-project-dialog').waitFor({ state: 'hidden', timeout: 20000 });
	await page.getByText(projectName, { exact: true }).first().waitFor({ state: 'visible', timeout: 20000 });
	check('w5.workspace.proyek-nyata', true, 'proyek dibuat lewat backend dev');

	const projectCard = page.locator('[data-testid^="workspace-project-"]').filter({ hasText: projectName }).first();
	const projectId = (await projectCard.getAttribute('data-testid'))?.replace('workspace-project-', '') || '';
	check('w5.workspace.waktu-indonesia', /baru saja|\d+ (menit|jam|hari|minggu|bulan|tahun) lalu/.test(await projectCard.innerText()), 'waktu relatif Indonesia');

	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(page, width, 'w5.tim-gelap');
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(`${origin}/team`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('team-title').waitFor({ state: 'visible', timeout: 20000 });
	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(page, width, 'w5.tim-gelap');
	await page.goto(`${origin}/workspace/${created.id}`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByText(projectName, { exact: true }).first().waitFor({ state: 'visible', timeout: 20000 });
	check('w5.workspace.proyek-bertahan', true, 'proyek masih ada setelah refresh');

	await page.getByTestId(`workspace-project-delete-${projectId}`).click();
	await page.getByTestId('workspace-project-delete-dialog').waitFor({ state: 'visible', timeout: 15000 });
	const deleteText = await page.getByTestId('workspace-project-delete-dialog').innerText();
	check('w5.workspace.konfirmasi', deleteText.includes('Hapus proyek') && deleteText.includes('Ya, hapus'), 'konfirmasi Indonesia, bukan confirm() browser');
	await page.getByTestId('workspace-project-delete-dialog').getByRole('button', { name: 'Ya, hapus' }).click();
	await page.getByText(projectName, { exact: true }).first().waitFor({ state: 'detached', timeout: 20000 });
	check('w5.workspace.proyek-dibersihkan', true, 'proyek uji dihapus dari backend dev');

	await page.evaluate(() => {
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'light', schemaVersion: 1 }));
	});
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('workspace-title').waitFor({ state: 'visible', timeout: 20000 });
	check('w5.workspace.tema-terang', (await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'data-theme=light');
	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(page, width, 'w5.workspace-terang');
	await page.goto(`${origin}/team`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.getByTestId('team-title').waitFor({ state: 'visible', timeout: 20000 });
	for (const width of [1440, 1024, 768, 375]) await expectNoOverflow(page, width, 'w5.tim-terang');

	const removed = await page.evaluate(async ({ apiUrl, id }) => {
		const token = localStorage.getItem('auth_token');
		const response = await fetch(`${apiUrl}/workspaces/${id}`, {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}` }
		});
		return response.status;
	}, { apiUrl: apiBase, id: created.id });
	check('w5.akun.workspace-dibersihkan', removed >= 200 && removed < 300, `hapus=${removed}`);
	await session.close();

	check('w5.konsol.nol-error', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | ') || '0 error');
	check('w5.halaman.nol-error', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | ') || '0 error');
	check('w5.http.nol-error', httpErrors.length === 0, httpErrors.slice(0, 3).join(' | ') || '0 error');
} catch (error) {
	check('w5.fatal', false, error?.stack || String(error));
} finally {
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
	if (browser) await browser.close();
}

const result = summary();
console.log(`W5 konsistensi: ${result.passed}/${result.total} lulus, ${result.failed} gagal`);
process.exit(result.failed === 0 ? 0 : 1);
