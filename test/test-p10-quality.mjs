import { readFileSync } from 'node:fs';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) {
		passed += 1;
		console.log('  ok -', message);
	} else {
		failed += 1;
		console.error('  NOT OK -', message);
	}
}

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('app/globals.css');
const minimap = read('components/canvas/Minimap.js');
const nodeItem = read('components/nodes/NodeItem.js');
const baseEdge = read('components/edges/BaseEdge.js');
const editorPage = read('app/(app)/editor/[id]/page.js');
const modal = read('components/ui/Modal.js');
const toast = read('components/ui/Toast.js');
const layout = read('app/layout.js');
const settings = read('app/(app)/settings/page.js');
const dslEditor = read('components/editor/DslEditor.js');

function luminance(hex) {
	const channels = hex.replace('#', '').match(/../g).map((value) => {
		const srgb = parseInt(value, 16) / 255;
		return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(foreground, background) {
	const a = luminance(foreground);
	const b = luminance(background);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function token(block, name) {
	return block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
}

console.log('P10 performance keeps high-frequency gestures frame-coalesced');
{
	assert(minimap.includes("scheduler.schedule('minimap'") && minimap.includes('scheduler.flush()'), 'minimap drag coalesces pointer updates into one frame');
	assert(nodeItem.includes("scheduler.schedule('node-gesture'"), 'node gestures still use the shared frame scheduler');
	assert(read('components/canvas/Canvas.js').includes("addEventListener('wheel', onWheel, { passive: false })"), 'wheel listener is non-passive so preventDefault does not log a console error');
	assert(nodeItem.includes('export default memo(NodeItem);'), 'nodes are memoised so canvas transforms do not re-render every node');
	assert(nodeItem.includes('<ShapeNode node={node} />'), 'shape content is rendered inside memoised NodeItem, not as a fresh children element');
	assert(baseEdge.includes('export default memo(BaseEdge);'), 'edges are memoised so unrelated updates do not re-render every edge');
	assert(read('components/edges/EdgeRenderer.js').includes('NO_JUMP_MARKS'), 'edge jump marks use a stable empty array');
}

console.log('P10 keyboard access reaches controls that used to be mouse-only');
{
	assert(editorPage.includes("key === 'tab' && e.target !== document.body"), 'Tab from the page body is no longer swallowed by canvas shortcuts');
	const canvasSource = read('components/canvas/Canvas.js');
	assert(canvasSource.includes('tabIndex={0}') && canvasSource.includes('svgRef.current?.focus?.({ preventScroll: true })'), 'canvas takes keyboard focus on canvas clicks');
	assert(nodeItem.includes('ownerSVGElement?.focus?.({ preventScroll: true })'), 'node clicks focus the canvas for object cycling');
	assert(nodeItem.includes('activateWithKeyboard(event, () => createAdjacent(direction))'), 'quick arrows have keyboard activation');
	assert(nodeItem.includes('activateWithKeyboard(event, rotateWithKeyboard)'), 'rotate handle has keyboard activation');
	assert(nodeItem.includes('canvasStore.startConnection(node.id, handle, getHandlePoint(node, handle))'), 'connection dots have keyboard activation');
	assert(nodeItem.includes('aria-label={`Ubah ukuran node (${handle})`}'), 'resize handles are named and focusable');
	assert(nodeItem.includes('aria-label={`Node: ${node.label || node.id}`}'), 'node groups carry their own accessible name');
	assert(baseEdge.includes('Sambungan dari ${sourceNode?.label || edge.source}'), 'edges are named by their endpoints and label');
	assert(baseEdge.includes("event.key === 'F2'"), 'F2 opens the selected edge label editor');
	assert(modal.includes('role="dialog"') && modal.includes('aria-modal="true"') && modal.includes('previous.focus()'), 'modal traps focus, labels itself and restores focus');
	assert(toast.includes('aria-live="polite"') && toast.includes("toast.type === 'error' ? 'alert'"), 'toasts announce through a live region');
	assert(layout.includes('lang="id"'), 'document language matches the Indonesian UI');
	assert(editorPage.includes('Memuat editor…'), 'suspense fallback is visible instead of null');
	assert(dslEditor.includes("parseError || visibleIssue?.severity === 'error' ? 'alert' : 'status'"), 'DSL errors use an assertive live region');
	assert(editorPage.includes("panel.setAttribute('aria-label'"), 'mobile drawers are named dialogs with focus return');
}

console.log('P10 responsive and theming rules are present');
{
	assert(settings.includes('THEME_OPTIONS') && read('lib/web/settingsSchema.js').includes("{ value: 'light', label: 'Terang' }"), 'settings exposes the light theme saved by the toolbar toggle');
	assert(layout.includes('themeScript') && layout.includes('suppressHydrationWarning'), 'theme is applied before hydration without a mismatch warning');
	assert(css.includes('@media (pointer: coarse)'), 'coarse-pointer devices get their own rules');
	assert(css.includes('min-width: 2.5rem;\n\t\tmin-height: 2.5rem;'), 'touch targets reach 40px on coarse pointers');
	assert(css.includes('.editor-context-item:focus-visible') && css.includes('outline: 2px solid var(--accent);'), 'context-menu keyboard focus is visible again');
	assert(css.includes('min-height: 2.5rem;\n\tborder: 1px solid var(--border-strong);'), 'retry button has a 40px minimum height');
}

console.log('P10 contrast ratios meet WCAG AA against canvas and surface');
{
	const dark = css.slice(css.indexOf(':root {'), css.indexOf(":root[data-theme='light']"));
	const lightStart = css.indexOf(":root[data-theme='light']");
	const light = css.slice(lightStart, lightStart + 2500);
	const darkCanvas = token(dark, 'canvas');
	const darkSurface = token(dark, 'surface');
	const lightCanvas = token(light, 'canvas');
	const lightSurface = token(light, 'surface');
	assert(Boolean(darkCanvas && darkSurface && lightCanvas && lightSurface), 'theme background tokens are readable');
	const darkFaint = token(dark, 'text-faint');
	const lightFaint = token(light, 'text-faint');
	assert(contrast(darkFaint, darkCanvas) >= 4.5 && contrast(darkFaint, darkSurface) >= 4.5,
		`dark faint text AA (${contrast(darkFaint, darkCanvas).toFixed(2)} / ${contrast(darkFaint, darkSurface).toFixed(2)})`);
	assert(contrast(lightFaint, lightCanvas) >= 4.5 && contrast(lightFaint, lightSurface) >= 4.5,
		`light faint text AA (${contrast(lightFaint, lightCanvas).toFixed(2)} / ${contrast(lightFaint, lightSurface).toFixed(2)})`);
	for (const name of ['success', 'warning', 'danger', 'info']) {
		const value = token(light, name);
		assert(contrast(value, lightCanvas) >= 4.5, `light ${name} as text AA (${contrast(value, lightCanvas).toFixed(2)})`);
	}
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
