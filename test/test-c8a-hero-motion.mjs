import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const page = read('app/page.js');
const landingCss = read('app/landing.css');
const hook = read('hooks/useInViewOnce.js');

test('c8a.hero connector draws with stroke-dashoffset once the mockup is visible', () => {
	assert.match(page, /useInViewOnce/);
	assert.match(page, /hero-mockup\$\{visible \? ' is-live' : ''\}/);
	assert.match(page, /data-mockup-state=\{visible \? 'hidup' : 'diam'\}/);

	const rule = landingCss.match(/\.hero-mockup\.is-live \.mockup-canvas \.dt-edge \{([\s\S]*?)\}/);
	assert.ok(rule, 'aturan animasi garis mockup ada');
	assert.match(rule[1], /animation: mockup-edge-draw 1200ms/);
	assert.match(landingCss, /\.hero-mockup\.is-live \.mockup-canvas \.dt-edge:nth-of-type\(2\) \{[\s\S]*?animation-delay: 220ms;/);

	const keyframes = landingCss.match(/@keyframes mockup-edge-draw \{([\s\S]*?)\n\}/);
	assert.ok(keyframes, 'keyframes mockup-edge-draw ada');
	assert.match(keyframes[1], /stroke-dashoffset: 260;/);
	assert.match(keyframes[1], /stroke-dashoffset: 0;/);
});

test('c8a.collaborator cursors pulse slowly and stay subtle', () => {
	const rule = landingCss.match(/\.hero-mockup\.is-live \.mockup-cursor \{([\s\S]*?)\}/);
	assert.ok(rule, 'aturan denyut kursor ada');
	assert.match(rule[1], /animation: mockup-cursor-pulse 3\.4s/);
	const keyframes = landingCss.match(/@keyframes mockup-cursor-pulse \{([\s\S]*?)\n\}/);
	assert.ok(keyframes, 'keyframes denyut kursor ada');
	assert.match(keyframes[1], /transform: scale\(1\.03\)/);
	assert.match(landingCss, /\.cursor-anda \{[\s\S]*?animation-delay: 1\.1s;/);
});

test('c8a.hero motion is disabled for reduced motion and the app setting', () => {
	const reduce = landingCss.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g) ?? [];
	const block = reduce.find((item) => item.includes('mockup-canvas .dt-edge'));
	assert.ok(block, 'blok reduced-motion menyebut garis mockup');
	assert.match(block, /\.hero-mockup\.is-live \.mockup-cursor \{ animation: none; \}/);
	assert.match(landingCss, /html\[data-reduced-motion='true'\] \.hero-mockup\.is-live \.mockup-canvas \.dt-edge/);
	assert.match(hook, /prefers-reduced-motion/);
	assert.match(hook, /data-reduced-motion/);
});
