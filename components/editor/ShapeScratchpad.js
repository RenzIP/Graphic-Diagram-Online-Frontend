'use client';

import { buildShapeDragPayload } from '../../lib/editor/shapeLibrary.js';
import { getDefaultNodeSize } from '../../lib/utils/nodes.js';

export default function ShapeScratchpad({ items = [], onAdd, onRemove, onCapture, renderIcon }) {
	return (
		<div className="editor-category" data-testid="editor-category-scratchpad">
			<div className="editor-scratchpad-head">
				<span>Papan coret</span>
				<button type="button" className="editor-scratchpad-capture" onClick={onCapture} disabled={!onCapture} title="Simpan salinan node terpilih ke Papan coret">
					Tambah seleksi
				</button>
			</div>
			{items.length ? (
				<div className="editor-shape-grid">
					{items.map((item, index) => {
						const size = getDefaultNodeSize(item.type);
						const dragSize = { width: Number.isFinite(item.width) ? item.width : size.width, height: Number.isFinite(item.height) ? item.height : size.height };
						const payload = buildShapeDragPayload(item, dragSize);
						return (
							<div className="editor-scratchpad-item" key={`${item.type}-${index}`}>
								<button
									type="button"
									className="editor-shape-button"
									data-testid={`editor-shape-scratchpad-${item.type}-${index}`}
									onClick={() => onAdd?.(item)}
									draggable
									onDragStart={(event) => event.dataTransfer?.setData('application/gradiol-node', payload)}
									title={`${item.label} — ${dragSize.width} × ${dragSize.height} px`}
								>
									<span className="editor-shape-icon">{renderIcon?.(item.type)}</span>
									<span className="editor-shape-label">{item.label}</span>
								</button>
								<button type="button" className="editor-scratchpad-remove" onClick={() => onRemove?.(index)} aria-label={`Hapus ${item.label} dari Papan coret`} title="Hapus">
									×
								</button>
							</div>
						);
					})}
				</div>
			) : (
				<p className="editor-scratchpad-empty">Pilih node di kanvas, lalu simpan salinannya di sini.</p>
			)}
		</div>
	);
}
