'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const sizes = {
	sm: 'max-w-md',
	md: 'max-w-lg',
	lg: 'max-w-2xl',
	xl: 'max-w-4xl'
};

export default function Modal({ open, onClose, title, children, size = 'md' }) {
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
		return () => setMounted(false);
	}, []);

	if (!open || !mounted) return null;

	return createPortal(
		<div className="fixed inset-0 flex items-center justify-center bg-[rgba(0,0,0,0.6)] p-4" style={{ zIndex: 2147483647 }} onMouseDown={onClose}>
			<div
				className={`modal-in glass-panel max-h-[calc(100vh-2rem)] w-full overflow-y-auto rounded-[12px] text-[var(--text)] ${sizes[size] ?? sizes.md}`}
				onMouseDown={(e) => e.stopPropagation()}
			>
				{title ? (
					<div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-4">
						<div>
							<p className="mb-0.5 text-[0.6875rem] font-normal tracking-normal text-[var(--text-faint)]">Dialog</p>
							<h3 className="font-serif text-lg text-[var(--text)]">{title}</h3>
						</div>
						<button className="rounded-[6px] border border-[var(--border)] bg-transparent p-2 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" onClick={onClose} aria-label="Close">
							<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6 18L18 6M6 6l12 12" />
							</svg>
						</button>
					</div>
				) : null}
				{children}
			</div>
		</div>,
		document.body
	);
}
