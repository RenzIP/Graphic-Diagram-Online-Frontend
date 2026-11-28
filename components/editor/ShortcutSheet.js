'use client';

import Modal from '../ui/Modal.js';
import { COMMANDS, KEYBOARD_SHORTCUTS, MENU_GROUPS } from '../../lib/editor/commands.js';

export default function ShortcutSheet({ open = false, onClose }) {
	if (!open) return null;

	const groupLabels = new Map(MENU_GROUPS.map((group) => [group.id, group.label]));
	const registered = COMMANDS.filter((command) => command.shortcut);

	return (
		<Modal open={open} onClose={onClose} title="Pintasan keyboard" size="md">
			<div className="editor-modal-body" data-testid="editor-shortcut-sheet">
				<p className="editor-modal-copy">Pintasan kanvas dan editor. Menu dan command palette memakai daftar perintah yang sama.</p>
				<div className="editor-shortcut-grid">
					{KEYBOARD_SHORTCUTS.map((item) => (
						<div
							className="editor-shortcut-row"
							key={item.id}
							data-testid={`editor-shortcut-${item.id.replace(/([A-Z])/g, '-$1').toLowerCase()}`}
						>
							<span>{item.label}</span>
							<span className="editor-menu-shortcut tabular-nums">{item.shortcut}</span>
						</div>
					))}
					{registered.map((command) => (
						<div className="editor-shortcut-row" key={command.id} data-testid={`editor-shortcut-command-${command.id}`}>
							<span>{groupLabels.get(command.group) ?? command.group} · {command.label}</span>
							<span className="editor-menu-shortcut tabular-nums">{command.shortcut}</span>
						</div>
					))}
				</div>
			</div>
		</Modal>
	);
}
