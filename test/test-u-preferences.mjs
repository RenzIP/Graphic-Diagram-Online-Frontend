import {
	DEFAULT_UI_PREFERENCES,
	UI_PREFERENCES_KEY,
	getUIPreference,
	readUIPreferences,
	writeUIPreferences
} from '../lib/editor/uiPreferences.js';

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

function installStorage(initial = {}) {
	const data = new Map(Object.entries(initial));
	globalThis.localStorage = {
		getItem: (key) => (data.has(key) ? data.get(key) : null),
		setItem: (key, value) => data.set(key, String(value)),
		removeItem: (key) => data.delete(key)
	};
	return data;
}

console.log('U1 browser-local UI preferences');
{
	installStorage();
	assert(JSON.stringify(readUIPreferences()) === JSON.stringify(DEFAULT_UI_PREFERENCES), 'defaults are returned when storage is empty');
	assert(getUIPreference('dslHeight') === 250, 'single key read uses the default');
	writeUIPreferences({ shapePanel: false, dslHeight: 320 });
	assert(getUIPreference('shapePanel') === false, 'new value is persisted');
	assert(getUIPreference('dslHeight') === 320, 'resize height is persisted');
	assert(getUIPreference('unknownKey', 'fallback') === 'fallback', 'unknown key uses the caller fallback');
	assert(JSON.stringify(readUIPreferences()) === JSON.stringify({ ...DEFAULT_UI_PREFERENCES, shapePanel: false, dslHeight: 320 }), 'patch keeps other defaults intact');
}

console.log('U1 malformed and unavailable storage');
{
	const data = installStorage({ [UI_PREFERENCES_KEY]: '{not json' });
	assert(JSON.stringify(readUIPreferences()) === JSON.stringify(DEFAULT_UI_PREFERENCES), 'malformed JSON falls back to defaults');
	writeUIPreferences({ minimap: false });
	assert(data.has(UI_PREFERENCES_KEY), 'writing after a parse failure replaces the bad value');
}

{
	delete globalThis.localStorage;
	assert(getUIPreference('gridVisible') === DEFAULT_UI_PREFERENCES.gridVisible, 'no storage still returns defaults');
	assert(writeUIPreferences({ minimap: true }).minimap === true, 'no storage still returns the merged value');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
