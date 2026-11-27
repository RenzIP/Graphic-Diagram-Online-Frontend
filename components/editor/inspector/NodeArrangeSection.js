'use client';

import { documentStore } from '../../../lib/stores/document.js';
import { MIXED, sharedValue } from '../../../lib/utils/nodeStyle.js';
import { MiniLabel, SharedNumber, SharedToggle } from './sharedControls.js';

export default function NodeArrangeSection({ nodes, selectedNodeId, sharedTop, applyNodePatch, handleAlign, handleDistribute }) {
	const sharedX = sharedValue(nodes.map((node) => Math.round(node.position.x)));
	const sharedY = sharedValue(nodes.map((node) => Math.round(node.position.y)));
	return (
		<div className="editor-property-stack">
			<div className="editor-field-grid">
				<SharedNumber label="Posisi X" value={sharedX} mixed={sharedX === MIXED} onChange={(value) => applyNodePatch({ top: { position: { x: value } } })} ariaLabel="Posisi X" />
				<SharedNumber label="Posisi Y" value={sharedY} mixed={sharedY === MIXED} onChange={(value) => applyNodePatch({ top: { position: { y: value } } })} ariaLabel="Posisi Y" />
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
			<div className="editor-action-grid">
				<button className="editor-secondary-action" onClick={() => documentStore.moveNodeOrder(selectedNodeId, 'front')}>Bawa ke depan</button>
				<button className="editor-secondary-action" onClick={() => documentStore.moveNodeOrder(selectedNodeId, 'back')}>Kirim ke belakang</button>
			</div>
			<SharedToggle label="Kunci posisi" checked={sharedTop('locked') === true} mixed={sharedTop('locked') === MIXED} onChange={(value) => applyNodePatch({ top: { locked: value } })} />
		</div>
	);
}
