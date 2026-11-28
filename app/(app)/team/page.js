'use client';

import { useEffect, useMemo, useState } from 'react';
import AppSidebar from '../../../components/layout/AppSidebar.js';
import Card from '../../../components/ui/Card.js';
import Button from '../../../components/ui/Button.js';
import Input from '../../../components/ui/Input.js';
import Modal from '../../../components/ui/Modal.js';
import Avatar from '../../../components/ui/Avatar.js';
import { ConfirmDialog, EmptyState, Select, Skeleton } from '../../../components/ui/WebPrimitives.js';
import { workspacesApi } from '../../../lib/api/workspaces.js';
import { currentUserStore } from '../../../lib/stores/auth.js';
import { useStore } from '../../../hooks/useStore.js';
import { WEB_COPY } from '../../../lib/web/copy.js';

const copy = WEB_COPY.tim;

const roleBadges = {
	owner: { label: copy.peran.pemilik },
	editor: { label: copy.peran.editor },
	viewer: { label: copy.peran.pembaca }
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
			.catch(() => setError(copy.pesan.gagalMuat))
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
			.catch((err) => setError(err.data?.message || copy.pesan.gagalMuat))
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
			window.__gradiol_toast?.(copy.pesan.ditambah, 'success');
			setShowInvite(false);
			setInviteIdentifier('');
			setInviteRole('editor');
			loadMembers(selectedWsId);
		} catch (err) {
			window.__gradiol_toast?.(err.data?.message || copy.pesan.gagalDitambah, 'error');
		} finally {
			setInviting(false);
		}
	}

	async function handleRoleChange(member, role) {
		if (member.role === role) return;
		try {
			await workspacesApi.updateMemberRole(selectedWsId, member.user_id, role);
			setMembers((prev) => prev.map((m) => (m.user_id === member.user_id ? { ...m, role } : m)));
			window.__gradiol_toast?.(copy.pesan.peran, 'success');
		} catch (err) {
			window.__gradiol_toast?.(err.data?.message || copy.pesan.gagalPeran, 'error');
		}
	}

	async function confirmRemove() {
		if (!memberToRemove) return;
		setRemoving(true);
		try {
			await workspacesApi.removeMember(selectedWsId, memberToRemove.user_id);
			window.__gradiol_toast?.(copy.pesan.dihapus, 'success');
			setMemberToRemove(null);
			loadMembers(selectedWsId);
		} catch (err) {
			window.__gradiol_toast?.(err.data?.message || copy.pesan.gagalDihapus, 'error');
		} finally {
			setRemoving(false);
		}
	}

	const removeMessage = memberToRemove
		? memberToRemove.user_id === (me.id ?? '')
			? copy.dialogHapus.diri
			: copy.dialogHapus.orang.replace('{nama}', memberToRemove.name || memberToRemove.username || copy.pengguna)
		: '';

	return (
		<div className="page-shell app-v2">
			<AppSidebar />
			<main className="page-main">
				<header className="page-header" data-testid="team-header">
					<div>
						<h1 className="app-page-title" data-testid="team-title">{copy.judul}</h1>
						<p className="app-page-description">{copy.deskripsi}</p>
					</div>
					<div className="app-header-actions">
						{isOwner && members.length > 0 ? (
							<Button data-testid="team-add-member" variant="primary" size="sm" onClick={() => setShowInvite(true)}>
								{copy.tambah}
							</Button>
						) : null}
					</div>
				</header>

				<div className="page-content space-y-6">
					{loadingWs ? (
						<Card className="app-panel app-meta p-8" data-testid="team-loading">
							<Skeleton count={2} />
							<p className="mt-3">{copy.muatWorkspace}</p>
						</Card>
					) : workspaces.length === 0 ? (
						<Card className="app-panel" data-testid="team-empty-workspace-card">
							<EmptyState
								data-testid="team-empty-workspace"
								title={copy.belumWorkspace.judul}
								description={copy.belumWorkspace.deskripsi}
								actions={<Button href="/dashboard" data-testid="team-empty-workspace-action" variant="secondary" size="sm">{copy.belumWorkspace.tombol}</Button>}
							/>
						</Card>
					) : (
						<>
							<div className="app-form-row" data-testid="team-workspace-row">
								<div>
									<label htmlFor="ws-select" className="field-label">{WEB_COPY.workspace.default}</label>
									<p className="app-meta">{copy.pilihWorkspace}</p>
								</div>
								<Select
									id="ws-select"
									testId="team-workspace-select"
									options={workspaces.map((ws) => ({ value: ws.id, label: ws.name }))}
									value={selectedWsId}
									onChange={setSelectedWsId}
									label={WEB_COPY.workspace.default}
								/>
							</div>

							{error ? (
								<Card className="app-inline-error p-4 text-sm" data-testid="team-error">{error}</Card>
							) : null}

							<Card className="app-panel" data-testid="team-members-panel">
								<div className="app-panel-header flex items-center justify-between">
									<div>
										<h2 className="app-panel-title">{copy.anggota}</h2>
										<p className="app-meta">
											{loadingMembers ? copy.muatAnggota : `${members.length} ${copy.anggota.toLowerCase()}`}
										</p>
									</div>
									{!isOwner ? (
										<span className="app-meta">{copy.hanyaPemilik}</span>
									) : null}
								</div>

								{loadingMembers ? (
									<div className="app-meta p-8" data-testid="team-members-loading">
										<Skeleton count={2} />
										<p className="mt-3">{copy.muatAnggota}</p>
									</div>
								) : members.length === 0 ? (
									<EmptyState
										data-testid="team-empty-members"
										title={copy.belumAnggota}
										actions={isOwner ? (
											<Button data-testid="team-empty-members-action" variant="secondary" size="sm" onClick={() => setShowInvite(true)}>
												{copy.tambah}
											</Button>
										) : null}
									/>
								) : (
									<ul className="app-member-list" data-testid="team-member-list">
										{members.map((member) => {
											const badge = roleBadges[member.role] ?? roleBadges.viewer;
											const isSelf = member.user_id === (me.id ?? '');
											return (
												<li key={member.user_id} className="app-member-row flex items-center gap-4" data-testid={`team-member-${member.user_id}`}>
													<Avatar size="md" initials={initialsOf(member)} />
													<div className="min-w-0 flex-1">
														<div className="flex items-center gap-2">
															<span className="app-panel-title truncate">
																{member.name || member.username || copy.pengguna}
															</span>
															{isSelf ? <span className="self-tag">{copy.anda}</span> : null}
														</div>
														<div className="app-meta truncate">{member.email || member.username || '—'}</div>
													</div>

													{isOwner && !member.is_owner ? (
														<Select
															id={`team-role-${member.user_id}`}
															testId={`team-role-${member.user_id}`}
															options={[
																{ value: 'editor', label: copy.peran.editor },
																{ value: 'viewer', label: copy.peran.pembaca }
															]}
															value={member.role}
															onChange={(role) => handleRoleChange(member, role)}
															label={copy.ubahPeran}
															className="h-9 w-28 py-0 text-xs"
														/>
													) : (
														<span className="role-text" data-testid={`team-role-label-${member.user_id}`}>{badge.label}</span>
													)}

													{!member.is_owner && (isOwner || isSelf) ? (
														<button
															type="button"
															data-testid={`team-remove-${member.user_id}`}
															title={isSelf && !isOwner ? copy.keluar : copy.hapus}
															onClick={() => setMemberToRemove(member)}
															className="app-text-danger"
														>
															{isSelf && !isOwner ? copy.keluar : copy.hapus}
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

			<Modal open={showInvite} onClose={() => setShowInvite(false)} title={copy.dialogTambah.judul} data-testid="team-invite-dialog">
				<div className="p-6">
					<form className="space-y-4" onSubmit={handleInvite}>
						<Input
							id="team-invite-identifier"
							data-testid="team-invite-identifier"
							label={copy.dialogTambah.identitas}
							placeholder={copy.dialogTambah.contoh}
							value={inviteIdentifier}
							onChange={setInviteIdentifier}
							autoFocus
						/>
						<div>
							<label htmlFor="team-invite-role" className="field-label">{copy.dialogTambah.peran}</label>
							<Select
								id="team-invite-role"
								testId="team-invite-role"
								options={[
									{ value: 'editor', label: copy.dialogTambah.editor },
									{ value: 'viewer', label: copy.dialogTambah.pembaca }
								]}
								value={inviteRole}
								onChange={setInviteRole}
								label={copy.dialogTambah.peran}
							/>
						</div>
						<div className="flex justify-end gap-2 pt-2">
							<Button data-testid="team-invite-cancel" variant="ghost" size="sm" type="button" onClick={() => setShowInvite(false)}>
								{copy.dialogTambah.batal}
							</Button>
							<Button data-testid="team-invite-submit" variant="primary" size="sm" type="submit" disabled={inviting || !inviteIdentifier.trim()}>
								{inviting ? copy.dialogTambah.menambahkan : copy.dialogTambah.tambah}
							</Button>
						</div>
					</form>
				</div>
			</Modal>

			<ConfirmDialog
				open={!!memberToRemove}
				data-testid="team-remove-dialog"
				title={copy.dialogHapus.judul}
				message={removeMessage}
				confirmLabel={removing ? copy.dialogHapus.memproses : copy.dialogHapus.lanjut}
				cancelLabel={copy.dialogTambah.batal}
				onConfirm={confirmRemove}
				onCancel={() => setMemberToRemove(null)}
			/>
		</div>
	);
}
