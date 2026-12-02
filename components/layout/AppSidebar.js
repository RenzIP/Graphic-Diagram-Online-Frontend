'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Avatar from '../ui/Avatar.js';
import BrandLogo, { BrandMark } from '../ui/BrandLogo.js';
import { workspacesApi } from '../../lib/api/workspaces.js';
import { currentUserStore, logout } from '../../lib/stores/auth.js';
import { useStore } from '../../hooks/useStore.js';
import { WEB_COPY } from '../../lib/web/copy.js';

const ADMIN_TABS = ['overview', 'users', 'workspaces', 'diagrams'];

function SidebarIcon({ path }) {
	return (
		<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
			<path strokeLinecap="round" strokeLinejoin="round" d={path} />
		</svg>
	);
}

function NavLink({ href, active, icon, children }) {
	return (
		<a
			href={href}
			className={`app-nav-link group relative ${active ? 'is-active' : ''}`}
		>
			<span className={`app-nav-indicator ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'}`}></span>
			<span className="app-nav-icon">{icon}</span>
			<span className="app-nav-text">{children}</span>
		</a>
	);
}

export default function AppSidebar() {
	const pathname = usePathname();
	const router = useRouter();
	const user = useStore(useMemo(() => currentUserStore(), []));
	const [workspaces, setWorkspaces] = useState([]);
	const [showUserMenu, setShowUserMenu] = useState(false);
	const [adminTab, setAdminTab] = useState('overview');
	const isAdmin = pathname.startsWith('/admin');

	useEffect(() => {
		if (!user || isAdmin) {
			setWorkspaces([]);
			return;
		}
		workspacesApi
			.list({ per_page: 50 })
			.then((res) => setWorkspaces(res.data ?? []))
			.catch(() => setWorkspaces([]));
	}, [user, isAdmin]);

	useEffect(() => {
		if (!isAdmin) return undefined;
		const sync = () => {
			const requested = new URLSearchParams(window.location.search).get('tab');
			setAdminTab(requested && ADMIN_TABS.includes(requested) ? requested : 'overview');
		};
		sync();
		window.addEventListener('popstate', sync);
		window.addEventListener('gradiol:admin-tab', sync);
		return () => {
			window.removeEventListener('popstate', sync);
			window.removeEventListener('gradiol:admin-tab', sync);
		};
	}, [isAdmin]);

	useEffect(() => {
		const close = () => setShowUserMenu(false);
		window.addEventListener('click', close);
		return () => window.removeEventListener('click', close);
	}, []);

	async function handleLogout() {
		await logout();
		router.push('/login');
	}

	// Safely parse user in case it's wrapped or missing fields
	const parsedUser = user?.data || user || {};
	const displayName = parsedUser.name || parsedUser.full_name || 'Pengguna';
	const displayEmail = parsedUser.email || parsedUser.username || 'Tanpa email';

	const initials = parsedUser.name || parsedUser.full_name
		? (parsedUser.name || parsedUser.full_name)
			.split(' ')
			.map((n) => n[0])
			.join('')
			.toUpperCase()
			.slice(0, 2)
		: (parsedUser.email?.slice(0, 2).toUpperCase() ?? '??');

	return (
		<>
			{/* Kontrol toggle berada di dalam landmark navigasi sehingga axe
			    "region" tidak menganggapnya sebagai konten di luar landmark. */}
			<nav className="app-sidebar-controls" aria-label="Navigasi samping">
				<input id="app-sidebar-toggle" type="checkbox" className="app-sidebar-toggle" aria-label="Buka navigasi" />
				<label className="app-sidebar-handle" htmlFor="app-sidebar-toggle">
					<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 7h16M4 12h16M4 17h16" />
					</svg>
				</label>
				<label className="app-sidebar-scrim" htmlFor="app-sidebar-toggle" aria-hidden="true" />
			</nav>

			<aside className="app-sidebar flex h-full flex-col">
				<div className="app-sidebar-brand">
					<a href="/" className="flex items-center gap-2">
						<BrandMark className="app-brand-mark" iconClassName="h-2.5 w-2.5" />
						<div className="app-brand-copy">
							<BrandLogo hideMark className="gap-0" subtitle={WEB_COPY.auth.subtitle} subtitleClassName="app-brand-subtitle" nameClassName="app-brand-name" />
						</div>
					</a>
					<label className="app-sidebar-close" htmlFor="app-sidebar-toggle">
						<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6 18L18 6M6 6l12 12" />
						</svg>
					</label>
				</div>

				<div className="app-sidebar-scroll flex-1 overflow-y-auto">
					{isAdmin ? (
						<>
							<section className="app-nav-section">
								<div className="app-nav-label">Admin</div>
								<div className="app-nav-group">
									<NavLink href="/admin" active={adminTab === 'overview'} icon={<SidebarIcon path="M4 6.75A1.75 1.75 0 0 1 5.75 5h3.5A1.75 1.75 0 0 1 11 6.75v3.5A1.75 1.75 0 0 1 9.25 12h-3.5A1.75 1.75 0 0 1 4 10.25zm9 0A1.75 1.75 0 0 1 14.75 5h3.5A1.75 1.75 0 0 1 20 6.75v3.5A1.75 1.75 0 0 1 18.25 12h-3.5A1.75 1.75 0 0 1 13 10.25zM4 15.75A1.75 1.75 0 0 1 5.75 14h12.5A1.75 1.75 0 0 1 20 15.75v2.5A1.75 1.75 0 0 1 18.25 20H5.75A1.75 1.75 0 0 1 4 18.25z" />}>Ringkasan</NavLink>
									<NavLink href="/admin?tab=users" active={adminTab === 'users'} icon={<SidebarIcon path="M16 21v-1.5A3.5 3.5 0 0 0 12.5 16h-5A3.5 3.5 0 0 0 4 19.5V21m15-8.5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0ZM12 8.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z" />}>Pengguna</NavLink>
									<NavLink href="/admin?tab=workspaces" active={adminTab === 'workspaces'} icon={<SidebarIcon path="M3.75 7.5A1.75 1.75 0 0 1 5.5 5.75h3.1c.46 0 .9.18 1.23.5l1.17 1.17c.33.33.77.51 1.23.51h5.27A1.75 1.75 0 0 1 19.25 9.7v7.55A1.75 1.75 0 0 1 17.5 19H5.5A1.75 1.75 0 0 1 3.75 17.25z" />}>Ruang kerja</NavLink>
									<NavLink href="/admin?tab=diagrams" active={adminTab === 'diagrams'} icon={<SidebarIcon path="M4 5.75A1.75 1.75 0 0 1 5.75 4h4.5A1.75 1.75 0 0 1 12 5.75v4.5A1.75 1.75 0 0 1 10.25 12h-4.5A1.75 1.75 0 0 1 4 10.25zM12 13.75A1.75 1.75 0 0 1 13.75 12h4.5A1.75 1.75 0 0 1 20 13.75v4.5A1.75 1.75 0 0 1 18.25 20h-4.5A1.75 1.75 0 0 1 12 18.25zM6.5 12v2.5a2 2 0 0 0 2 2H12" />}>Diagram</NavLink>
								</div>
							</section>

							<section className="app-nav-section">
								<div className="app-nav-label">Aplikasi</div>
								<div className="app-nav-group">
									<NavLink href="/dashboard" active={false} icon={<SidebarIcon path="M10.5 19.5 3 12l7.5-7.5M3 12h18" />}>Kembali ke aplikasi</NavLink>
									<NavLink href="/settings" active={pathname.startsWith('/settings')} icon={<SidebarIcon path="M12 3v2.25m0 13.5V21m8.25-9H18m-12 0H3.75m13.16-5.41-1.6 1.59M8.69 15.31l-1.6 1.6m9.82 0-1.6-1.6m-6.62-6.62-1.6-1.59M15.5 12A3.5 3.5 0 1 1 12 8.5 3.5 3.5 0 0 1 15.5 12Z" />}>Pengaturan</NavLink>
								</div>
							</section>
						</>
					) : (
						<>
							<section className="app-nav-section">
								<div className="app-nav-label">Platform</div>
								<div className="app-nav-group">
									<NavLink href="/dashboard" active={pathname === '/dashboard'} icon={<SidebarIcon path="M4 6.75A1.75 1.75 0 0 1 5.75 5h3.5A1.75 1.75 0 0 1 11 6.75v3.5A1.75 1.75 0 0 1 9.25 12h-3.5A1.75 1.75 0 0 1 4 10.25zm9 0A1.75 1.75 0 0 1 14.75 5h3.5A1.75 1.75 0 0 1 20 6.75v3.5A1.75 1.75 0 0 1 18.25 12h-3.5A1.75 1.75 0 0 1 13 10.25zM4 15.75A1.75 1.75 0 0 1 5.75 14h12.5A1.75 1.75 0 0 1 20 15.75v2.5A1.75 1.75 0 0 1 18.25 20H5.75A1.75 1.75 0 0 1 4 18.25z" />}>Dashboard</NavLink>
									<NavLink href="/team" active={pathname.startsWith('/team')} icon={<SidebarIcon path="M16 21v-1.5A3.5 3.5 0 0 0 12.5 16h-5A3.5 3.5 0 0 0 4 19.5V21m15-8.5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0ZM12 8.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z" />}>Anggota Tim</NavLink>
									<NavLink href="/settings" active={pathname.startsWith('/settings')} icon={<SidebarIcon path="M12 3v2.25m0 13.5V21m8.25-9H18m-12 0H3.75m13.16-5.41-1.6 1.59M8.69 15.31l-1.6 1.6m9.82 0-1.6-1.6m-6.62-6.62-1.6-1.59M15.5 12A3.5 3.5 0 1 1 12 8.5 3.5 3.5 0 0 1 15.5 12Z" />}>Pengaturan</NavLink>
									{parsedUser?.role === 'admin' && (
										<NavLink href="/admin" active={pathname.startsWith('/admin')} icon={<SidebarIcon path="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />}>Admin</NavLink>
									)}
								</div>
							</section>

							<section className="app-nav-section">
								<div className="app-nav-header">
									<span className="app-nav-label">Workspace</span>
									<a href="/dashboard" className="app-sidebar-add" aria-label="Create Workspace">+</a>
								</div>
								<div className="app-nav-group">
									{workspaces.length === 0 ? (
										<div className="app-sidebar-empty">
											Belum ada workspace. Buat yang pertama dari dashboard.
										</div>
									) : (
										workspaces.map((ws) => {
											const active = pathname === `/workspace/${ws.id}`;
											return (
												<a
													key={ws.id}
													href={`/workspace/${ws.id}`}
													className={`app-workspace-link group relative ${active ? 'is-active' : ''}`}
												>
													<span className={`app-nav-indicator ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'}`}></span>
													<span className="app-workspace-mark">
														{ws.name?.slice(0, 1)?.toUpperCase() ?? 'W'}
													</span>
													<span className="app-workspace-copy">
														<span className={`app-workspace-name ${active ? 'is-active' : ''}`}>{ws.name}</span>
														<span className="app-workspace-meta">Ruang kerja</span>
													</span>
												</a>
											);
										})
									)}
								</div>
							</section>
						</>
					)}
				</div>

				<div className="app-user-block relative">
					<button className="app-user-button" onClick={(e) => { e.stopPropagation(); setShowUserMenu((v) => !v); }}>
						<Avatar size="md" initials={user ? initials : 'G'} />
						<span className="app-user-copy">
							<span className="app-user-name">{user ? displayName : 'Mode tamu'}</span>
							<span className="app-user-email">{user ? displayEmail : 'Mode demo'}</span>
						</span>
						<svg className={`app-user-chevron ${showUserMenu ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
						</svg>
					</button>
					{showUserMenu ? (
						<div className="app-user-menu glass-panel" onClick={(e) => e.stopPropagation()}>
							{user ? (
								<>
									<Link href="/settings" className="app-user-link" onClick={() => setShowUserMenu(false)}>Pengaturan akun</Link>
									<button className="app-user-link app-user-signout" onClick={handleLogout}>Keluar</button>
								</>
							) : (
								<>
									<Link href="/login" className="app-user-link app-user-login" onClick={() => setShowUserMenu(false)}>Masuk</Link>
									<Link href="/register" className="app-user-link" onClick={() => setShowUserMenu(false)}>Buat akun</Link>
								</>
							)}
						</div>
					) : null}
				</div>
			</aside>
		</>
	);
}
