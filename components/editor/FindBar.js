'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { nextArrowIndex } from '../../lib/editor/keyboardNav.js';
import { searchObjects } from '../../lib/editor/search.js';

export default function FindBar({ open = false, onClose }) {
	const doc = useStore(documentStore);
	const activePage = useStore(pageStore);
	const [query, setQuery] = useState('');
	const [active, setActive] = useState(0);
	const inputRef = useRef(null);
	const matches = useMemo(
		() => searchObjects(getPageScopedState(doc, activePage), query),
		[doc, activePage, query]
	);

	useEffect(() => {
		if (!open) return undefined;
		setQuery('');
		setActive(0);
		const frame = requestAnimationFrame(() => inputRef.current?.focus());
		return () => cancelAnimationFrame(frame);
	}, [open]);

	useEffect(() => {
		if (!open || matches.length === 0) return;
		const match = matches[Math.min(active, matches.length - 1)];
		if (match.kind === 'node') selectionStore.selectNodes([match.id]);
		else selectionStore.selectEdges([match.id]);
	}, [open, matches, active]);

	if (!open) return null;

	function step(direction) {
		setActive(nextArrowIndex(matches.length, active, direction) ?? 0);
	}

	function handleKeyDown(event) {
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			onClose?.();
		} else if (event.key === 'Enter') {
			event.preventDefault();
			event.stopPropagation();
			step(event.shiftKey ? -1 : 1);
		}
	}

	return (
		<div className="editor-find-bar" role="search" aria-label="Cari objek diagram" data-testid="editor-find-bar">
			<input
				ref={inputRef}
				type="search"
				className="field field-sm editor-find-input"
				value={query}
				onChange={(event) => { setQuery(event.target.value); setActive(0); }}
				onKeyDown={handleKeyDown}
				placeholder="Cari label node / edge..."
				aria-label="Cari label node atau edge"
				data-testid="editor-find-input"
			/>
			<span className="editor-find-count tabular-nums" aria-live="polite" data-testid="editor-find-count">
				{matches.length ? `${Math.min(active + 1, matches.length)}/${matches.length}` : '0/0'}
			</span>
			<button type="button" className="editor-icon-button is-tiny" onClick={() => step(-1)} aria-label="Hasil sebelumnya" title="Hasil sebelumnya" data-testid="editor-find-prev">↑</button>
			<button type="button" className="editor-icon-button is-tiny" onClick={() => step(1)} aria-label="Hasil berikutnya" title="Hasil berikutnya" data-testid="editor-find-next">↓</button>
			<button type="button" className="editor-icon-button is-tiny" onClick={onClose} aria-label="Tutup pencarian" title="Tutup pencarian" data-testid="editor-find-close">×</button>
		</div>
	);
}
