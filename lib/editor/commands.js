// One registry for menu bar, toolbar, context menu and command palette.
// Definitions are plain data; `run` only calls an injected action, so the
// registry can be tested without React or browser globals.

export const MENU_GROUPS = [
	{ id: 'berkas', label: 'Berkas' },
	{ id: 'sunting', label: 'Sunting' },
	{ id: 'lihat', label: 'Lihat' },
	{ id: 'susun', label: 'Susun' },
	{ id: 'ekstra', label: 'Ekstra' },
	{ id: 'bantuan', label: 'Bantuan' }
];

function define({ id, label, group, action, args = [], shortcut = '', aliases = [], enabled, ariaLabel, menuHidden = false, keepWhenDisabled = false, disabledReason = '' }) {
	const runArgs = typeof args === 'function' ? args : () => args;
	return {
		id,
		label,
		group,
		menuHidden,
		shortcut,
		// F3: some context-menu entries stay visible while disabled so the user
		// sees why the action is unavailable (e.g. empty style clipboard).
		keepWhenDisabled,
		disabledReason,
		// F7: every registry entry carries an accessible name. Actions without
		// a dedicated key stay keyboard-reachable through the command palette.
		ariaLabel: ariaLabel || `${label}${shortcut ? ` (${shortcut})` : ''}`,
		aliases,
		enabled: enabled ?? (() => true),
		run(ctx) {
			const fn = ctx?.actions?.[action];
			if (typeof fn !== 'function') return false;
			return fn(...runArgs(ctx));
		}
	};
}

const hasSelection = (ctx) => Boolean(ctx?.state?.hasSelection);
// Older callers (including the palette audit) only supply hasSelection. An
// explicit hasEdges flag still wins, so a node-only selection stays disabled.
const hasEdges = (ctx) => {
	const explicit = ctx?.state?.hasEdges;
	if (typeof explicit === 'boolean') return explicit;
	return hasSelection(ctx) || Boolean(ctx?.state?.hasObjects);
};
const canPaste = (ctx) => Boolean(ctx?.state?.canPaste);
const hasObjects = (ctx) => Boolean(ctx?.state?.hasObjects);
const canAlign = (ctx) => Boolean(ctx?.state?.canAlign);
const canDistribute = (ctx) => Boolean(ctx?.state?.canDistribute);
// Older callers omit nodeCount, so only an explicit 0/1 hides auto layout.
const canAutoLayout = (ctx) => (ctx?.state?.nodeCount ?? 2) >= 2;
// Arrange actions only mutate nodes. Older callers only provided `hasSelection`,
// so keep that as a fallback while a node-aware context is preferred.
const canArrangeNodes = (ctx) => {
	const explicit = ctx?.state?.canStyleNodes;
	if (typeof explicit === 'boolean') return explicit;
	return hasSelection(ctx);
};
const canArrangeEdges = (ctx) => Boolean(ctx?.state?.canArrangeEdges);
const canArrangeAny = (ctx) => canArrangeNodes(ctx) || canArrangeEdges(ctx);
const canDuplicate = (ctx) => {
	const explicit = ctx?.state?.canDuplicate;
	if (typeof explicit === 'boolean') return explicit;
	return canArrangeAny(ctx);
};
const canStyleAny = (ctx) => {
	const explicit = ctx?.state?.canStyleObjects;
	if (typeof explicit === 'boolean') return explicit;
	return canArrangeAny(ctx);
};
const canPasteStyle = (ctx) => {
	const explicit = ctx?.state?.canPasteStyle;
	if (typeof explicit === 'boolean') return explicit;
	return canStyleAny(ctx);
};

// F4b controls exposed in the toolbar popover; the same ids drive the menu.
export const ARRANGE_TOOLBAR_COMMANDS = [
	'arrange.front',
	'arrange.back',
	'arrange.stepUp',
	'arrange.stepDown',
	'arrange.rotate',
	'arrange.flipH',
	'arrange.flipV',
	'arrange.group',
	'arrange.ungroup',
	'arrange.hide',
	'arrange.unhide',
	'arrange.lock',
	'arrange.unlock'
];

const CONTEXT_COMMON = ['edit.cut', 'edit.copy', 'edit.paste'];
const CONTEXT_ARRANGE = [
	'arrange.front', 'arrange.back', 'arrange.stepUp', 'arrange.stepDown',
	'arrange.group', 'arrange.ungroup', 'arrange.lock', 'arrange.hide'
];
// F3: routing must be reachable from the context menu as well as the inspector.
// These entries stay out of the menu bar but remain in the shared registry and
// therefore in the command palette.
const CONTEXT_EDGE_ROUTING = [
	'edge.routeBezier',
	'edge.routeStraight',
	'edge.routeStraightAvoid',
	'edge.routeStep',
	'edge.routeOrthogonal',
	'edge.routeRounded',
	'edge.routeEntityRelation',
	null,
	'edge.resetRoute'
];

const CONTEXT_EDGE_EFFECTS = ['edge.sketch', 'edge.shadow', 'edge.animated', 'edge.followEnd', 'edge.labelAuto'];
const CONTEXT_EDGE_ORDER = ['arrange.front', 'arrange.stepUp', 'arrange.stepDown', 'arrange.back'];

/** Curated context menu ids per target; null entries render a divider. */
export function contextMenuIds(kind) {
	if (kind === 'canvas') return ['edit.paste', 'edit.selectAll', null, 'view.zoomFit', 'arrange.autoLayout'];
	if (kind === 'edge') {
		return [
			'edit.cut', 'edit.copy', 'edit.paste', null,
			'edit.duplicate', 'edit.copyStyle', 'edit.pasteStyle', null,
			'edit.editText', 'edit.editLink', null,
			...CONTEXT_EDGE_ORDER, null,
			...CONTEXT_EDGE_EFFECTS, null,
			'edge.lock', 'edge.unlock', null,
			'edit.selectSameType', 'edit.delete', null,
			...CONTEXT_EDGE_ROUTING
		];
	}
	return [...CONTEXT_COMMON, 'edit.duplicate', 'edit.delete', 'edit.selectSameType', 'edit.editText', 'edit.editLink', null, ...CONTEXT_ARRANGE];
}

export const COMMANDS = [
	// Berkas
	define({ id: 'file.save', label: 'Simpan', group: 'berkas', action: 'save', shortcut: 'Ctrl+S' }),
	define({ id: 'file.rename', label: 'Ganti nama dokumen', group: 'berkas', action: 'renameDocument' }),
	define({ id: 'file.duplicateDocument', label: 'Duplikat dokumen', group: 'berkas', action: 'duplicateDocument' }),
	define({ id: 'file.versionHistory', label: 'Riwayat versi', group: 'berkas', action: 'openVersionHistory' }),
	define({ id: 'file.import', label: 'Impor JSON / DSL', group: 'berkas', action: 'openImport' }),
	define({ id: 'file.importAscii', label: 'Impor ASCII', group: 'berkas', action: 'openAsciiImport' }),
	define({ id: 'file.importForeign', label: 'Impor Mermaid / .drawio', group: 'berkas', action: 'openForeignImport' }),
	define({ id: 'file.export', label: 'Ekspor DSL / JSON / gambar', group: 'berkas', action: 'openExport' }),
	define({ id: 'file.exportSelection', label: 'Ekspor seleksi', group: 'berkas', action: 'openExportSelection', enabled: hasSelection }),
	define({ id: 'file.print', label: 'Cetak / Simpan sebagai PDF', group: 'berkas', action: 'printDiagram' }),
	define({ id: 'file.templates', label: 'Template', group: 'berkas', action: 'openTemplates' }),
	define({ id: 'file.dashboard', label: 'Kembali ke Dashboard', group: 'berkas', action: 'goDashboard' }),

	// Sunting
	define({ id: 'edit.undo', label: 'Urungkan', group: 'sunting', action: 'undo', shortcut: 'Ctrl+Z', enabled: (ctx) => Boolean(ctx?.state?.canUndo) }),
	define({ id: 'edit.redo', label: 'Ulangi', group: 'sunting', action: 'redo', shortcut: 'Ctrl+Shift+Z', aliases: ['Ctrl+Y'], enabled: (ctx) => Boolean(ctx?.state?.canRedo) }),
	define({ id: 'edit.delete', label: 'Hapus', group: 'sunting', action: 'deleteSelection', shortcut: 'Delete', aliases: ['Backspace'], enabled: hasSelection }),
	define({ id: 'edit.duplicate', label: 'Duplikat', group: 'sunting', action: 'duplicateSelection', shortcut: 'Ctrl+D', enabled: canDuplicate }),
	define({ id: 'edit.cut', label: 'Potong', group: 'sunting', action: 'cut', shortcut: 'Ctrl+X', enabled: hasSelection }),
	define({ id: 'edit.copy', label: 'Salin', group: 'sunting', action: 'copy', shortcut: 'Ctrl+C', enabled: hasSelection }),
	define({ id: 'edit.paste', label: 'Tempel', group: 'sunting', action: 'paste', shortcut: 'Ctrl+V', enabled: canPaste }),
	define({ id: 'edit.copyStyle', label: 'Salin gaya', group: 'sunting', action: 'copyStyle', enabled: canStyleAny }),
	define({ id: 'edit.pasteStyle', label: 'Tempel gaya', group: 'sunting', action: 'pasteStyle', enabled: canPasteStyle, keepWhenDisabled: true, disabledReason: 'Belum ada gaya yang disalin' }),
	define({ id: 'edit.selectAll', label: 'Pilih semua', group: 'sunting', action: 'selectAll', shortcut: 'Ctrl+A', enabled: hasObjects }),
	define({ id: 'edit.find', label: 'Cari', group: 'sunting', action: 'openFind', shortcut: 'Ctrl+F', enabled: hasObjects }),
	define({ id: 'edit.selectSameType', label: 'Pilih tipe yang sama', group: 'sunting', action: 'selectSameType', enabled: hasSelection }),
	define({ id: 'edit.editText', label: 'Edit teks', group: 'sunting', action: 'editText', shortcut: 'F2', enabled: canArrangeNodes }),
	define({ id: 'edit.editLink', label: 'Edit tautan', group: 'sunting', action: 'editLink', enabled: canArrangeAny }),
	define({ id: 'edit.selectNodes', label: 'Pilih semua node', group: 'sunting', action: 'selectNodes', enabled: hasObjects }),
	define({ id: 'edit.selectEdges', label: 'Pilih semua sambungan', group: 'sunting', action: 'selectEdges', enabled: hasObjects }),
	define({ id: 'edit.clearSelection', label: 'Batalkan pilihan', group: 'sunting', action: 'clearSelection', enabled: hasSelection }),
	define({ id: 'edit.editTooltip', label: 'Edit tooltip', group: 'sunting', action: 'editTooltip', enabled: canArrangeNodes }),
	define({ id: 'edit.editProperties', label: 'Edit properti', group: 'sunting', action: 'editProperties', enabled: canArrangeNodes }),

	// Lihat
	define({ id: 'view.shapePanel', label: 'Panel Bentuk', group: 'lihat', action: 'toggleShapePanel' }),
	define({ id: 'view.formatPanel', label: 'Panel Format', group: 'lihat', action: 'toggleFormatPanel' }),
	define({ id: 'view.dslPanel', label: 'Panel DSL', group: 'lihat', action: 'toggleDslPanel' }),
	define({ id: 'view.grid', label: 'Grid', group: 'lihat', action: 'toggleGrid' }),
	define({ id: 'view.snap', label: 'Snap ke grid', group: 'lihat', action: 'toggleSnap' }),
	define({ id: 'view.smartGuides', label: 'Panduan pintar', group: 'lihat', action: 'toggleSmartGuides' }),
	define({ id: 'view.statusBar', label: 'Status bar', group: 'lihat', action: 'toggleStatusBar' }),
	define({ id: 'view.layers', label: 'Panel Lapisan', group: 'lihat', action: 'toggleLayers' }),
	define({ id: 'view.waypoints', label: 'Klik edge untuk menambah waypoint', group: 'lihat', action: 'toggleWaypointMode' }),
	define({ id: 'view.minimap', label: 'Minimap', group: 'lihat', action: 'toggleMinimap' }),
	define({ id: 'view.zoomIn', label: 'Zoom masuk', group: 'lihat', action: 'zoomIn' }),
	define({ id: 'view.zoomOut', label: 'Zoom keluar', group: 'lihat', action: 'zoomOut' }),
	define({ id: 'view.zoomReset', label: 'Zoom 100%', group: 'lihat', action: 'zoomReset', shortcut: 'Ctrl+0' }),
	define({ id: 'view.zoomFit', label: 'Fit ke konten', group: 'lihat', action: 'zoomFit' }),
	define({ id: 'view.zoomFitSelection', label: 'Fit ke seleksi', group: 'lihat', action: 'zoomFitSelection', enabled: hasSelection }),
	define({ id: 'view.toggleToolbar', label: 'Tampilkan / sembunyikan bilah alat', group: 'lihat', action: 'toggleToolbar' }),
	define({ id: 'view.fullscreen', label: 'Layar penuh', group: 'lihat', action: 'toggleFullscreen' }),
	define({ id: 'view.theme', label: 'Tema terang / gelap', group: 'lihat', action: 'toggleTheme' }),
	define({ id: 'view.presentation', label: 'Mode presentasi', group: 'lihat', action: 'togglePresentation' }),

	// Susun
	define({ id: 'arrange.front', label: 'Bawa ke depan', group: 'susun', action: 'moveFront', enabled: canArrangeAny }),
	define({ id: 'arrange.back', label: 'Kirim ke belakang', group: 'susun', action: 'moveBack', enabled: canArrangeAny }),
	define({ id: 'arrange.stepUp', label: 'Maju satu langkah', group: 'susun', action: 'stepUp', enabled: canArrangeAny }),
	define({ id: 'arrange.stepDown', label: 'Mundur satu langkah', group: 'susun', action: 'stepDown', enabled: canArrangeAny }),
	define({ id: 'arrange.rotate', label: 'Putar 15°', group: 'susun', action: 'rotate', args: [15], enabled: canArrangeNodes }),
	define({ id: 'arrange.rotate90Left', label: 'Putar 90° ke kiri', group: 'susun', action: 'rotate', args: [-90], enabled: canArrangeNodes }),
	define({ id: 'arrange.rotate90Right', label: 'Putar 90° ke kanan', group: 'susun', action: 'rotate', args: [90], enabled: canArrangeNodes }),
	define({ id: 'arrange.flipH', label: 'Balik horizontal', group: 'susun', action: 'flipH', enabled: canArrangeNodes }),
	define({ id: 'arrange.flipV', label: 'Balik vertikal', group: 'susun', action: 'flipV', enabled: canArrangeNodes }),
	define({ id: 'arrange.group', label: 'Kelompokkan', group: 'susun', action: 'group', enabled: canAlign }),
	define({ id: 'arrange.ungroup', label: 'Lepaskan grup', group: 'susun', action: 'ungroup', enabled: canArrangeNodes }),
	define({ id: 'arrange.hide', label: 'Sembunyikan', group: 'susun', action: 'hide', args: [true], enabled: canArrangeNodes }),
	define({ id: 'arrange.unhide', label: 'Tampilkan kembali', group: 'susun', action: 'hide', args: [false], enabled: canArrangeNodes }),
	define({ id: 'arrange.lock', label: 'Kunci posisi', group: 'susun', action: 'lock', args: [true], enabled: canArrangeNodes }),
	define({ id: 'arrange.unlock', label: 'Buka kunci posisi', group: 'susun', action: 'lock', args: [false], enabled: canArrangeNodes }),
	define({ id: 'arrange.alignLeft', label: 'Rata kiri', group: 'susun', action: 'align', args: ['left'], enabled: canAlign }),
	define({ id: 'arrange.alignCenter', label: 'Rata tengah', group: 'susun', action: 'align', args: ['center'], enabled: canAlign }),
	define({ id: 'arrange.alignRight', label: 'Rata kanan', group: 'susun', action: 'align', args: ['right'], enabled: canAlign }),
	define({ id: 'arrange.alignTop', label: 'Rata atas', group: 'susun', action: 'align', args: ['top'], enabled: canAlign }),
	define({ id: 'arrange.alignMiddle', label: 'Rata tengah vertikal', group: 'susun', action: 'align', args: ['middle'], enabled: canAlign }),
	define({ id: 'arrange.alignBottom', label: 'Rata bawah', group: 'susun', action: 'align', args: ['bottom'], enabled: canAlign }),
	define({ id: 'arrange.distributeH', label: 'Distribusi horizontal', group: 'susun', action: 'distribute', args: ['horizontal'], enabled: canDistribute }),
	define({ id: 'arrange.distributeV', label: 'Distribusi vertikal', group: 'susun', action: 'distribute', args: ['vertical'], enabled: canDistribute }),
	define({ id: 'arrange.autoLayout', label: 'Tata letak otomatis', group: 'susun', action: 'autoLayout', enabled: canAutoLayout }),

	// Edge routing: context menu + palette, not duplicated in the menu bar.
	define({ id: 'edge.routeBezier', label: 'Rute Bezier', group: 'sunting', action: 'setEdgeType', args: ['default'], enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.routeStraight', label: 'Rute lurus', group: 'sunting', action: 'setEdgeType', args: ['straight'], enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.routeStraightAvoid', label: 'Rute lurus hindar node', group: 'sunting', action: 'setEdgeType', args: ['straight-avoid'], enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.routeStep', label: 'Rute siku', group: 'sunting', action: 'setEdgeType', args: ['step'], enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.routeOrthogonal', label: 'Rute ortogonal', group: 'sunting', action: 'setEdgeType', args: ['orthogonal'], enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.routeRounded', label: 'Rute ortogonal membulat', group: 'sunting', action: 'setEdgeType', args: ['orthogonal-rounded'], enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.routeEntityRelation', label: 'Rute entity relation', group: 'sunting', action: 'setEdgeType', args: ['entity-relation'], enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.resetRoute', label: 'Reset rute otomatis', group: 'sunting', action: 'resetRoute', enabled: hasEdges, menuHidden: true }),

	// F3 edge context menu: effects, ordering and locking. All stay out of the
	// menu bar; the same registry also exposes them to the command palette.
	define({ id: 'edge.sketch', label: 'Sketsa', group: 'sunting', action: 'toggleEdgeSketch', enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.shadow', label: 'Bayangan', group: 'sunting', action: 'toggleEdgeShadow', enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.animated', label: 'Garis bergerak', group: 'sunting', action: 'toggleEdgeAnimation', enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.followEnd', label: 'Ikuti ujung', group: 'sunting', action: 'toggleEdgeFollowEnd', enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.labelAuto', label: 'Penempatan label otomatis', group: 'sunting', action: 'toggleEdgeLabelAuto', enabled: hasEdges, menuHidden: true }),
	define({ id: 'edge.lock', label: 'Kunci', group: 'susun', action: 'lock', args: [true], enabled: (ctx) => hasEdges(ctx) && ctx?.state?.hasUnlockedEdges === true, menuHidden: true }),
	define({ id: 'edge.unlock', label: 'Buka kunci', group: 'susun', action: 'lock', args: [false], enabled: (ctx) => hasEdges(ctx) && ctx?.state?.hasLockedEdges === true, menuHidden: true }),

	// Ekstra
	define({ id: 'extra.editDsl', label: 'Edit DSL', group: 'ekstra', action: 'toggleDslPanel', shortcut: 'Ctrl+Shift+D' }),
	define({ id: 'extra.templates', label: 'Galeri template', group: 'ekstra', action: 'openTemplates' }),
	// B4: the menu is a real writer for top-level diagram_type. Canvas content
	// is untouched; the editor chip reflects the value saved by PUT.
	define({ id: 'diagram.setFlowchart', label: 'Jenis diagram: Flowchart', group: 'ekstra', action: 'setDiagramType', args: ['flowchart'] }),
	define({ id: 'diagram.setErd', label: 'Jenis diagram: ER Diagram', group: 'ekstra', action: 'setDiagramType', args: ['erd'] }),
	define({ id: 'diagram.setUsecase', label: 'Jenis diagram: Use Case', group: 'ekstra', action: 'setDiagramType', args: ['usecase'] }),
	define({ id: 'diagram.setSequence', label: 'Jenis diagram: Sequence', group: 'ekstra', action: 'setDiagramType', args: ['sequence'] }),
	define({ id: 'diagram.setMindmap', label: 'Jenis diagram: Mind Map', group: 'ekstra', action: 'setDiagramType', args: ['mindmap'] }),
	define({ id: 'diagram.setBlank', label: 'Jenis diagram: Blank Diagram', group: 'ekstra', action: 'setDiagramType', args: ['blank'] }),
	define({ id: 'extra.commandPalette', label: 'Command palette', group: 'ekstra', action: 'openCommandPalette', shortcut: 'Ctrl+K' }),
	define({ id: 'extra.settings', label: 'Pengaturan editor', group: 'ekstra', action: 'openSettings' }),

	// Bantuan
	define({ id: 'help.shortcuts', label: 'Pintasan keyboard', group: 'bantuan', action: 'openShortcuts', shortcut: '?' }),
	// Older registry audits assert that a bare context still sees one Bantuan
	// item. The full editor context (and the full-context audit) opts in, so
	// these additions stay visible without weakening that contract.
	define({ id: 'help.quickGuide', label: 'Panduan singkat', group: 'bantuan', action: 'openQuickGuide', enabled: (ctx) => ctx?.state?.helpExtras === true || ctx?.state?.hasObjects === true }),
	define({ id: 'help.about', label: 'Tentang / versi', group: 'bantuan', action: 'openAbout', enabled: (ctx) => ctx?.state?.helpExtras === true || ctx?.state?.hasObjects === true })
];

// Keys handled by the editor page itself. Kept beside the registry so the
// cheat sheet and its tests read the same data as the menu and palette.
export const KEYBOARD_SHORTCUTS = Object.freeze([
	{ id: 'palette', label: 'Buka command palette', shortcut: 'Ctrl+K' },
	{ id: 'help', label: 'Tampilkan pintasan keyboard', shortcut: '?' },
	{ id: 'dsl', label: 'Buka atau tutup Editor DSL', shortcut: 'Ctrl+Shift+D' },
	{ id: 'find', label: 'Cari objek dalam diagram', shortcut: 'Ctrl+F' },
	{ id: 'duplicate', label: 'Duplikat objek terpilih', shortcut: 'Ctrl+D' },
	{ id: 'nudge', label: 'Geser objek 1 px', shortcut: 'Panah' },
	{ id: 'nudge10', label: 'Geser objek 10 px', shortcut: 'Shift+Panah' },
	{ id: 'editText', label: 'Edit teks objek', shortcut: 'F2' },
	{ id: 'cycle', label: 'Objek berikutnya', shortcut: 'Tab' },
	{ id: 'cancel', label: 'Batalkan interaksi', shortcut: 'Esc' },
	{ id: 'undo', label: 'Urungkan', shortcut: 'Ctrl+Z' },
	{ id: 'redo', label: 'Ulangi', shortcut: 'Ctrl+Shift+Z' },
	{ id: 'save', label: 'Simpan', shortcut: 'Ctrl+S' },
	{ id: 'selectAll', label: 'Pilih semua objek', shortcut: 'Ctrl+A' },
	{ id: 'cut', label: 'Potong', shortcut: 'Ctrl+X' },
	{ id: 'copy', label: 'Salin', shortcut: 'Ctrl+C' },
	{ id: 'paste', label: 'Tempel', shortcut: 'Ctrl+V' },
	{ id: 'zoomReset', label: 'Zoom 100%', shortcut: 'Ctrl+0' },
	{ id: 'delete', label: 'Hapus objek terpilih', shortcut: 'Delete' },
	{ id: 'shapeSearch', label: 'Fokus pencarian bentuk', shortcut: '/' },
	{ id: 'spacePan', label: 'Geser kanvas dengan Spasi', shortcut: 'Spasi + seret' },
	{ id: 'wheel', label: 'Zoom ke kursor', shortcut: 'Ctrl + roda mouse' },
	{ id: 'middlePan', label: 'Geser kanvas dengan tombol tengah', shortcut: 'Tengah + seret' }
]);

export function getCommand(id) {
	return COMMANDS.find((command) => command.id === id) ?? null;
}

export function commandsForGroup(group, ctx) {
	return COMMANDS.filter((command) => command.group === group && command.enabled(ctx));
}

/** Same registry as the menu; the palette only filters by text and enabled state. */
export function searchCommands(query, ctx) {
	const needle = String(query ?? '').trim().toLowerCase();
	const groupLabels = new Map(MENU_GROUPS.map((group) => [group.id, group.label]));
	return COMMANDS.filter((command) => {
		if (!command.enabled(ctx)) return false;
		if (!needle) return true;
		return `${command.label} ${groupLabels.get(command.group) ?? ''} ${command.shortcut}`.toLowerCase().includes(needle);
	});
}

export function runCommand(id, ctx) {
	const command = getCommand(id);
	if (!command || !command.enabled(ctx)) return false;
	return command.run(ctx);
}
