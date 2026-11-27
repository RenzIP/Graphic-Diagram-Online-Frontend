'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { documentsApi } from '../../lib/api/documents.js';
import { documentStore, fromApiDocument } from '../../lib/stores/document.js';
import { extractVersionList, extractRestoredDocument } from '../../lib/utils/versionHistory.js';
import Button from '../ui/Button.js';

export default function VersionHistory({ visible, onClose }) {
	const params = useParams();
	const id = params.id;

	const [versions, setVersions] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	const [restoring, setRestoring] = useState(false);

	useEffect(() => {
		if (!visible || !id || id === 'demo' || id.startsWith('local-')) return;

		let isMounted = true;
		setLoading(true);

		documentsApi.listVersions(id)
			.then((res) => {
				if (isMounted) {
					setVersions(extractVersionList(res));
					setError(null);
				}
			})
			.catch((err) => {
				if (isMounted) setError(err?.message || err?.response?.data?.message || 'Failed to load version history');
			})
			.finally(() => {
				if (isMounted) setLoading(false);
			});

		return () => { isMounted = false; };
	}, [visible, id]);

	const handleRestore = async (versionNum) => {
		if (!confirm(`Are you sure you want to restore to version ${versionNum}? Current unsaved changes might be lost.`)) {
			return;
		}

		setRestoring(true);
		try {
			const res = await documentsApi.restoreVersion(id, versionNum);
			const restoredDoc = extractRestoredDocument(res);
			if (restoredDoc) {
				// The backend returns content AND view. Mapping through the same
				// pipeline as a normal load restores positions, styles, and edge
				// routing — not just the node list. replaceDocument also sends the
				// view along with the replace_document broadcast.
				const next = fromApiDocument(restoredDoc.content, restoredDoc.view ?? {});
				documentStore.replaceDocument(next, restoredDoc.view, restoredDoc.version);
				window.__gradiol_toast?.(`Restored to version ${versionNum}`, 'success');
				onClose();
			} else {
				throw new Error('Restore response did not contain a document');
			}
		} catch (err) {
			window.__gradiol_toast?.(err?.message || err?.response?.data?.message || 'Failed to restore version', 'error');
		} finally {
			setRestoring(false);
		}
	};

	if (!visible) return null;

	return (
		<div className="version-history-panel editor-history-panel absolute top-0 right-0 z-30 flex h-full w-96 flex-col border-l">
			<div className="editor-history-head">
				<div>
					<p className="editor-inspector-kicker">Riwayat</p>
					<h3 className="editor-history-title">Riwayat versi</h3>
				</div>
				<button onClick={onClose} className="editor-history-close" aria-label="Close">
					Tutup
				</button>
			</div>

			<div className="editor-history-body">
				{id === 'demo' || id?.startsWith('local-') ? (
					<div className="editor-history-notice">
						Riwayat versi hanya tersedia untuk dokumen yang tersimpan di cloud.
					</div>
				) : loading ? (
					<div className="editor-property-stack">
						{Array.from({ length: 3 }).map((_, idx) => (
							<div key={idx} className="editor-history-card">
								<div className="skeleton mb-3 h-5 w-1/3 rounded-full"></div>
								<div className="skeleton h-4 w-2/3 rounded-full"></div>
							</div>
						))}
					</div>
				) : error ? (
					<div className="editor-inline-error">{error}</div>
				) : versions.length === 0 ? (
					<div className="editor-history-empty">
						<svg className="editor-empty-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 8v5l3 2m6-3a9 9 0 1 1-9-9" />
						</svg>
						<p className="editor-inspector-empty-copy">Belum ada versi sebelumnya.</p>
					</div>
				) : (
					<div className="editor-property-stack">
						{versions.map((ver) => {
							const date = new Date(ver.created_at);
							return (
								<div key={ver.id} className="editor-history-card">
									<div className="editor-history-row">
										<span className="editor-history-version">Versi {ver.version}</span>
										<span className="editor-history-date">{date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
									</div>
									<div className="editor-history-meta">
										Node: {ver.content?.nodes?.length || 0} · Edge: {ver.content?.edges?.length || 0}
									</div>
									<Button variant="secondary" size="sm" className="editor-history-restore" onClick={() => handleRestore(ver.version)} disabled={restoring}>
										Pulihkan versi ini
									</Button>
								</div>
							);
						})}
					</div>
				)}
			</div>
		</div>
	);
}
