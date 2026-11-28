'use client';

import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';

/**
 * F7 empty/loading/error states. This small component owns its document
 * subscription so a 300-node diagram does not re-render the whole editor page.
 * The wrapper is marked UI-only, keeping it out of exports and print output.
 */
export default function CanvasStatusOverlay({ loading = false, error = null, onRetry }) {
	const document = useStore(documentStore);

	if (loading) {
		return (
			<div className="editor-canvas-status" role="status" aria-live="polite" data-gradiol-ui="true">
				Memuat diagram…
			</div>
		);
	}

	if (error) {
		return (
			<div className="editor-canvas-status is-error" role="alert" data-gradiol-ui="true" data-testid="editor-canvas-error">
				<span>{error}</span>
				{onRetry ? <button type="button" className="editor-canvas-status-retry" data-testid="editor-canvas-retry" onClick={onRetry}>Coba lagi</button> : null}
			</div>
		);
	}

	if (document.nodes.length === 0 && document.edges.length === 0) {
		return (
			<div className="editor-canvas-status is-empty" role="status" data-gradiol-ui="true">
				Diagram masih kosong. Sisip bentuk dari panel Bentuk atau ketik DSL untuk mulai menggambar.
			</div>
		);
	}

	return null;
}
