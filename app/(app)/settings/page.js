'use client';

import { useState, useEffect } from 'react';
import AppSidebar from '../../../components/layout/AppSidebar.js';
import Button from '../../../components/ui/Button.js';
import Card from '../../../components/ui/Card.js';
import { currentUserStore, updateProfile } from '../../../lib/stores/auth.js';
import { preferencesStore } from '../../../lib/stores/preferences.js';
import { useStore } from '../../../hooks/useStore.js';

export default function SettingsPage() {
	const user = useStore(currentUserStore());
	const settings = useStore(preferencesStore);
	const [isSaving, setIsSaving] = useState(false);
	const [saveMessage, setSaveMessage] = useState('');

	const [profile, setProfile] = useState({
		fullName: '',
		username: ''
	});

	const setSettings = (updater) => {
		const next = typeof updater === 'function' ? updater(preferencesStore.get()) : updater;
		preferencesStore.save(next);
	};

	useEffect(() => {
		if (user) {
			setProfile({
				fullName: user.name || user.full_name || '',
				username: user.username || ''
			});
		}
	}, [user]);

	async function saveSettings() {
		setIsSaving(true);
		setSaveMessage('');

		try {
			// Persist preferences through the shared store (updates localStorage
			// and notifies the editor/grid/theme subscribers immediately).
			preferencesStore.save(settings);

			// Update profile on the backend. "name" is the display name used across
			// the app (sidebar, dashboard); keep full_name in sync for legacy reads.
			const currentName = user?.name || user?.full_name || '';
			if (user && (profile.fullName !== currentName || profile.username !== user.username)) {
				await updateProfile({
					name: profile.fullName || null,
					full_name: profile.fullName || null,
					username: profile.username || null
				});
			}
			
			setSaveMessage('Pengaturan tersimpan.');
		} catch (error) {
			setSaveMessage('Pengaturan gagal disimpan: ' + (error.message || 'Kesalahan tidak diketahui'));
		} finally {
			setIsSaving(false);
			setTimeout(() => setSaveMessage(''), 3000);
		}
	}

	return (
		<div className="page-shell app-v2">
			<AppSidebar />
			<main className="page-main">
				<header className="page-header">
					<div>
						<h1 className="app-page-title">Pengaturan</h1>
						<p className="app-page-description">Sesuaikan profil, editor, dan preferensi kerja Anda.</p>
					</div>
					<div className="app-header-actions">
						{saveMessage ? <span className="app-save-message">{saveMessage}</span> : null}
						<Button variant="primary" size="sm" onClick={saveSettings} disabled={isSaving}>
							{isSaving ? 'Menyimpan...' : 'Simpan perubahan'}
						</Button>
					</div>
				</header>
				<div className="page-content">
					<div className="app-form-stack">
						<Card className="app-form-section p-6">
							<h2 className="mb-1">Profil</h2>
							<p className="app-meta mb-4">Informasi yang ditampilkan di seluruh aplikasi.</p>
							<div className="app-form-row">
								<div>
									<label className="field-label">Nama lengkap</label>
									<p className="app-meta">Nama yang terlihat oleh anggota workspace.</p>
								</div>
								<input
									type="text"
									value={profile.fullName}
									onChange={(e) => setProfile((s) => ({ ...s, fullName: e.target.value }))}
									className="field"
									placeholder="John Doe"
								/>
							</div>
							<div className="app-form-row">
								<div>
									<label className="field-label">Username</label>
									<p className="app-meta">Identitas unik akun Anda.</p>
								</div>
								<input
									type="text"
									value={profile.username}
									onChange={(e) => setProfile((s) => ({ ...s, username: e.target.value }))}
									className="field"
									placeholder="johndoe"
								/>
							</div>
						</Card>

						<Card className="app-form-section p-6">
							<h2 className="mb-1">Preferensi</h2>
							<p className="app-meta mb-4">Atur tampilan dan perilaku editor.</p>
							<div className="app-form-row">
								<div>
									<label className="field-label">Tema</label>
									<p className="app-meta">Mode tampilan aplikasi.</p>
								</div>
								<select value={settings.theme} onChange={(e) => setSettings((s) => ({ ...s, theme: e.target.value }))} className="field">
									<option value="dark">Gelap</option>
									<option value="light">Terang</option>
									<option value="system">Sistem</option>
								</select>
							</div>
							<label className="app-toggle-row">
								<span>
									<span className="app-panel-title">Notifikasi</span>
									<span className="app-meta">Terima pembaruan kolaborasi</span>
								</span>
								<input type="checkbox" checked={settings.notifications} onChange={() => setSettings((s) => ({ ...s, notifications: !s.notifications }))} />
							</label>
							<label className="app-toggle-row">
								<span>
									<span className="app-panel-title">Simpan otomatis</span>
									<span className="app-meta">Simpan diagram secara otomatis</span>
								</span>
								<input type="checkbox" checked={settings.autoSave} onChange={() => setSettings((s) => ({ ...s, autoSave: !s.autoSave }))} />
							</label>
							<div className="app-form-row app-range-field">
								<div>
									<label className="field-label">Ukuran grid</label>
									<p className="app-meta">{settings.gridSize}px jarak antar titik</p>
								</div>
								<div>
									<input type="range" min="10" max="50" value={settings.gridSize} onChange={(e) => setSettings((s) => ({ ...s, gridSize: Number(e.target.value) }))} />
								</div>
							</div>
						</Card>
					</div>
				</div>
			</main>
		</div>
	);
}
