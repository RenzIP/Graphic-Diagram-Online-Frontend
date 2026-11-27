'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../ui/Modal.js';
import { MENU_GROUPS, searchCommands } from '../../lib/editor/commands.js';
import { arrowStep, nextArrowIndex } from '../../lib/editor/keyboardNav.js';

export default function CommandPalette({ open = false, context, onClose }) {
	const [query, setQuery] = useState('');
	const [active, setActive] = useState(0);
	const inputRef = useRef(null);
	const groupLabels = useMemo(() => new Map(MENU_GROUPS.map((group) => [group.id, group.label])), []);
	const items = useMemo(() => searchCommands(query, context), [query, context]);

	useEffect(() => {
		if (!open) return undefined;
		setQuery('');
		setActive(0);
		const frame = requestAnimationFrame(() => inputRef.current?.focus());
		return () => cancelAnimationFrame(frame);
	}, [open]);

	useEffect(() => {
		if (active >= items.length) setActive(0);
	}, [active, items.length]);

	if (!open) return null;

	function run(command) {
		command.run(context);
		onClose?.();
	}

	function handleKeyDown(event) {
		if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', 'Escape'].includes(event.key)) {
			event.stopPropagation();
		}
		const step = arrowStep(event.key);
		if (step !== 0) {
			event.preventDefault();
			setActive(nextArrowIndex(items.length, active, step) ?? 0);
			return;
		}
		if (event.key === 'Home') {
			event.preventDefault();
			setActive(0);
		} else if (event.key === 'End') {
			event.preventDefault();
			setActive(Math.max(0, items.length - 1));
		} else if (event.key === 'Enter') {
			event.preventDefault();
			const command = items[active];
			if (command) run(command);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			onClose?.();
		}
	}

	return (
		<Modal open={open} onClose={onClose} title="Command palette" size="md">
			<div className="editor-modal-body editor-command-palette">
				<input
					ref={inputRef}
					type="search"
					className="field editor-command-search"
					value={query}
					onChange={(event) => { setQuery(event.target.value); setActive(0); }}
					onKeyDown={handleKeyDown}
					placeholder="Cari perintah..."
					aria-label="Cari perintah"
					aria-controls="gradiol-command-list"
					aria-activedescendant={items[active] ? `gradiol-command-${items[active].id}` : undefined}
					autoComplete="off"
					data-testid="editor-palette-search"
				/>
				{items.length === 0 ? (
					<p className="editor-modal-copy">Tidak ada perintah yang cocok.</p>
				) : (
					<div className="editor-command-list" id="gradiol-command-list" role="listbox" aria-label="Perintah editor" data-testid="editor-palette-list">
						{items.map((command, index) => (
							<button
								key={command.id}
								id={`gradiol-command-${command.id}`}
								type="button"
								role="option"
								aria-selected={index === active}
								aria-label={command.ariaLabel}
								className={`editor-command-item ${index === active ? 'is-active' : ''}`}
								data-testid={`editor-palette-item-${command.id}`}
								onMouseEnter={() => setActive(index)}
								onClick={() => run(command)}
							>
								<span>{command.label}</span>
								<span className="editor-command-group">{groupLabels.get(command.group) ?? command.group}</span>
								{command.shortcut ? <span className="editor-menu-shortcut tabular-nums">{command.shortcut}</span> : null}
							</button>
						))}
					</div>
				)}
				<p className="editor-modal-copy">Panah untuk memilih, Enter untuk menjalankan, Esc untuk menutup.</p>
			</div>
		</Modal>
	);
}
