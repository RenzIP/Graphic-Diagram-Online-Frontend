import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../app/page.js');
const landingCss = read('../app/landing.css');

test('c7a.hero texture is a real SVG noise layer in the hero', () => {
	assert.match(page, /function HeroTexture\(\)/);
	assert.match(page, /<feTurbulence type="fractalNoise"/);
	assert.match(page, /<pattern id="landing-hero-noise-pattern" width="160" height="160"/);
	assert.match(page, /<HeroTexture \/>/);
	// Decoratif: tidak boleh muncul di pohon aksesibilitas.
	assert.match(page, /className="landing-hero-texture"[^>]*aria-hidden="true"/);
	assert.match(page, /data-testid="landing-hero-texture"/);
});

test('c7a.hero texture stays below 3% opacity and never blocks content', () => {
	const rule = landingCss.match(/\.landing-hero-texture \{([\s\S]*?)\}/);
	assert.ok(rule, 'aturan .landing-hero-texture ada');
	const body = rule[1];
	const opacity = Number(body.match(/opacity:\s*([\d.]+);/)?.[1]);
	assert.ok(Number.isFinite(opacity) && opacity > 0 && opacity <= 0.03, `opacity=${opacity}`);
	assert.match(body, /pointer-events:\s*none;/);
	assert.match(body, /color:\s*var\(--text\);/);
	assert.match(body, /z-index:\s*0;/);
	const content = landingCss.match(/\.landing-hero > \.landing-container \{([\s\S]*?)\}/);
	assert.ok(content, 'aturan konten hero ada');
	assert.match(content[1], /z-index:\s*1;/);
});
