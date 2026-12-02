import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { metricSparklines, sparklinePath } from '../lib/web/microPolish.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const now = new Date(2026, 11, 1, 12, 0, 0).getTime();
const day = (offset, hour = 10) => new Date(2026, 11, 1 + offset, hour).toISOString();

test('c7c.sparkline hides itself when the data cannot show a trend', () => {
	for (const documents of [[], [{ created_at: day(0) }], [{ created_at: day(0, 9) }, { created_at: day(0, 10) }], [{}]]) {
		const series = metricSparklines(documents, now);
		for (const key of ['diagram', 'mingguIni', 'workspace', 'tipeTerbanyak']) {
			assert.equal(series[key].visible, false, `${key} tersembunyi untuk data ${JSON.stringify(documents)}`);
			assert.equal(series[key].line, undefined);
		}
	}
	assert.equal(sparklinePath([1]), null);
	assert.equal(sparklinePath([]), null);
});

test('c7c.sparkline uses real created_at buckets only', () => {
	const documents = [
		{ id: 'a', created_at: day(-2, 9) },
		{ id: 'b', created_at: day(-2, 11) },
		{ id: 'c', created_at: day(0) }
	];
	const series = metricSparklines(documents, now);
	assert.equal(series.diagram.visible, true);
	assert.deepEqual(series.diagram.values, [0, 0, 0, 0, 2, 2, 3]);
	assert.equal(series.diagram.values.at(-1), documents.length, 'kumulatif berakhir di jumlah dokumen nyata');
	assert.deepEqual(series.mingguIni.values, [0, 0, 0, 0, 2, 0, 1]);
	assert.match(series.diagram.label, /^Tren 7 hari: 3 diagram$/);
	assert.match(series.mingguIni.label, /^Tren 7 hari: 3 diagram baru$/);
	// Metrik yang bukan turunan created_at tidak pernah mendapat garis.
	assert.equal(series.workspace.visible, false);
	assert.equal(series.tipeTerbanyak.visible, false);
});

test('c7c.sparkline geometry stays inside the viewBox', () => {
	const path = sparklinePath([0, 1, 1, 0, 2, 3, 3], { width: 72, height: 18, padding: 1.5 });
	assert.ok(path.line.startsWith('M'));
	assert.equal(path.points.length, 7);
	for (const point of path.points) {
		assert.ok(point.x >= 1.5 && point.x <= 70.5, `x=${point.x}`);
		assert.ok(point.y >= 1.5 && point.y <= 16.5, `y=${point.y}`);
	}
	assert.equal(path.points[0].x, 1.5);
	assert.equal(path.points.at(-1).x, 70.5);
	// Nilai tertinggi ada di atas (y lebih kecil) daripada nilai terendah.
	assert.ok(path.points[5].y < path.points[0].y);
});

test('c7c.sparkline component is inline SVG without new dependencies', () => {
	const component = read('../components/ui/Sparkline.js');
	const dashboard = read('../app/(app)/dashboard/page.js');
	const css = read('../app/dashboard.css');
	const pkg = JSON.parse(read('../package.json'));
	assert.match(component, /<svg/);
	assert.match(component, /viewBox=/);
	assert.ok(!/import .* from '(?!react)/.test(component), 'tanpa pustaka grafik tambahan');
	assert.match(component, /aria-label=/);
	assert.match(component, /data-testid=/);
	assert.match(dashboard, /<Sparkline series=\{sparklines\[metric\.key\]\}/);
	assert.match(css, /\.dashboard-sparkline \{[\s\S]*?color: var\(--accent\);/);
	const dependencies = Object.keys(pkg.dependencies);
	for (const banned of ['chart.js', 'recharts', 'd3', 'victory', 'apexcharts']) {
		assert.ok(!dependencies.includes(banned), `tidak boleh menambah ${banned}`);
	}
});
