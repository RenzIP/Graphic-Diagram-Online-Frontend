'use client';

import { useState } from 'react';
import { MIXED } from '../../../lib/utils/nodeStyle.js';
import { STYLE_PRESET_PAGES } from '../../../lib/editor/stylePresets.js';
import CollapsibleSection from './CollapsibleSection.js';
import {
	ColorField,
	MiniLabel,
	PaletteRow,
	RecentColors,
	SharedNumber,
	SharedSelect,
	SharedSlider,
	SharedToggle
} from './sharedControls.js';

const LINE_PATTERNS = [
	{ value: 'none', label: 'Solid' },
	{ value: '5,5', label: 'Putus-putus' },
	{ value: '2,2', label: 'Titik' },
	{ value: '10,5,2,5', label: 'Putus-titik' }
];

const EDIT_ACTIONS = [
	{ id: 'properties', label: 'Edit properti' },
	{ id: 'link', label: 'Edit tautan' },
	{ id: 'tooltip', label: 'Edit tooltip' }
];

export default function NodeStyleSection({
	allSupportRadius,
	canPick,
	recentColors,
	effectiveFill,
	effectiveStroke,
	sharedStyle,
	sharedResolved,
	sharedData,
	sections = {},
	onToggleSection,
	presetPage = 0,
	onPresetPage,
	onApplyPreset,
	defaultStyleActive = false,
	onSetDefault,
	onEdit,
	pickNodeColor,
	applyNodePatch,
	copyStyle,
	pasteStyle
}) {
	const [editOpen, setEditOpen] = useState(false);
	const page = STYLE_PRESET_PAGES[presetPage] ?? STYLE_PRESET_PAGES[0];

	function chooseEdit(id) {
		setEditOpen(false);
		onEdit?.(id);
	}

	return (
		<div className="editor-property-stack">
			<div className="editor-preset-block">
				<div className="editor-preset-head">
					<MiniLabel>Preset gaya</MiniLabel>
					<span>{page.name}</span>
				</div>
				<div className="editor-preset-row">
					{page.presets.map((preset) => (
						<button
							key={preset.id}
							type="button"
							className="editor-preset-swatch"
							style={{ background: preset.style.fill, borderColor: preset.style.stroke, color: preset.style.color }}
							title={preset.label}
							aria-label={`Terapkan ${preset.label}`}
							onClick={() => onApplyPreset?.(preset)}
						>
							Aa
						</button>
					))}
				</div>
				<div className="editor-preset-dots" role="tablist" aria-label="Halaman preset gaya">
					{STYLE_PRESET_PAGES.map((group, index) => (
						<button
							key={group.id}
							type="button"
							role="tab"
							aria-selected={index === presetPage}
							aria-label={`Halaman ${group.name}`}
							className={`editor-preset-dot ${index === presetPage ? 'is-active' : ''}`}
							onClick={() => onPresetPage?.(index)}
						/>
					))}
				</div>
			</div>

			<div className="editor-action-grid">
				<button className="editor-secondary-action" onClick={copyStyle} aria-label="Salin gaya node">Salin gaya</button>
				<button className="editor-secondary-action" onClick={pasteStyle} aria-label="Tempel gaya node">Tempel gaya</button>
			</div>

			<CollapsibleSection id="inspector-fold-isi" title="Isi" open={sections.isi !== false} onToggle={() => onToggleSection?.('isi')}>
				<ColorField label="Warna isi node" value={sharedStyle('fill')} displayValue={effectiveFill === MIXED ? undefined : effectiveFill} mixed={sharedStyle('fill') === MIXED || effectiveFill === MIXED} onChange={pickNodeColor('fill')} canPick={canPick} />
				<PaletteRow onPick={pickNodeColor('fill')} />
				<RecentColors recent={recentColors} onPick={pickNodeColor('fill')} />
				<SharedToggle label="Gradien" checked={sharedStyle('gradient')} mixed={sharedStyle('gradient') === MIXED} onChange={(value) => applyNodePatch({ style: { gradient: value } })} />
				{sharedStyle('gradient') ? (
					<div className="editor-property-group is-inset">
						<SharedSelect label="Jenis gradien" value={sharedResolved('gradientType') ?? 'linear'} mixed={sharedResolved('gradientType') === MIXED} options={[{ value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }]} onChange={(value) => applyNodePatch({ visual: { gradientType: value } })} />
						<SharedSelect label="Arah" value={sharedStyle('gradientOrientation') ?? 'vertical'} mixed={sharedStyle('gradientOrientation') === MIXED} options={[{ value: 'vertical', label: 'Atas ke bawah' }, { value: 'horizontal', label: 'Kiri ke kanan' }, { value: 'diagonal', label: 'Diagonal' }]} onChange={(value) => applyNodePatch({ style: { gradientOrientation: value } })} />
						<div className="editor-field-grid">
							<ColorField label="Mulai" value={sharedStyle('gradientStartColor')} mixed={sharedStyle('gradientStartColor') === MIXED} onChange={pickNodeColor('gradientStartColor')} canPick={canPick} />
							<ColorField label="Akhir" value={sharedStyle('gradientEndColor')} mixed={sharedStyle('gradientEndColor') === MIXED} onChange={pickNodeColor('gradientEndColor')} canPick={canPick} />
						</div>
					</div>
				) : null}
			</CollapsibleSection>

			<CollapsibleSection id="inspector-fold-garis" title="Garis" open={sections.garis !== false} onToggle={() => onToggleSection?.('garis')}>
				<ColorField label="Warna batas" value={sharedStyle('stroke')} displayValue={effectiveStroke === MIXED ? undefined : effectiveStroke} mixed={sharedStyle('stroke') === MIXED || effectiveStroke === MIXED} onChange={pickNodeColor('stroke')} canPick={canPick} />
				<PaletteRow onPick={pickNodeColor('stroke')} label="Palet batas" />
				<div className="editor-field-grid">
					<SharedNumber label="Ketebalan" value={sharedStyle('strokeWidth') ?? 2} mixed={sharedStyle('strokeWidth') === MIXED} min={0} max={20} onChange={(value) => applyNodePatch({ style: { strokeWidth: value } })} />
					<SharedSelect label="Pola garis" value={sharedStyle('strokeDasharray') ?? 'none'} mixed={sharedStyle('strokeDasharray') === MIXED} options={LINE_PATTERNS} onChange={(value) => applyNodePatch({ style: { strokeDasharray: value } })} />
				</div>
				<div className="editor-field-grid">
					<SharedSelect label="Ujung garis" value={sharedResolved('strokeLinecap') ?? 'butt'} mixed={sharedResolved('strokeLinecap') === MIXED} options={[{ value: 'butt', label: 'Rata' }, { value: 'round', label: 'Bulat' }, { value: 'square', label: 'Kotak' }]} onChange={(value) => applyNodePatch({ visual: { strokeLinecap: value } })} />
					<SharedSelect label="Sambungan" value={sharedResolved('strokeLinejoin') ?? 'round'} mixed={sharedResolved('strokeLinejoin') === MIXED} options={[{ value: 'round', label: 'Bulat' }, { value: 'miter', label: 'Tajam' }, { value: 'bevel', label: 'Miring' }]} onChange={(value) => applyNodePatch({ visual: { strokeLinejoin: value } })} />
				</div>
				<SharedNumber
					label="Perimeter (px)"
					value={sharedData('perimeter') ?? 0}
					mixed={sharedData('perimeter') === MIXED}
					min={0}
					max={40}
					onChange={(value) => applyNodePatch({ data: { perimeter: value } })}
					ariaLabel="Jarak titik sambung edge dari tepi shape"
				/>
				<SharedSlider label="Garis dalam" value={sharedResolved('innerStroke') ?? 0.08} mixed={sharedResolved('innerStroke') === MIXED} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyNodePatch({ visual: { innerStroke: value } })} ariaLabel="Opasitas garis dalam" />
			</CollapsibleSection>

			<CollapsibleSection id="inspector-fold-efek" title="Efek" open={sections.efek !== false} onToggle={() => onToggleSection?.('efek')}>
				{allSupportRadius ? (
					<SharedSlider label="Radius sudut" value={sharedResolved('cornerRadius') ?? 0} mixed={sharedResolved('cornerRadius') === MIXED} min={0} max={40} format={(v) => `${v} px`} onChange={(value) => applyNodePatch({ visual: { cornerRadius: value } })} ariaLabel="Radius sudut node" />
				) : null}
				<SharedToggle label="Bayangan" checked={sharedStyle('shadow')} mixed={sharedStyle('shadow') === MIXED} onChange={(value) => applyNodePatch({ style: { shadow: value } })} />
				{sharedStyle('shadow') ? (
					<div className="editor-property-group is-inset">
						<div className="editor-field-grid">
							<ColorField label="Warna bayangan" value={sharedStyle('shadowColor') ?? '#000000'} mixed={sharedStyle('shadowColor') === MIXED} onChange={pickNodeColor('shadowColor')} canPick={canPick} />
							<SharedNumber label="Blur" value={sharedStyle('shadowBlur') ?? 5} mixed={sharedStyle('shadowBlur') === MIXED} min={0} max={30} onChange={(value) => applyNodePatch({ style: { shadowBlur: value } })} />
						</div>
						<SharedSlider label="Opasitas bayangan" value={sharedStyle('shadowOpacity') ?? 0.4} mixed={sharedStyle('shadowOpacity') === MIXED} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyNodePatch({ style: { shadowOpacity: value } })} />
						<div className="editor-field-grid">
							<SharedNumber label="Offset X" value={sharedStyle('shadowOffsetX') ?? 0} mixed={sharedStyle('shadowOffsetX') === MIXED} min={-20} max={20} onChange={(value) => applyNodePatch({ style: { shadowOffsetX: value } })} />
							<SharedNumber label="Offset Y" value={sharedStyle('shadowOffsetY') ?? 3} mixed={sharedStyle('shadowOffsetY') === MIXED} min={-20} max={20} onChange={(value) => applyNodePatch({ style: { shadowOffsetY: value } })} />
						</div>
					</div>
				) : null}
				<SharedSlider label="Opasitas objek" value={sharedStyle('opacity') ?? 1} mixed={sharedStyle('opacity') === MIXED} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyNodePatch({ style: { opacity: value } })} />
			</CollapsibleSection>

			<div
				className="editor-action-grid editor-edit-menu"
				onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setEditOpen(false); }}
				onKeyDown={(event) => { if (event.key === 'Escape') setEditOpen(false); }}
			>
				<button type="button" className="editor-secondary-action" aria-haspopup="menu" aria-expanded={editOpen} onClick={() => setEditOpen((current) => !current)}>Sunting</button>
				<button type="button" className={`editor-secondary-action ${defaultStyleActive ? 'is-default' : ''}`} onClick={onSetDefault} title="Gaya ini dipakai untuk node baru; node lama tidak diubah">Gaya default</button>
				{editOpen ? (
					<div className="editor-edit-menu-list" role="menu" aria-label="Sunting properti node">
						{EDIT_ACTIONS.map((action) => (
							<button key={action.id} type="button" role="menuitem" onClick={() => chooseEdit(action.id)}>{action.label}</button>
						))}
					</div>
				) : null}
			</div>
		</div>
	);
}
