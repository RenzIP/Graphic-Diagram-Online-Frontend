'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const sizes = {
	sm: 'max-w-md',
	md: 'max-w-lg',
	lg: 'max-w-2xl',
	xl: 'max-w-4xl'
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({ open, onClose, title, children, size = 'md', className = '', onMouseDown, ...rest }) {
	const [mounted, setMounted] = useState(false);
	const dialogRef = useRef(null);
	const restoreRef = useRef(null);
	const onCloseRef = useRef(onClose);
	const titleId = useId();

	useEffect(() => {
		onCloseRef.current = onClose;
	}, [onClose]);

	useEffect(() => {
		setMounted(true);
		return () => setMounted(false);
	}, []);

	// P10: a dialog must own focus while open and give it back on close.
	// Escape closes; Tab wraps inside the dialog instead of escaping to the
	// canvas behind it.
	useEffect(() => {
		if (!open || !mounted) return undefined;
		restoreRef.current = document.activeElement;
		const dialog = dialogRef.current;
		const focusables = () => Array.from(dialog?.querySelectorAll(FOCUSABLE) ?? [])
			.filter((element) => element.getClientRects().length > 0);

		const timer = requestAnimationFrame(() => (focusables()[0] ?? dialog)?.focus?.());
		function onKeyDown(event) {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				onCloseRef.current?.();
				return;
			}
			if (event.key !== 'Tab') return;
			const items = focusables();
			if (!items.length) {
				event.preventDefault();
				dialog?.focus?.();
				return;
			}
			const first = items[0];
			const last = items[items.length - 1];
			const active = document.activeElement;
			if (event.shiftKey && (active === first || !dialog?.contains(active))) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && (active === last || !dialog?.contains(active))) {
				event.preventDefault();
				first.focus();
			}
		}
		document.addEventListener('keydown', onKeyDown, true);
		return () => {
			cancelAnimationFrame(timer);
			document.removeEventListener('keydown', onKeyDown, true);
			const previous = restoreRef.current;
			if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
		};
	}, [open, mounted]);

	if (!open || !mounted) return null;

	return createPortal(
		<div className="fixed inset-0 flex items-center justify-center bg-[rgba(0,0,0,0.6)] p-4" style={{ zIndex: 2147483647 }} onMouseDown={onClose}>
			<div
				ref={dialogRef}
				{...rest}
				className={`modal-in glass-panel max-h-[calc(100vh-2rem)] w-full overflow-y-auto rounded-[12px] text-[var(--text)] ${sizes[size] ?? sizes.md} ${className}`}
				role="dialog"
				aria-modal="true"
				aria-labelledby={title ? titleId : undefined}
				tabIndex={-1}
				onMouseDown={(event) => {
					onMouseDown?.(event);
					event.stopPropagation();
				}}
			>
				{title ? (
					<div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-4">
						<div>
							<p className="mb-0.5 text-[0.6875rem] font-normal tracking-normal text-[var(--text-faint)]">Dialog</p>
							<h3 id={titleId} className="font-serif text-lg text-[var(--text)]">{title}</h3>
						</div>
						<button className="rounded-[6px] border border-[var(--border)] bg-transparent p-2 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" onClick={onClose} aria-label="Tutup">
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
