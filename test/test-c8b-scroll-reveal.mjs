import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const page = read('app/page.js');
const landingCss = read('app/landing.css');
const component = read('components/ui/ScrollReveal.js');
const hook = read('hooks/useInViewOnce.js');

test('c8b.sections use the ScrollReveal wrapper', () => {
	assert.match(component, /useInViewOnce/);
	assert.match(component, /scroll-reveal/);
	assert.match(component, /scroll-reveal-stagger/);
	assert.match(component, /is-revealed/);
	for (const id of ['reveal-fitur', 'reveal-template', 'reveal-cara', 'reveal-faq']) {
		assert.ok(page.includes(`data-testid="${id}"`), `${id} dibungkus ScrollReveal`);
	}
	assert.match(page, /<ScrollReveal variant="stagger" className="landing-container" data-testid="reveal-fitur">/);
	assert.match(page, /<ScrollReveal variant="stagger" className="landing-container" data-testid="reveal-template">/);
});

test('c8b.reveal animates opacity and a 12px translate once per element', () => {
	assert.match(landingCss, /\.scroll-reveal\.is-revealed \{\s*animation: reveal-in 620ms var\(--ease-quiet\) both;/);
	const keyframes = landingCss.match(/@keyframes reveal-in \{([\s\S]*?)\n\}/);
	assert.ok(keyframes, 'keyframes reveal-in ada');
	assert.match(keyframes[1], /opacity: 0;/);
	assert.match(keyframes[1], /translateY\(12px\)/);
	assert.match(keyframes[1], /opacity: 1;/);
	assert.match(hook, /observer\.disconnect\(\)/);
});

test('c8b.stagger is capped at six items at 50ms', () => {
	for (let n = 1; n <= 6; n += 1) {
		assert.match(
			landingCss,
			new RegExp(`:nth-child\\(${n}\\)[^}]*animation-delay: ${(n - 1) * 50}ms;`)
		);
	}
	assert.match(landingCss, /> :nth-child\(n\+7\)[^}]*animation-delay: 250ms;/);
});

test('c8b.reveal honours reduced motion and the app setting', () => {
	const reduce = landingCss.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g) ?? [];
	const block = reduce.find((item) => item.includes('.scroll-reveal.is-revealed'));
	assert.ok(block, 'blok reduced-motion menyebut scroll-reveal');
	assert.match(block, /\.scroll-reveal-stagger\.is-revealed > \.landing-feature-grid > \*,/);
	assert.match(block, /\.landing-template-grid > \* \{ animation: none; \}/);
	assert.match(landingCss, /html\[data-reduced-motion='true'\] \.scroll-reveal\.is-revealed/);
	assert.match(hook, /revealAllowed/);
});
