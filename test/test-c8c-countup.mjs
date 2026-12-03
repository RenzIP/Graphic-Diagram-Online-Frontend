import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const page = read('app/page.js');
const landingCss = read('app/landing.css');
const countUp = read('components/ui/CountUp.js');

test('c8c.shape count animates with an 800ms duration', () => {
	assert.match(page, /import CountUp from '\.\.\/components\/ui\/CountUp\.js';/);
	assert.match(page, /<p className="landing-shape-count"><CountUp value=\{SHAPE_COUNT\} duration=\{800\} \/> bentuk terdaftar di pustaka bentuk\.<\/p>/);
});

test('c8c.shape count keeps the accessible final value and tabular figures', () => {
	assert.match(countUp, /<span aria-hidden="true">\{display\}<\/span>/);
	assert.match(countUp, /<span className="sr-only">\{target\}<\/span>/);
	assert.match(landingCss, /\.landing-shape-count \{[\s\S]*?font-variant-numeric: tabular-nums;/);
});

test('c8c.shape count does not animate when reduced motion is requested', () => {
	assert.match(countUp, /prefersReducedMotion\(\)/);
	assert.match(countUp, /data-reduced-motion/);
	assert.match(countUp, /threshold: 0\.35/);
});
