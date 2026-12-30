'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Canvas from '../../../../components/canvas/Canvas.js';
import PageTransition from '../../../../components/layout/PageTransition.js';
import CanvasStatusOverlay from '../../../../components/editor/CanvasStatusOverlay.js';
import CommentsPanel from '../../../../components/editor/CommentsPanel.js';
import Minimap from '../../../../components/canvas/Minimap.js';
import EdgeHandleRenderer from '../../../../components/edges/EdgeHandleRenderer.js';
import EdgeRenderer from '../../../../components/edges/EdgeRenderer.js';
import DslEditor from '../../../../components/editor/DslEditor.js';
import FloatingToolbar from '../../../../components/editor/FloatingToolbar.js';
import LayersPanel from '../../../../components/editor/LayersPanel.js';
import PageTabs from '../../../../components/editor/PageTabs.js';
import PropertyPanel from '../../../../components/editor/PropertyPanel.js';
import EditorSidebar from '../../../../components/editor/Sidebar.js';
import StatusBar from '../../../../components/editor/StatusBar.js';
import Toolbar from '../../../../components/editor/Toolbar.js';
import NodeRenderer from '../../../../components/nodes/NodeRenderer.js';
import VersionHistory from '../../../../components/editor/VersionHistory.js';
import { DIAGRAM_TEMPLATES, getDocumentTemplate } from '../../../../lib/utils/templates.js';
import { canvasStore } from '../../../../lib/stores/canvas.js';
import { commentsStore } from '../../../../lib/stores/comments.js';
import { authStore } from '../../../../lib/stores/auth.js';
import { commentsApi } from '../../../../lib/api/comments.js';
import { documentStore } from '../../../../lib/stores/document.js';
import { pageStore } from '../../../../lib/stores/page.js';
import { getPreferences, preferencesStore } from '../../../../lib/stores/preferences.js';
import { autosaveDelayMs } from '../../../../lib/web/settingsEffects.js';
import { selectionStore } from '../../../../lib/stores/selection.js';
import { wsClient } from '../../../../lib/ws/client.js';
import {
	copySelection,
	cycleSelection,
	cutSelection,
	deleteSelection,
	duplicateSelection,
	nudgeSelection,
	pasteClipboard,
	redo,
	selectAllObjects,
	undo
} from '../../../../lib/editor/editorActions.js';
import { DEFAULT_UI_PREFERENCES, readUIPreferences, writeUIPreferences } from '../../../../lib/editor/uiPreferences.js';
import { arrowStep, FOCUSABLE_BUTTON_SELECTOR, nextArrowIndex } from '../../../../lib/editor/keyboardNav.js';
import { duplicateDocument } from '../../../../lib/editor/duplicateDocument.js';
import { backupConflictDraft, conflictDetails, isConflictError } from '../../../../lib/utils/concurrency.js';
import { isValidDiagramType } from '../../../../lib/utils/constants.js';

function isNarrow(maxWidth) {
	if (typeof window === 'undefined') return false;
	return window.matchMedia?.(`(max-width: ${maxWidth}px)`)?.matches ?? window.innerWidth <= maxWidth;
}

function EditorPageContent() {
	const params = useParams();
	const searchParams = useSearchParams();
	const id = params.id;
	const [diagramTitle, setDiagramTitle] = useState('Untitled Diagram');
	const [diagramType, setDiagramType] = useState('flowchart');
	const [uiPrefs, setUiPrefs] = useState({ ...DEFAULT_UI_PREFERENCES });
	const [svgRef, setSvgRef] = useState(null);
	const [isDirty, setIsDirty] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [conflict, setConflict] = useState(null);
	const [lastSavedAt, setLastSavedAt] = useState(null);
	const [isApiDocument, setIsApiDocument] = useState(false);
	const [showVersionHistory, setShowVersionHistory] = useState(false);
	const [showComments, setShowComments] = useState(false);
	const [mobileDrawer, setMobileDrawer] = useState(null);
	const [presentation, setPresentation] = useState(false);
	// The preference store reads localStorage at import time. Keeping the first
	// client render deterministic matches SSR; the real value is applied after
	// mount so a persisted hidden status bar cannot cause a hydration warning.
	const [statusBarVisible, setStatusBarVisible] = useState(true);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState(null);
	const [loadRetryable, setLoadRetryable] = useState(false);
	const [retryKey, setRetryKey] = useState(0);
	const initializedRef = useRef(false);
	const autosaveTimer = useRef(null);
	const savingRef = useRef(false);
	const conflictRef = useRef(null);

	const saveContext = useRef({ diagramTitle, diagramType, isApiDocument, isSaving });
	useEffect(() => {
		saveContext.current = { diagramTitle, diagramType, isApiDocument, isSaving };
	}, [diagramTitle, diagramType, isApiDocument, isSaving]);

	// UI chrome preferences are browser-local only and never enter the document.
	useEffect(() => {
		setUiPrefs(readUIPreferences());
	}, []);

	useEffect(() => preferencesStore.subscribe((next) => {
		setStatusBarVisible(next.statusBarVisible !== false);
	}), []);

	const toggleUI = useCallback((key) => {
		setUiPrefs((current) => {
			const next = { ...current, [key]: !current[key] };
			writeUIPreferences({ [key]: next[key] });
			return next;
		});
	}, []);

	// On small screens the side panels become temporary drawers; the saved
	// preference is untouched so the desktop layout stays exactly as chosen.
	const toggleSidebar = useCallback(() => {
		if (isNarrow(767)) {
			setMobileDrawer((current) => (current === 'shape' ? null : 'shape'));
			return;
		}
		toggleUI('shapePanel');
	}, [toggleUI]);

	const toggleFormat = useCallback(() => {
		if (isNarrow(1023)) {
			setMobileDrawer((current) => (current === 'format' ? null : 'format'));
			return;
		}
		toggleUI('formatPanel');
	}, [toggleUI]);

	const handlePanelArrowKeys = useCallback((event) => {
		if (event.target?.closest?.('input, select, textarea, [contenteditable="true"]')) return;
		const button = event.target?.closest?.('button, [role="button"]');
		if (!button || !event.currentTarget?.contains?.(button)) return;
		const step = arrowStep(event.key);
		if (step === 0) return;
		const buttons = Array.from(event.currentTarget.querySelectorAll(FOCUSABLE_BUTTON_SELECTOR));
		const index = buttons.indexOf(button);
		if (index < 0) return;
		event.preventDefault();
		buttons[nextArrowIndex(buttons.length, index, step)]?.focus();
	}, []);

	useEffect(() => {
		function closeDrawersOnWideScreen() {
			if (!isNarrow(1023)) setMobileDrawer(null);
		}
		window.addEventListener('resize', closeDrawersOnWideScreen);
		return () => window.removeEventListener('resize', closeDrawersOnWideScreen);
	}, []);

	// P10: a narrow-screen drawer behaves like a dialog: it receives focus on
	// open, is named for assistive technology, and returns focus on close.
	useEffect(() => {
		if (!mobileDrawer) return undefined;
		const panel = document.querySelector(mobileDrawer === 'shape' ? '.editor-shape-sidebar' : '.editor-property-panel');
		if (!panel) return undefined;
		const previous = document.activeElement;
		panel.setAttribute('tabindex', '-1');
		panel.setAttribute('role', 'dialog');
		panel.setAttribute('aria-modal', 'true');
		panel.setAttribute('aria-label', mobileDrawer === 'shape' ? 'Panel Bentuk' : 'Panel Format');
		panel.focus();
		return () => {
			panel.removeAttribute('tabindex');
			panel.removeAttribute('role');
			panel.removeAttribute('aria-modal');
			panel.removeAttribute('aria-label');
			if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
		};
	}, [mobileDrawer]);

	const performSave = useCallback(async (docId, options = {}) => {
		const ctx = saveContext.current;
		if (savingRef.current && !options.resolveConflict) return { ok: false, skipped: true };
		if (!ctx.isApiDocument) {
			setIsDirty(false);
			return { ok: false, skipped: true };
		}
		savingRef.current = true;
		setIsSaving(true);
		try {
			const expectedVersion = options.expectedVersion ?? documentStore.getRevision();
			const response = await documentStore.save(docId, ctx.diagramTitle, expectedVersion, ctx.diagramType);
			// Only a successful conditional write clears the dialog. A stale
			// rejection must leave the local canvas and its edits untouched.
			conflictRef.current = null;
			setConflict(null);
			setIsDirty(false);
			setLastSavedAt(new Date().toLocaleTimeString());
			return { ok: true, version: response?.version };
		} catch (err) {
			console.error('[Editor] Autosave failed:', err);
			if (isConflictError(err)) {
				const details = conflictDetails(err);
				const info = {
					expected: details.expected ?? documentStore.getRevision(),
					current: details.current,
					message: details.message,
					source: options.source || 'save'
				};
				conflictRef.current = info;
				setConflict(info);
				if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
				return { ok: false, conflict: true, info };
			}
			return { ok: false, error: err };
		} finally {
			savingRef.current = false;
			setIsSaving(false);
		}
	}, []);

	const handleManualSave = useCallback(() => {
		performSave(id, { source: 'manual' }).then((result) => {
			if (result?.ok) window.__gradiol_toast?.('Dokumen tersimpan', 'success');
			else if (!result?.conflict && !result?.skipped) window.__gradiol_toast?.('Gagal menyimpan', 'error');
		});
	}, [id, performSave]);

	const scheduleAutosave = useCallback((docId) => {
		// Respect the user's Auto Save preference. Manual save (Ctrl+S) is unaffected.
		if (!getPreferences().autoSave) return;
		// While a conflict is open, another autosave would overwrite the very
		// choice the user has not made yet.
		if (conflictRef.current) return;
		if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
		autosaveTimer.current = setTimeout(() => performSave(docId, { source: 'autosave' }), autosaveDelayMs(getPreferences()));
	}, [performSave]);

	useEffect(() => {
		const type = searchParams.get('type') || 'flowchart';
		setDiagramType(type);
		if (!id) return undefined;
		initializedRef.current = false;
		conflictRef.current = null;
		setConflict(null);
		setLoading(true);
		setLoadError(null);
		setLoadRetryable(false);
		pageStore.reset();

		const initLocalDocument = () => {
			const localKey = `diagram-${id}`;
			const storedType = localStorage.getItem(`${localKey}-type`);
			if (isValidDiagramType(storedType)) setDiagramType(storedType);
			documentStore.setRevision(null);
			const storedTitle = localStorage.getItem(`${localKey}-title`);
			if (storedTitle) setDiagramTitle(storedTitle);
			const localData = localStorage.getItem(localKey);
			let restored = false;
			if (localData) {
				try {
					documentStore.set(JSON.parse(localData));
					restored = true;
				} catch (e) {
					console.error('Failed to parse local data', e);
					setLoadError('Diagram lokal tidak dapat dibaca. Template bawaan digunakan sebagai gantinya.');
				}
			}
			// A stored diagram used to return early here and never cleared the
			// loading flag, so the "Memuat diagram…" badge stayed forever.
			if (!restored && DIAGRAM_TEMPLATES[type]) documentStore.set(getDocumentTemplate(type));
			initializedRef.current = true;
			setIsDirty(false);
			setLoading(false);
		};

		if (id === 'demo' || id.startsWith('local-')) {
			initLocalDocument();
			return;
		}

		documentStore.load(id, { rethrow: true }).then((doc) => {
			if (doc) {
				setIsApiDocument(true);
				if (doc.title) setDiagramTitle(doc.title);
				if (doc.diagram_type) setDiagramType(doc.diagram_type);
				initializedRef.current = true;
				setIsDirty(false);
				setLoading(false);
				wsClient.connect(id);
				return;
			}
			initLocalDocument();
		}).catch((err) => {
			console.error('[Editor] Failed to load diagram:', err);
			setLoadError('Diagram tidak dapat dimuat. Periksa koneksi lalu coba lagi.');
			setLoadRetryable(true);
			initializedRef.current = true;
			setLoading(false);
		});
	}, [id, searchParams, retryKey]);

	useEffect(() => {
		if (!id) return undefined;
		return documentStore.subscribe((state, meta) => {
			if (!initializedRef.current) return;
			localStorage.setItem(`diagram-${id}`, JSON.stringify(state));
			// Socket edits and API resyncs are already saved by their sender;
			// marking them dirty here would make this tab echo an autosave.
			if (meta?.remote) return;
			setIsDirty(true);
			scheduleAutosave(id);
		});
	}, [id, scheduleAutosave]);

	// B5: edits kept across a reconnect were replayed to peers but may still
	// be unsaved locally. Re-arm autosave instead of losing them to a resync.
	useEffect(() => {
		if (!id) return undefined;
		const onReconnect = (event) => {
			if (event.detail?.preserveLocal && isDirty) scheduleAutosave(id);
		};
		window.addEventListener('gradiol:ws-reconnected', onReconnect);
		return () => window.removeEventListener('gradiol:ws-reconnected', onReconnect);
	}, [id, isDirty, scheduleAutosave]);

	// Discussion room: comments are persisted via REST and fanned out over the
	// document WebSocket. Register listeners even while the panel is closed so
	// the header badge count and @mention toasts stay live.
	useEffect(() => {
		if (!id) return undefined;
		const isPersistentDoc = id !== 'demo' && !id.startsWith('local-');
		commentsStore.reset(id);
		if (!isPersistentDoc) {
			commentsStore.setError(null);
			return undefined;
		}
		let active = true;
		commentsApi.list(id)
			.then((res) => {
				if (active && commentsStore.get().documentId === id) {
					commentsStore.setItems(res?.data || res || []);
				}
			})
			.catch(() => {});
		commentsApi.members(id)
			.then((res) => {
				if (active && commentsStore.get().documentId === id) {
					commentsStore.setMembers(res?.data || res || []);
				}
			})
			.catch(() => {});

		const onAdded = (msg) => {
			if (!msg?.comment || msg.comment.document_id !== id) return;
			if (commentsStore.get().documentId !== id) return;
			commentsStore.upsert(msg.comment);
			const myId = authStore.get()?.user?.id;
			if (myId && msg.comment.author_id !== myId && Array.isArray(msg.comment.mentions) && msg.comment.mentions.includes(myId)) {
				window.__gradiol_toast?.(`${msg.comment.author_name || 'Seseorang'} menyebut Anda di komentar`, 'info');
			}
		};
		const onUpdated = (msg) => {
			if (!msg?.comment || msg.comment.document_id !== id) return;
			if (commentsStore.get().documentId !== id) return;
			commentsStore.upsert(msg.comment);
		};
		const onDeleted = (msg) => {
			if (!msg?.comment_id) return;
			if (commentsStore.get().documentId !== id) return;
			commentsStore.remove(msg.comment_id);
		};
		wsClient.on('comment_added', onAdded);
		wsClient.on('comment_updated', onUpdated);
		wsClient.on('comment_deleted', onDeleted);
		return () => {
			active = false;
			wsClient.off('comment_added', onAdded);
			wsClient.off('comment_updated', onUpdated);
			wsClient.off('comment_deleted', onDeleted);
		};
	}, [id]);

	useEffect(() => () => {
		if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
		wsClient.disconnect();
	}, []);

	useEffect(() => {
		const toggle = () => setPresentation((current) => !current);
		window.addEventListener('gradiol:presentation-toggle', toggle);
		return () => window.removeEventListener('gradiol:presentation-toggle', toggle);
	}, []);

	useEffect(() => {
		function handleBeforeUnload(e) {
			if (isDirty) e.preventDefault();
		}
		function isEditableTarget(target) {
			return target instanceof HTMLElement
				&& (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
		}
		// Canvas-only shortcuts must not swallow Tab/arrows/Enter while focus is
		// inside a panel, toolbar or menu button (keyboard accessibility).
		function isCanvasFocusTarget(target) {
			if (!(target instanceof Element)) return true;
			if (target === document.body || target === document.documentElement) return true;
			return Boolean(target.closest('.editor-canvas-surface, [role="application"][aria-label="Diagram Canvas"]'));
		}
		function handleKeyDown(e) {
			const isCtrl = e.ctrlKey || e.metaKey;
			const key = e.key.toLowerCase();
			const editable = isEditableTarget(e.target);
			if (isCtrl && key === 'z') {
				e.preventDefault();
				if (e.shiftKey) redo();
				else undo();
			}
			if (isCtrl && key === 'y') {
				e.preventDefault();
				redo();
			}
			if (isCtrl && key === 's') {
				e.preventDefault();
				handleManualSave();
			}
			if (isCtrl && key === 'd') {
				e.preventDefault();
				if (e.shiftKey) toggleUI('dslPanel');
				else duplicateSelection();
			}
			if (isCtrl && key === 'k') {
				e.preventDefault();
				window.dispatchEvent(new CustomEvent('gradiol:command-palette'));
			}
			if (isCtrl && key === 'f') {
				e.preventDefault();
				window.dispatchEvent(new CustomEvent('gradiol:find'));
			}
			if (editable) {
				if (key === 'escape') {
					window.dispatchEvent(new CustomEvent('gradiol:cancel-interaction'));
					setPresentation(false);
				}
				return;
			}
			if (key === '?' && !e.altKey) {
				e.preventDefault();
				window.dispatchEvent(new CustomEvent('gradiol:shortcut-sheet'));
				return;
			}
			if (isCtrl && key === 'a') {
				e.preventDefault();
				selectAllObjects();
			}
			if (isCtrl && key === 'x') {
				e.preventDefault();
				cutSelection();
			}
			if (isCtrl && key === 'c') {
				e.preventDefault();
				copySelection();
			}
			if (isCtrl && key === 'v') {
				e.preventDefault();
				pasteClipboard();
			}
			if (isCtrl && key === '0') {
				e.preventDefault();
				canvasStore.setZoom(1);
			}
			if (key === 'delete' || key === 'backspace') {
				e.preventDefault();
				deleteSelection();
			}
			if (key === 'escape') {
				window.dispatchEvent(new CustomEvent('gradiol:cancel-interaction'));
				selectionStore.clear();
				setMobileDrawer(null);
				setPresentation(false);
			}
			const canvasFocus = isCanvasFocusTarget(e.target);
			if (canvasFocus && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
				e.preventDefault();
				const step = e.shiftKey ? 10 : 1;
				const dx = key === 'arrowright' ? step : key === 'arrowleft' ? -step : 0;
				const dy = key === 'arrowdown' ? step : key === 'arrowup' ? -step : 0;
				nudgeSelection(dx, dy);
			}
			if (canvasFocus && (key === 'f2' || key === 'enter')) {
				const selection = selectionStore.get();
				if (selection.nodes.length > 0 || selection.edges.length > 0) {
					e.preventDefault();
					window.dispatchEvent(new CustomEvent('gradiol:edit-text'));
				}
			}
			// P10: Tab from the page body must reach the menu/toolbar. Only a
			// canvas that actually owns focus cycles object selection.
			if (canvasFocus && key === 'tab' && e.target !== document.body && e.target !== document.documentElement) {
				const state = documentStore.get();
				if (state.nodes.length > 0 || state.edges.length > 0) {
					e.preventDefault();
					cycleSelection(e.shiftKey ? -1 : 1);
				}
			}
		}
		window.addEventListener('beforeunload', handleBeforeUnload);
		window.addEventListener('keydown', handleKeyDown);
		return () => {
			window.removeEventListener('beforeunload', handleBeforeUnload);
			window.removeEventListener('keydown', handleKeyDown);
		};
	}, [id, isDirty, handleManualSave, toggleUI]);

	function handleTitleChange(newTitle) {
		setDiagramTitle(newTitle);
		// Local/demo documents have no API PUT, so the header rename is kept
		// beside the canvas under the same key instead of being lost on refresh.
		if (!isApiDocument && id) localStorage.setItem(`diagram-${id}-title`, newTitle);
		setIsDirty(true);
		if (id) scheduleAutosave(id);
	}

	// B4: type is top-level metadata. API documents send it with the next PUT;
	// demo/local documents keep it beside their local canvas, never on a server.
	function handleDiagramTypeChange(nextType) {
		if (!isValidDiagramType(nextType) || nextType === diagramType) return;
		setDiagramType(nextType);
		if (!isApiDocument && id) localStorage.setItem(`diagram-${id}-type`, nextType);
		setIsDirty(true);
		if (id) scheduleAutosave(id);
	}

	const handleDuplicateDocument = useCallback(async () => {
		try {
			const nextId = await duplicateDocument({
				id,
				isApiDocument,
				title: diagramTitle,
				diagramType
			});
			window.location.href = `/editor/${nextId}`;
		} catch (error) {
			console.error('[Editor] Duplicate failed:', error);
			window.__gradiol_toast?.('Gagal menduplikasi dokumen', 'error');
		}
	}, [id, isApiDocument, diagramTitle, diagramType]);

	const handleConflictReload = useCallback(async () => {
		const info = conflictRef.current;
		if (!info) return;
		// Keep the rejected local canvas before replacing it with server state.
		backupConflictDraft(id, documentStore.get(), info);
		const doc = await documentStore.load(id);
		if (!doc) {
			window.__gradiol_toast?.('Gagal memuat dokumen terbaru; salinan lokal tetap tersimpan', 'error');
			return;
		}
		if (doc.title) setDiagramTitle(doc.title);
		if (doc.diagram_type) setDiagramType(doc.diagram_type);
		conflictRef.current = null;
		setConflict(null);
		setIsDirty(false);
		setLastSavedAt(null);
		window.__gradiol_toast?.('Dokumen terbaru dimuat; salinan lokal disimpan di browser', 'success');
	}, [id]);

	const handleConflictOverwrite = useCallback(async () => {
		const info = conflictRef.current;
		if (!info) return;
		// Re-check against the version that caused the conflict: still atomic,
		// still honest if a third writer won in the meantime.
		const expected = info.current ?? documentStore.getRevision();
		const result = await performSave(id, {
			expectedVersion: expected,
			source: 'conflict-overwrite',
			resolveConflict: true
		});
		if (result?.ok) window.__gradiol_toast?.('Perubahan Anda ditimpa ke server', 'success');
		else if (!result?.conflict) window.__gradiol_toast?.('Gagal menimpa perubahan', 'error');
	}, [id, performSave]);

	return (
		<div className={`editor-root relative flex h-screen w-screen flex-col overflow-hidden ${presentation ? 'is-presentation' : ''}`} data-mobile-drawer={mobileDrawer || undefined}>
			<Toolbar
				title={diagramTitle}
				diagramType={diagramType}
				onTitleChange={handleTitleChange}
				onDuplicateDocument={handleDuplicateDocument}
				onDiagramTypeChange={handleDiagramTypeChange}
				svgRef={svgRef}
				isDirty={isDirty}
				isSaving={isSaving}
				lastSavedAt={lastSavedAt}
				backHref="/dashboard"
				onSave={handleManualSave}
				onToggleVersionHistory={() => setShowVersionHistory((v) => !v)}
				onToggleComments={() => setShowComments((v) => !v)}
				commentsOpen={showComments}
				onToggleShapePanel={toggleSidebar}
				onToggleFormatPanel={toggleFormat}
				onToggleDslPanel={() => toggleUI('dslPanel')}
				onToggleMinimap={() => toggleUI('minimap')}
				onToggleLayers={() => toggleUI('layersPanelOpen')}
				onToggleToolbar={() => toggleUI('toolbarCollapsed')}
				shapePanelOpen={uiPrefs.shapePanel || mobileDrawer === 'shape'}
				formatPanelOpen={uiPrefs.formatPanel || mobileDrawer === 'format'}
				dslPanelOpen={uiPrefs.dslPanel}
				minimapOpen={uiPrefs.minimap}
				layersPanelOpen={uiPrefs.layersPanelOpen}
				toolbarCollapsed={uiPrefs.toolbarCollapsed}
			/>
			<div className="editor-main relative flex flex-1 overflow-hidden">
				{(uiPrefs.shapePanel || mobileDrawer === 'shape') ? <EditorSidebar diagramType={diagramType} onKeyDown={handlePanelArrowKeys} /> : null}
				<main className="editor-canvas-main relative flex flex-1 flex-col">
					<PageTabs />
					<div className="editor-canvas-area relative flex-1">
						<Canvas onSvgRef={setSvgRef}>
							<EdgeRenderer />
							<NodeRenderer />
							<EdgeHandleRenderer />
						</Canvas>
						<CanvasStatusOverlay
							loading={loading}
							error={loadError}
							onRetry={loadRetryable ? () => setRetryKey((key) => key + 1) : undefined}
						/>
						<FloatingToolbar />
						<LayersPanel visible={uiPrefs.layersPanelOpen} onClose={() => toggleUI('layersPanelOpen')} />
						{uiPrefs.minimap ? <Minimap /> : null}
						<VersionHistory visible={showVersionHistory} onClose={() => setShowVersionHistory(false)} />
						<CommentsPanel
							visible={showComments}
							onClose={() => setShowComments(false)}
							documentId={id}
							persistent={isApiDocument}
						/>
						{!uiPrefs.dslPanel ? (
							<div className="editor-dsl-dock absolute right-0 bottom-0 left-0 z-20">
								<button className="editor-dsl-trigger" onClick={() => toggleUI('dslPanel')}>
									<span className="editor-dsl-trigger-mark">DSL</span>
									<span className="editor-dsl-trigger-label">Editor DSL</span>
									<span className="editor-dsl-trigger-action">Buka</span>
								</button>
							</div>
						) : null}
					</div>
					<DslEditor diagramType={diagramType} title={diagramTitle} visible={uiPrefs.dslPanel} onToggle={() => toggleUI('dslPanel')} onDiagramTypeChange={handleDiagramTypeChange} onTitleChange={handleTitleChange} />
					{statusBarVisible ? <StatusBar /> : null}
				</main>
				{(uiPrefs.formatPanel || mobileDrawer === 'format') ? <PropertyPanel onKeyDown={handlePanelArrowKeys} /> : null}
				{mobileDrawer ? <button type="button" className="editor-mobile-scrim" aria-label="Tutup panel" onClick={() => setMobileDrawer(null)} /> : null}
			</div>
			{conflict ? (
				<div className="editor-conflict-backdrop" data-gradiol-ui="true">
					<div className="editor-conflict-dialog" role="dialog" aria-modal="true" aria-labelledby="editor-conflict-title" data-testid="editor-conflict-dialog">
						<h3 id="editor-conflict-title">Dokumen berubah di tempat lain</h3>
						<p>
							Perubahan Anda belum disimpan. Revisi lokal <strong>{conflict.expected ?? '?'}</strong>, sedangkan server sekarang <strong>{conflict.current ?? '?'}</strong>. Pilih <strong>Muat ulang</strong> untuk memakai versi server (salinan lokal tetap disimpan di browser), atau <strong>Timpa</strong> untuk menyimpan perubahan Anda.
						</p>
						{conflict.message ? <p className="editor-conflict-detail">{conflict.message}</p> : null}
						<div className="editor-conflict-actions">
							<button type="button" className="editor-conflict-reload" onClick={handleConflictReload}>Muat ulang</button>
							<button type="button" className="editor-conflict-overwrite" disabled={isSaving} onClick={handleConflictOverwrite}>
								{isSaving ? 'Menyimpan...' : 'Timpa perubahan saya'}
							</button>
						</div>
					</div>
				</div>
			) : null}
			{presentation ? (
				<button type="button" className="editor-presentation-exit" aria-label="Keluar mode presentasi" data-testid="editor-presentation-exit" onClick={() => setPresentation(false)}>
					Esc · Keluar presentasi
				</button>
			) : null}
		</div>
	);
}

export default function EditorPage() {
	return (
		<PageTransition>
			<Suspense fallback={<div className="editor-root flex h-screen w-screen items-center justify-center text-[var(--text-muted)]" role="status">Memuat editor…</div>}>
				<EditorPageContent />
			</Suspense>
		</PageTransition>
	);
}
