import { readFileSync } from 'node:fs';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) { passed += 1; console.log('  ok -', message); }
	else { failed += 1; console.error('  NOT OK -', message); }
}

const source = readFileSync(new URL('../components/canvas/Minimap.js', import.meta.url), 'utf8');
console.log('K6 minimap render is deterministic on the server and the first client pass');
assert(/useState\(\{\s*width:\s*1200,\s*height:\s*700\s*\}\)/.test(source), 'SSR viewport dimensions are constants');
assert(!/typeof window === 'undefined'/.test(source), 'render no longer branches on window presence');
assert(source.includes('const viewportWidth = viewportSize.width;'), 'rendered width reads deterministic state');
assert(source.includes('const viewportHeight = viewportSize.height;'), 'rendered height reads deterministic state');
assert(source.includes("window.addEventListener('resize', measure)"), 'real dimensions are measured after mount');
assert(source.includes("return () => window.removeEventListener('resize', measure)"), 'resize listener is cleaned up');
assert(source.indexOf('useEffect(') < source.indexOf('const viewportWidth'), 'mount effect is declared before the viewport calculation');

console.log(`K6 minimap: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
