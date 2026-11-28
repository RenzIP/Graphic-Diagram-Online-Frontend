'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { serializeToText } from '../../lib/dsl/serializer.js';
import { parseDSL } from '../../lib/dsl/parser.js';
import { mergeDSL, computeSyncStatus } from '../../lib/dsl/merger.js';
import { diagnoseDSL } from '../../lib/dsl/diagnostics.js';
import { isValidDiagramType } from '../../lib/utils/constants.js';
import { DEFAULT_UI_PREFERENCES, getUIPreference, normalizeDslHeight, writeUIPreferences } from '../../lib/editor/uiPreferences.js';

const SYNC_DEBOUNCE_MS = 400;
const AUTO_APPLY_DEBOUNCE_MS = 800;

export default function DslEditor({ diagramType = 'flowchart', title = 'Untitled', visible = false, onToggle, onDiagramTypeChange, onTitleChange }) {
	const document = useStore(documentStore);
	const [dslText, setDslText] = useState('');
	const [syncStatus, setSyncStatus] = useState('synced');
	const [parseError, setParseError] = useState(null);
	const [autoApply, setAutoApply] = useState(false);
	const [panelHeight, setPanelHeight] = useState(DEFAULT_UI_PREFERENCES.dslHeight);

	const heightRef = useRef(panelHeight);
	const isTextEditing = useRef(false);
	const syncTimer = useRef(null);
	const autoApplyTimer = useRef(null);
	const lastSerializedRef = useRef('');
	const gutterRef = useRef(null);

	useEffect(() => {
		if (isTextEditing.current) return;

		if (syncTimer.current) clearTimeout(syncTimer.current);
		syncTimer.current = setTimeout(() => {
			// The user may start typing before this debounce fires. Their text
			// wins; never overwrite it with a stale document snapshot.
			if (isTextEditing.current) return;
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
		const blocking = diagnoseDSL(newText).some((issue) => issue.severity === 'error');
		setSyncStatus(blocking ? 'error' : status);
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

	// Dock height is editor chrome: remembered locally, never in the document.
	useEffect(() => {
		const stored = normalizeDslHeight(getUIPreference('dslHeight'));
		heightRef.current = stored;
		setPanelHeight(stored);
	}, []);

	function applyDSLInternal(text) {
		try {
			const header = text.split(/\r?\n/).map((line) => line.trim()).find((line) => /^@\w+\s+"?[^"]+"?$/.test(line));
			const hasHeader = Boolean(header);
			const parsed = hasHeader ? parseDSL(text) : null;
			if (parsed && !isValidDiagramType(parsed.diagramType)) {
				throw new Error(`Jenis diagram "${parsed.diagramType}" tidak dikenal`);
			}
			// P9: reject text that the parser would silently swallow, and name
			// the offending physical line. The parser itself is unchanged.
			const blocking = diagnoseDSL(text).find((issue) => issue.severity === 'error');
			if (blocking) throw new Error(`Baris ${blocking.line}: ${blocking.message}`);
			const currentState = documentStore.get();
			const merged = mergeDSL(text, currentState);
			// replaceDocument (not set) so the DSL result syncs to collaborators:
			// set() is a raw store write with no broadcast; replaceDocument swaps
			// state, pushes history, and broadcasts replace_document.
			// Keep the canvas store shape exactly { nodes, edges }; metadata
			// travels through the editor state instead of the DSL document body.
			// B6: pages are opaque to the DSL, so carry them over unchanged;
			// nodes introduced by the DSL land on the currently active page.
			documentStore.replaceDocument({
				nodes: merged.nodes,
				edges: merged.edges,
				...(currentState.pages ? { pages: currentState.pages } : {})
			});
			// Legacy DSL without a header keeps the current metadata; it must
			// not silently reset an old diagram to flowchart/Untitled.
			const nextType = hasHeader ? merged.diagramType : diagramType;
			const nextTitle = hasHeader ? (merged.title || title) : title;
			if (nextType !== diagramType) onDiagramTypeChange?.(nextType);
			if (nextTitle !== title) onTitleChange?.(nextTitle);
			setSyncStatus('synced');
			setParseError(null);
			const reSerialized = serializeToText(merged, nextType, nextTitle);
			lastSerializedRef.current = reSerialized;
			// Show the canonical text that was actually applied. Otherwise the
			// chip claimed "Sinkron" while the textarea still held a different
			// string (<->, comments, whitespace) than the sync baseline.
			isTextEditing.current = false;
			setDslText(reSerialized);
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

	function handleResizeKey(e) {
		const delta = e.key === 'ArrowUp' ? 20 : e.key === 'ArrowDown' ? -20 : 0;
		if (!delta) return;
		e.preventDefault();
		const next = normalizeDslHeight(heightRef.current + delta);
		heightRef.current = next;
		setPanelHeight(next);
		writeUIPreferences({ dslHeight: next });
	}

	function handleResizeStart(e) {
		e.preventDefault();
		const startY = e.clientY;
		const startHeight = heightRef.current;
		function onMove(ev) {
			const next = normalizeDslHeight(startHeight - (ev.clientY - startY));
			heightRef.current = next;
			setPanelHeight(next);
		}
		function onUp() {
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
			writeUIPreferences({ dslHeight: heightRef.current });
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
	const issues = diagnoseDSL(dslText);
	const issuesByLine = new Map();
	for (const issue of issues) {
		if (!issuesByLine.has(issue.line)) issuesByLine.set(issue.line, []);
		issuesByLine.get(issue.line).push(issue);
	}
	const blockingIssues = issues.filter((issue) => issue.severity === 'error');
	const visibleIssue = blockingIssues[0] || issues[0];

	return (
		<div className="editor-dsl-panel flex flex-col border-t" style={{ height: panelHeight }}>
			<div
				className="editor-dsl-resize cursor-ns-resize"
				data-testid="editor-dsl-resize"
				role="separator"
				aria-orientation="horizontal"
				aria-label="Ubah tinggi panel DSL"
				tabIndex={0}
				onKeyDown={handleResizeKey}
				onMouseDown={handleResizeStart}
			>
				<div className="editor-dsl-grip"></div>
			</div>

			<div className="editor-dsl-header">
				<div className="editor-dsl-heading">
					<span className="editor-dsl-title">Editor DSL</span>
					<div className="editor-sync-chip">
						<span className={`editor-sync-dot is-${status.state}`}></span>
						<span className="editor-sync-label">{status.label}</span>
					</div>
				</div>
				<div className="editor-dsl-actions">
					<button
						type="button"
						className={`editor-dsl-action ${autoApply ? 'is-active' : ''}`}
						onClick={() => setAutoApply((v) => !v)}
						aria-pressed={autoApply}
						title="Terapkan otomatis saat mengetik"
					>
						Auto apply
					</button>
					<button type="button" className="editor-dsl-action is-accent" onClick={handleApply} disabled={syncStatus === 'synced'} title="Terapkan DSL ke kanvas">
						Apply
					</button>
					<button type="button" className="editor-dsl-action" onClick={onToggle} title="Tutup (Ctrl+Shift+D)">
						Tutup
						<svg className="editor-dsl-action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
							<path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
						</svg>
					</button>
				</div>
			</div>

			{parseError || visibleIssue ? (
				<div
					id="editor-dsl-diagnostics"
					className="editor-dsl-error"
					data-testid="editor-dsl-diagnostics"
					role={parseError || visibleIssue?.severity === 'error' ? 'alert' : 'status'}
				>
					{parseError
						? `Gagal mengurai: ${parseError}`
						: `${visibleIssue.severity === 'error' ? 'Error' : 'Perhatian'} baris ${visibleIssue.line}: ${visibleIssue.message}${issues.length > 1 ? ` (+${issues.length - 1} lain)` : ''}`}
				</div>
			) : null}

			<div className="editor-dsl-code-wrap">
				<div className="editor-dsl-gutter" ref={gutterRef} aria-hidden="true">
					{Array.from({ length: lineCount }, (_, index) => {
						const line = index + 1;
						const lineIssues = issuesByLine.get(line) ?? [];
						const severity = lineIssues.some((issue) => issue.severity === 'error') ? 'error' : (lineIssues.length ? 'warning' : '');
						return (
							<span
								key={line}
								className={severity ? `is-${severity}` : undefined}
								data-testid={severity ? `editor-dsl-line-${severity}-${line}` : undefined}
								title={lineIssues.map((issue) => issue.message).join('\n') || undefined}
							>
								{line}
							</span>
						);
					})}
				</div>
				<textarea
					value={dslText}
					onChange={handleTextChange}
					onScroll={(e) => {
						if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
					}}
					className="editor-dsl-code"
					data-testid="editor-dsl-code"
					aria-invalid={blockingIssues.length > 0 || Boolean(parseError)}
					aria-describedby={parseError || visibleIssue ? 'editor-dsl-diagnostics' : undefined}
					placeholder={`@${diagramType} "${title}"\n\nstart "Begin"\nprocess "Step 1"\nend "Finish"\n\n"Begin" -> "Step 1"\n"Step 1" -> "Finish"`}
					spellCheck="false"
				/>
			</div>
		</div>
	);
}
