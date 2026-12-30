'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { commentsApi } from '../../lib/api/comments.js';
import { commentsStore } from '../../lib/stores/comments.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { authStore } from '../../lib/stores/auth.js';
import {
	applyMention,
	findMentionedUserIds,
	getMentionQuery,
	memberLabel,
	mentionableMembers,
	splitMentionSegments
} from '../../lib/editor/commentMentions.js';

function formatTime(value) {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	const now = new Date();
	const sameDay = date.toDateString() === now.toDateString();
	return sameDay
		? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
		: `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function nodeLabel(node, nodeId) {
	if (node) {
		const data = node.data || {};
		const label = data.label || data.text || node.label || node.text || data.name;
		if (label && String(label).trim()) return String(label).trim().slice(0, 40);
		if (node.type) return String(node.type);
	}
	return `Node ${String(nodeId || '').slice(0, 8)}`;
}

function CommentText({ body }) {
	const parts = splitMentionSegments(body);
	return (
		<p className="editor-comment-text">
			{parts.map((part, index) => (
				part.mention
					? <span key={index} className="editor-comment-mention">{part.text}</span>
					: <span key={index}>{part.text}</span>
			))}
		</p>
	);
}

function Composer({
	placeholder,
	submitLabel,
	onSubmit,
	onCancel,
	members,
	disabled,
	compact = false
}) {
	const [text, setText] = useState('');
	const [mentionQuery, setMentionQuery] = useState(null);
	const [sending, setSending] = useState(false);
	const textareaRef = useRef(null);

	const suggestions = mentionQuery === null
		? []
		: mentionableMembers(members)
			.filter((m) => {
				const q = mentionQuery.toLowerCase();
				return m.username.toLowerCase().startsWith(q)
					|| String(m.name || m.full_name || '').toLowerCase().includes(q);
			})
			.slice(0, 6);

	function updateMentionState(value, caret) {
		setMentionQuery(getMentionQuery(value, caret));
	}

	function handleChange(event) {
		const value = event.target.value;
		setText(value);
		updateMentionState(value, event.target.selectionStart ?? value.length);
	}

	function pickMention(member) {
		const el = textareaRef.current;
		const caret = el?.selectionStart ?? text.length;
		const next = applyMention(text, member, caret);
		setText(next.text);
		setMentionQuery(null);
		requestAnimationFrame(() => {
			if (!textareaRef.current) return;
			textareaRef.current.focus();
			textareaRef.current.setSelectionRange(next.caret, next.caret);
		});
	}

	async function submit() {
		const body = text.trim();
		if (!body || sending || disabled) return;
		setSending(true);
		try {
			const ok = await onSubmit(body);
			if (ok !== false) {
				setText('');
				setMentionQuery(null);
			}
		} finally {
			setSending(false);
		}
	}

	return (
		<div className={`editor-comment-composer${compact ? ' is-compact' : ''}`}>
			{suggestions.length > 0 ? (
				<div className="editor-mention-menu" role="listbox" aria-label="Saran mention">
					{suggestions.map((member) => (
						<button
							key={member.user_id || member.id}
							type="button"
							role="option"
							aria-selected="false"
							className="editor-mention-option"
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => pickMention(member)}
						>
							<span className="editor-mention-name">{memberLabel(member)}</span>
							<span className="editor-mention-username">@{member.username}</span>
						</button>
					))}
				</div>
			) : null}
			<textarea
				ref={textareaRef}
				className="editor-comment-input"
				value={text}
				rows={compact ? 2 : 3}
				maxLength={2000}
				placeholder={placeholder}
				aria-label={placeholder}
				disabled={disabled || sending}
				onChange={handleChange}
				onClick={(event) => updateMentionState(event.target.value, event.target.selectionStart ?? event.target.value.length)}
				onKeyDown={(event) => {
					if (event.key === 'Escape' && mentionQuery !== null) {
						event.stopPropagation();
						setMentionQuery(null);
						return;
					}
					if (event.key === 'Enter' && !event.shiftKey) {
						event.preventDefault();
						submit();
					}
				}}
			/>
			<div className="editor-comment-composer-actions">
				{onCancel ? (
					<button type="button" className="editor-comment-action" onClick={onCancel} disabled={sending}>
						Batal
					</button>
				) : null}
				<button
					type="button"
					className="editor-comment-send"
					onClick={submit}
					disabled={disabled || sending || !text.trim()}
				>
					{sending ? 'Mengirim…' : submitLabel}
				</button>
			</div>
		</div>
	);
}

export default function CommentsPanel({ visible, onClose, documentId, persistent = false }) {
	const comments = useStore(commentsStore);
	const doc = useStore(documentStore);
	const selection = useStore(selectionStore);
	const auth = useStore(authStore);
	const bodyRef = useRef(null);
	const [showResolved, setShowResolved] = useState(false);
	const [replyTo, setReplyTo] = useState(null);
	const [attachToSelected, setAttachToSelected] = useState(false);
	const [busyId, setBusyId] = useState(null);
	const [error, setError] = useState(null);

	const currentUserId = auth?.user?.id || null;
	const nodes = doc?.nodes || [];
	const selectedNodeId = selection?.nodes?.length === 1 ? selection.nodes[0] : null;
	const selectedNode = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : null;

	const memberRole = useMemo(() => {
		const list = comments.members || [];
		const mine = list.find((m) => (m.user_id || m.id) === currentUserId);
		return mine?.role || null;
	}, [comments.members, currentUserId]);

	const threads = useMemo(() => {
		const roots = comments.items.filter((c) => !c.parent_id);
		const repliesByRoot = new Map();
		for (const item of comments.items) {
			if (!item.parent_id) continue;
			if (!repliesByRoot.has(item.parent_id)) repliesByRoot.set(item.parent_id, []);
			repliesByRoot.get(item.parent_id).push(item);
		}
		return roots
			.filter((root) => showResolved || !root.resolved)
			.map((root) => ({ root, replies: repliesByRoot.get(root.id) || [] }));
	}, [comments.items, showResolved]);

	const resolvedCount = comments.items.filter((c) => !c.parent_id && c.resolved).length;

	useEffect(() => {
		if (!visible || !persistent || !documentId) return undefined;
		if (comments.documentId !== documentId) commentsStore.setDocumentId(documentId);
		commentsStore.setLoading(true);
		commentsStore.setError(null);
		commentsApi.list(documentId)
			.then((res) => {
				commentsStore.setItems(res?.data || res || []);
			})
			.catch((err) => {
				commentsStore.setError(err?.message || 'Gagal memuat komentar');
			})
			.finally(() => commentsStore.setLoading(false));
		if (!comments.members?.length) {
			commentsApi.members(documentId)
				.then((res) => commentsStore.setMembers(res?.data || res || []))
				.catch(() => {});
		}
		return undefined;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [visible, persistent, documentId]);

	useEffect(() => {
		if (!visible) return;
		if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
	}, [visible, comments.items.length]);

	const anchorForNew = attachToSelected && selectedNodeId ? selectedNodeId : null;

	async function submitNew(body) {
		setError(null);
		try {
			const mentions = findMentionedUserIds(body, comments.members);
			const res = await commentsApi.create(documentId, {
				body,
				node_id: anchorForNew,
				mentions
			});
			commentsStore.upsert(res);
			return true;
		} catch (err) {
			setError(err?.message || 'Gagal mengirim komentar');
			return false;
		}
	}

	async function submitReply(root, body) {
		setError(null);
		try {
			const mentions = findMentionedUserIds(body, comments.members);
			const res = await commentsApi.create(documentId, {
				body,
				parent_id: root.id,
				mentions
			});
			commentsStore.upsert(res);
			setReplyTo(null);
			return true;
		} catch (err) {
			setError(err?.message || 'Gagal mengirim balasan');
			return false;
		}
	}

	async function toggleResolved(comment) {
		setBusyId(comment.id);
		setError(null);
		try {
			const res = await commentsApi.update(comment.id, { resolved: !comment.resolved });
			commentsStore.upsert(res);
		} catch (err) {
			setError(err?.message || 'Gagal memperbarui status');
		} finally {
			setBusyId(null);
		}
	}

	async function deleteComment(comment) {
		if (typeof window !== 'undefined' && !window.confirm(comment.parent_id ? 'Hapus balasan ini?' : 'Hapus komentar ini beserta balasannya?')) return;
		setBusyId(comment.id);
		setError(null);
		try {
			await commentsApi.delete(comment.id);
			commentsStore.remove(comment.id);
			if (replyTo === comment.id) setReplyTo(null);
		} catch (err) {
			setError(err?.message || 'Gagal menghapus komentar');
		} finally {
			setBusyId(null);
		}
	}

	function canDelete(comment) {
		return Boolean(currentUserId && (comment.author_id === currentUserId || memberRole === 'owner'));
	}

	function renderAnchor(nodeId) {
		if (!nodeId) {
			return <span className="editor-comment-anchor is-diagram">Diagram</span>;
		}
		const node = nodes.find((n) => n.id === nodeId);
		return (
			<button
				type="button"
				className="editor-comment-anchor is-node"
				title="Pilih node ini di kanvas"
				onClick={() => {
					if (node) selectionStore.selectNode(nodeId);
				}}
			>
				{nodeLabel(node, nodeId)}
			</button>
		);
	}

	if (!visible) return null;

	return (
		<aside className="editor-comments-panel editor-history-panel absolute top-0 right-0 z-30 flex h-full flex-col border-l" data-testid="editor-comments-panel" aria-label="Komentar dan chat dokumen">
			<div className="editor-history-head">
				<div>
					<p className="editor-inspector-kicker">Diskusi</p>
					<h3 className="editor-history-title">Komentar & Chat</h3>
				</div>
				<button type="button" onClick={onClose} className="editor-history-close" aria-label="Tutup komentar">
					Tutup
				</button>
			</div>

			{!persistent ? (
				<div className="editor-comments-body">
					<div className="editor-history-notice">
						Komentar dan chat hanya tersedia untuk dokumen yang tersimpan di cloud.
					</div>
				</div>
			) : (
				<>
					<div className="editor-comments-toolbar">
						<span className="editor-comments-count">
							{comments.items.filter((c) => !c.parent_id && !c.resolved).length} terbuka
						</span>
						{resolvedCount > 0 ? (
							<button
								type="button"
								className="editor-comment-action"
								onClick={() => setShowResolved((v) => !v)}
							>
								{showResolved ? 'Sembunyikan selesai' : `Tampilkan selesai (${resolvedCount})`}
							</button>
						) : null}
					</div>

					<div className="editor-comments-body" ref={bodyRef}>
						{comments.loading && comments.items.length === 0 ? (
							<div className="editor-comments-empty">Memuat diskusi…</div>
						) : threads.length === 0 ? (
							<div className="editor-comments-empty">
								Belum ada komentar. Mulai diskusi dengan tim, atau tempel komentar ke node yang sedang dipilih.
							</div>
						) : (
							<div className="editor-comment-threads">
								{threads.map(({ root, replies }) => (
									<article
										key={root.id}
										className={`editor-comment-thread${root.resolved ? ' is-resolved' : ''}`}
										data-testid="editor-comment-thread"
									>
										<header className="editor-comment-head">
											<div className="editor-comment-author">
												<span className="editor-comment-avatar" aria-hidden="true">
													{(root.author_name || '?').slice(0, 1).toUpperCase()}
												</span>
												<span className="editor-comment-name">{root.author_name || 'Anggota'}</span>
												<span className="editor-comment-time">{formatTime(root.created_at)}</span>
											</div>
											{renderAnchor(root.node_id)}
										</header>
										<CommentText body={root.body} />
										<footer className="editor-comment-actions">
											<button type="button" className="editor-comment-action" onClick={() => setReplyTo(replyTo === root.id ? null : root.id)}>
												Balas
											</button>
											<button
												type="button"
												className="editor-comment-action"
												onClick={() => toggleResolved(root)}
												disabled={busyId === root.id}
											>
												{root.resolved ? 'Buka lagi' : 'Selesaikan'}
											</button>
											{canDelete(root) ? (
												<button
													type="button"
													className="editor-comment-action is-danger"
													onClick={() => deleteComment(root)}
													disabled={busyId === root.id}
												>
													Hapus
												</button>
											) : null}
										</footer>

										{replies.length > 0 ? (
											<div className="editor-comment-replies">
												{replies.map((reply) => (
													<div key={reply.id} className="editor-comment-reply">
														<div className="editor-comment-head">
															<div className="editor-comment-author">
																<span className="editor-comment-name">{reply.author_name || 'Anggota'}</span>
																<span className="editor-comment-time">{formatTime(reply.created_at)}</span>
															</div>
															{canDelete(reply) ? (
																<button
																	type="button"
																	className="editor-comment-action is-danger"
																	onClick={() => deleteComment(reply)}
																	disabled={busyId === reply.id}
																>
																	Hapus
																</button>
															) : null}
														</div>
														<CommentText body={reply.body} />
													</div>
												))}
											</div>
										) : null}

										{replyTo === root.id ? (
											<Composer
												compact
												placeholder={`Balas ${root.author_name || 'komentar'}…`}
												submitLabel="Kirim balasan"
												members={comments.members}
												onSubmit={(body) => submitReply(root, body)}
												onCancel={() => setReplyTo(null)}
											/>
										) : null}
									</article>
								))}
							</div>
						)}
						{comments.error || error ? (
							<div className="editor-inline-error">{comments.error || error}</div>
						) : null}
					</div>

					<div className="editor-comments-footer">
						{selectedNodeId ? (
							<label className="editor-comment-attach">
								<input
									type="checkbox"
									checked={attachToSelected}
									onChange={(event) => setAttachToSelected(event.target.checked)}
								/>
								<span>
									Tempel ke node terpilih: <strong>{nodeLabel(selectedNode, selectedNodeId)}</strong>
								</span>
							</label>
						) : null}
						<Composer
							placeholder="Tulis komentar atau chat… gunakan @username untuk menyebut anggota"
							submitLabel="Kirim"
							members={comments.members}
							onSubmit={submitNew}
						/>
					</div>
				</>
			)}
		</aside>
	);
}
