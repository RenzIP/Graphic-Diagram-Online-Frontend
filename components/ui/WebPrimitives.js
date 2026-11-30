'use client';

import Link from 'next/link';
import Modal from './Modal.js';

export { default as Toast } from './Toast.js';

export function SectionHeader({ kicker, title, description, children, titleId, ...props }) {
	return (
		<header className="web-section-header" {...props}>
			{kicker ? <p className="section-kicker">{kicker}</p> : null}
			<h2 id={titleId} className="font-serif text-3xl text-[var(--text)]">{title}</h2>
			{description ? <p className="web-section-description">{description}</p> : null}
			{children}
		</header>
	);
}

export function FeatureCard({ icon, title, description, featured = false, children, ...props }) {
	return (
		<article className={`web-feature-card${featured ? ' is-featured' : ''}`} {...props}>
			{icon ? <span className="web-feature-icon" aria-hidden="true">{icon}</span> : null}
			<h3 className="web-card-title">{title}</h3>
			<p className="web-card-description">{description}</p>
			{children}
		</article>
	);
}

export function TemplateCard({ name, description, thumbnail, href, onSelect, meta, namePrefix, icon, featured = false, wide = false, active = false, compact = false, actionLabel, ...props }) {
	const body = (
		<>
			{namePrefix ? <span className="sr-only">{namePrefix}</span> : null}
			<span className="web-template-preview" aria-hidden="true">
				{typeof thumbnail === 'string' ? <span dangerouslySetInnerHTML={{ __html: thumbnail }} /> : thumbnail}
			</span>
			<span className="web-template-copy">
				<span className="web-template-title-row">
					{icon ? <span className="web-template-type-icon" aria-hidden="true">{icon}</span> : null}
					<span className="web-card-title">{name}</span>
				</span>
				{description ? <span className="web-card-description web-template-description">{description}</span> : null}
				{meta ? <span className="web-template-meta">{meta}</span> : null}
				{actionLabel ? <span className="web-template-action" aria-hidden="true">{actionLabel}</span> : null}
			</span>
		</>
	);
	const className = `web-template-card${featured ? ' is-featured' : ''}${wide ? ' is-wide' : ''}${active ? ' is-active' : ''}${compact ? ' is-compact' : ''}`;
	if (href) {
		return <Link className={className} href={href} {...props}>{body}</Link>;
	}
	return (
		<button type="button" className={className} onClick={onSelect} {...props}>{body}</button>
	);
}

export function EmptyState({ title, description, children, actions, ...props }) {
	return (
		<div className="web-empty-state" {...props}>
			<h3 className="web-empty-title">{title}</h3>
			{description ? <p className="web-card-description">{description}</p> : null}
			{children}
			{actions ? <div className="web-empty-actions">{actions}</div> : null}
		</div>
	);
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Ya, lanjutkan', cancelLabel = 'Batal', onConfirm, onCancel, ...props }) {
	return (
		<Modal open={open} onClose={onCancel} title={title} {...props}>
			<div className="web-confirm-body">
				<p className="web-card-description">{message}</p>
				<div className="web-dialog-actions">
					<button type="button" className="btn-secondary" onClick={onCancel}>{cancelLabel}</button>
					<button type="button" className="btn-danger" onClick={onConfirm}>{confirmLabel}</button>
				</div>
			</div>
		</Modal>
	);
}

export function SettingRow({ label, description, htmlFor, control, children, testId, ...props }) {
	return (
		<div className="setting-row" data-testid={testId} {...props}>
			<div className="setting-row-copy">
				{htmlFor ? <label className="setting-label" htmlFor={htmlFor}>{label}</label> : <span className="setting-label">{label}</span>}
				{description ? <p className="setting-description">{description}</p> : null}
			</div>
			<div className="setting-row-control">{control ?? children}</div>
		</div>
	);
}

export function SegmentedControl({ options = [], value, onChange, label, name, testId }) {
	const valid = options.filter((option) => option && option.value !== undefined);
	const move = (event) => {
		if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) return;
		event.preventDefault();
		const current = valid.findIndex((option) => option.value === value);
		const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
		const next = valid[(current + step + valid.length) % valid.length];
		if (next) onChange?.(next.value);
	};
	return (
		<div className="segmented-control" role="radiogroup" aria-label={label} data-testid={testId} onKeyDown={move}>
			{valid.map((option) => (
				<button
					type="button"
					key={option.value}
					role="radio"
					aria-checked={option.value === value}
					className={option.value === value ? 'is-active' : ''}
					data-testid={testId ? `${testId}-${option.value}` : undefined}
					onClick={() => onChange?.(option.value)}
					tabIndex={option.value === value ? 0 : -1}
				>
					{option.label}
				</button>
			))}
			{name ? <span className="sr-only" aria-hidden="true">{name}</span> : null}
		</div>
	);
}

export function Toggle({ checked, onChange, label, description, disabled = false, testId, id }) {
	return (
		<button
			type="button"
			id={id}
			role="switch"
			aria-checked={Boolean(checked)}
			aria-label={label}
			aria-describedby={description ? `${id || testId || 'toggle'}-desc` : undefined}
			disabled={disabled}
			className={`web-toggle${checked ? ' is-on' : ''}`}
			data-testid={testId}
			onClick={() => onChange?.(!checked)}
		>
			<span className="web-toggle-track" aria-hidden="true"><span className="web-toggle-thumb" /></span>
			<span className="web-toggle-label">{label}</span>
		</button>
	);
}

export function Select({ options = [], value, onChange, label, id, testId, ...props }) {
	const selectId = id || (typeof label === 'string' ? `pilih-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
	return (
		<span className="web-select-wrap">
			{label ? <label className="sr-only" htmlFor={selectId}>{label}</label> : null}
			<select id={selectId} className="field field-sm" value={value} onChange={(event) => onChange?.(event.target.value)} data-testid={testId} {...props}>
				{options.map((option) => (
					<option key={option.value} value={option.value}>{option.label}</option>
				))}
			</select>
		</span>
	);
}

export function Kbd({ children, ...props }) {
	return <kbd className="web-kbd" {...props}>{children}</kbd>;
}

export function Skeleton({ width, height = 14, count = 1, testId }) {
	return (
		<span className="web-skeleton-group" data-testid={testId} aria-hidden="true">
			{Array.from({ length: count }, (_, index) => (
				<span key={index} className="skeleton web-skeleton" style={{ width: width ?? '100%', height }} />
			))}
		</span>
	);
}

const webPrimitives = {
	SectionHeader,
	FeatureCard,
	TemplateCard,
	EmptyState,
	ConfirmDialog,
	SettingRow,
	SegmentedControl,
	Toggle,
	Select,
	Kbd,
	Skeleton
};

export default webPrimitives;
