'use client';

import { Toaster } from 'react-hot-toast';
import { useEffect, useState } from 'react';

export default function ClientToaster() {
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);
	if (!mounted) return null;

	return (
		<Toaster
			position="top-center"
			reverseOrder={false}
			toastOptions={{
				style: {
					background: 'var(--surface-elevated)',
					color: 'var(--text)',
					border: '1px solid var(--border)',
					borderRadius: '12px',
					fontSize: '14px',
					boxShadow: 'none'
				},
				success: { iconTheme: { primary: 'var(--success)', secondary: 'var(--surface-elevated)' } },
				error: { iconTheme: { primary: 'var(--danger)', secondary: 'var(--surface-elevated)' } }
			}}
		/>
	);
}
