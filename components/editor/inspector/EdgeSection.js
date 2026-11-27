'use client';

import { documentStore } from '../../../lib/stores/document.js';
import { EDGE_MARKER_TYPES, EDGE_TYPES } from '../../../lib/utils/constants.js';
import { getAnimatedEdgePatch } from '../../../lib/utils/edgeVisuals.js';
import { MIXED } from '../../../lib/utils/nodeStyle.js';
import {
	ColorField,
	EDGE_HANDLES,
	LINE_PATTERNS,
	RecentColors,
	SectionTitle,
	SharedNumber,
	SharedSelect,
	SharedSlider,
	SharedText,
	SharedToggle
} from './sharedControls.js';

export default function EdgeSection({
	canPick,
	recentColors,
	selectionEdges,
	singleEdge,
	sharedEdge,
	sharedEdgeMarker,
	sharedEdgeStyle,
	effectiveRadius,
	edgeHandleOptions,
	applyEdgePatch,
	rememberColor,
	updateWaypoint,
	addWaypoint,
	removeWaypoint
}) {
	const edgeHandles = sharedEdge('sourceHandle');
	const edgeTargetHandles = sharedEdge('targetHandle');
	const handleOptions = edgeHandleOptions ?? EDGE_HANDLES;
	return (
		<div className="editor-property-stack">
			<div className="editor-property-group">
				<SectionTitle>Label edge</SectionTitle>
				<SharedText label="Teks" value={sharedEdge('label')} mixed={sharedEdge('label') === MIXED} textarea onChange={(value) => applyEdgePatch({ top: { label: value } })} />
				<div className="editor-field-grid mt-3">
					<ColorField label="Warna teks label" value={sharedEdgeStyle('labelColor') ?? 'var(--text-muted)'} mixed={sharedEdgeStyle('labelColor') === MIXED} onChange={(value) => { applyEdgePatch({ style: { labelColor: value } }); rememberColor(value); }} canPick={canPick} />
					<SharedNumber label="Ukuran font" value={sharedEdgeStyle('labelFontSize') ?? 11} mixed={sharedEdgeStyle('labelFontSize') === MIXED} min={8} max={24} onChange={(value) => applyEdgePatch({ style: { labelFontSize: value } })} />
				</div>
			</div>
			<div className="editor-property-group">
				<SectionTitle>Tipe edge</SectionTitle>
				<SharedSelect label="Tipe" value={sharedEdge('type') ?? 'default'} mixed={sharedEdge('type') === MIXED} options={EDGE_TYPES.filter((type) => !type.aliasOf).map((type) => ({ value: type.id, label: type.name }))} onChange={(value) => applyEdgePatch({ top: { type: value } })} />
			</div>
			<div className="editor-property-group">
				<SectionTitle>Routing</SectionTitle>
				<SharedSlider label="Radius sudut" value={effectiveRadius ?? 0} mixed={effectiveRadius === MIXED} min={0} max={40} onChange={(value) => applyEdgePatch({ top: { cornerRadius: value } })} ariaLabel="Radius sudut" />
				<SharedSlider label="Kelengkungan" value={sharedEdge('curvature') ?? 50} mixed={sharedEdge('curvature') === MIXED} min={0} max={100} onChange={(value) => applyEdgePatch({ top: { curvature: value } })} ariaLabel="Kelengkungan" />
				<SharedSlider label="Posisi label" value={sharedEdge('labelOffset') ?? 0.5} mixed={sharedEdge('labelOffset') === MIXED} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyEdgePatch({ top: { labelOffset: value } })} ariaLabel="Posisi label" />
			</div>
			<div className="editor-property-group">
				<SectionTitle>Titik koneksi</SectionTitle>
				<SharedSelect label="Awal" value={edgeHandles ?? 'auto'} mixed={edgeHandles === MIXED} options={handleOptions} onChange={(value) => {
					if (value === 'auto') documentStore.clearEdgeFields(selectionEdges, ['sourceHandle']);
					else applyEdgePatch({ top: { sourceHandle: value } });
				}} />
				<SharedSelect label="Akhir" value={edgeTargetHandles ?? 'auto'} mixed={edgeTargetHandles === MIXED} options={handleOptions} onChange={(value) => {
					if (value === 'auto') documentStore.clearEdgeFields(selectionEdges, ['targetHandle']);
					else applyEdgePatch({ top: { targetHandle: value } });
				}} />
			</div>
			<div className="editor-property-group">
				<SectionTitle>Ujung panah</SectionTitle>
				<div className="editor-field-grid">
					<SharedSelect label="Awal" value={sharedEdgeMarker('markerStart', 'none')} mixed={sharedEdgeMarker('markerStart', 'none') === MIXED} options={EDGE_MARKER_TYPES.map((marker) => ({ value: marker.id, label: marker.name }))} onChange={(value) => applyEdgePatch({ top: { markerStart: value } })} />
					<SharedSelect label="Akhir" value={sharedEdgeMarker('markerEnd', 'arrow')} mixed={sharedEdgeMarker('markerEnd', 'arrow') === MIXED} options={EDGE_MARKER_TYPES.map((marker) => ({ value: marker.id, label: marker.name }))} onChange={(value) => applyEdgePatch({ top: { markerEnd: value } })} />
				</div>
				<SharedNumber label="Ukuran penanda" value={sharedEdgeStyle('markerSize') ?? 5} mixed={sharedEdgeStyle('markerSize') === MIXED} min={3} max={10} step={0.5} onChange={(value) => applyEdgePatch({ style: { markerSize: value } })} />
			</div>
			<div className="editor-property-group">
				<SectionTitle>Gaya garis</SectionTitle>
				<ColorField label="Warna garis edge" value={sharedEdgeStyle('stroke') ?? '#64748b'} mixed={sharedEdgeStyle('stroke') === MIXED} onChange={(value) => { applyEdgePatch({ style: { stroke: value } }); rememberColor(value); }} canPick={canPick} />
				<RecentColors recent={recentColors} onPick={(value) => applyEdgePatch({ style: { stroke: value } })} />
				<SharedNumber label="Ketebalan garis" value={sharedEdgeStyle('strokeWidth') ?? 2} mixed={sharedEdgeStyle('strokeWidth') === MIXED} min={1} max={8} onChange={(value) => applyEdgePatch({ style: { strokeWidth: value } })} />
				<SharedSelect label="Pola garis" value={sharedEdgeStyle('strokeDasharray') ?? 'none'} mixed={sharedEdgeStyle('strokeDasharray') === MIXED} options={LINE_PATTERNS} onChange={(value) => applyEdgePatch({ style: { strokeDasharray: value } })} />
				<SharedSelect label="Ujung garis" value={sharedEdgeStyle('strokeLinecap') ?? 'round'} mixed={sharedEdgeStyle('strokeLinecap') === MIXED} options={[{ value: 'round', label: 'Bulat' }, { value: 'butt', label: 'Rata' }, { value: 'square', label: 'Kotak' }]} onChange={(value) => applyEdgePatch({ style: { strokeLinecap: value } })} />
				<SharedSelect label="Sambungan" value={sharedEdgeStyle('strokeLinejoin') ?? 'round'} mixed={sharedEdgeStyle('strokeLinejoin') === MIXED} options={[{ value: 'round', label: 'Bulat' }, { value: 'miter', label: 'Tajam' }, { value: 'bevel', label: 'Miring' }]} onChange={(value) => applyEdgePatch({ style: { strokeLinejoin: value } })} />
				<SharedSlider label="Opasitas garis" value={sharedEdgeStyle('opacity') ?? 1} mixed={sharedEdgeStyle('opacity') === MIXED} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyEdgePatch({ style: { opacity: value } })} />
			</div>
			{singleEdge ? (
				<div className="editor-property-group">
					<SectionTitle>Waypoint</SectionTitle>
					{(singleEdge.waypoints ?? []).map((point, index) => (
						<div key={index} className="editor-field-grid">
							<SharedNumber label={`Titik ${index + 1} X`} value={point.x} onChange={(value) => updateWaypoint(index, 'x', value)} ariaLabel={`Waypoint ${index + 1} X`} />
							<SharedNumber label={`Titik ${index + 1} Y`} value={point.y} onChange={(value) => updateWaypoint(index, 'y', value)} ariaLabel={`Waypoint ${index + 1} Y`} />
							<button className="editor-secondary-action" onClick={() => removeWaypoint(index)} aria-label={`Hapus waypoint ${index + 1}`}>Hapus</button>
						</div>
					))}
					<button className="editor-secondary-action" onClick={addWaypoint} aria-label="Tambah waypoint">Tambah titik</button>
				</div>
			) : null}
			<button className="editor-emphasis-button" onClick={() => documentStore.clearEdgeFields(selectionEdges, ['waypoints', 'waypoint'])} aria-label="Reset rute">Reset rute</button>
			<SharedToggle label="Jembatan persilangan" checked={sharedEdgeStyle('jumpLine') === true} mixed={sharedEdgeStyle('jumpLine') === MIXED} onChange={(value) => applyEdgePatch({ style: { jumpLine: value } })} />
			<SharedToggle label="Garis bergerak" checked={sharedEdge('animated') === true} mixed={sharedEdge('animated') === MIXED} onChange={(value) => applyEdgePatch(getAnimatedEdgePatch(value))} />
		</div>
	);
}
