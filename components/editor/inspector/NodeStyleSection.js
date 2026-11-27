'use client';

import { MIXED } from '../../../lib/utils/nodeStyle.js';
import {
	ColorField,
	MiniLabel,
	PaletteRow,
	RecentColors,
	SectionTitle,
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

export default function NodeStyleSection({
	allSupportRadius,
	canPick,
	recentColors,
	sharedStyle,
	sharedResolved,
	pickNodeColor,
	applyNodePatch,
	copyStyle,
	pasteStyle
}) {
	return (
		<div className="editor-property-stack">
			<div className="editor-action-grid">
				<button className="editor-secondary-action" onClick={copyStyle} aria-label="Salin gaya node">Salin gaya</button>
				<button className="editor-secondary-action" onClick={pasteStyle} aria-label="Tempel gaya node">Tempel gaya</button>
			</div>

			<div className="editor-property-group">
				<SectionTitle>Isi</SectionTitle>
				<ColorField label="Warna isi node" value={sharedStyle('fill')} mixed={sharedStyle('fill') === MIXED} onChange={pickNodeColor('fill')} canPick={canPick} />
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
				<SharedSlider label="Opasitas isi" value={sharedStyle('opacity') ?? 1} mixed={sharedStyle('opacity') === MIXED} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyNodePatch({ style: { opacity: value } })} />
			</div>

			<hr className="editor-divider" />

			<div className="editor-property-group">
				<SectionTitle>Batas</SectionTitle>
				<ColorField label="Warna batas" value={sharedStyle('stroke')} mixed={sharedStyle('stroke') === MIXED} onChange={pickNodeColor('stroke')} canPick={canPick} />
				<PaletteRow onPick={pickNodeColor('stroke')} label="Palet batas" />
				<div className="editor-field-grid">
					<SharedNumber label="Ketebalan" value={sharedStyle('strokeWidth') ?? 2} mixed={sharedStyle('strokeWidth') === MIXED} min={0} max={20} onChange={(value) => applyNodePatch({ style: { strokeWidth: value } })} />
					<SharedSelect label="Pola garis" value={sharedStyle('strokeDasharray') ?? 'none'} mixed={sharedStyle('strokeDasharray') === MIXED} options={LINE_PATTERNS} onChange={(value) => applyNodePatch({ style: { strokeDasharray: value } })} />
				</div>
				<div className="editor-field-grid">
					<SharedSelect label="Ujung garis" value={sharedResolved('strokeLinecap') ?? 'butt'} mixed={sharedResolved('strokeLinecap') === MIXED} options={[{ value: 'butt', label: 'Rata' }, { value: 'round', label: 'Bulat' }, { value: 'square', label: 'Kotak' }]} onChange={(value) => applyNodePatch({ visual: { strokeLinecap: value } })} />
					<SharedSelect label="Sambungan" value={sharedResolved('strokeLinejoin') ?? 'round'} mixed={sharedResolved('strokeLinejoin') === MIXED} options={[{ value: 'round', label: 'Bulat' }, { value: 'miter', label: 'Tajam' }, { value: 'bevel', label: 'Miring' }]} onChange={(value) => applyNodePatch({ visual: { strokeLinejoin: value } })} />
				</div>
				{allSupportRadius ? (
					<SharedSlider label="Radius sudut" value={sharedResolved('cornerRadius') ?? 0} mixed={sharedResolved('cornerRadius') === MIXED} min={0} max={40} format={(v) => `${v} px`} onChange={(value) => applyNodePatch({ visual: { cornerRadius: value } })} ariaLabel="Radius sudut node" />
				) : null}
				<SharedSlider label="Garis dalam" value={sharedResolved('innerStroke') ?? 0.08} mixed={sharedResolved('innerStroke') === MIXED} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyNodePatch({ visual: { innerStroke: value } })} ariaLabel="Opasitas garis dalam" />
			</div>

			<hr className="editor-divider" />

			<div className="editor-property-group">
				<SectionTitle>Bayangan</SectionTitle>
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
			</div>
		</div>
	);
}
