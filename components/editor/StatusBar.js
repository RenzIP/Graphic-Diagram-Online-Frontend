'use client';

import { useEffect, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { collaborationStore } from '../../lib/stores/collaboration.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { formatCursor } from '../../lib/utils/affordance.js';

const CONNECTION_LABEL = {
	idle: 'Lokal',
	connecting: 'Menghubungkan',
	connected: 'Live',
	reconnecting: 'Menghubungkan lagi',
	error: 'Luring'
};

export default function StatusBar() {
	const canvas = useStore(canvasStore);
	const selection = useStore(selectionStore);
	const collab = useStore(collaborationStore);
	const [cursor, setCursor] = useState({ x: 0, y: 0 });

	useEffect(() => {
		function onCursor(event) {
			const point = event.detail;
			setCursor({ x: Number(point?.x) || 0, y: Number(point?.y) || 0 });
		}
		window.addEventListener('gradiol:cursor', onCursor);
		return () => window.removeEventListener('gradiol:cursor', onCursor);
	}, []);

	const selectedCount = selection.nodes.length + selection.edges.length;
	const status = CONNECTION_LABEL[collab.status] ?? 'Lokal';

	return (
		<div className="editor-status-bar" role="status" aria-label="Status editor" data-gradiol-ui="true" data-testid="editor-status-bar">
			<span className="editor-status-item tabular-nums" title="Jumlah objek terpilih" data-testid="editor-status-selection">
				{selectedCount} dipilih
			</span>
			<span className="editor-status-item tabular-nums" title="Tingkat zoom kanvas" data-testid="editor-status-zoom">
				{Math.round(canvas.k * 100)}%
			</span>
			<span className="editor-status-item editor-status-coords tabular-nums" title="Koordinat kursor dalam kanvas" data-testid="editor-status-coords">
				{formatCursor(cursor)}
			</span>
			<span className="editor-status-item" title="Status koneksi kolaborasi" data-testid="editor-status-connection">
				<span className={`editor-status-dot is-${collab.status}`}></span>
				{status}
			</span>
		</div>
	);
}
