import { readFileSync } from 'node:fs';
import { getWaypointAddPoints } from '../lib/utils/geometry.js';
import {
	EDGE_HANDLE_HIT_RADIUS_PX,
	EDGE_HANDLE_MIN_GAP_PX,
	EDGE_HANDLE_VISUAL_RADIUS_PX,
	edgeHandleLayers,
	edgeHandleRadii,
	getAddHandleMinDistance
} from '../lib/utils/edgeHandles.js';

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

function source(path) {
	return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
}

console.log('E1 edge handle hit-area stays a fixed screen size');
{
	assert(EDGE_HANDLE_HIT_RADIUS_PX >= 10 && EDGE_HANDLE_HIT_RADIUS_PX <= 14, 'hit radius is inside the required 10-14 screen px band');
	for (const scale of [2, 1, 0.5, 0.25, 0.1]) {
		const radii = edgeHandleRadii(scale);
		assert(Math.abs(radii.hit / scale - EDGE_HANDLE_HIT_RADIUS_PX) < 1e-9, `hit radius is ${EDGE_HANDLE_HIT_RADIUS_PX}px at scale ${scale}`);
		assert(Math.abs(radii.visual / scale - EDGE_HANDLE_VISUAL_RADIUS_PX) < 1e-9, `visual radius is ${EDGE_HANDLE_VISUAL_RADIUS_PX}px at scale ${scale}`);
	}
	assert(edgeHandleRadii(0).hit === EDGE_HANDLE_HIT_RADIUS_PX, 'invalid scale falls back to 1');
	assert(edgeHandleRadii(-3).hit === EDGE_HANDLE_HIT_RADIUS_PX, 'negative scale falls back to 1');
	assert(Math.abs(getAddHandleMinDistance(0.25) - EDGE_HANDLE_MIN_GAP_PX * 0.25) < 1e-9, 'add-handle gap is converted into diagram units');
}

console.log('E1 short segments do not stack an add handle on a drag handle');
{
	const geometry = {
		source: { x: 0, y: 0 },
		target: { x: 10, y: 0 },
		points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
		routePoints: [{ x: 0, y: 0 }, { x: 10, y: 0 }]
	};
	const overlapping = [{ x: 5, y: 0 }];
	const hidden = getWaypointAddPoints(geometry, overlapping, { index: 0, total: 1 }, EDGE_HANDLE_MIN_GAP_PX);
	assert(hidden.length === 0, 'add handle is suppressed when its centre is inside the minimum gap');
	const legacy = getWaypointAddPoints(geometry, overlapping, { index: 0, total: 1 }, 0);
	assert(legacy.length === 1, 'zero threshold still exposes the handle (regression guard)');

	const longGeometry = {
		source: { x: 0, y: 0 },
		target: { x: 200, y: 0 },
		points: [{ x: 0, y: 0 }, { x: 200, y: 0 }],
		routePoints: [{ x: 0, y: 0 }, { x: 200, y: 0 }]
	};
	const visible = getWaypointAddPoints(longGeometry, [], { index: 0, total: 1 }, EDGE_HANDLE_MIN_GAP_PX);
	assert(visible.length === 1 && visible[0].point.x === 100, 'long segments keep the midpoint add handle');
}

console.log('E1 renderer layer order and rAF drag');
{
	const renderer = source('components/edges/EdgeHandleRenderer.js');
	assert(/data-handle-layer="add"/.test(renderer), 'add handles have an explicit layer');
	assert(/data-handle-layer="drag"/.test(renderer), 'drag handles have an explicit layer');
	assert(renderer.indexOf('data-handle-layer="add"') < renderer.indexOf('data-handle-layer="drag"'), 'add layer is rendered before the drag layer');
	assert(renderer.includes('createFrameScheduler'), 'waypoint drag uses the shared frame scheduler');
	assert(renderer.includes('scheduler.flush()'), 'drag flushes the last coalesced point before commit');
	assert(!/r=\{11 \* scale\}/.test(renderer), 'hit radius no longer hard-codes 11 * scale');
	assert(renderer.includes('r={radii.hit}') && renderer.includes('r={radii.visual}'), 'renderer uses the separated hit/visual radii');
	assert(renderer.includes('touch-action') === false, 'renderer keeps no inline touch-action override');
}

console.log('E1 layer helper');
{
	const layers = edgeHandleLayers([{ index: 0 }], [{ x: 1, y: 1 }]);
	assert(layers.add.length === 1 && layers.drag.length === 1, 'helper keeps both layers');
	assert(edgeHandleLayers(null, null).add.length === 0 && edgeHandleLayers(null, null).drag.length === 0, 'helper tolerates missing lists');
}

if (failed > 0) {
	console.error(`\n${failed} test(s) failed, ${passed} passed`);
	process.exit(1);
}
console.log(`\nAll ${passed} edge hit-area tests passed`);
