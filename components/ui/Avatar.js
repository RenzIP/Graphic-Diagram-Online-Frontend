'use client';

const sizes = {
	sm: 'h-6 w-6 text-[10px]',
	md: 'h-8 w-8 text-[11px]',
	lg: 'h-10 w-10 text-xs'
};

export default function Avatar({ initials = '??', size = 'md' }) {
	return (
		<div className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] font-medium text-[var(--text-muted)] ${sizes[size] ?? sizes.md}`}>
			{initials}
		</div>
	);
}
