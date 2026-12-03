import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const page = read('app/page.js');
const landingCss = read('app/landing.css');

test('c8d.faq answers stay mounted and are toggled by class', () => {
	assert.match(page, /className=\{`faq-answer-region\$\{expanded \? ' is-open' : ''\}`\}/);
	assert.match(page, /aria-hidden=\{expanded \? undefined : 'true'\}/);
	assert.doesNotMatch(page, /expanded \? <p id=\{`faq-jawaban-\$\{index\}`\}/);
	assert.match(page, /<div className="faq-answer-inner">/);
});

test('c8d.faq height transitions instead of snapping', () => {
	const region = landingCss.match(/\.faq-answer-region \{([\s\S]*?)\n\}/);
	assert.ok(region, 'aturan faq-answer-region ada');
	assert.match(region[1], /display: grid;/);
	assert.match(region[1], /grid-template-rows: 0fr;/);
	assert.match(region[1], /transition: grid-template-rows 220ms var\(--ease-quiet\);/);
	assert.match(landingCss, /\.faq-answer-region\.is-open \{\s*grid-template-rows: 1fr;/);
	assert.match(landingCss, /\.faq-answer-inner \{\s*min-height: 0;\s*overflow: hidden;/);
});

test('c8d.chevron still rotates with the open state and motion can be disabled', () => {
	assert.match(landingCss, /\.faq-trigger svg\.is-open \{\s*transform: rotate\(180deg\);/);
	const reduce = landingCss.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g) ?? [];
	const block = reduce.find((item) => item.includes('.faq-answer-region'));
	assert.ok(block, 'reduced-motion mematikan transisi FAQ');
	assert.match(block, /\.faq-answer-region \{ transition: none; \}/);
	assert.match(landingCss, /html\[data-reduced-motion='true'\] \.faq-answer-region \{ transition: none; \}/);
});
