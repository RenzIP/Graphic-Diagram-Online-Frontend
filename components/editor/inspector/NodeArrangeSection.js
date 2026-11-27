'use client';

import { getCustomHandles } from '../../../lib/utils/geometry.js';
import { MIXED, normalizeRotation, sharedValue } from '../../../lib/utils/nodeStyle.js';
import { MiniLabel, SharedNumber, SharedText, SharedToggle } from './sharedControls.js';

export default function NodeArrangeSection({ nodes, sharedTop, sharedVisual, applyNodePatch, handleAlign, handleDistribute, handleStepOrder, handleMoveOrder, handleFlip, handleHide, handleLock }) {
	const sharedX = sharedValue(nodes.map((node) => Math.round(node.position.x)));
	const sharedY = sharedValue(nodes.map((node) => Math.round(node.position.y)));
	const rotation = sharedVisual('rotation') ?? 0;
	const singleNode = nodes.length === 1 ? nodes[0] : null;
	const customHandles = singleNode ? getCustomHandles(singleNode) : [];

	function updateCustomHandles(next) {
		if (!singleNode) return;
		applyNodePatch({ data: { customHandles: next } });
	}

	function addCustomHandle() {
		// Deterministic per-node ids keep the component pure and avoid duplicate
		// handles when an inspector re-renders between two clicks.
		const used = new Set(customHandles.map((point) => point.id));
		let index = 1;
		while (used.has(`p${index}`)) index += 1;
		const id = `p${index}`;
		updateCustomHandles([...customHandles, { id, label: `Titik ${customHandles.length + 1}`, x: 0.5, y: 0.5 }]);
	}

	function patchCustomHandle(id, patch) {
		updateCustomHandles(customHandles.map((point) => (point.id === id ? { ...point, ...patch } : point)));
	}

	return (
		<div className="editor-property-stack">
			<div className="editor-field-grid">
				<SharedNumber label="Posisi X" value={sharedX} mixed={sharedX === MIXED} onChange={(value) => applyNodePatch({ top: { position: { x: value } } })} ariaLabel="Posisi X" />
				<SharedNumber label="Posisi Y" value={sharedY} mixed={sharedY === MIXED} onChange={(value) => applyNodePatch({ top: { position: { y: value } } })} ariaLabel="Posisi Y" />
				<SharedNumber label="Lebar" value={sharedTop('width') ?? 120} mixed={sharedTop('width') === MIXED} min={50} onChange={(value) => applyNodePatch({ top: { width: value } })} />
				<SharedNumber label="Tinggi" value={sharedTop('height') ?? 60} mixed={sharedTop('height') === MIXED} min={30} onChange={(value) => applyNodePatch({ top: { height: value } })} />
			</div>
			<div className="editor-property-group">
				<MiniLabel>Transformasi</MiniLabel>
				<SharedNumber label="Rotasi" value={rotation} mixed={rotation === MIXED} min={-180} max={180} step={15} onChange={(value) => applyNodePatch({ visual: { rotation: normalizeRotation(value) ?? 0 } })} ariaLabel="Rotasi derajat" />
				<div className="editor-action-grid mt-2">
					<button type="button" className="editor-secondary-action" onClick={() => handleFlip('flipH')} aria-label="Flip horizontal" aria-pressed={sharedVisual('flipH') === true}>Flip horizontal</button>
					<button type="button" className="editor-secondary-action" onClick={() => handleFlip('flipV')} aria-label="Flip vertikal" aria-pressed={sharedVisual('flipV') === true}>Flip vertikal</button>
				</div>
			</div>
			<div className="editor-property-group">
				<MiniLabel>Titik koneksi tambahan</MiniLabel>
				<button
					type="button"
					className="editor-secondary-action mt-2"
					disabled={!singleNode}
					title={singleNode ? 'Tambah titik koneksi pada node ini' : 'Pilih tepat satu node untuk menambah titik koneksi'}
					onClick={addCustomHandle}
					aria-label="Tambah titik koneksi"
				>
					Tambah titik
				</button>
				{customHandles.map((point, index) => (
					<div key={point.id} className="editor-field-grid mt-2">
						<SharedText label={`Nama titik ${index + 1}`} value={point.label} onChange={(value) => patchCustomHandle(point.id, { label: value })} ariaLabel={`Nama titik ${index + 1}`} />
						<SharedNumber label={`X titik ${index + 1} (%)`} value={Math.round(point.x * 100)} min={0} max={100} step={5} onChange={(value) => patchCustomHandle(point.id, { x: value / 100 })} ariaLabel={`X titik ${index + 1}`} />
						<SharedNumber label={`Y titik ${index + 1} (%)`} value={Math.round(point.y * 100)} min={0} max={100} step={5} onChange={(value) => patchCustomHandle(point.id, { y: value / 100 })} ariaLabel={`Y titik ${index + 1}`} />
						<button type="button" className="editor-secondary-action" onClick={() => updateCustomHandles(customHandles.filter((item) => item.id !== point.id))} aria-label={`Hapus titik koneksi ${index + 1}`}>Hapus titik</button>
					</div>
				))}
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
			<div className="editor-property-group">
				<MiniLabel>Urutan z</MiniLabel>
				<div className="editor-action-grid mt-2">
					<button type="button" className="editor-secondary-action" onClick={() => handleStepOrder('up')} aria-label="Naik satu level">Naik satu level</button>
					<button type="button" className="editor-secondary-action" onClick={() => handleStepOrder('down')} aria-label="Turun satu level">Turun satu level</button>
				</div>
				<div className="editor-action-grid mt-2">
					<button className="editor-secondary-action" onClick={() => handleMoveOrder('front')}>Bawa ke depan</button>
					<button className="editor-secondary-action" onClick={() => handleMoveOrder('back')}>Kirim ke belakang</button>
				</div>
			</div>
			<SharedToggle label="Kunci posisi" checked={sharedTop('locked') === true} mixed={sharedTop('locked') === MIXED} onChange={handleLock} />
			<SharedToggle label="Sembunyikan" checked={sharedVisual('hidden') === true} mixed={sharedVisual('hidden') === MIXED} onChange={handleHide} />
		</div>
	);
}
