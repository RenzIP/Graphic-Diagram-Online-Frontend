'use client';

export default function CollapsibleSection({ id, title, open, onToggle, children }) {
	return (
		<div className="editor-property-group editor-fold">
			<button type="button" className="editor-fold-head" onClick={onToggle} aria-expanded={!!open} aria-controls={id}>
				<svg className={`editor-chevron ${open ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
					<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
				</svg>
				<span className="editor-section-title">{title}</span>
			</button>
			{open ? <div id={id} className="editor-fold-body">{children}</div> : null}
		</div>
	);
}
