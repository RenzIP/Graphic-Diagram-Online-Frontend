'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppSidebar from '../../../components/layout/AppSidebar.js';
import Button from '../../../components/ui/Button.js';
import { ConfirmDialog, Kbd, SegmentedControl, Select, SettingRow, Toggle } from '../../../components/ui/WebPrimitives.js';
import ShortcutSheet from '../../../components/editor/ShortcutSheet.js';
import { authStore, currentUserStore, logout, updateProfile } from '../../../lib/stores/auth.js';
import { preferencesStore } from '../../../lib/stores/preferences.js';
import { useStore } from '../../../hooks/useStore.js';
import { authApi } from '../../../lib/api/auth.js';
import { documentsApi } from '../../../lib/api/documents.js';
import { workspacesApi } from '../../../lib/api/workspaces.js';
import { clearThumbnailCache } from '../../../lib/web/thumbnailQueue.js';
import { APP_VERSION, BUILD_LABEL } from '../../../lib/web/buildInfo.js';
import { UI_PREFERENCES_KEY } from '../../../lib/editor/uiPreferences.js';
import {
	ACCENT_OPTIONS,
	DASHBOARD_VIEWS,
	DENSITY_OPTIONS,
	DIAGRAM_THEMES,
	DIAGRAM_TYPES,
	EXPORT_BACKGROUNDS,
	EXPORT_FORMATS,
	EXPORT_SCALES,
	FONT_SIZE_OPTIONS,
	OPEN_PANELS,
	SETTINGS_DEFAULTS,
	SETTINGS_SCHEMA_VERSION,
	STORAGE_KEY,
	THEME_OPTIONS
} from '../../../lib/web/settingsSchema.js';

const SECTIONS = [
	{ id: 'profil', label: 'Profil' },
	{ id: 'tampilan', label: 'Tampilan' },
	{ id: 'editor', label: 'Editor' },
	{ id: 'kolaborasi', label: 'Kolaborasi' },
	{ id: 'ekspor', label: 'Ekspor dan impor' },
	{ id: 'akun', label: 'Akun dan keamanan' },
	{ id: 'data', label: 'Data' },
	{ id: 'tentang', label: 'Tentang' }
];

const SECTION_SETTINGS = {
	tampilan: ['theme', 'accent', 'density', 'fontSize', 'reducedMotion', 'dashboardView'],
	editor: ['autoSave', 'autoSaveDelay', 'gridVisible', 'gridSize', 'snapToGrid', 'smartGuides', 'minimapVisible', 'statusBarVisible', 'openPanels', 'defaultDiagramType', 'diagramTheme', 'canvasBackground', 'confirmBeforeDelete'],
	kolaborasi: ['notifications', 'showRemoteCursors', 'showCursorNames'],
	ekspor: ['exportFormat', 'exportScale', 'exportBackground', 'exportMargin', 'exportFilenamePattern'],
	data: ['dashboardView', 'dashboardFavorites']
};

const option = (value, label) => ({ value, label });
const typeOptions = DIAGRAM_TYPES.map((value) => option(value, {
	flowchart: 'Diagram alur', erd: 'Diagram entitas', usecase: 'Diagram kasus penggunaan',
	sequence: 'Diagram urutan', mindmap: 'Peta pikiran', blank: 'Kanvas kosong'
}[value]));
const themeOptions = DIAGRAM_THEMES.map((value) => option(value, {
	quiet: 'Tenang', blueprint: 'Cetak biru', mono: 'Monokrom', pastel: 'Pastel'
}[value]));

function notify(message, kind = 'success') {
	window.__gradiol_toast?.(message, kind);
}

async function downloadBlob(blob, filename) {
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = filename;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
}

export default function SettingsPage() {
	const router = useRouter();
	const user = useStore(currentUserStore());
	const auth = useStore(authStore);
	const settings = useStore(preferencesStore);
	const [profile, setProfile] = useState({ fullName: '', username: '' });
	const [profileDirty, setProfileDirty] = useState(false);
	const [password, setPassword] = useState({ current: '', next: '' });
	const [passwordMessage, setPasswordMessage] = useState('');
	const [resetSection, setResetSection] = useState(null);
	const [confirmClear, setConfirmClear] = useState(false);
	const [showShortcuts, setShowShortcuts] = useState(false);
	const [busy, setBusy] = useState(false);
	const toastTimer = useRef(null);
	const profileTimer = useRef(null);
	const mainRef = useRef(null);
	const headerRef = useRef(null);
	const navRef = useRef(null);
	const [activeSection, setActiveSection] = useState('profil');

	useEffect(() => {
		if (user) setProfile({ fullName: user.name || user.full_name || '', username: user.username || '' });
	}, [user]);

	// Header dan menu bersifat sticky di dalam satu penggulir konten. Ukur
	// tinggi aktual mereka agar jangkar tidak pernah tertutup.
	useEffect(() => {
		const page = document.querySelector('.settings-page');
		const main = mainRef.current;
		const header = headerRef.current;
		const nav = navRef.current;
		if (!page || !main || !header || !nav) return undefined;
		const updateOffsets = () => {
			const headerHeight = Math.round(header.getBoundingClientRect().height);
			const stickyNav = getComputedStyle(nav).position === 'sticky';
			const navHeight = stickyNav ? Math.round(nav.getBoundingClientRect().height) : 0;
			page.style.setProperty('--settings-sticky-offset', `${headerHeight}px`);
			page.style.setProperty('--settings-anchor-offset', `${headerHeight + navHeight + 8}px`);
		};
		updateOffsets();
		const observer = new ResizeObserver(updateOffsets);
		observer.observe(header);
		observer.observe(nav);
		window.addEventListener('resize', updateOffsets);
		return () => {
			observer.disconnect();
			window.removeEventListener('resize', updateOffsets);
		};
	}, []);

	useEffect(() => {
		const syncHash = () => {
			const id = window.location.hash.replace('#pengaturan-', '');
			if (SECTIONS.some((section) => section.id === id)) setActiveSection(id);
		};
		syncHash();
		window.addEventListener('hashchange', syncHash);
		return () => window.removeEventListener('hashchange', syncHash);
	}, []);

	// Profil tersimpan ke server dengan jeda singkat, bukan tombol simpan manual.
	useEffect(() => {
		if (!user || !profileDirty) return undefined;
		clearTimeout(profileTimer.current);
		profileTimer.current = setTimeout(async () => {
			try {
				await updateProfile({ name: profile.fullName || null, full_name: profile.fullName || null, username: profile.username || null });
				notify('Tersimpan');
			} catch {
				notify('Profil gagal disimpan.', 'error');
			} finally {
				setProfileDirty(false);
			}
		}, 600);
		return () => clearTimeout(profileTimer.current);
	}, [profile, profileDirty, user]);

	function setSetting(key, value) {
		preferencesStore.save({ [key]: value });
		clearTimeout(toastTimer.current);
		toastTimer.current = setTimeout(() => notify('Tersimpan'), 200);
	}

	function resetCurrentSection() {
		const keys = SECTION_SETTINGS[resetSection] || [];
		const patch = {};
		for (const key of keys) patch[key] = SETTINGS_DEFAULTS[key];
		preferencesStore.save(patch);
		notify(`Bagian ${SECTIONS.find((item) => item.id === resetSection)?.label} dikembalikan ke bawaan.`);
		setResetSection(null);
	}

	async function changePassword(event) {
		event.preventDefault();
		setPasswordMessage('');
		setBusy(true);
		try {
			await authApi.changePassword({ current_password: password.current, new_password: password.next });
			setPassword({ current: '', next: '' });
			setPasswordMessage('Kata sandi berhasil diubah.');
			notify('Tersimpan');
		} catch (error) {
			setPasswordMessage(error?.message || 'Kata sandi gagal diubah.');
			notify('Kata sandi gagal diubah.', 'error');
		} finally {
			setBusy(false);
		}
	}

	async function exportAll() {
		setBusy(true);
		try {
			const listed = await documentsApi.recent(500);
			const documents = Array.isArray(listed) ? listed : listed?.data || [];
			const full = [];
			for (let index = 0; index < documents.length; index += 2) {
				const batch = documents.slice(index, index + 2);
				const loaded = await Promise.all(batch.map((doc) => documentsApi.get(doc.id)));
				for (let position = 0; position < batch.length; position += 1) {
					full.push({ ...batch[position], content: loaded[position]?.content ?? {}, view: loaded[position]?.view ?? {} });
				}
			}
			const backup = { aplikasi: 'GraDiOl', schemaVersion: SETTINGS_SCHEMA_VERSION, dieksporPada: new Date().toISOString(), dokumen: full };
			downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `gradiol-cadangan-${new Date().toISOString().slice(0, 10)}.json`);
			notify(`${full.length} diagram diekspor.`);
		} catch {
			notify('Cadangan gagal dibuat.', 'error');
		} finally {
			setBusy(false);
		}
	}

	async function importBackup(event) {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file) return;
		setBusy(true);
		try {
			const parsed = JSON.parse(await file.text());
			const documents = Array.isArray(parsed?.dokumen) ? parsed.dokumen : [];
			if (!documents.length) throw new Error('Berkas tidak memuat diagram.');
			const workspaces = await workspacesApi.list();
			const workspaceId = (workspaces?.data || workspaces || [])[0]?.id;
			if (!workspaceId) throw new Error('Buat workspace terlebih dahulu.');
			let created = 0;
			for (const doc of documents) {
				const response = await documentsApi.create({
					workspace_id: workspaceId,
					title: String(doc.title || doc.judul || 'Diagram tanpa nama'),
					diagram_type: doc.diagram_type || 'flowchart'
				});
				await documentsApi.update(response.id, { content: doc.content ?? {}, view: doc.view ?? {} });
				created += 1;
			}
			notify(`${created} diagram berhasil dipulihkan.`);
		} catch (error) {
			notify(error?.message || 'Cadangan gagal dipulihkan.', 'error');
		} finally {
			setBusy(false);
		}
	}

	function goToSection(event, id) {
		event.preventDefault();
		const main = mainRef.current;
		const section = document.getElementById(`pengaturan-${id}`);
		if (!main || !section) return;
		const header = headerRef.current;
		const nav = navRef.current;
		const stickyNav = nav && getComputedStyle(nav).position === 'sticky';
		const boundary = (header?.getBoundingClientRect().bottom || 0)
			+ (stickyNav ? nav.getBoundingClientRect().height : 0) + 8;
		const target = section.getBoundingClientRect().top - main.getBoundingClientRect().top
			+ main.scrollTop - boundary;
		main.scrollTop = Math.max(0, Math.round(target));
		history.replaceState(null, '', `#pengaturan-${id}`);
		setActiveSection(id);
	}

	function clearLocalData() {
		localStorage.removeItem(STORAGE_KEY);
		localStorage.removeItem(UI_PREFERENCES_KEY);
		clearThumbnailCache();
		window.location.reload();
	}

	const guest = !auth.isLoading && !user;
	const isLocalAccount = user?.provider === 'local';

	return (
		<div className="page-shell app-v2 settings-page">
			<AppSidebar />
			<main className="page-main" ref={mainRef}>
				<header className="page-header settings-header" ref={headerRef}>
					<div>
						<h1 className="app-page-title">Pengaturan</h1>
						<p className="app-page-description">Sesuaikan profil, tampilan, editor, dan data kerja Anda.</p>
					</div>
				</header>

				<div className="settings-layout">
					<p className="settings-storage-note">Tersimpan di browser ini, kecuali profil dan kata sandi.</p>
					<nav className="settings-nav" aria-label="Bagian pengaturan" ref={navRef}>
						{SECTIONS.map((section) => (
							<a
								key={section.id}
								href={`#pengaturan-${section.id}`}
								data-testid={`settings-nav-${section.id}`}
								aria-current={activeSection === section.id ? 'true' : undefined}
								onClick={(event) => goToSection(event, section.id)}
							>
								{section.label}
							</a>
						))}
					</nav>

					<div className="settings-sections">
						<section id="pengaturan-profil" className="settings-section" data-testid="settings-section-profil">
							<div className="settings-section-head">
								<h2>Profil</h2>
								<p>Informasi yang ditampilkan di seluruh aplikasi.</p>
							</div>
							{guest ? (
								<p className="settings-guest">Masuk untuk menyimpan profil ke akun Anda. <a href="/login">Masuk</a></p>
							) : (
								<>
									<SettingRow label="Nama tampilan" description="Terlihat pada daftar anggota dan blok akun." htmlFor="settings-profile-name" testId="settings-row-profile-name"
										control={<input id="settings-profile-name" className="field" data-testid="settings-profile-name" value={profile.fullName} onChange={(event) => { setProfile((state) => ({ ...state, fullName: event.target.value })); setProfileDirty(true); }} />} />
									<SettingRow label="Username" description="Identitas unik akun ini." htmlFor="settings-profile-username" testId="settings-row-profile-username"
										control={<input id="settings-profile-username" className="field" data-testid="settings-profile-username" value={profile.username} onChange={(event) => { setProfile((state) => ({ ...state, username: event.target.value })); setProfileDirty(true); }} />} />
									<SettingRow label="Email" description="Hanya baca; perubahan email belum tersedia." testId="settings-row-profile-email"
										control={<input className="field" data-testid="settings-profile-email" value={user?.email || ''} readOnly aria-label="Email" />} />
								</>
							)}
						</section>

						<section id="pengaturan-tampilan" className="settings-section" data-testid="settings-section-tampilan">
							<div className="settings-section-head">
								<h2>Tampilan</h2>
								<p>Berlaku seketika pada seluruh aplikasi.</p>
								<Button variant="secondary" size="sm" data-testid="settings-reset-tampilan" onClick={() => setResetSection('tampilan')}>Kembalikan ke bawaan</Button>
							</div>
							<SettingRow label="Tema" description="Gelap, terang, atau ikuti sistem." testId="settings-row-theme"
								control={<SegmentedControl label="Tema" testId="settings-theme" options={THEME_OPTIONS} value={settings.theme} onChange={(value) => setSetting('theme', value)} />} />
							<SettingRow label="Warna aksen" description="Tiga pilihan dengan kontras terukur pada kedua tema." testId="settings-row-accent"
								control={<SegmentedControl label="Warna aksen" testId="settings-accent" options={ACCENT_OPTIONS.map((item) => option(item.value, item.label))} value={settings.accent} onChange={(value) => setSetting('accent', value)} />} />
							<SettingRow label="Kepadatan" description="Tinggi kontrol dan jarak antarbaris." testId="settings-row-density"
								control={<SegmentedControl label="Kepadatan" testId="settings-density" options={DENSITY_OPTIONS} value={settings.density} onChange={(value) => setSetting('density', value)} />} />
							<SettingRow label="Ukuran teks antarmuka" description="Skala font dasar dalam piksel." htmlFor="settings-fontSize" testId="settings-row-fontSize"
								control={<Select id="settings-fontSize" testId="settings-fontSize" value={String(settings.fontSize)} onChange={(value) => setSetting('fontSize', Number(value))} options={FONT_SIZE_OPTIONS.map((size) => option(String(size), `${size} px`))} />} />
							<SettingRow label="Kurangi animasi" description="Mematikan transisi meskipun sistem mengizinkan animasi." testId="settings-row-reducedMotion"
								control={<Toggle label="Kurangi animasi" testId="settings-reducedMotion" checked={settings.reducedMotion} onChange={(value) => setSetting('reducedMotion', value)} />} />
							<SettingRow label="Tampilan dashboard" description="Kisi atau daftar saat membuka dashboard." testId="settings-row-dashboardView"
								control={<SegmentedControl label="Tampilan dashboard" testId="settings-dashboardView" options={DASHBOARD_VIEWS.map((value) => option(value, value === 'grid' ? 'Kisi' : 'Daftar'))} value={settings.dashboardView} onChange={(value) => setSetting('dashboardView', value)} />} />
						</section>

						<section id="pengaturan-editor" className="settings-section" data-testid="settings-section-editor">
							<div className="settings-section-head">
								<h2>Editor</h2>
								<p>Nilai awal dibaca ketika editor dibuka.</p>
								<Button variant="secondary" size="sm" data-testid="settings-reset-editor" onClick={() => setResetSection('editor')}>Kembalikan ke bawaan</Button>
							</div>
							<SettingRow label="Simpan otomatis" description="Simpan diagram setelah jeda tertentu." testId="settings-row-autoSave"
								control={<Toggle label="Simpan otomatis" testId="settings-autoSave" checked={settings.autoSave} onChange={(value) => setSetting('autoSave', value)} />} />
							<SettingRow label="Jeda simpan otomatis" description={`${settings.autoSaveDelay} detik setelah perubahan terakhir.`} htmlFor="settings-autoSaveDelay" testId="settings-row-autoSaveDelay"
								control={<input id="settings-autoSaveDelay" type="range" min="1" max="30" className="settings-range" data-testid="settings-autoSaveDelay" value={settings.autoSaveDelay} onChange={(event) => setSetting('autoSaveDelay', Number(event.target.value))} />} />
							<SettingRow label="Grid tampil" description="Titik latar pada kanvas." testId="settings-row-gridVisible"
								control={<Toggle label="Grid tampil" testId="settings-gridVisible" checked={settings.gridVisible} onChange={(value) => setSetting('gridVisible', value)} />} />
							<SettingRow label="Ukuran grid" description={`${settings.gridSize} piksel antar titik.`} htmlFor="settings-gridSize" testId="settings-row-gridSize"
								control={<input id="settings-gridSize" type="range" min="8" max="60" className="settings-range" data-testid="settings-gridSize" value={settings.gridSize} onChange={(event) => setSetting('gridSize', Number(event.target.value))} />} />
							<SettingRow label="Pasang ke grid" description="Node mengikuti titik grid saat digeser." testId="settings-row-snapToGrid"
								control={<Toggle label="Pasang ke grid" testId="settings-snapToGrid" checked={settings.snapToGrid} onChange={(value) => setSetting('snapToGrid', value)} />} />
							<SettingRow label="Panduan cerdas" description="Garis bantu saat menyelaraskan node." testId="settings-row-smartGuides"
								control={<Toggle label="Panduan cerdas" testId="settings-smartGuides" checked={settings.smartGuides} onChange={(value) => setSetting('smartGuides', value)} />} />
							<SettingRow label="Minimap tampil" description="Peta kecil di sudut kanvas." testId="settings-row-minimapVisible"
								control={<Toggle label="Minimap tampil" testId="settings-minimapVisible" checked={settings.minimapVisible} onChange={(value) => setSetting('minimapVisible', value)} />} />
							<SettingRow label="Status bar tampil" description="Bilah status di bawah editor." testId="settings-row-statusBarVisible"
								control={<Toggle label="Status bar tampil" testId="settings-statusBarVisible" checked={settings.statusBarVisible} onChange={(value) => setSetting('statusBarVisible', value)} />} />
							<SettingRow label="Panel saat masuk" description="Panel yang terbuka pada kunjungan editor berikutnya." htmlFor="settings-openPanels" testId="settings-row-openPanels"
								control={<Select id="settings-openPanels" testId="settings-openPanels" value={settings.openPanels.join(',')} onChange={(value) => setSetting('openPanels', value ? value.split(',') : [])} options={[{ value: '', label: 'Tanpa panel' }, ...OPEN_PANELS.map((value) => option(value, { shapePanel: 'Bentuk', formatPanel: 'Format', dslPanel: 'DSL' }[value]))]} />} />
							<SettingRow label="Jenis diagram bawaan" description="Dipakai dialog Diagram baru." htmlFor="settings-defaultDiagramType" testId="settings-row-defaultDiagramType"
								control={<Select id="settings-defaultDiagramType" testId="settings-defaultDiagramType" value={settings.defaultDiagramType} onChange={(value) => setSetting('defaultDiagramType', value)} options={typeOptions} />} />
							<SettingRow label="Tema diagram bawaan" description="Palet warna untuk dokumen baru." htmlFor="settings-diagramTheme" testId="settings-row-diagramTheme"
								control={<Select id="settings-diagramTheme" testId="settings-diagramTheme" value={settings.diagramTheme} onChange={(value) => setSetting('diagramTheme', value)} options={themeOptions} />} />
							<SettingRow label="Latar kanvas bawaan" description="Warna hex enam digit; kosong berarti mengikuti tema." htmlFor="settings-canvasBackground" testId="settings-row-canvasBackground"
								control={<input id="settings-canvasBackground" className="field" data-testid="settings-canvasBackground" value={settings.canvasBackground} placeholder="#101418" onChange={(event) => setSetting('canvasBackground', event.target.value)} />} />
							<SettingRow label="Konfirmasi sebelum menghapus" description="Tampilkan dialog konfirmasi penghapusan." testId="settings-row-confirmBeforeDelete"
								control={<Toggle label="Konfirmasi sebelum menghapus" testId="settings-confirmBeforeDelete" checked={settings.confirmBeforeDelete} onChange={(value) => setSetting('confirmBeforeDelete', value)} />} />
							<SettingRow label="Pintasan keyboard" description="Daftar pintasan yang benar-benar terdaftar." testId="settings-row-shortcuts"
								control={<Button variant="secondary" size="sm" data-testid="settings-shortcuts" onClick={() => setShowShortcuts(true)}>Lihat pintasan</Button>} />
						</section>

						<section id="pengaturan-kolaborasi" className="settings-section" data-testid="settings-section-kolaborasi">
							<div className="settings-section-head">
								<h2>Kolaborasi</h2>
								<p>Warna kursor ditentukan klien dari identitas pengguna, jadi kontrol warna tidak ditampilkan.</p>
								<Button variant="secondary" size="sm" data-testid="settings-reset-kolaborasi" onClick={() => setResetSection('kolaborasi')}>Kembalikan ke bawaan</Button>
							</div>
							<SettingRow label="Notifikasi" description="Pembaruan kolaborasi dari soket." testId="settings-row-notifications"
								control={<Toggle label="Notifikasi" testId="settings-notifications" checked={settings.notifications} onChange={(value) => setSetting('notifications', value)} />} />
							<SettingRow label="Tampilkan kursor anggota" description="Sembunyikan penanda kursor pengguna lain." testId="settings-row-showRemoteCursors"
								control={<Toggle label="Tampilkan kursor anggota" testId="settings-showRemoteCursors" checked={settings.showRemoteCursors} onChange={(value) => setSetting('showRemoteCursors', value)} />} />
							<SettingRow label="Tampilkan nama kursor" description="Label nama pada penanda kursor." testId="settings-row-showCursorNames"
								control={<Toggle label="Tampilkan nama kursor" testId="settings-showCursorNames" checked={settings.showCursorNames} onChange={(value) => setSetting('showCursorNames', value)} />} />
						</section>

						<section id="pengaturan-ekspor" className="settings-section" data-testid="settings-section-ekspor">
							<div className="settings-section-head">
								<h2>Ekspor dan impor</h2>
								<p>Nilai awal pada dialog ekspor diagram.</p>
								<Button variant="secondary" size="sm" data-testid="settings-reset-ekspor" onClick={() => setResetSection('ekspor')}>Kembalikan ke bawaan</Button>
							</div>
							<SettingRow label="Format bawaan" description="Format yang dipilih saat dialog ekspor dibuka." htmlFor="settings-exportFormat" testId="settings-row-exportFormat"
								control={<Select id="settings-exportFormat" testId="settings-exportFormat" value={settings.exportFormat} onChange={(value) => setSetting('exportFormat', value)} options={EXPORT_FORMATS.map((value) => option(value, value.toUpperCase()))} />} />
							<SettingRow label="Skala" description="Resolusi berkas raster." htmlFor="settings-exportScale" testId="settings-row-exportScale"
								control={<Select id="settings-exportScale" testId="settings-exportScale" value={String(settings.exportScale)} onChange={(value) => setSetting('exportScale', Number(value))} options={EXPORT_SCALES.map((value) => option(String(value), `${value}x`))} />} />
							<SettingRow label="Latar" description="Transparan, putih, atau ikuti tema." htmlFor="settings-exportBackground" testId="settings-row-exportBackground"
								control={<Select id="settings-exportBackground" testId="settings-exportBackground" value={settings.exportBackground} onChange={(value) => setSetting('exportBackground', value)} options={EXPORT_BACKGROUNDS.map((value) => option(value, { transparent: 'Transparan', white: 'Putih', theme: 'Ikuti tema' }[value]))} />} />
							<SettingRow label="Margin" description="Ruang kosong di sekitar diagram." htmlFor="settings-exportMargin" testId="settings-row-exportMargin"
								control={<input id="settings-exportMargin" type="range" min="0" max="40" className="settings-range" data-testid="settings-exportMargin" value={settings.exportMargin} onChange={(event) => setSetting('exportMargin', Number(event.target.value))} />} />
							<SettingRow label="Pola nama berkas" description="Variabel: {judul} dan {tanggal}." htmlFor="settings-exportFilenamePattern" testId="settings-row-exportFilenamePattern"
								control={<input id="settings-exportFilenamePattern" className="field" data-testid="settings-exportFilenamePattern" value={settings.exportFilenamePattern} onChange={(event) => setSetting('exportFilenamePattern', event.target.value)} />} />
						</section>

						<section id="pengaturan-akun" className="settings-section" data-testid="settings-section-akun">
							<div className="settings-section-head">
								<h2>Akun dan keamanan</h2>
								<p>Hanya alur yang benar-benar tersedia yang ditampilkan.</p>
							</div>
							{guest ? (
								<p className="settings-guest">Masuk untuk mengelola akun. <a href="/login">Masuk</a></p>
							) : (
								<>
									<SettingRow label="Metode masuk" description="Status berasal dari profil akun." testId="settings-row-provider"
										control={<span className="settings-badge" data-testid="settings-provider">{user?.provider === 'local' ? 'Kata sandi' : user?.provider === 'google' ? 'Google' : user?.provider === 'github' ? 'GitHub' : user?.provider || 'Tidak diketahui'}</span>} />
									<SettingRow label="Akun tertaut" description="Profil tidak menyediakan daftar akun tertaut, jadi tombol hubungkan sengaja tidak ditampilkan." testId="settings-row-linked"
										control={<span className="settings-badge" data-testid="settings-linked">Google dan GitHub hanya tersedia sebagai jalur masuk.</span>} />
									{isLocalAccount ? (
										<form className="settings-password" onSubmit={changePassword} data-testid="settings-password-form">
											<h3>Ganti kata sandi</h3>
											<label htmlFor="settings-password-current">Kata sandi saat ini</label>
											<input id="settings-password-current" className="field" type="password" autoComplete="current-password" data-testid="settings-password-current" value={password.current} onChange={(event) => setPassword((state) => ({ ...state, current: event.target.value }))} />
											<label htmlFor="settings-password-next">Kata sandi baru</label>
											<input id="settings-password-next" className="field" type="password" autoComplete="new-password" data-testid="settings-password-next" value={password.next} onChange={(event) => setPassword((state) => ({ ...state, next: event.target.value }))} />
											<Button type="submit" variant="primary" size="sm" data-testid="settings-password-submit" disabled={busy}>Ganti kata sandi</Button>
											<p className="settings-message" data-testid="settings-password-message">{passwordMessage}</p>
										</form>
									) : null}
									<SettingRow label="Keluar" description="Menghapus sesi lokal dan kembali ke halaman masuk." testId="settings-row-logout"
										control={<Button variant="secondary" size="sm" data-testid="settings-logout" onClick={async () => { await logout(); router.push('/login'); }}>Keluar</Button>} />
								</>
							)}
						</section>

						<section id="pengaturan-data" className="settings-section" data-testid="settings-section-data">
							<div className="settings-section-head">
								<h2>Data</h2>
								<p>Cadangan nyata memakai dokumen dari akun ini.</p>
								<Button variant="secondary" size="sm" data-testid="settings-reset-data" onClick={() => setResetSection('data')}>Kembalikan ke bawaan</Button>
							</div>
							<SettingRow label="Ekspor semua diagram" description="Satu berkas JSON berisi konten dan tampilan tiap diagram." testId="settings-row-export-all"
								control={<Button variant="secondary" size="sm" data-testid="settings-export-all" disabled={busy || guest} onClick={exportAll}>Unduh cadangan</Button>} />
							<SettingRow label="Impor cadangan" description="Membuat dokumen baru dari berkas JSON GraDiOl." testId="settings-row-import-backup"
								control={<label className="settings-file-button" data-testid="settings-import-backup">Pilih berkas<input type="file" accept="application/json" disabled={busy || guest} onChange={importBackup} /></label>} />
							<SettingRow label="Hapus data lokal" description="Menghapus preferensi, panel editor, dan cache thumbnail. Diagram tidak dihapus." testId="settings-row-clear-local"
								control={<Button variant="danger" size="sm" data-testid="settings-clear-local" onClick={() => setConfirmClear(true)}>Hapus data lokal</Button>} />
						</section>

						<section id="pengaturan-tentang" className="settings-section" data-testid="settings-section-tentang">
							<div className="settings-section-head">
								<h2>Tentang</h2>
								<p>Informasi build dan panduan yang dapat diverifikasi.</p>
							</div>
							<SettingRow label="Versi" description="Versi paket frontend yang sedang dijalankan." testId="settings-row-version"
								control={<span className="settings-badge tabular-nums" data-testid="settings-version">{APP_VERSION}</span>} />
							<SettingRow label="Build" description="Penanda build dari environment; lokal bila tidak ditentukan." testId="settings-row-build"
								control={<span className="settings-badge" data-testid="settings-build">{BUILD_LABEL}</span>} />
							<SettingRow label="Skema pengaturan" description="Versi objek preferensi lokal." testId="settings-row-schema"
								control={<span className="settings-badge tabular-nums" data-testid="settings-schema">{SETTINGS_SCHEMA_VERSION}</span>} />
							<SettingRow label="Panduan pintasan" description="Daftar pintasan dari registry perintah editor." testId="settings-row-guide"
								control={<Button variant="secondary" size="sm" data-testid="settings-guide" onClick={() => setShowShortcuts(true)}>Buka panduan</Button>} />
							<p className="settings-footnote"><Kbd>Ctrl</Kbd> + <Kbd>K</Kbd> membuka palet perintah pada dashboard.</p>
						</section>
					</div>
				</div>

				<ConfirmDialog
					open={Boolean(resetSection)}
					title="Kembalikan ke bawaan"
					message={`Seluruh pengaturan pada bagian ini akan dikembalikan ke nilai bawaan. Preferensi bagian lain tidak berubah.`}
					confirmLabel="Ya, kembalikan"
					onConfirm={resetCurrentSection}
					onCancel={() => setResetSection(null)}
				/>
				<ConfirmDialog
					open={confirmClear}
					title="Hapus data lokal"
					message="Preferensi, pengaturan panel editor, dan cache thumbnail akan dihapus. Halaman dimuat ulang setelahnya."
					confirmLabel="Ya, hapus"
					onConfirm={clearLocalData}
					onCancel={() => setConfirmClear(false)}
				/>
				<ShortcutSheet open={showShortcuts} onClose={() => setShowShortcuts(false)} />
			</main>
		</div>
	);
}
