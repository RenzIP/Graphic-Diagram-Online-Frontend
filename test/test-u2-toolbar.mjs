import { buildDuplicates, buildStyleUpdates, buildVisualUpdates } from '../lib/editor/styleUpdates.js';
import { COMMANDS, getCommand, runCommand } from '../lib/editor/commands.js';
import { DEFAULT_PREFERENCES } from '../lib/stores/preferences.js';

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

console.log('U2 multi-object update bags');
{
	const nodes = [
		{ id: 'a', style: { fill: 'old', stroke: 'keep' }, data: { notes: 'first', visual: { flipH: true } } },
		{ id: 'b', style: { fill: 'old' }, data: { notes: 'second' } }
	];
	const styles = buildStyleUpdates(nodes, { fill: 'new' });
	assert(styles.length === 2, 'one style update per object');
	assert(styles[0].data.style.fill === 'new' && styles[0].data.style.stroke === 'keep', 'style merge keeps the other axis');
	assert(nodes[0].style.fill === 'old', 'pure helper does not mutate the source');
	assert(styles[1].data.style.fill === 'new', 'every selected object is patched');
}
{
	const nodes = [
		{ id: 'a', data: { notes: 'keep', visual: { flipH: true } } },
		{ id: 'b', data: { notes: 'other' } }
	];
	const updates = buildVisualUpdates(nodes, { hidden: true });
	assert(updates[0].data.data.notes === 'keep', 'nested data bag preserves unrelated fields');
	assert(updates[0].data.data.visual.flipH === true, 'existing visual flags survive the patch');
	assert(updates[0].data.data.visual.hidden === true, 'new visual flag is stored in node.data.visual');
	assert(updates[1].data.data.visual.hidden === true, 'all selected nodes are patched');
	assert(nodes[0].data.visual.hidden === undefined, 'pure helper does not mutate the source');
}
{
	const duplicates = buildDuplicates([{ id: 'a', position: { x: 10, y: 20 }, label: 'A' }], 30, () => 'copy');
	assert(duplicates[0].id === 'copy' && duplicates[0].position.x === 40 && duplicates[0].position.y === 50, 'duplicates use fresh ids and an offset');
	assert(duplicates[0].label === 'A', 'duplicate keeps the original label');
}

console.log('U2 preferences and commands');
{
	assert(DEFAULT_PREFERENCES.waypointMode === false, 'waypoint mode is off by default and ui-only');
	const ids = COMMANDS.map((command) => command.id);
	assert(ids.includes('view.waypoints'), 'waypoint command is registered');
	assert(ids.includes('view.zoomFitSelection'), 'fit selection command is registered');
	assert(ids.includes('view.toggleToolbar'), 'toolbar collapse command is registered');
	const calls = [];
	const ctx = {
		state: { hasSelection: true },
		actions: new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return name; } })
	};
	assert(runCommand('view.waypoints', ctx) === 'toggleWaypointMode', 'waypoint command dispatches to the preference action');
	assert(runCommand('view.zoomFitSelection', ctx) === 'zoomFitSelection', 'fit selection command dispatches');
	assert(runCommand('view.toggleToolbar', ctx) === 'toggleToolbar', 'collapse command dispatches');
	assert(getCommand('view.zoomFitSelection').enabled({ state: { hasSelection: false } }) === false, 'fit selection needs a selection');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
