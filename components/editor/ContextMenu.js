'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { contextMenuIds, getCommand, runCommand } from '../../lib/editor/commands.js';

export default function ContextMenu({ menu, context, onClose }) {
	const menuRef = useRef(null);
	const [position, setPosition] = useState({ left: 0, top: 0 });

	useLayoutEffect(() => {
		if (!menu) return;
		const element = menuRef.current;
		const margin = 8;
		const width = element?.offsetWidth ?? 200;
		const height = element?.offsetHeight ?? 0;
		const maxLeft = Math.max(margin, window.innerWidth - width - margin);
		const maxTop = Math.max(margin, window.innerHeight - height - margin);
		setPosition({
			left: Math.min(Math.max(margin, menu.x), maxLeft),
			top: Math.min(Math.max(margin, menu.y), maxTop)
		});
	}, [menu]);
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
			ref={menuRef}
			className="editor-context-menu"
			role="menu"
			aria-label="Menu konteks"
			data-testid="editor-context-menu"
			style={{ left: position.left, top: position.top }}
			onContextMenu={(event) => event.preventDefault()}
		>
			{ids.map((id, index) => {
				if (id === null) return <div key={`divider-${index}`} className="editor-context-divider" role="separator" />;
				const command = getCommand(id);
				if (!command) return null;
				const enabled = command.enabled(context);
				if (!enabled && !command.keepWhenDisabled) return null;
				return (
					<button
						key={id}
						type="button"
						role="menuitem"
						aria-label={command.ariaLabel}
						aria-disabled={enabled ? undefined : 'true'}
						disabled={!enabled}
						title={enabled ? undefined : command.disabledReason || undefined}
						className="editor-context-item"
						data-testid={`editor-context-${menu.kind}-${id}`}
						onClick={() => { if (!enabled) return; runCommand(id, context); onClose(); }}
					>
						<span>{command.label}</span>
						{command.shortcut ? <span className="editor-context-shortcut">{command.shortcut}</span> : null}
					</button>
				);
			})}
		</div>
	);
}
