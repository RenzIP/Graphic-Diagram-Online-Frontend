import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { WEB_COPY } from '../lib/web/copy.js';

const read = (relative) => readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
const authPages = [
	'app/(auth)/layout.js',
	'app/(auth)/login/page.js',
	'app/(auth)/register/page.js',
	'app/(auth)/forgot-password/page.js'
];
const appPages = [
	'app/(app)/team/page.js',
	'app/(app)/workspace/[id]/page.js',
	'components/layout/AppSidebar.js'
];

const forbidden = [
	'Please enter email',
	'Login successful',
	'Incorrect Email',
	'Very Weak',
	'Passwords do not match',
	'Please fill in all fields',
	'Terms of Service',
	'Full Name',
	'Email Address',
	'Confirm Password',
	'Create New Project',
	'Project Name',
	'Description (optional)',
	'What is this project about?',
	'Create Project',
	'Creating...',
	'Create Document',
	'Diagram Type',
	'Edit Workspace',
	'New Project',
	'Add document',
	'Delete project',
	'Delete document',
	'just now',
	'mins ago',
	'hours ago',
	'days ago',
	'Syarat Layanan',
	'Visual Diagram Studio'
];

test('w5.kamus menyediakan teks Indonesia untuk halaman lain', () => {
	assert.equal(WEB_COPY.auth.subtitle, 'Studio diagram visual');
	assert.equal(WEB_COPY.auth.masuk.judul, 'Masuk ke GraDiOl');
	assert.equal(WEB_COPY.auth.daftar.judul, 'Buat akun');
	assert.deepEqual(WEB_COPY.auth.daftar.kekuatan, ['Sangat lemah', 'Lemah', 'Cukup', 'Baik', 'Kuat']);
	assert.equal(WEB_COPY.tim.judul, 'Anggota Tim');
	assert.deepEqual(WEB_COPY.tim.peran, { pemilik: 'Pemilik', editor: 'Editor', pembaca: 'Pembaca' });
	assert.equal(WEB_COPY.workspace.default, 'Workspace');
	assert.ok(WEB_COPY.auth.lupa.detail.includes('Tidak ada tautan yang dikirim dari halaman ini.'));
	for (const page of [...authPages, ...appPages]) {
		assert.match(read(page), /WEB_COPY/, `${page} harus memakai kamus bersama`);
	}
});

test('w5.tidak ada kalimat Inggris campuran pada halaman yang disentuh', () => {
	for (const page of [...authPages, ...appPages]) {
		const source = read(page);
		for (const phrase of forbidden) {
			assert.equal(source.includes(phrase), false, `${page} masih memuat "${phrase}"`);
		}
		assert.equal(source.includes('href="#"'), false, `${page} masih punya tautan mati`);
	}
});

test('w5.lupa kata sandi jujur dan tidak memalsukan pengiriman', () => {
	const source = read('app/(auth)/forgot-password/page.js');
	assert.match(source, /WEB_COPY\.auth\.lupa/);
	assert.equal(source.includes('setTimeout'), false);
	assert.equal(source.includes('Kirim tautan'), false);
	assert.equal(source.includes('Periksa email Anda'), false);
	assert.match(source, /data-testid="forgot-info"/);
	assert.match(source, /data-testid="forgot-settings"/);
});

test('w5.kontrol memakai selector stabil dan komponen bersama', () => {
	const login = read('app/(auth)/login/page.js');
	for (const id of ['login-identifier', 'login-password', 'login-submit', 'login-google', 'login-github', 'login-register']) {
		assert.match(login, new RegExp(`data-testid="${id}"`), `login ${id}`);
	}
	const register = read('app/(auth)/register/page.js');
	for (const id of ['register-name', 'register-username', 'register-email', 'register-password', 'register-confirm', 'register-agreement', 'register-submit']) {
		assert.match(register, new RegExp(`data-testid="${id}"`), `register ${id}`);
	}
	const team = read('app/(app)/team/page.js');
	for (const part of ['EmptyState', 'ConfirmDialog', 'Skeleton', 'testId="team-workspace-select"', 'data-testid="team-invite-dialog"']) {
		assert.match(team, new RegExp(part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
	}
	const workspace = read('app/(app)/workspace/[id]/page.js');
	for (const part of ['formatRelativeTime', 'EmptyState', 'ConfirmDialog', 'data-testid="workspace-new-project-dialog"', 'data-testid="workspace-projects"']) {
		assert.match(workspace, new RegExp(part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
	}
	assert.equal(workspace.includes('confirm('), false, 'konfirmasi bawaan browser tidak boleh memakai teks Inggris');
});

test('w5.regresi lama memakai selector stabil, bukan placeholder Inggris', () => {
	for (const name of ['p11-regression.mjs', 'w3-dashboard.mjs', 'w4-settings.mjs']) {
		const source = read(`e2e/${name}`);
		assert.match(source, /input\[data-testid="login-identifier"\]/);
		assert.match(source, /input\[data-testid="login-password"\]/);
		assert.equal(source.includes('input[placeholder="Email or Username"]'), false);
		assert.equal(source.includes('input[placeholder="Password"]'), false);
	}
});
