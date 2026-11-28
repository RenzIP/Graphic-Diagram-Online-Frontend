import { readFileSync } from 'node:fs';
import {
	getEdgeBundleOffset,
	getWaypointAddPoints,
	getWaypointInsertion,
	projectPointOnPolyline,
	roundWaypointPoint
} from '../lib/utils/geometry.js';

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

console.log('W8 waypoint geometry is pure and stable');
{
	const projected = projectPointOnPolyline([{ x: 0, y: 0 }, { x: 100, y: 0 }], { x: 30, y: 12 });
	assert(projected.point.x === 30 && projected.point.y === 0, 'a click projects onto the drawn segment');
	assert(Math.abs(projected.ratio - 0.3) < 0.001, 'the projected ratio follows distance along the route');
	assert(projected.segmentIndex === 0 && projected.distance === 12, 'the nearest segment and gap are returned');

	const empty = projectPointOnPolyline([], { x: 7.26, y: 9.84 });
	assert(empty.point.x === 7.3 && empty.point.y === 9.8, 'missing routes still return a rounded point');
	assert(empty.segmentIndex === 0, 'missing routes use the first insertion slot');

	const bundle = getEdgeBundleOffset({ x: 0, y: 0 }, { x: 100, y: 0 }, { index: 0, total: 2 });
	assert(bundle.x === 0 && bundle.y === -7, 'parallel-edge spread is exposed for visual offsets');
	assert(getEdgeBundleOffset({ x: 0, y: 0 }, { x: 100, y: 0 }).y === 0, 'a single edge has no visual offset');
}

console.log('W8 click-to-add inserts on the visible route');
{
	const geometry = {
		points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }],
		routePoints: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }],
		source: { x: 0, y: 0 },
		target: { x: 100, y: 100 }
	};
	const insertion = getWaypointInsertion(geometry, { x: 100, y: 48 }, [], { index: 0, total: 1 });
	assert(insertion.index === 0, 'an empty route stores its first point in the first slot');
	assert(insertion.point.x === 100 && insertion.point.y === 48, 'the stored point follows the visible route');

	const withOne = getWaypointInsertion(geometry, { x: 48, y: 0 }, [{ x: 100, y: 50 }], { index: 0, total: 1 });
	assert(withOne.index === 0, 'an earlier click inserts before the existing stored point');
	const withLater = getWaypointInsertion(geometry, { x: 100, y: 80 }, [{ x: 100, y: 20 }], { index: 0, total: 1 });
	assert(withLater.index === 1, 'a later click inserts after the existing stored point');

	const bundleOffset = getEdgeBundleOffset({ x: 0, y: 0 }, { x: 100, y: 100 }, { index: 1, total: 2 });
	const shifted = getWaypointInsertion(geometry, { x: 100, y: 48 }, [], { index: 1, total: 2 });
	assert(Math.abs(shifted.point.y - (48 - bundleOffset.y)) < 0.2, 'parallel-edge visual offset is removed before storing');
}

console.log('W8 add handles sit on route midpoints');
{
	const geometry = {
		points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }],
		routePoints: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }],
		source: { x: 0, y: 0 },
		target: { x: 100, y: 100 }
	};
	const additions = getWaypointAddPoints(geometry, [], { index: 0, total: 1 });
	assert(additions.length === 2, 'every drawn segment gets an add handle');
	assert(additions[0].point.x === 50 && additions[0].point.y === 0, 'the first handle is on the first segment');
	assert(additions[1].point.x === 100 && additions[1].point.y === 50, 'the second handle is on the second segment');
	assert(additions[0].index === 0 && additions[1].index === 0, 'an empty route stores either handle in the first slot');

	const withStored = getWaypointAddPoints(geometry, [{ x: 100, y: 50 }], { index: 0, total: 1 });
	assert(withStored[0].index === 0 && withStored[1].index === 1, 'stored points order the later insertion slots');
	const separated = getWaypointAddPoints(geometry, [{ x: 100, y: 50 }], { index: 0, total: 1 }, 10);
	assert(separated.length === 1 && separated[0].point.x === 50, 'an add handle is hidden when it would overlap a drag handle');
	assert(getWaypointAddPoints({}, [], {}).length === 0, 'a missing route has no add handles');
	assert(roundWaypointPoint({ x: 12.26, y: -4.85 }).y === -4.9, 'stored coordinates use stable tenths');
}

console.log('W8 components keep stable waypoint and quality hooks');
{
	const geometrySource = read('lib/utils/geometry.js');
	const rendererSource = read('components/edges/EdgeHandleRenderer.js');
	const baseEdgeSource = read('components/edges/BaseEdge.js');
	const panelSource = read('components/editor/PropertyPanel.js');
	const settingsCss = read('app/settings.css');
	const globalsCss = read('app/globals.css');
	const shots = read('e2e/shots.mjs');
	const exportSource = read('lib/utils/export.js');

	assert(geometrySource.includes('function getWaypointInsertion'), 'insertion helper lives in shared geometry');
	assert(geometrySource.includes('function projectPointOnPolyline'), 'projection helper is reusable and pure');
	assert(rendererSource.includes('data-testid={`editor-edge-waypoint-drag-${index + 1}`}'), 'drag handles have stable test ids');
	assert(rendererSource.includes('data-testid={`editor-edge-waypoint-add-${index + 1}`}'), 'add handles have stable test ids');
	assert(rendererSource.includes("gradiol:cancel-interaction"), 'a drag can be cancelled by the app');
	assert(rendererSource.includes("onPointerDown={(event) => startWaypointDrag"), 'waypoint drag uses pointer events');
	assert(rendererSource.includes("window.addEventListener('pointercancel'"), 'touch cancellation restores the route');
	assert(globalsCss.includes('touch-action: none'), 'interactive edge handles disable touch scrolling');
	assert(rendererSource.includes("event.key === 'Delete' || event.key === 'Backspace'"), 'keyboard deletion is wired');
	assert(baseEdgeSource.includes('getWaypointInsertion(geometry, point'), 'canvas clicks use the shared insertion helper');
	assert(baseEdgeSource.includes('data-gradiol-interaction="true"'), 'handles are not swallowed by click-to-add');
	assert(panelSource.includes('getWaypointInsertion(geometry, midpoint'), 'inspector adds points on the visible route');
	assert(settingsCss.includes('padding: 1.25rem 2rem 0;'), 'settings no longer reserves a long blank tail');
	assert(settingsCss.includes('padding: 1rem 1.25rem 0;'), 'the narrow settings layout has the same tail fix');
	assert(shots.includes('fullPage: false'), 'shell screenshots do not capture blank page tails');
	assert(exportSource.includes('function resolveCloneTheme'), 'standalone exports resolve theme tokens');
	assert(exportSource.includes('function measureLabelText'), 'export labels are measured with the export font');
	assert(exportSource.includes('rasterToCanvas(preparedSvg, width, height, settings, settings.background || "#ffffff")'), 'PDF raster uses the resolved opaque background');
	assert(exportSource.includes('rasterToCanvas(preparedSvg, width, height, settings, settings.background)'), 'clipboard raster uses the resolved background');
}

console.log(`\nW8 waypoints unit test: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
