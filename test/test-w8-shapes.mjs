import { readFileSync } from 'node:fs';
import { getShapePath } from '../lib/utils/shapes.js';
import { getFamilyPath } from '../lib/utils/shapePaths.js';
import { getDefaultNodeSize } from '../lib/utils/nodes.js';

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

function read(relative) {
	return readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
}

console.log('W8 legacy silhouettes read closer to their originals');
{
	const database = getShapePath('database', 120, 60);
	assert((database.match(/ A /g) || []).length === 3, 'database cylinder draws both rims as real ellipses');
	assert(/ A 60 [\d.]+ 0 0 0 120 [\d.]+/.test(database), 'the top rim curves across the body');
	assert(/ A 60 [\d.]+ 0 0 1 0 [\d.]+/.test(database), 'the bottom rim closes the cylinder');

	const document = getShapePath('document', 120, 60);
	const multi = getShapePath('multi-document', 120, 60);
	assert(document.includes('L 120 50.4') && document.includes('T 0 50.4'), 'a single document keeps one waved bottom edge');
	assert(multi !== document && (multi.match(/ Z/g) || []).length === 2, 'multiple documents draw a back sheet plus the front sheet');
	assert(getShapePath('class', 120, 60).split('M 0 ').length === 4, 'a class box shows both title and attribute dividers');
}

console.log('W8 additive families share the improved silhouette without breaking guards');
{
	const cylinder = getFamilyPath('cylinder', 100, 90);
	assert((cylinder.match(/ A /g) || []).length === 3, 'additive cylinder family has two rims');
	const familyDocument = getFamilyPath('document', 100, 90);
	assert(familyDocument.includes('75.6') && familyDocument.includes('88.2'), 'additive document family uses the same waved bottom ratio');
	const lifeline = getShapePath('lifeline', 60, 140);
	assert(lifeline === 'M 30 0 L 30 140 M 0 0 L 60 0 M 0 140 L 60 140', 'lifeline path stays byte-for-byte unchanged');
	const size = getDefaultNodeSize('lifeline');
	assert(size.width === 60 && size.height === 140, 'lifeline keeps its 60x140 default box');
}

console.log('W8 shape panel stays tidy and keyboard reachable');
{
	const css = read('app/globals.css');
	assert(css.includes('grid-template-columns: repeat(3, minmax(0, 1fr));'), 'shape grid keeps equal non-overflowing columns');
	assert(css.includes('.editor-shape-button {\n\tdisplay: flex;\n\tmin-width: 0;'), 'shape buttons cannot widen the panel');
	const sidebar = read('components/editor/Sidebar.js');
	assert(sidebar.includes('aria-label="Panel Bentuk"'), 'the panel keeps its accessible name');
	assert(sidebar.includes('data-testid="editor-shape-panel"'), 'the panel keeps its stable test id');
}

console.log(`\nW8 shapes unit test: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
