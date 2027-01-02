'use client';

import { useEffect, useState } from 'react';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { authApi } from '../../../lib/api/auth.js';
import { setAuthToken } from '../../../lib/stores/auth.js';

function AuthCallbackContent() {
	const searchParams = useSearchParams();
	const [message, setMessage] = useState('Memeriksa sesi...');

	useEffect(() => {
		const error = searchParams.get('error');
		const redirectTo = searchParams.get('redirect') || '/dashboard';

		if (error) {
			window.location.href = `/login?error=${encodeURIComponent(error)}`;
			return;
		}

		// Token tidak lagi dibawa di URL. Backend sudah memasang cookie
		// HttpOnly refresh_token; tukar menjadi access token di memori.
		(async () => {
			try {
				const res = await authApi.refresh();
				if (!res?.token) throw new Error('missing token');
				await setAuthToken(res.token);
				window.location.href = redirectTo;
			} catch {
				setMessage('Autentikasi gagal. Mengalihkan...');
				window.location.href = '/login?error=Authentication failed';
			}
		})();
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
