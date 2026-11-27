import { readFileSync } from 'node:fs';
import { colorToHex, resolveColorForDisplay } from '../lib/utils/colorDisplay.js';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) { passed += 1; console.log('  ok -', message); }
	else { failed += 1; console.error('  NOT OK -', message); }
}

const root = { getPropertyValue: (name) => ({ '--canvas': '#0a0a0b', '--surface': 'rgb(255, 255, 255)' })[name] || '' };
const canvasSource = readFileSync(new URL('components/editor/inspector/CanvasSection.js', new URL('../', import.meta.url)), 'utf8');
const colorSource = readFileSync(new URL('components/editor/inspector/sharedControls.js', new URL('../', import.meta.url)), 'utf8');

console.log('K4 colour conversion is display-only');
assert(colorToHex('#ABCDEF') === '#abcdef', 'six-digit hex is normalised');
assert(colorToHex('#abc') === '#abc', 'three-digit hex is preserved');
assert(colorToHex('rgb(10, 20, 30)') === '#0a141e', 'rgb becomes hex');
assert(colorToHex('rgba(255, 255, 255, 0.5)') === '#ffffff', 'alpha is ignored for the swatch');
assert(colorToHex('var(--canvas)') === null, 'CSS token is not mistaken for a colour');
assert(colorToHex(null) === null, 'missing value stays null');

console.log('K4 tokens resolve to a real colour without writing back');
assert(resolveColorForDisplay('', '--canvas', root) === '#0a0a0b', 'empty stored value resolves theme default');
assert(resolveColorForDisplay('var(--canvas)', '--canvas', root) === '#0a0a0b', 'explicit token resolves theme default');
assert(resolveColorForDisplay('var(--surface)', '--canvas', root) === '#ffffff', 'rgb token is converted');
assert(resolveColorForDisplay('#123456', '--canvas', root) === '#123456', 'stored hex passes through');
assert(resolveColorForDisplay('var(--missing)', '--canvas', root) === '', 'unknown token is not shown as a colour');
assert(resolveColorForDisplay('', '--canvas', null) === '', 'SSR without computed style stays empty');

console.log('K4 inspector source keeps stored value separate from display value');
assert(!canvasSource.includes("|| 'var(--canvas)'"), 'raw token is no longer used as the field value');
assert(canvasSource.includes('displayValue={displayBackground}'), 'resolved colour is passed for display only');
assert(canvasSource.includes("resolveColorForDisplay(storedBackground, '--canvas', style)"), 'theme default is resolved from computed style');
assert(canvasSource.includes('disabled={!storedBackground}'), 'reset button follows the stored value');
assert(colorSource.includes('const [draft, setDraft]'), 'text input keeps a local draft while typing');
assert(colorSource.includes('colorToHex(shown) || normalizeColor(value)'), 'swatch uses the resolved colour');

console.log(`K4 colour display: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
