'use client';

// B6 page tabs. Selecting a tab only changes local UI state; every page edit
// goes through documentStore so it is undoable, saved, and broadcast like any
// other canvas mutation. A legacy document gets one honest "Halaman-1" tab.
import { useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { pageStore } from '../../lib/stores/page.js';
import { DEFAULT_PAGE_ID, DEFAULT_PAGE_NAME, getPages, resolveActivePageId } from '../../lib/utils/pages.js';

export default function PageTabs() {
	const doc = useStore(documentStore);
	const active = useStore(pageStore);
	const [editingId, setEditingId] = useState(null);
	const [draft, setDraft] = useState('');

	const stored = getPages(doc);
	const pages = stored.length ? stored : [{ id: DEFAULT_PAGE_ID, name: DEFAULT_PAGE_NAME }];
	const current = resolveActivePageId(stored, active);
	const currentIndex = pages.findIndex((page) => page.id === current);
	const isMulti = stored.length > 1;

	function commitRename() {
		if (!editingId) return;
		const value = draft.trim();
		if (value && value !== pages.find((page) => page.id === editingId)?.name) {
			documentStore.renamePage(editingId, value);
		}
		setEditingId(null);
		setDraft('');
	}

	return (
		<div className="editor-page-tabs" data-gradiol-ui="true" data-testid="editor-page-tabs">
			<div className="editor-page-tablist" role="tablist" aria-label="Halaman diagram">
				{pages.map((page) => (
					<button
						key={page.id}
						type="button"
						role="tab"
						aria-selected={page.id === current}
						aria-label={`Halaman ${page.name}`}
						title={page.name}
						data-testid="editor-page-tab"
						className={`editor-page-tab ${page.id === current ? 'is-active' : ''}`}
						onClick={() => pageStore.setActive(page.id)}
					>
						{editingId === page.id ? (
							<input
								className="editor-page-name-input"
								aria-label="Nama halaman"
								data-testid="page-name-input"
								value={draft}
								autoFocus
								onChange={(event) => setDraft(event.target.value)}
								onBlur={commitRename}
								onKeyDown={(event) => {
									if (event.key === 'Enter') {
										event.preventDefault();
										commitRename();
									} else if (event.key === 'Escape') {
										setEditingId(null);
										setDraft('');
									}
								}}
								onClick={(event) => event.stopPropagation()}
							/>
						) : (
							<span>{page.name}</span>
						)}
					</button>
				))}
			</div>
			<div className="editor-page-actions">
				<button
					type="button"
					className="editor-icon-button is-tiny"
					title="Tambah halaman"
					aria-label="Tambah halaman"
					data-testid="page-add"
					onClick={() => documentStore.addPage()}
				>+</button>
				<button
					type="button"
					className="editor-icon-button is-tiny"
					title="Ganti nama halaman"
					aria-label="Ganti nama halaman"
					data-testid="page-rename"
					onClick={() => {
						const page = pages[currentIndex] ?? pages[0];
						setEditingId(page.id);
						setDraft(page.name);
					}}
				>✎</button>
				<button
					type="button"
					className="editor-icon-button is-tiny"
					title="Pindah halaman ke kiri"
					aria-label="Pindah halaman ke kiri"
					data-testid="page-move-left"
					disabled={!isMulti || currentIndex <= 0}
					onClick={() => documentStore.movePage(current, 'left')}
				>←</button>
				<button
					type="button"
					className="editor-icon-button is-tiny"
					title="Pindah halaman ke kanan"
					aria-label="Pindah halaman ke kanan"
					data-testid="page-move-right"
					disabled={!isMulti || currentIndex === pages.length - 1}
					onClick={() => documentStore.movePage(current, 'right')}
				>→</button>
				<button
					type="button"
					className="editor-icon-button is-tiny"
					title="Hapus halaman"
					aria-label="Hapus halaman"
					data-testid="page-delete"
					disabled={stored.length <= 1}
					onClick={() => documentStore.deletePage(current)}
				>×</button>
			</div>
		</div>
	);
}
