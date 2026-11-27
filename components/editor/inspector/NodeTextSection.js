'use client';

import { MIXED } from '../../../lib/utils/nodeStyle.js';
import {
	ColorField,
	SectionTitle,
	SharedNumber,
	SharedSelect,
	SharedText,
	SharedToggle,
	ToggleButton
} from './sharedControls.js';

export default function NodeTextSection({
	canPick,
	sharedStyle,
	sharedResolved,
	sharedTop,
	sharedDecoration,
	pickNodeColor,
	applyNodePatch
}) {
	return (
		<div className="editor-property-stack">
			<div className="editor-property-group">
				<SectionTitle>Label</SectionTitle>
				<SharedText label="Teks node" value={sharedTop('label')} mixed={sharedTop('label') === MIXED} textarea onChange={(value) => applyNodePatch({ top: { label: value } })} />
			</div>
			<div className="editor-property-group">
				<SectionTitle>Jenis font</SectionTitle>
				<SharedSelect label="Font" value={sharedStyle('fontFamily') ?? 'sans-serif'} mixed={sharedStyle('fontFamily') === MIXED} options={[{ value: 'sans-serif', label: 'Sans Serif' }, { value: 'serif', label: 'Serif' }, { value: 'monospace', label: 'Monospace' }]} onChange={(value) => applyNodePatch({ style: { fontFamily: value } })} />
				<div className="editor-field-grid mt-3">
					<SharedNumber label="Ukuran font" value={sharedStyle('fontSize') ?? 14} mixed={sharedStyle('fontSize') === MIXED} min={6} max={96} onChange={(value) => applyNodePatch({ style: { fontSize: value } })} />
					<ColorField label="Warna teks" value={sharedStyle('color') ?? (sharedTop('color') === 'white' ? '#000000' : '#ffffff')} mixed={sharedStyle('color') === MIXED} onChange={pickNodeColor('color')} canPick={canPick} />
				</div>
			</div>
			<div className="editor-property-group">
				<SectionTitle>Penekanan</SectionTitle>
				<div className="editor-emphasis-group mt-3">
					<ToggleButton active={sharedStyle('fontWeight') === 'bold'} onClick={() => applyNodePatch({ style: { fontWeight: sharedStyle('fontWeight') === 'bold' ? 'normal' : 'bold' } })} ariaLabel="Tebal"><strong>B</strong></ToggleButton>
					<ToggleButton active={sharedStyle('fontStyle') === 'italic'} onClick={() => applyNodePatch({ style: { fontStyle: sharedStyle('fontStyle') === 'italic' ? 'normal' : 'italic' } })} ariaLabel="Miring"><em>I</em></ToggleButton>
					<ToggleButton active={sharedStyle('textDecoration')?.includes('underline')} onClick={() => {
						const current = sharedStyle('textDecoration') ?? '';
						const next = current.includes('underline') ? current.replace(/\bunderline\b/g, '').trim() : `${current} underline`.trim();
						applyNodePatch({ style: { textDecoration: next || 'none' } });
					}} ariaLabel="Garis bawah"><span className="underline">U</span></ToggleButton>
					<ToggleButton active={sharedDecoration === true} onClick={() => applyNodePatch({ visual: { strikethrough: sharedDecoration !== true } })} ariaLabel="Coret"><span className="line-through">S</span></ToggleButton>
				</div>
			</div>
			<div className="editor-property-group">
				<SectionTitle>Paragraf</SectionTitle>
				<SharedSelect label="Rata horizontal" value={sharedResolved('textAlign') ?? 'center'} mixed={sharedResolved('textAlign') === MIXED} options={[{ value: 'left', label: 'Kiri' }, { value: 'center', label: 'Tengah' }, { value: 'right', label: 'Kanan' }]} onChange={(value) => applyNodePatch({ visual: { textAlign: value } })} />
				<SharedSelect label="Rata vertikal" value={sharedResolved('verticalAlign') ?? 'middle'} mixed={sharedResolved('verticalAlign') === MIXED} options={[{ value: 'top', label: 'Atas' }, { value: 'middle', label: 'Tengah' }, { value: 'bottom', label: 'Bawah' }]} onChange={(value) => applyNodePatch({ visual: { verticalAlign: value } })} />
				<SharedToggle label="Wrap teks" checked={sharedResolved('wrap') !== false} mixed={sharedResolved('wrap') === MIXED} onChange={(value) => applyNodePatch({ visual: { wrap: value } })} />
				<div className="editor-field-grid">
					<SharedNumber label="Spasi baris" value={sharedResolved('lineHeight') ?? 1.2} mixed={sharedResolved('lineHeight') === MIXED} min={0.8} max={3} step={0.1} onChange={(value) => applyNodePatch({ visual: { lineHeight: value } })} />
					<SharedNumber label="Spasi huruf" value={sharedResolved('letterSpacing') ?? 0} mixed={sharedResolved('letterSpacing') === MIXED} min={-5} max={20} step={0.5} onChange={(value) => applyNodePatch({ visual: { letterSpacing: value } })} />
				</div>
				<SharedSelect label="Posisi label" value={sharedResolved('labelPosition') ?? 'inside'} mixed={sharedResolved('labelPosition') === MIXED} options={[{ value: 'inside', label: 'Di dalam' }, { value: 'outside', label: 'Di luar' }]} onChange={(value) => applyNodePatch({ visual: { labelPosition: value } })} />
				<SharedToggle label="Latar teks" checked={sharedResolved('textBackground') === true} mixed={sharedResolved('textBackground') === MIXED} onChange={(value) => applyNodePatch({ visual: { textBackground: value } })} />
			</div>
		</div>
	);
}
