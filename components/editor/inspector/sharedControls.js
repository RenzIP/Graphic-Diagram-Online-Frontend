'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { documentStore } from '../../../lib/stores/document.js';
import { colorToHex } from '../../../lib/utils/colorDisplay.js';
import { NODE_PALETTE } from '../../../lib/utils/constants.js';
import { MIXED, normalizeColor } from '../../../lib/utils/nodeStyle.js';

export const RECENT_COLORS_KEY = 'gradiol-recent-colors';
export const STYLE_CLIPBOARD_KEY = 'gradiol-style-clipboard';
export const NODE_TABS = ['style', 'text', 'arrange', 'object'];
export const EDGE_HANDLES = [
	{ value: 'auto', label: 'Otomatis' },
	{ value: 'top', label: 'Atas' },
	{ value: 'right', label: 'Kanan' },
	{ value: 'bottom', label: 'Bawah' },
	{ value: 'left', label: 'Kiri' }
];
export const DIAGRAM_THEMES = [
	{ value: 'quiet', label: 'Quiet (default)' },
	{ value: 'blueprint', label: 'Blueprint' },
	{ value: 'mono', label: 'Mono' },
	{ value: 'pastel', label: 'Pastel' }
];
export const LINE_PATTERNS = [
	{ value: 'none', label: 'Solid' },
	{ value: '5,5', label: 'Putus-putus' },
	{ value: '2,2', label: 'Titik' },
	{ value: '10,5,2,5', label: 'Putus-titik' }
];

export function readJSON(key, fallback) {
	if (typeof window === 'undefined') return fallback;
	try {
		const raw = window.localStorage.getItem(key);
		return raw ? JSON.parse(raw) : fallback;
	} catch {
		return fallback;
	}
}

export function writeJSON(key, value) {
	if (typeof window === 'undefined') return;
	try {
		window.localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Storage may be unavailable (private mode / quota); editing still works.
	}
}

export function displayShared(value, empty = '—') {
	if (value === MIXED) return 'Campuran';
	return value === undefined || value === null || value === '' ? empty : String(value);
}

export function SectionTitle({ children }) {
	return <label className="editor-section-title">{children}</label>;
}

export function MiniLabel({ children }) {
	return <span className="editor-mini-label">{children}</span>;
}

export function ToggleButton({ active, onClick, children, ariaLabel }) {
	return (
		<button className={`editor-emphasis-button ${active ? 'is-active' : ''}`} onClick={onClick} aria-label={ariaLabel} aria-pressed={!!active}>
			{children}
		</button>
	);
}

export function SharedSelect({ label, value, options, mixed, onChange, ariaLabel }) {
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

/** One history entry per typing/drag gesture, not one per keystroke/pixel. */
function useGestureBatch() {
	const active = useRef(false);
	const start = useCallback(() => {
		if (active.current) return;
		documentStore.beginBatch();
		active.current = true;
	}, []);
	const end = useCallback(() => {
		if (!active.current) return;
		active.current = false;
		documentStore.endBatch();
	}, []);
	useEffect(() => () => {
		if (active.current) {
			active.current = false;
			documentStore.endBatch();
		}
	}, []);
	return { start, end };
}

export function SharedNumber({ label, value, mixed, onChange, min, max, step, ariaLabel }) {
	const gesture = useGestureBatch();
	return (
		<div>
			{label ? <MiniLabel>{label}</MiniLabel> : null}
			<input
				type="number"
				value={mixed ? '' : (value ?? '')}
				placeholder={mixed ? 'Campuran' : undefined}
				onFocus={gesture.start}
				onBlur={gesture.end}
				onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
				onChange={(event) => {
					if (event.target.value === '') return;
					gesture.start();
					onChange(Number(event.target.value));
				}}
				min={min}
				max={max}
				step={step}
				className="editor-control mt-2 tabular-nums"
				aria-label={ariaLabel || label}
			/>
		</div>
	);
}

export function SharedText({ label, value, mixed, onChange, textarea = false, ariaLabel, inputRef }) {
	const props = {
		ref: inputRef,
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

export function SharedToggle({ label, checked, mixed, onChange }) {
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

export function SharedSlider({ label, value, mixed, min, max, step = 1, format = (v) => v, onChange, ariaLabel }) {
	const gesture = useGestureBatch();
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
				onPointerDown={gesture.start}
				onPointerUp={gesture.end}
				onKeyDown={gesture.start}
				onKeyUp={gesture.end}
				onBlur={gesture.end}
				onChange={(event) => {
					gesture.start();
					onChange(Number(event.target.value));
				}}
				className="editor-range mt-2"
				aria-label={ariaLabel || label}
			/>
		</div>
	);
}

export function ColorField({ label, value, displayValue, mixed, onChange, canPick }) {
	const pickerRef = useRef(null);
	const shown = displayValue === undefined ? value : displayValue;
	const [draft, setDraft] = useState(mixed ? '' : (shown ?? ''));
	useEffect(() => {
		setDraft(mixed ? '' : (shown ?? ''));
	}, [shown, mixed]);
	return (
		<div className="editor-color-field">
			<input
				ref={pickerRef}
				type="color"
				value={colorToHex(shown) || normalizeColor(value) || '#ffffff'}
				onChange={(event) => { setDraft(event.target.value); onChange(event.target.value); }}
				className="editor-color-swatch"
				aria-label={`Pemilih warna ${label}`}
			/>
			<div className="editor-color-copy">
				<input
					type="text"
					value={mixed ? '' : draft}
					placeholder={mixed ? 'Campuran' : '#rrggbb atau token'}
					onChange={(event) => { setDraft(event.target.value); onChange(event.target.value); }}
					onBlur={() => setDraft(mixed ? '' : (shown ?? ''))}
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

export function PaletteRow({ onPick, label = 'Palet warna' }) {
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

export function RecentColors({ recent, onPick }) {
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
