'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { COMMANDS, MENU_GROUPS } from '../../lib/editor/commands.js';

export default function MenuBar({ context }) {
	const [openGroup, setOpenGroup] = useState(null);
	const [activeIndex, setActiveIndex] = useState(-1);
	const rootRef = useRef(null);
	const groupRefs = useRef([]);
	const itemRefs = useRef([]);

	const groups = useMemo(() => MENU_GROUPS.map((group) => ({
		...group,
		items: COMMANDS.filter((command) => command.group === group.id && !command.menuHidden && command.enabled(context))
	})), [context]);

	const activeGroup = groups.find((group) => group.id === openGroup);
	const items = activeGroup?.items ?? [];

	useEffect(() => {
		if (!openGroup) return undefined;
		function closeOnOutside(event) {
			if (rootRef.current && !rootRef.current.contains(event.target)) {
				setOpenGroup(null);
				setActiveIndex(-1);
			}
		}
		document.addEventListener('mousedown', closeOnOutside);
		return () => document.removeEventListener('mousedown', closeOnOutside);
	}, [openGroup]);

	useEffect(() => {
		if (openGroup && activeIndex >= 0) itemRefs.current[activeIndex]?.focus();
	}, [openGroup, activeIndex]);

	function focusGroup(index) {
		const next = (index + groups.length) % groups.length;
		groupRefs.current[next]?.focus();
	}

	function openAt(index, start = 0) {
		const group = groups[index];
		if (!group || group.items.length === 0) return;
		setOpenGroup(group.id);
		setActiveIndex(start);
	}

	function handleGroupKeyDown(event, index) {
		if (event.key === 'ArrowRight') {
			event.preventDefault();
			focusGroup(index + 1);
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			focusGroup(index - 1);
		} else if (event.key === 'ArrowDown') {
			event.preventDefault();
			openAt(index, 0);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			const group = groups[index];
			if (group?.items.length) openAt(index, group.items.length - 1);
		} else if (event.key === 'Escape') {
			setOpenGroup(null);
			setActiveIndex(-1);
		}
	}

	function handleItemKeyDown(event, index) {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			setActiveIndex((index + 1) % items.length);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			setActiveIndex((index - 1 + items.length) % items.length);
		} else if (event.key === 'Home') {
			event.preventDefault();
			setActiveIndex(0);
		} else if (event.key === 'End') {
			event.preventDefault();
			setActiveIndex(items.length - 1);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			setOpenGroup(null);
			setActiveIndex(-1);
			const indexOfGroup = groups.findIndex((group) => group.id === openGroup);
			groupRefs.current[indexOfGroup]?.focus();
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			items[index].run(context);
			setOpenGroup(null);
			setActiveIndex(-1);
		}
	}

	return (
		<nav className="editor-menu-bar" ref={rootRef} aria-label="Bilah menu editor" data-testid="editor-menu-bar">
			{groups.map((group, index) => {
				const isOpen = openGroup === group.id;
				return (
					<div className="editor-menu-root" key={group.id}>
						<button
							ref={(element) => { groupRefs.current[index] = element; }}
							type="button"
							className={`editor-menu-trigger ${isOpen ? 'is-open' : ''}`}
							data-testid={`editor-menu-trigger-${group.id}`}
							aria-haspopup={group.items.length ? 'menu' : undefined}
							aria-expanded={group.items.length ? isOpen : undefined}
							aria-disabled={group.items.length === 0 || undefined}
							title={group.items.length ? undefined : 'Belum ada aksi yang tersedia'}
							onClick={() => {
								if (group.items.length === 0) return;
								setOpenGroup(isOpen ? null : group.id);
								setActiveIndex(-1);
							}}
							onKeyDown={(event) => handleGroupKeyDown(event, index)}
							onMouseEnter={() => {
								if (openGroup && openGroup !== group.id && group.items.length) {
									setOpenGroup(group.id);
									setActiveIndex(-1);
								}
							}}
						>
							{group.label}
						</button>
						{isOpen && group.items.length ? (
							<div className="editor-menu-dropdown" role="menu" aria-label={group.label}>
								{group.items.map((command, itemIndex) => (
									<button
										key={command.id}
										ref={(element) => { itemRefs.current[itemIndex] = element; }}
										type="button"
										role="menuitem"
										aria-label={command.ariaLabel}
										className="editor-menu-item"
										data-testid={`editor-menu-item-${command.id}`}
										onClick={() => {
											command.run(context);
											setOpenGroup(null);
											setActiveIndex(-1);
										}}
										onKeyDown={(event) => handleItemKeyDown(event, itemIndex)}
									>
										<span>{command.label}</span>
										{command.shortcut ? <span className="editor-menu-shortcut tabular-nums">{command.shortcut}</span> : null}
									</button>
								))}
							</div>
						) : null}
					</div>
				);
			})}
		</nav>
	);
}
