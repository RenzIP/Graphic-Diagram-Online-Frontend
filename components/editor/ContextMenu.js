'use client';

import { useEffect } from 'react';
import { contextMenuIds, getCommand, runCommand } from '../../lib/editor/commands.js';

export default function ContextMenu({ menu, context, onClose }) {
	useEffect(() => {
		if (!menu) return undefined;
		function onOutside(event) {
			if (event.target?.closest?.('.editor-context-menu')) return;
			onClose();
		}
		function onKey(event) {
			if (event.key === 'Escape') onClose();
		}
		document.addEventListener('mousedown', onOutside);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('mousedown', onOutside);
			document.removeEventListener('keydown', onKey);
		};
	}, [menu, onClose]);

	if (!menu) return null;
	const ids = contextMenuIds(menu.kind);

	return (
		<div
			className="editor-context-menu"
			role="menu"
			aria-label="Menu konteks"
			data-testid="editor-context-menu"
			style={{ left: menu.x, top: menu.y }}
			onContextMenu={(event) => event.preventDefault()}
		>
			{ids.map((id, index) => {
				if (id === null) return <div key={`divider-${index}`} className="editor-context-divider" role="separator" />;
				const command = getCommand(id);
				if (!command || !command.enabled(context)) return null;
				return (
					<button
						key={id}
						type="button"
						role="menuitem"
						aria-label={command.ariaLabel}
						className="editor-context-item"
						data-testid={`editor-context-${menu.kind}-${id}`}
						onClick={() => { runCommand(id, context); onClose(); }}
					>
						<span>{command.label}</span>
						{command.shortcut ? <span className="editor-context-shortcut">{command.shortcut}</span> : null}
					</button>
				);
			})}
		</div>
	);
}
