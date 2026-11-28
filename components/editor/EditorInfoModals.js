'use client';

import { useStore } from '../../hooks/useStore.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import Modal from '../ui/Modal.js';

function ToggleRow({ label, checked, onChange, testId }) {
	return (
		<label className="editor-settings-row" data-testid={testId}>
			<input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} />
			<span>{label}</span>
		</label>
	);
}

/** P11: the "Pengaturan editor" menu item now opens a real dialog. */
export function SettingsModal({ open, onClose }) {
	const preferences = useStore(preferencesStore);
	if (!open) return null;
	return (
		<Modal open={open} onClose={onClose} title="Pengaturan editor" size="sm" data-testid="editor-settings-modal">
			<div className="editor-modal-body">
				<p className="editor-modal-copy">Preferensi ini hanya disimpan di browser dan tidak masuk ke dokumen.</p>
				<div className="editor-settings-list">
					<ToggleRow
						label="Simpan otomatis"
						checked={preferences.autoSave}
						onChange={(autoSave) => preferencesStore.save({ autoSave })}
						testId="editor-settings-autosave"
					/>
					<ToggleRow
						label="Tampilkan grid"
						checked={preferences.gridVisible}
						onChange={(gridVisible) => preferencesStore.save({ gridVisible })}
						testId="editor-settings-grid"
					/>
					<ToggleRow
						label="Snap ke grid"
						checked={preferences.snapToGrid}
						onChange={(snapToGrid) => preferencesStore.save({ snapToGrid })}
						testId="editor-settings-snap"
					/>
				</div>
			</div>
		</Modal>
	);
}

export function QuickGuideModal({ open, onClose }) {
	if (!open) return null;
	return (
		<Modal open={open} onClose={onClose} title="Panduan singkat" size="sm" data-testid="editor-quick-guide">
			<div className="editor-modal-body">
				<ol className="editor-guide-list">
					<li>Pilih bentuk dari Panel Bentuk atau seret ke kanvas.</li>
					<li>Tarik titik sambungan pada node ke node lain untuk membuat sambungan.</li>
					<li>Gunakan Panel Format untuk mengubah gaya, teks, dan geometri.</li>
					<li>Tekan <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> untuk membuka Editor DSL.</li>
					<li><kbd>Ctrl</kbd>+<kbd>S</kbd> menyimpan; <kbd>Ctrl</kbd>+<kbd>Z</kbd> membatalkan.</li>
				</ol>
			</div>
		</Modal>
	);
}

export function AboutModal({ open, onClose }) {
	if (!open) return null;
	return (
		<Modal open={open} onClose={onClose} title="Tentang GradiOl" size="sm" data-testid="editor-about">
			<div className="editor-modal-body">
				<p className="editor-modal-copy">GradiOl — editor diagram berbasis web.</p>
				<p className="editor-modal-copy" data-testid="editor-about-version">Versi frontend {process.env.NEXT_PUBLIC_APP_VERSION || '0.0.1'}.</p>
			</div>
		</Modal>
	);
}
