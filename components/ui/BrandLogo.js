'use client';

export function BrandMark({ className = 'h-4 w-4', iconClassName = 'h-3 w-3' }) {
	return (
		<div className={`flex items-center justify-center rounded-[4px] border border-[var(--accent)] bg-transparent text-[var(--accent)] ${className}`}>
			<svg className={`${iconClassName} text-current`} viewBox="0 0 64 64" fill="none" aria-hidden="true">
				<path d="M18 22C18 16.477 22.477 12 28 12H37C45.284 12 52 18.716 52 27V28" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
				<path d="M48 34H34V48H28C22.477 48 18 43.523 18 38V22Z" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
				<circle cx="18" cy="22" r="4.5" fill="currentColor" />
				<circle cx="48" cy="28" r="4.5" fill="currentColor" opacity="0.55" />
				<circle cx="34" cy="48" r="4.5" fill="currentColor" opacity="0.55" />
			</svg>
		</div>
	);
}

export default function BrandLogo({
	className = '',
	hideMark = false,
	markClassName = 'h-4 w-4',
	iconClassName = 'h-3 w-3',
	nameClassName = 'text-lg text-[var(--text)]',
	subtitleClassName = 'text-[0.6875rem] font-normal lowercase tracking-normal text-[var(--text-faint)]',
	subtitle = 'Diagram visual daring'
}) {
	return (
		<div className={`flex items-center gap-2 ${className}`}>
			{hideMark ? null : <BrandMark className={markClassName} iconClassName={iconClassName} />}
			<div>
				<p className={`font-serif text-[var(--text)] ${nameClassName}`}>GraDiOl</p>
				<p className={subtitleClassName}>{subtitle}</p>
			</div>
		</div>
	);
}
