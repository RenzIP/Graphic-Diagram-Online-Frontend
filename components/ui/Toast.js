'use client';

import { useEffect, useState } from 'react';

export default function Toast() {
	const [toasts, setToasts] = useState([]);

	useEffect(() => {
		window.__gradiol_toast = (message, type = 'info') => {
			const id = crypto.randomUUID();
			setToasts((items) => [...items, { id, message, type }]);
			setTimeout(() => setToasts((items) => items.filter((toast) => toast.id !== id)), 3000);
		};
		return () => {
			delete window.__gradiol_toast;
		};
	}, []);

	return (
		<div className="fixed right-4 bottom-4 z-[60] space-y-2" role="status" aria-live="polite" aria-label="Notifikasi">
			{toasts.map((toast) => (
				<div
					key={toast.id}
					role={toast.type === 'error' ? 'alert' : undefined}
					className={`glass-panel min-w-[260px] rounded-[12px] px-4 py-3 text-sm text-[var(--text)] ${
						toast.type === 'error'
							? 'border-[var(--danger)]'
							: toast.type === 'success'
								? 'border-[var(--success)]'
								: 'border-[var(--border)]'
					}`}
				>
					<div className="flex items-start gap-3">
						<span className={`mt-2 inline-flex h-1.5 w-1.5 rounded-full ${
							toast.type === 'error' ? 'bg-[var(--danger)]' : toast.type === 'success' ? 'bg-[var(--success)]' : 'bg-[var(--accent)]'
						}`}></span>
						<span className="leading-6">{toast.message}</span>
					</div>
				</div>
			))}
		</div>
	);
}
