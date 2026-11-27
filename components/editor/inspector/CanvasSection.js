'use client';

import { useEffect, useState } from 'react';
import { resolveColorForDisplay } from '../../../lib/utils/colorDisplay.js';
import { preferencesStore } from '../../../lib/stores/preferences.js';
import { normalizeColor } from '../../../lib/utils/nodeStyle.js';
import {
	ColorField,
	DIAGRAM_THEMES,
	MiniLabel,
	SectionTitle,
	SharedNumber,
	SharedSelect
} from './sharedControls.js';

export default function CanvasSection({ doc, canPick, preferenceValue, themeDefaults }) {
	const storedBackground = preferenceValue('canvasBackground') || '';
	const theme = preferenceValue('theme');
	const [displayBackground, setDisplayBackground] = useState('');
	useEffect(() => {
		const style = typeof window === 'undefined' ? null : getComputedStyle(document.documentElement);
		setDisplayBackground(resolveColorForDisplay(storedBackground, '--canvas', style));
	}, [storedBackground, theme]);
	return (
		<div className="editor-property-stack">
			<div className="editor-property-group">
				<SectionTitle>Dokumen</SectionTitle>
				<div className="editor-field-grid">
					<div>
						<MiniLabel>Jumlah node</MiniLabel>
						<div className="editor-control-value tabular-nums mt-2">{doc.nodes.length}</div>
					</div>
					<div>
						<MiniLabel>Jumlah edge</MiniLabel>
						<div className="editor-control-value tabular-nums mt-2">{doc.edges.length}</div>
					</div>
				</div>
			</div>
			<div className="editor-property-group">
				<SectionTitle>Grid</SectionTitle>
				<label className="editor-check-row is-switch">
					<span>Tampilkan grid</span>
					<input type="checkbox" checked={preferenceValue('gridVisible') !== false} onChange={(event) => preferencesStore.save({ gridVisible: event.target.checked })} className="editor-checkbox is-switch" aria-label="Tampilkan grid" />
				</label>
				<SharedNumber label="Ukuran grid" value={preferenceValue('gridSize')} min={5} max={100} onChange={(value) => preferencesStore.save({ gridSize: value })} ariaLabel="Ukuran grid" />
				<label className="editor-check-row is-switch">
					<span>Snap ke grid</span>
					<input type="checkbox" checked={preferenceValue('snapToGrid') === true} onChange={(event) => preferencesStore.save({ snapToGrid: event.target.checked })} className="editor-checkbox is-switch" aria-label="Snap ke grid" />
				</label>
				<p className="editor-mini-label">Snap berlaku saat menggeser, mengubah ukuran, dan menggeser dengan tombol panah.</p>
			</div>
			<div className="editor-property-group">
				<SectionTitle>Tampilan kanvas</SectionTitle>
				<ColorField label="Warna latar kanvas" value={storedBackground} displayValue={displayBackground} mixed={false} onChange={(value) => { if (value === '' || normalizeColor(value)) preferencesStore.save({ canvasBackground: value }); }} canPick={canPick} />
				<button className="editor-secondary-action mt-2" disabled={!storedBackground} onClick={() => preferencesStore.save({ canvasBackground: '' })} aria-label="Kembalikan warna latar ke bawaan tema" data-testid="editor-canvas-background-reset">Kembalikan ke bawaan</button>
				<SharedSelect label="Tema diagram" value={themeDefaults} options={DIAGRAM_THEMES} onChange={(value) => preferencesStore.save({ diagramTheme: value })} />
				<p className="editor-mini-label">Tema hanya mengatur nilai default render; warna yang disetel manual tidak ditimpa.</p>
			</div>
			<p className="editor-inspector-empty-copy">Pilih node atau edge untuk melihat propertinya.</p>
		</div>
	);
}
