'use client';

import { useEffect, useMemo, useState } from 'react';
import AppSidebar from '../../../components/layout/AppSidebar.js';
import Card from '../../../components/ui/Card.js';
import Button from '../../../components/ui/Button.js';
import Input from '../../../components/ui/Input.js';
import Modal from '../../../components/ui/Modal.js';
import Avatar from '../../../components/ui/Avatar.js';
import { workspacesApi } from '../../../lib/api/workspaces.js';
import { currentUserStore } from '../../../lib/stores/auth.js';
import { useStore } from '../../../hooks/useStore.js';

const roleBadges = {
	owner: { label: 'Owner' },
	editor: { label: 'Editor' },
	viewer: { label: 'Viewer' }
};

function initialsOf(member) {
	const base = member.name || member.username || member.email || '?';
	return base
		.split(/[\s@.]+/)
		.filter(Boolean)
		.map((w) => w[0])
		.join('')
		.toUpperCase()
		.slice(0, 2);
}

export default function TeamPage() {
	const currentUser = useStore(useMemo(() => currentUserStore(), []));
	const me = currentUser?.data || currentUser || {};

	const [workspaces, setWorkspaces] = useState([]);
	const [selectedWsId, setSelectedWsId] = useState('');
	const [members, setMembers] = useState([]);
	const [loadingWs, setLoadingWs] = useState(true);
	const [loadingMembers, setLoadingMembers] = useState(false);
	const [error, setError] = useState(null);

	const [showInvite, setShowInvite] = useState(false);
	const [inviteIdentifier, setInviteIdentifier] = useState('');
	const [inviteRole, setInviteRole] = useState('editor');
	const [inviting, setInviting] = useState(false);

	const [memberToRemove, setMemberToRemove] = useState(null);
	const [removing, setRemoving] = useState(false);

	const selectedWs = workspaces.find((w) => w.id === selectedWsId);
	const isOwner = selectedWs?.role === 'owner';

	useEffect(() => {
		const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
		if (!token) {
			setLoadingWs(false);
			return;
		}
		workspacesApi
			.list({ per_page: 50 })
			.then((res) => {
				const list = res.data ?? [];
				setWorkspaces(list);
				if (list.length > 0) setSelectedWsId(list[0].id);
			})
			.catch(() => setError('Failed to load workspaces'))
			.finally(() => setLoadingWs(false));
	}, []);

	useEffect(() => {
		if (!selectedWsId) {
			setMembers([]);
			return;
		}
		loadMembers(selectedWsId);
	}, [selectedWsId]);

	function loadMembers(wsId) {
		setLoadingMembers(true);
		setError(null);
		workspacesApi
			.listMembers(wsId)
			.then((res) => setMembers(res.data ?? []))
			.catch((err) => setError(err.data?.message || 'Failed to load members'))
			.finally(() => setLoadingMembers(false));
	}

	async function handleInvite(e) {
		e.preventDefault();
		if (!inviteIdentifier.trim()) return;
		setInviting(true);
		try {
			await workspacesApi.addMember(selectedWsId, {
				identifier: inviteIdentifier.trim(),
				role: inviteRole
			});
			window.__gradiol_toast?.('Member added', 'success');
			setShowInvite(false);
			setInviteIdentifier('');
			setInviteRole('editor');
			loadMembers(selectedWsId);
		} catch (err) {
			window.__gradiol_toast?.(err.data?.message || 'Failed to add member', 'error');
		} finally {
			setInviting(false);
		}
	}

	async function handleRoleChange(member, role) {
		if (member.role === role) return;
		try {
			await workspacesApi.updateMemberRole(selectedWsId, member.user_id, role);
			setMembers((prev) => prev.map((m) => (m.user_id === member.user_id ? { ...m, role } : m)));
			window.__gradiol_toast?.('Role updated', 'success');
		} catch (err) {
			window.__gradiol_toast?.(err.data?.message || 'Failed to update role', 'error');
		}
	}

	async function confirmRemove() {
		if (!memberToRemove) return;
		setRemoving(true);
		try {
			await workspacesApi.removeMember(selectedWsId, memberToRemove.user_id);
			window.__gradiol_toast?.('Member removed', 'success');
			setMemberToRemove(null);
			loadMembers(selectedWsId);
		} catch (err) {
			window.__gradiol_toast?.(err.data?.message || 'Failed to remove member', 'error');
		} finally {
			setRemoving(false);
		}
	}

	return (
		<div className="page-shell app-v2">
			<AppSidebar />
			<main className="page-main">
				<header className="page-header">
					<div>
						<h1 className="app-page-title">Anggota Tim</h1>
						<p className="app-page-description">Kelola akses workspace dan peran anggota.</p>
					</div>
					<div className="app-header-actions">
						{isOwner && members.length > 0 ? (
							<Button variant="primary" size="sm" onClick={() => setShowInvite(true)}>
								Tambah anggota
							</Button>
						) : null}
					</div>
				</header>

				<div className="page-content space-y-6">
					{loadingWs ? (
						<Card className="app-panel app-meta p-8">Memuat workspace...</Card>
					) : workspaces.length === 0 ? (
						<Card className="empty-state app-panel p-16">
							<svg className="app-empty-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 6.75A1.75 1.75 0 0 1 5.75 5h3.5A1.75 1.75 0 0 1 11 6.75v3.5A1.75 1.75 0 0 1 9.25 12h-3.5A1.75 1.75 0 0 1 4 10.25zM13 15.75A1.75 1.75 0 0 1 14.75 14h3.5A1.75 1.75 0 0 1 20 15.75v2.5A1.75 1.75 0 0 1 18.25 20h-3.5A1.75 1.75 0 0 1 13 18.25z" />
							</svg>
							<h2 className="app-section-title mt-3">Belum ada workspace</h2>
							<p className="app-page-description mt-2">Buat workspace terlebih dahulu sebelum mengundang anggota.</p>
							<Button href="/dashboard" variant="secondary" size="sm" className="app-empty-action">Buat workspace</Button>
						</Card>
					) : (
						<>
							<div className="app-form-row">
								<div>
									<label htmlFor="ws-select" className="field-label">Workspace</label>
									<p className="app-meta">Pilih ruang kerja yang anggotanya ingin dikelola.</p>
								</div>
								<select
									id="ws-select"
									value={selectedWsId}
									onChange={(e) => setSelectedWsId(e.target.value)}
									className="field"
								>
									{workspaces.map((ws) => (
										<option key={ws.id} value={ws.id}>
											{ws.name}
										</option>
									))}
								</select>
							</div>

							{error ? (
								<Card className="app-inline-error p-4 text-sm">{error}</Card>
							) : null}

							<Card className="app-panel">
								<div className="app-panel-header flex items-center justify-between">
									<div>
										<h2 className="app-panel-title">Anggota</h2>
										<p className="app-meta">
											{loadingMembers ? 'Memuat...' : `${members.length} anggota`}
										</p>
									</div>
									{!isOwner ? (
										<span className="app-meta">Hanya owner yang bisa mengelola anggota</span>
									) : null}
								</div>

								{loadingMembers ? (
									<div className="app-meta p-8">Memuat anggota...</div>
								) : members.length === 0 ? (
									<div className="empty-state p-8">
										<svg className="app-empty-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M16 21v-1.5A3.5 3.5 0 0 0 12.5 16h-5A3.5 3.5 0 0 0 4 19.5V21m15-8.5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0ZM12 8.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z" />
										</svg>
										<p className="app-page-description mt-2">Belum ada anggota dalam workspace ini.</p>
										{isOwner ? (
											<Button variant="secondary" size="sm" className="app-empty-action" onClick={() => setShowInvite(true)}>Tambah anggota</Button>
										) : null}
									</div>
								) : (
									<ul className="app-member-list">
										{members.map((member) => {
											const badge = roleBadges[member.role] ?? roleBadges.viewer;
											const isSelf = member.user_id === (me.id ?? '');
											return (
												<li key={member.user_id} className="app-member-row flex items-center gap-4">
													<Avatar size="md" initials={initialsOf(member)} />
													<div className="min-w-0 flex-1">
														<div className="flex items-center gap-2">
															<span className="app-panel-title truncate">
																{member.name || member.username || 'User'}
															</span>
															{isSelf ? (
																<span className="self-tag">
																	Anda
																</span>
															) : null}
														</div>
														<div className="app-meta truncate">
															{member.email || member.username || '—'}
														</div>
													</div>

													{isOwner && !member.is_owner ? (
														<select
															value={member.role}
															onChange={(e) => handleRoleChange(member, e.target.value)}
															className="field h-9 w-28 py-0 text-xs"
															aria-label="Ubah peran"
														>
															<option value="editor">Editor</option>
															<option value="viewer">Viewer</option>
														</select>
													) : (
														<span className="role-text">{badge.label}</span>
													)}

													{!member.is_owner && (isOwner || isSelf) ? (
														<button
															onClick={() => setMemberToRemove(member)}
															className="app-text-danger"
														>
															{isSelf && !isOwner ? 'Keluar' : 'Hapus'}
														</button>
													) : null}
												</li>
											);
										})}
									</ul>
								)}
							</Card>
						</>
					)}
				</div>
			</main>

			<Modal open={showInvite} onClose={() => setShowInvite(false)} title="Tambah Anggota">
				<div className="p-6">
					<form className="space-y-4" onSubmit={handleInvite}>
						<Input
							label="Username atau Email"
							placeholder="mis. rani atau rani@contoh.com"
							value={inviteIdentifier}
							onChange={setInviteIdentifier}
							autoFocus
						/>
						<div>
							<label htmlFor="invite-role" className="field-label">Peran</label>
							<select
								id="invite-role"
								value={inviteRole}
								onChange={(e) => setInviteRole(e.target.value)}
								className="field"
							>
								<option value="editor">Editor — bisa mengedit diagram</option>
								<option value="viewer">Viewer — hanya bisa melihat</option>
							</select>
						</div>
						<div className="flex justify-end gap-2 pt-2">
							<Button variant="ghost" size="sm" type="button" onClick={() => setShowInvite(false)}>
								Batal
							</Button>
							<Button variant="primary" size="sm" type="submit" disabled={inviting || !inviteIdentifier.trim()}>
								{inviting ? 'Menambahkan...' : 'Tambah'}
							</Button>
						</div>
					</form>
				</div>
			</Modal>

			<Modal open={!!memberToRemove} onClose={() => setMemberToRemove(null)} title="Konfirmasi">
				<div className="p-6">
					<p className="app-page-description mb-6">
						{memberToRemove?.user_id === (me.id ?? '')
							? 'Yakin ingin keluar dari workspace ini?'
							: `Yakin ingin menghapus ${memberToRemove?.name || memberToRemove?.username || 'anggota ini'} dari workspace?`}
					</p>
					<div className="flex justify-end gap-3">
						<Button variant="ghost" onClick={() => setMemberToRemove(null)}>Batal</Button>
						<Button variant="danger" onClick={confirmRemove} disabled={removing}>
							{removing ? 'Memproses...' : 'Ya, Lanjutkan'}
						</Button>
					</div>
				</div>
			</Modal>
		</div>
	);
}
