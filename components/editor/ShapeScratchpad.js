'use client';

import { getDefaultNodeSize } from '../../lib/utils/nodes.js';

export default function ShapeScratchpad({ items = [], onAdd, onRemove, onCapture, renderIcon }) {
	return (
		<div className="editor-category">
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
						const dragItem = { ...item, width: item.width ?? size.width, height: item.height ?? size.height };
						return (
							<div className="editor-scratchpad-item" key={`${item.type}-${index}`}>
								<button
									type="button"
									className="editor-shape-button"
									onClick={() => onAdd?.(item)}
									draggable
									onDragStart={(event) => event.dataTransfer?.setData('application/gradiol-node', JSON.stringify(dragItem))}
									title={`${item.label} — ${size.width} × ${size.height} px`}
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
