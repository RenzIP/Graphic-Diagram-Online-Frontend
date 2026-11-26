'use client';

import Link from 'next/link';

const variants = {
	primary: 'border border-[var(--text)] bg-[var(--text)] text-[var(--canvas)] hover:bg-[var(--text-muted)] hover:border-[var(--text-muted)]',
	accent: 'border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--text)] hover:border-[var(--text)] hover:text-[var(--canvas)]',
	secondary: 'border border-[var(--border-strong)] bg-transparent text-[var(--text)] hover:bg-[var(--surface-hover)]',
	ghost: 'border border-transparent bg-transparent text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
	outline: 'border border-[var(--border-strong)] bg-transparent text-[var(--text)] hover:bg-[var(--surface-hover)]',
	danger: 'border border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:border-[var(--danger)] hover:text-[var(--danger)] hover:bg-[var(--surface-hover)]'
};

const sizes = {
	sm: 'h-8 rounded-[6px] px-3 text-xs',
	md: 'h-10 rounded-[8px] px-4 text-sm',
	lg: 'h-12 rounded-[8px] px-6 text-sm',
	icon: 'h-8 w-8 rounded-[6px]'
};

export default function Button({
	variant = 'primary',
	size = 'md',
	href,
	className = '',
	children,
	type = 'button',
	disabled = false,
	onClick,
	...props
}) {
	const classes = `inline-flex items-center justify-center gap-2 font-medium transition-[background-color,border-color,color,opacity] duration-150 ease-[cubic-bezier(0.2,0,0,1)] disabled:pointer-events-none disabled:opacity-50 ${variants[variant] ?? variants.primary} ${sizes[size] ?? sizes.md} ${className}`;

	if (href) {
		return (
			<Link href={href} className={classes} {...props}>
				{children}
			</Link>
		);
	}

	return (
		<button type={type} disabled={disabled} onClick={onClick} className={classes} {...props}>
			{children}
		</button>
	);
}
