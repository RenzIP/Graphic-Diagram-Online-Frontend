'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { serializeToText } from '../../lib/dsl/serializer.js';
import { mergeDSL, computeSyncStatus } from '../../lib/dsl/merger.js';

const SYNC_DEBOUNCE_MS = 400;
const AUTO_APPLY_DEBOUNCE_MS = 800;

export default function DslEditor({ diagramType = 'flowchart', title = 'Untitled', visible = false, onToggle }) {
	const document = useStore(documentStore);
	const [dslText, setDslText] = useState('');
	const [syncStatus, setSyncStatus] = useState('synced');
	const [parseError, setParseError] = useState(null);
	const [autoApply, setAutoApply] = useState(false);
	const [panelHeight, setPanelHeight] = useState(250);

	const isTextEditing = useRef(false);
	const syncTimer = useRef(null);
	const autoApplyTimer = useRef(null);
	const lastSerializedRef = useRef('');
	const gutterRef = useRef(null);

	useEffect(() => {
		if (isTextEditing.current) return;

		if (syncTimer.current) clearTimeout(syncTimer.current);
		syncTimer.current = setTimeout(() => {
			const serialized = serializeToText(document, diagramType, title);
			lastSerializedRef.current = serialized;
			setDslText(serialized);
			setSyncStatus('synced');
			setParseError(null);
		}, SYNC_DEBOUNCE_MS);

		return () => {
			if (syncTimer.current) clearTimeout(syncTimer.current);
		};
	}, [document, diagramType, title]);

	const handleTextChange = useCallback((e) => {
		const newText = e.target.value;
		isTextEditing.current = true;
		setDslText(newText);
		const status = computeSyncStatus(newText, lastSerializedRef.current);
		setSyncStatus(status);
		setParseError(null);

		if (autoApply) {
			if (autoApplyTimer.current) clearTimeout(autoApplyTimer.current);
			autoApplyTimer.current = setTimeout(() => {
				applyDSLInternal(newText);
			}, AUTO_APPLY_DEBOUNCE_MS);
		}

		setTimeout(() => {
			isTextEditing.current = false;
		}, SYNC_DEBOUNCE_MS + 100);
	}, [autoApply]); // eslint-disable-line react-hooks/exhaustive-deps

	function applyDSLInternal(text) {
		try {
			const currentState = documentStore.get();
			const merged = mergeDSL(text, currentState);
			// replaceDocument (not set) so the DSL result syncs to collaborators:
			// set() is a raw store write with no broadcast; replaceDocument swaps
			// state, pushes history, and broadcasts replace_document.
			documentStore.replaceDocument(merged);
			setSyncStatus('synced');
			setParseError(null);
			const reSerialized = serializeToText(merged, diagramType, title);
			lastSerializedRef.current = reSerialized;
		} catch (e) {
			setSyncStatus('error');
			setParseError(e.message);
			window.__gradiol_toast?.(`DSL parse error: ${e.message}`, 'error');
		}
	}

	function handleApply() {
		isTextEditing.current = false;
		applyDSLInternal(dslText);
	}

	useEffect(() => {
		return () => {
			if (autoApplyTimer.current) clearTimeout(autoApplyTimer.current);
		};
	}, []);

	function handleResizeStart(e) {
		e.preventDefault();
		const startY = e.clientY;
		const startHeight = panelHeight;
		function onMove(ev) {
			setPanelHeight(Math.max(120, Math.min(500, startHeight - (ev.clientY - startY))));
		}
		function onUp() {
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
		}
		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp);
	}

	if (!visible) return null;

	const statusConfig = {
		synced: { state: 'synced', label: 'Sinkron' },
		modified: { state: 'modified', label: 'Diubah' },
		error: { state: 'error', label: 'Error' }
	};
	const status = statusConfig[syncStatus] || statusConfig.synced;
	const lineCount = dslText.split('\n').length;

	return (
		<div className="editor-dsl-panel flex flex-col border-t" style={{ height: panelHeight }}>
			<div className="editor-dsl-resize cursor-ns-resize" onMouseDown={handleResizeStart}>
				<div className="editor-dsl-grip"></div>
			</div>

			<div className="editor-dsl-header">
				<div className="editor-dsl-heading">
					<span className="editor-dsl-title">DSL EDITOR</span>
					<div className="editor-sync-chip">
						<span className={`editor-sync-dot is-${status.state}`}></span>
						<span className="editor-sync-label">{status.label}</span>
					</div>
				</div>
				<div className="editor-dsl-actions">
					<button className={`editor-dsl-action ${autoApply ? 'is-active' : ''}`} onClick={() => setAutoApply((v) => !v)} title="Auto-apply DSL changes as you type">
						Auto apply
					</button>
					<button className="editor-dsl-action is-accent" onClick={handleApply} disabled={syncStatus === 'synced'}>
						Apply
					</button>
					<button className="editor-dsl-action" onClick={onToggle}>
						Close
						<svg className="editor-dsl-action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
							<path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
						</svg>
					</button>
				</div>
			</div>

			{parseError ? (
				<div className="editor-dsl-error">
					Gagal mengurai: {parseError}
				</div>
			) : null}

			<div className="editor-dsl-code-wrap">
				<div className="editor-dsl-gutter" ref={gutterRef} aria-hidden="true">
					{Array.from({ length: lineCount }, (_, index) => (
						<span key={index}>{index + 1}</span>
					))}
				</div>
				<textarea
					value={dslText}
					onChange={handleTextChange}
					onScroll={(e) => {
						if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
					}}
					className="editor-dsl-code"
					placeholder={`@${diagramType} "${title}"\n\nstart "Begin"\nprocess "Step 1"\nend "Finish"\n\n"Begin" -> "Step 1"\n"Step 1" -> "Finish"`}
					spellCheck="false"
				/>
			</div>
		</div>
	);
}
