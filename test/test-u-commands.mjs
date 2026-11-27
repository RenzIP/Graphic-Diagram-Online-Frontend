import { COMMANDS, MENU_GROUPS, commandsForGroup, getCommand, runCommand } from '../lib/editor/commands.js';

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

console.log('U1 command registry');
{
	const ids = COMMANDS.map((command) => command.id);
	assert(new Set(ids).size === ids.length, 'command ids are unique');
	const allowedGroups = new Set(MENU_GROUPS.map((group) => group.id));
	assert(COMMANDS.every((command) => allowedGroups.has(command.group)), 'every command belongs to a menu group');
	const shortcuts = COMMANDS.map((command) => command.shortcut).filter(Boolean);
	assert(new Set(shortcuts).size === shortcuts.length, 'primary shortcuts do not clash');
	assert(COMMANDS.every((command) => typeof command.run === 'function'), 'every command has a run function');
	assert(COMMANDS.every((command) => typeof command.enabled === 'function'), 'every command has an enabled function');
	assert(COMMANDS.every((command) => command.label && !/[\u3400-\u9fff]/.test(command.label)), 'labels contain no stray CJK glyph');
}

console.log('U1 registry is data-only and injectable');
{
	const emptyCtx = { state: {}, actions: {} };
	assert(COMMANDS.every((command) => command.enabled(emptyCtx) === false || command.enabled(emptyCtx) === true), 'enabled is safe with an empty context');
	assert(COMMANDS.every((command) => command.run(emptyCtx) === false), 'run is a no-op without injected actions');
	const calls = [];
	const ctx = {
		state: { canUndo: true, canRedo: true, hasSelection: true, canAlign: true, canDistribute: true },
		actions: new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return name; } })
	};
	assert(getCommand('edit.undo').run(ctx) === 'undo', 'undo calls the injected action');
	assert(runCommand('edit.duplicate', ctx) === 'duplicateSelection', 'runCommand dispatches by id');
	assert(runCommand('missing.command', ctx) === false, 'unknown id is ignored');
	runCommand('arrange.alignLeft', ctx);
	runCommand('arrange.hide', ctx);
	const recorded = JSON.stringify(calls);
	assert(recorded.includes('["align","left"]'), 'align command forwards its argument');
	assert(recorded.includes('["hide",true]'), 'hide command forwards its flag');
}

console.log('U1 menu visibility');
{
	const ctx = { state: { hasSelection: false, canAlign: false, canDistribute: false, canUndo: false, canRedo: false }, actions: {} };
	const sunting = commandsForGroup('sunting', ctx);
	assert(sunting.some((command) => command.id === 'file.save') === false, 'group filtering is strict');
	assert(sunting.some((command) => command.id === 'edit.undo') === false, 'disabled undo is filtered from the menu');
	assert(sunting.some((command) => command.id === 'edit.delete') === false, 'delete needs a selection');
	assert(commandsForGroup('sunting', { state: { hasSelection: true }, actions: {} }).some((command) => command.id === 'edit.duplicate'), 'duplicate appears when a node is selected');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
