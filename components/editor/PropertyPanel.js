'use client';

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { preferencesStore, DEFAULT_PREFERENCES } from '../../lib/stores/preferences.js';
import { EDGE_MARKER_TYPES, EDGE_TYPES, NODE_PALETTE, normalizeEdgeMarker } from '../../lib/utils/constants.js';
import { alignNodes, distributeNodes } from '../../lib/utils/layout.js';
import {
	MIXED,
	addRecentColor,
	applyNodeStyleClipboard,
	buildNodeStyleClipboard,
	getNodeVisual,
	normalizeColor,
	normalizeRecentColors,
	resolveNodeStyle,
	resolveTextDecoration,
	sharedValue,
	supportsNodeCornerRadius
} from '../../lib/utils/nodeStyle.js';

const RECENT_COLORS_KEY = 'gradiol-recent-colors';
const STYLE_CLIPBOARD_KEY = 'gradiol-style-clipboard';
const NODE_TABS = ['style', 'text', 'arrange', 'object'];
const EDGE_HANDLES = [
	{ value: 'auto', label: 'Otomatis' },
	{ value: 'top', label: 'Atas' },
	{ value: 'right', label: 'Kanan' },
	{ value: 'bottom', label: 'Bawah' },
	{ value: 'left', label: 'Kiri' }
];
const DIAGRAM_THEMES = [
	{ value: 'quiet', label: 'Quiet (default)' },
	{ value: 'blueprint', label: 'Blueprint' },
	{ value: 'mono', label: 'Mono' },
	{ value: 'pastel', label: 'Pastel' }
];
const LINE_PATTERNS = [
	{ value: 'none', label: 'Solid' },
	{ value: '5,5', label: 'Putus-putus' },
	{ value: '2,2', label: 'Titik' },
	{ value: '10,5,2,5', label: 'Putus-titik' }
];

function readJSON(key, fallback) {
	if (typeof window === 'undefined') return fallback;
	try {
		const raw = window.localStorage.getItem(key);
		return raw ? JSON.parse(raw) : fallback;
	} catch {
		return fallback;
	}
}

function writeJSON(key, value) {
	if (typeof window === 'undefined') return;
	try {
		window.localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Storage may be unavailable (private mode / quota); editing still works.
	}
}

function displayShared(value, empty = '—') {
	if (value === MIXED) return 'Campuran';
	return value === undefined || value === null || value === '' ? empty : String(value);
}

function SectionTitle({ children }) {
	return <label className="editor-section-title">{children}</label>;
}

function MiniLabel({ children }) {
	return <span className="editor-mini-label">{children}</span>;
}

function ToggleButton({ active, onClick, children, ariaLabel }) {
	return (
		<button className={`editor-emphasis-button ${active ? 'is-active' : ''}`} onClick={onClick} aria-label={ariaLabel} aria-pressed={!!active}>
			{children}
		</button>
	);
}

function SharedSelect({ label, value, options, mixed, onChange, ariaLabel }) {
	const normalized = options.map((option) => (typeof option === 'string' ? { value: option, label: option } : option));
	return (
		<div>
			{label ? <MiniLabel>{label}</MiniLabel> : null}
			<select
				value={mixed ? '' : (value ?? '')}
				onChange={(event) => { if (event.target.value !== '') onChange(event.target.value); }}
				className="editor-control mt-2"
				aria-label={ariaLabel || label}
			>
				{mixed ? <option value="">Campuran</option> : null}
				{normalized.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
			</select>
		</div>
	);
}

function SharedNumber({ label, value, mixed, onChange, min, max, step, ariaLabel }) {
	return (
		<div>
			{label ? <MiniLabel>{label}</MiniLabel> : null}
			<input
				type="number"
				value={mixed ? '' : (value ?? '')}
				placeholder={mixed ? 'Campuran' : undefined}
				onChange={(event) => { if (event.target.value !== '') onChange(Number(event.target.value)); }}
				min={min}
				max={max}
				step={step}
				className="editor-control mt-2 tabular-nums"
				aria-label={ariaLabel || label}
			/>
		</div>
	);
}

function SharedText({ label, value, mixed, onChange, textarea = false, ariaLabel }) {
	const props = {
		value: mixed ? '' : (value ?? ''),
		placeholder: mixed ? 'Campuran' : undefined,
		onChange: (event) => onChange(event.target.value),
		className: textarea ? 'editor-control editor-textarea mt-3' : 'editor-control mt-2',
		'aria-label': ariaLabel || label
	};
	return (
		<div>
			{label ? <MiniLabel>{label}</MiniLabel> : null}
			{textarea ? <textarea {...props} rows="3" /> : <input type="text" {...props} spellCheck={false} />}
		</div>
	);
}

function SharedToggle({ label, checked, mixed, onChange }) {
	if (mixed) {
		return (
			<div className="editor-check-row">
				<span>{label}</span>
				<button className="editor-emphasis-button" onClick={() => onChange(true)} aria-label={`${label}: campuran, samakan`}>Campuran</button>
			</div>
		);
	}
	return (
		<label className="editor-check-row is-switch">
			<span>{label}</span>
			<input type="checkbox" checked={!!checked} onChange={(event) => onChange(event.target.checked)} className="editor-checkbox is-switch" aria-label={label} />
		</label>
	);
}

function SharedSlider({ label, value, mixed, min, max, step = 1, format = (v) => v, onChange, ariaLabel }) {
	return (
		<div>
			<div className="editor-slider-row">
				<MiniLabel>{label}</MiniLabel>
				<span className="editor-slider-value tabular-nums">{mixed ? 'Campuran' : format(value ?? 0)}</span>
			</div>
			<input
				type="range"
				min={min}
				max={max}
				step={step}
				value={mixed ? min : (value ?? min)}
				onChange={(event) => onChange(Number(event.target.value))}
				className="editor-range mt-2"
				aria-label={ariaLabel || label}
			/>
		</div>
	);
}

function ColorField({ label, value, mixed, onChange, canPick }) {
	const pickerRef = useRef(null);
	return (
		<div className="editor-color-field">
			<input
				ref={pickerRef}
				type="color"
				value={normalizeColor(value) || '#ffffff'}
				onChange={(event) => onChange(event.target.value)}
				className="editor-color-swatch"
				aria-label={`Pemilih warna ${label}`}
			/>
			<div className="editor-color-copy">
				<input
					type="text"
					value={mixed ? '' : (value ?? '')}
					placeholder={mixed ? 'Campuran' : '#rrggbb atau token'}
					onChange={(event) => onChange(event.target.value)}
					className="editor-control editor-hex-input"
					aria-label={`Hex ${label}`}
					spellCheck={false}
				/>
				<MiniLabel>{label}</MiniLabel>
			</div>
			{canPick ? (
				<button
					type="button"
					className="editor-tool-button"
					title="Ambil warna dari layar"
					aria-label={`Ambil warna ${label}`}
					onClick={() => {
						const input = pickerRef.current;
						if (!input) return;
						if (typeof input.showPicker === 'function') input.showPicker();
						else input.click();
					}}
				>
					<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4" aria-hidden="true">
						<path strokeLinecap="round" strokeLinejoin="round" d="M12 3.5a8.5 8.5 0 0 0-8.5 8.5c0 1.7 1.3 3 3 3h1.7c.8 0 1.3.5 1.3 1.2 0 .4-.2.7-.4 1-.3.4-.4.8-.4 1.3a3 3 0 0 0 3 3 8.5 8.5 0 0 0 8.5-8.5A8.5 8.5 0 0 0 12 3.5Zm-4.5 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm3-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm5 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm2.5 4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
					</svg>
				</button>
			) : null}
		</div>
	);
}

function PaletteRow({ onPick, label = 'Palet warna' }) {
	return (
		<div>
			<MiniLabel>{label}</MiniLabel>
			<div className="editor-palette-row mt-2">
				{NODE_PALETTE.map((color) => (
					<button
						key={color.id}
						type="button"
						className={`editor-swatch editor-swatch--${color.id}`}
						style={{ background: color.token }}
						title={color.name}
						aria-label={`${label}: ${color.name}`}
						onClick={() => onPick(color.token)}
					/>
				))}
			</div>
		</div>
	);
}

function RecentColors({ recent, onPick }) {
	if (recent.length === 0) return null;
	return (
		<div>
			<MiniLabel>Warna terbaru</MiniLabel>
			<div className="editor-palette-row mt-2">
				{recent.map((color) => (
					<button
						key={color}
						type="button"
						className="editor-swatch"
						style={{ background: color }}
						title={color}
						aria-label={`Warna terbaru ${color}`}
						onClick={() => onPick(color)}
					/>
				))}
			</div>
		</div>
	);
}

export default function PropertyPanel() {
	const [activeTab, setActiveTab] = useState('style');
	const [recentColors, setRecentColors] = useState([]);
	const [canPick, setCanPick] = useState(false);
	const doc = useStore(documentStore);
	const selection = useStore(selectionStore);
	const preferences = useStore(preferencesStore);
	const nodes = doc.nodes.filter((node) => selection.nodes.includes(node.id));
	const edges = doc.edges.filter((edge) => selection.edges.includes(edge.id));
	const singleNode = nodes.length === 1 ? nodes[0] : null;
	const singleEdge = edges.length === 1 ? edges[0] : null;
	const allSupportRadius = nodes.length > 0 && nodes.every(supportsNodeCornerRadius);

	useEffect(() => {
		setRecentColors(normalizeRecentColors(readJSON(RECENT_COLORS_KEY, [])));
		if (typeof document !== 'undefined') {
			setCanPick(typeof document.createElement('input').showPicker === 'function');
		}
	}, []);

	function rememberColor(value) {
		const next = addRecentColor(recentColors, value);
		setRecentColors(next);
		writeJSON(RECENT_COLORS_KEY, next);
	}

	const sharedTop = (key) => sharedValue(nodes.map((node) => node[key]));
	const sharedStyle = (key) => sharedValue(nodes.map((node) => node.style?.[key]));
	const sharedResolved = (key) => sharedValue(nodes.map((node) => resolveNodeStyle(node)[key]));
	const sharedData = (key) => sharedValue(nodes.map((node) => node.data?.[key]));
	const sharedDecoration = sharedValue(nodes.map((node) => resolveTextDecoration(resolveNodeStyle(node))?.includes('line-through') ?? false));
	const sharedEdge = (key) => sharedValue(edges.map((edge) => edge[key]));
	const sharedEdgeMarker = (key, fallback) => sharedValue(edges.map((edge) => normalizeEdgeMarker(edge[key] || fallback)));
	const sharedEdgeStyle = (key) => sharedValue(edges.map((edge) => edge.style?.[key]));

	function applyNodePatch({ style, visual, data, top }) {
		const cleanStyle = style ? Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)) : null;
		const updates = nodes.map((node) => {
			const patch = { ...(top ?? {}) };
			// Editing one axis of a multi-selection must not overwrite the
			// other axis on every node with the first node's value.
			if (top?.position) patch.position = { ...(node.position ?? { x: 0, y: 0 }), ...top.position };
			if (cleanStyle) patch.style = { ...(node.style ?? {}), ...cleanStyle };
			if (visual) {
				const nextVisual = { ...getNodeVisual(node), ...visual };
				patch.data = { ...(node.data ?? {}), ...(data ?? {}), ...(Object.keys(nextVisual).length ? { visual: nextVisual } : {}) };
			} else if (data) {
				patch.data = { ...(node.data ?? {}), ...data };
			}
			return { id: node.id, data: patch };
		});
		documentStore.updateNodes(updates);
	}

	function applyEdgePatch({ style, top }) {
		const cleanStyle = style ? Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)) : null;
		documentStore.updateEdges(edges.map((edge) => {
			const patch = { ...(top ?? {}) };
			if (cleanStyle) patch.style = { ...(edge.style ?? {}), ...cleanStyle };
			return { id: edge.id, data: patch };
		}));
	}

	const pickNodeColor = (key) => (value) => {
		applyNodePatch({ style: { [key]: value } });
		rememberColor(value);
	};

	function copyStyle() {
		if (nodes.length === 0) return;
		writeJSON(STYLE_CLIPBOARD_KEY, nodes.map((node) => buildNodeStyleClipboard(node)));
	}

	function pasteStyle() {
		if (nodes.length === 0) return;
		const payload = readJSON(STYLE_CLIPBOARD_KEY, null);
		const entry = Array.isArray(payload) ? payload[0] : payload;
		if (!entry) return;
		documentStore.updateNodes(nodes.map((node) => {
			const applied = applyNodeStyleClipboard(node, entry);
			return { id: node.id, data: { style: applied.style, data: applied.data } };
		}));
	}

	function handleAlign(type) {
		const currentNodes = documentStore.get().nodes.filter((node) => selection.nodes.includes(node.id));
		documentStore.updateNodes(alignNodes(currentNodes, type).map((node) => ({ id: node.id, data: { position: node.position } })));
	}

	function handleDistribute(type) {
		const currentNodes = documentStore.get().nodes.filter((node) => selection.nodes.includes(node.id));
		documentStore.updateNodes(distributeNodes(currentNodes, type).map((node) => ({ id: node.id, data: { position: node.position } })));
	}

	function updateCustomProps(next) {
		if (!singleNode) return;
		documentStore.updateNodes([{ id: singleNode.id, data: { customProps: next } }]);
	}

	function updateWaypoint(index, axis, value) {
		if (!singleEdge) return;
		const waypoints = (singleEdge.waypoints ?? []).map((point, i) => (i === index ? { ...point, [axis]: value } : point));
		documentStore.updateEdges([{ id: singleEdge.id, data: { waypoints } }]);
	}

	function addWaypoint() {
		if (!singleEdge) return;
		const source = doc.nodes.find((node) => node.id === singleEdge.source);
		const target = doc.nodes.find((node) => node.id === singleEdge.target);
		const center = (node) => ({
			x: (node?.position.x ?? 0) + (node?.width ?? 120) / 2,
			y: (node?.position.y ?? 0) + (node?.height ?? 60) / 2
		});
		const from = center(source);
		const to = center(target);
		documentStore.updateEdges([{
			id: singleEdge.id,
			data: { waypoints: [...(singleEdge.waypoints ?? []), { x: Math.round((from.x + to.x) / 2), y: Math.round((from.y + to.y) / 2) }] }
		}]);
	}

	function removeWaypoint(index) {
		if (!singleEdge) return;
		documentStore.updateEdges([{ id: singleEdge.id, data: { waypoints: (singleEdge.waypoints ?? []).filter((_, i) => i !== index) } }]);
	}

	const preferenceValue = (key) => preferences[key] ?? DEFAULT_PREFERENCES[key];
	const themeDefaults = preferenceValue('diagramTheme');

	if (nodes.length > 0) {
		return (
			<div className="editor-property-panel flex h-full w-80 flex-col border-l">
				<div className="editor-inspector-head">
					<p className="editor-inspector-kicker">INSPECTOR</p>
					<h2 className="editor-inspector-title">Properti</h2>
					<p className="editor-mini-label">{nodes.length > 1 ? `${nodes.length} node dipilih` : 'Node'}</p>
				</div>
				<div className="editor-inspector-tabs" role="tablist" aria-label="Kategori properti node">
					{NODE_TABS.map((tab) => (
						<button key={tab} role="tab" aria-selected={activeTab === tab} className={`editor-inspector-tab ${activeTab === tab ? 'is-active' : ''}`} onClick={() => setActiveTab(tab)}>
							{tab}
						</button>
					))}
				</div>
				<div className="editor-inspector-body">
					{activeTab === 'style' ? (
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
					) : activeTab === 'text' ? (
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
					) : activeTab === 'arrange' ? (
						<div className="editor-property-stack">
							<div className="editor-field-grid">
								<SharedNumber label="Posisi X" value={sharedValue(nodes.map((node) => Math.round(node.position.x)))} mixed={sharedValue(nodes.map((node) => Math.round(node.position.x))) === MIXED} onChange={(value) => applyNodePatch({ top: { position: { x: value } } })} ariaLabel="Posisi X" />
								<SharedNumber label="Posisi Y" value={sharedValue(nodes.map((node) => Math.round(node.position.y)))} mixed={sharedValue(nodes.map((node) => Math.round(node.position.y))) === MIXED} onChange={(value) => applyNodePatch({ top: { position: { y: value } } })} ariaLabel="Posisi Y" />
								<SharedNumber label="Lebar" value={sharedTop('width') ?? 120} mixed={sharedTop('width') === MIXED} min={50} onChange={(value) => applyNodePatch({ top: { width: value } })} />
								<SharedNumber label="Tinggi" value={sharedTop('height') ?? 60} mixed={sharedTop('height') === MIXED} min={30} onChange={(value) => applyNodePatch({ top: { height: value } })} />
							</div>
							<div className="editor-property-group">
								<MiniLabel>Rata (6 arah)</MiniLabel>
								<div className="editor-action-grid mt-2">
									{[
										['left', 'Rata kiri'], ['center', 'Rata tengah'], ['right', 'Rata kanan'],
										['top', 'Rata atas'], ['middle', 'Rata tengah vertikal'], ['bottom', 'Rata bawah']
									].map(([type, label]) => (
										<button key={type} className="editor-secondary-action" disabled={nodes.length < 2} onClick={() => handleAlign(type)} aria-label={label}>{label}</button>
									))}
								</div>
								<MiniLabel>Distribusi</MiniLabel>
								<div className="editor-action-grid mt-2">
									<button className="editor-secondary-action" disabled={nodes.length < 3} onClick={() => handleDistribute('horizontal')} aria-label="Distribusi horizontal">Horizontal</button>
									<button className="editor-secondary-action" disabled={nodes.length < 3} onClick={() => handleDistribute('vertical')} aria-label="Distribusi vertikal">Vertikal</button>
								</div>
							</div>
							<SharedToggle label="Kunci posisi" checked={sharedTop('locked') === true} mixed={sharedTop('locked') === MIXED} onChange={(value) => applyNodePatch({ top: { locked: value } })} />
						</div>
					) : (
						<div className="editor-property-stack">
							<div className="editor-property-group">
								<SectionTitle>Identitas</SectionTitle>
								<div className="editor-field-grid">
									<div>
										<MiniLabel>ID</MiniLabel>
										<div className="editor-control-value tabular-nums mt-2" title={displayShared(sharedTop('id'))}>{displayShared(sharedTop('id'))}</div>
									</div>
									<div>
										<MiniLabel>Tipe</MiniLabel>
										<div className="editor-control-value mt-2" title={displayShared(sharedTop('type'))}>{displayShared(sharedTop('type'))}</div>
									</div>
								</div>
							</div>
							<div className="editor-property-group">
								<SectionTitle>Metadata</SectionTitle>
								<SharedText label="Tautan" value={sharedData('link')} mixed={sharedData('link') === MIXED} onChange={(value) => applyNodePatch({ data: { link: value } })} />
								<SharedText label="Tooltip" value={sharedData('tooltip')} mixed={sharedData('tooltip') === MIXED} onChange={(value) => applyNodePatch({ data: { tooltip: value } })} />
								<SharedText label="Catatan" value={sharedData('notes')} mixed={sharedData('notes') === MIXED} textarea onChange={(value) => applyNodePatch({ data: { notes: value } })} />
							</div>
							<div className="editor-property-group">
								<SectionTitle>Properti kustom</SectionTitle>
								{singleNode ? (
									<>
										{(Array.isArray(singleNode.data?.customProps) ? singleNode.data.customProps : []).map((item, index) => (
											<div key={index} className="editor-field-grid">
												<input type="text" value={item?.key ?? ''} onChange={(event) => {
													const next = [...(singleNode.data?.customProps ?? [])];
													next[index] = { ...(next[index] ?? {}), key: event.target.value };
													updateCustomProps(next);
												}} className="editor-control" aria-label={`Kunci properti ${index + 1}`} placeholder="Kunci" />
												<input type="text" value={item?.value ?? ''} onChange={(event) => {
													const next = [...(singleNode.data?.customProps ?? [])];
													next[index] = { ...(next[index] ?? {}), value: event.target.value };
													updateCustomProps(next);
												}} className="editor-control" aria-label={`Nilai properti ${index + 1}`} placeholder="Nilai" />
												<button className="editor-secondary-action" onClick={() => updateCustomProps((singleNode.data?.customProps ?? []).filter((_, i) => i !== index))} aria-label={`Hapus properti ${index + 1}`}>Hapus</button>
											</div>
										))}
										<button className="editor-secondary-action" onClick={() => updateCustomProps([...(singleNode.data?.customProps ?? []), { key: '', value: '' }])} aria-label="Tambah properti kustom">Tambah properti</button>
									</>
								) : (
									<div className="editor-control-value">{displayShared(sharedData('customProps') === MIXED ? MIXED : (sharedData('customProps')?.length ?? undefined), 'Campuran')}</div>
								)}
							</div>
						</div>
					)}
				</div>
			</div>
		);
	}

	if (edges.length > 0) {
		const edgeHandles = sharedEdge('sourceHandle');
		const edgeTargetHandles = sharedEdge('targetHandle');
		return (
			<div className="editor-property-panel flex h-full w-80 flex-col border-l">
				<div className="editor-inspector-head">
					<p className="editor-inspector-kicker">INSPECTOR</p>
					<h2 className="editor-inspector-title">Properti</h2>
					<p className="editor-mini-label">{edges.length > 1 ? `${edges.length} edge dipilih` : 'Edge'}</p>
				</div>
				<div className="editor-inspector-body">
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
							<SharedSlider label="Radius sudut" value={sharedEdge('cornerRadius') ?? 8} mixed={sharedEdge('cornerRadius') === MIXED} min={0} max={40} onChange={(value) => applyEdgePatch({ top: { cornerRadius: value } })} ariaLabel="Radius sudut" />
							<SharedSlider label="Kelengkungan" value={sharedEdge('curvature') ?? 50} mixed={sharedEdge('curvature') === MIXED} min={0} max={100} onChange={(value) => applyEdgePatch({ top: { curvature: value } })} ariaLabel="Kelengkungan" />
							<SharedSlider label="Posisi label" value={sharedEdge('labelOffset') ?? 0.5} mixed={sharedEdge('labelOffset') === MIXED} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(value) => applyEdgePatch({ top: { labelOffset: value } })} ariaLabel="Posisi label" />
						</div>
						<div className="editor-property-group">
							<SectionTitle>Titik koneksi</SectionTitle>
							<SharedSelect label="Awal" value={edgeHandles ?? 'auto'} mixed={edgeHandles === MIXED} options={EDGE_HANDLES} onChange={(value) => {
								if (value === 'auto') documentStore.clearEdgeFields(selection.edges, ['sourceHandle']);
								else applyEdgePatch({ top: { sourceHandle: value } });
							}} />
							<SharedSelect label="Akhir" value={edgeTargetHandles ?? 'auto'} mixed={edgeTargetHandles === MIXED} options={EDGE_HANDLES} onChange={(value) => {
								if (value === 'auto') documentStore.clearEdgeFields(selection.edges, ['targetHandle']);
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
						<button className="editor-emphasis-button" onClick={() => documentStore.clearEdgeFields(selection.edges, ['waypoints', 'waypoint'])} aria-label="Reset rute">Reset rute</button>
						<SharedToggle label="Garis bergerak" checked={sharedEdge('animated') === true} mixed={sharedEdge('animated') === MIXED} onChange={(value) => applyEdgePatch({ top: { animated: value } })} />
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="editor-property-panel flex h-full w-80 flex-col border-l">
			<div className="editor-inspector-head">
				<p className="editor-inspector-kicker">INSPECTOR</p>
				<h2 className="editor-inspector-title">Kanvas</h2>
			</div>
			<div className="editor-inspector-body">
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
							<span>Snap ke grid (preferensi)</span>
							<input type="checkbox" checked={preferenceValue('snapToGrid') === true} onChange={(event) => preferencesStore.save({ snapToGrid: event.target.checked })} className="editor-checkbox is-switch" aria-label="Snap ke grid" />
						</label>
						<p className="editor-mini-label">Snap akan diterapkan pada interaksi di F1.</p>
					</div>
					<div className="editor-property-group">
						<SectionTitle>Tampilan kanvas</SectionTitle>
						<ColorField label="Warna latar kanvas" value={preferenceValue('canvasBackground') || 'var(--canvas)'} mixed={false} onChange={(value) => { if (value === '' || normalizeColor(value)) preferencesStore.save({ canvasBackground: value }); }} canPick={canPick} />
						<button className="editor-secondary-action mt-2" disabled={!preferenceValue('canvasBackground')} onClick={() => preferencesStore.save({ canvasBackground: '' })} aria-label="Kembalikan warna latar ke bawaan tema">Kembalikan ke bawaan</button>
						<SharedSelect label="Tema diagram" value={themeDefaults} options={DIAGRAM_THEMES} onChange={(value) => preferencesStore.save({ diagramTheme: value })} />
						<p className="editor-mini-label">Tema hanya mengatur nilai default render; warna yang disetel manual tidak ditimpa.</p>
					</div>
					<p className="editor-inspector-empty-copy">Pilih node atau edge untuk melihat propertinya.</p>
				</div>
			</div>
		</div>
	);
}
