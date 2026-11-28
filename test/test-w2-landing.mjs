import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { parseDSL } from '../lib/dsl/parser.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';
import { registeredShapeTypes } from '../lib/utils/shapeCatalog.js';
import {
	HERO_SELECTION,
	LANDING_DSL,
	LANDING_DSL_AST,
	LANDING_PREVIEW,
	LANDING_TEMPLATES,
	SHAPE_COUNT
} from '../lib/web/landingData.js';

test('w2.landing DSL comes from the real serializer and parses back', () => {
	assert.equal(LANDING_DSL, serializeToText(LANDING_PREVIEW, 'flowchart', 'Alur checkout'));
	assert.match(LANDING_DSL, /^@flowchart "Alur checkout"/);
	assert.equal(LANDING_DSL_AST.nodes.length, LANDING_PREVIEW.nodes.length);
	assert.equal(LANDING_DSL_AST.edges.length, LANDING_PREVIEW.edges.length);
	assert.deepEqual(LANDING_DSL_AST.nodes.map((node) => node.label).sort(), LANDING_PREVIEW.nodes.map((node) => node.label).sort());
	const parsedEdges = parseDSL(LANDING_DSL).edges;
	assert.equal(parsedEdges.length, LANDING_PREVIEW.edges.length, 'parsing the displayed text again keeps every edge');
	assert.ok(!/^node\s+"/m.test(LANDING_DSL), 'no invented node syntax');
	assert.ok(!/^style\s+/m.test(LANDING_DSL), 'no invented style syntax');
});

test('w2.landing feature number is derived from the registered shapes', () => {
	assert.equal(SHAPE_COUNT, registeredShapeTypes().length);
	assert.ok(SHAPE_COUNT >= 200, 'the displayed count is a real registry total');
	const page = readFileSync(new URL('../app/page.js', import.meta.url), 'utf8');
	assert.match(page, /SHAPE_COUNT/, 'landing renders the derived number');
	assert.ok(!page.includes('215+'), 'landing never hardcodes the total');
});

test('w2.landing templates use real template data and real thumbnails', () => {
	assert.equal(LANDING_TEMPLATES.length, 8);
	assert.equal(new Set(LANDING_TEMPLATES.map((item) => item.key)).size, 8);
	for (const item of LANDING_TEMPLATES) {
		const state = DIAGRAM_TEMPLATES[item.key];
		assert.ok(state, `${item.key} is a real template`);
		assert.match(item.href, /^\/dashboard\?template=/, `${item.key} has a working destination`);
		assert.equal((item.thumbnail.match(/class="dt-node"/g) ?? []).length, state.nodes.length, `${item.key}: nodes in preview`);
		assert.equal((item.thumbnail.match(/class="dt-edge"/g) ?? []).length, state.edges.length, `${item.key}: edges in preview`);
		assert.ok(item.meta.startsWith(`${state.nodes.length} node`), `${item.key}: metadata derived from data`);
	}
});

test('w2.landing mockup selection follows the thumbnail geometry', () => {
	assert.match(HERO_SELECTION.left, /%$/);
	assert.match(HERO_SELECTION.top, /%$/);
	assert.match(HERO_SELECTION.width, /%$/);
	assert.match(HERO_SELECTION.height, /%$/);
	const page = readFileSync(new URL('../app/page.js', import.meta.url), 'utf8');
	assert.match(page, /HERO_SELECTION/, 'selection overlay uses the derived geometry');
});

test('w2.layout has Indonesian metadata and basic Open Graph', () => {
	const layout = readFileSync(new URL('../app/layout.js', import.meta.url), 'utf8');
	assert.match(layout, /lang="id"/);
	assert.match(layout, /openGraph/);
	assert.match(layout, /Diagram teknis untuk tim/);
	assert.match(layout, /metadataBase/);
});
