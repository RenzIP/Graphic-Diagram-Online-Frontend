'use client';

import { useEffect, useState } from 'react';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { setAuthToken } from '../../../lib/stores/auth.js';

function AuthCallbackContent() {
	const searchParams = useSearchParams();
	const [message, setMessage] = useState('Memeriksa sesi...');

	useEffect(() => {
		// Read token from URL fragment (hash) - more secure than query params
		// Fragment is not sent to server, not in logs, not in Referer headers
		const hash = window.location.hash;
		const hashParams = new URLSearchParams(hash.substring(1)); // Remove leading #
		const token = hashParams.get('token');
		
		// Error still comes from query params (set by backend on failure)
		const error = searchParams.get('error');
		const redirectTo = searchParams.get('redirect') || '/dashboard';

		if (error) {
			window.location.href = `/login?error=${encodeURIComponent(error)}`;
			return;
		}
		if (!token) {
			window.location.href = '/login?error=Missing authentication token';
			return;
		}

		setAuthToken(token)
			.then(() => {
				const secure = window.location.protocol === 'https:' ? '; Secure' : '';
				localStorage.setItem('auth_token', token);
				document.cookie = `auth_token=${token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax${secure}`;
				window.location.href = redirectTo;
			})
			.catch(() => {
				setMessage('Autentikasi gagal. Mengalihkan...');
				window.location.href = '/login?error=Authentication failed';
			});
	}, [searchParams]);

	return (
		<div className="auth-ui auth-shell">
			<div className="auth-grid"></div>
			<div className="glass-panel auth-card-surface relative z-10 rounded-[12px] px-10 py-12 text-center text-[var(--text-muted)]">
				<div className="auth-callback mx-auto mb-5 border-2 border-[var(--border-strong)] border-t-[var(--accent)]"></div>
				<p className="text-sm font-medium text-[var(--text)]">{message}</p>
				<p className="auth-subtitle mt-2">Menyiapkan ruang kerja Anda.</p>
			</div>
		</div>
	);
}

export default function AuthCallbackPage() {
	return (
		<Suspense fallback={null}>
			<AuthCallbackContent />
		</Suspense>
	);
}
