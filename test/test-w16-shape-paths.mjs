// W16 geometry sweep: every registered type must produce a non-empty,
// parseable path at its default size whose bounding box stays inside the
// node box. This is the Node-side twin of e2e/w16-shape-audit.mjs, which
// measures the same property in a real browser with getBBox().
import { ALL_SHAPE_REGISTRIES } from '../lib/utils/constants.js';
import { getShapeGlyphPath } from '../lib/utils/shapeRegistry.js';
import { getShapePath } from '../lib/utils/shapes.js';
import { registeredShapeTypes } from '../lib/utils/shapeCatalog.js';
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

const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/;
const COMMANDS = 'MLHVCSQTAZmlhvcsqtaz';

/** Split a path string into [command, ...numbers] tokens; throws on junk. */
function tokenize(d) {
	const tokens = [];
	const re = new RegExp(`([${COMMANDS}])|(${NUMBER.source})|(\\S)`, 'g');
	let match;
	while ((match = re.exec(d))) {
		if (match[1]) tokens.push(match[1]);
		else if (match[2]) tokens.push(Number(match[2]));
		else throw new Error(`karakter tak dikenal "${match[3]}"`);
	}
	return tokens;
}

function cubicAt(p0, p1, p2, p3, t) {
	const mt = 1 - t;
	return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

/** Endpoint-to-center arc conversion (SVG F.6.5), then sample the sweep. */
function arcPoints(x1, y1, rx, ry, rotation, largeArc, sweep, x2, y2) {
	if (rx === 0 || ry === 0) return [[x2, y2]];
	rx = Math.abs(rx);
	ry = Math.abs(ry);
	const phi = (rotation * Math.PI) / 180;
	const cosPhi = Math.cos(phi);
	const sinPhi = Math.sin(phi);
	const dx2 = (x1 - x2) / 2;
	const dy2 = (y1 - y2) / 2;
	const x1p = cosPhi * dx2 + sinPhi * dy2;
	const y1p = -sinPhi * dx2 + cosPhi * dy2;
	let lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
	if (lambda > 1) {
		const scale = Math.sqrt(lambda);
		rx *= scale;
		ry *= scale;
	}
	const numer = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
	const denom = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
	let coeff = Math.sqrt(Math.max(0, numer / denom));
	if (largeArc === sweep) coeff = -coeff;
	const cxp = (coeff * rx * y1p) / ry;
	const cyp = (-coeff * ry * x1p) / rx;
	const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
	const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;
	const angle = (ux, uy, vx, vy) => {
		const sign = ux * vy - uy * vx < 0 ? -1 : 1;
		const dot = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy));
		return sign * Math.acos(Math.min(1, Math.max(-1, dot)));
	};
	const startAngle = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
	let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
	if (!sweep && delta > 0) delta -= 2 * Math.PI;
	if (sweep && delta < 0) delta += 2 * Math.PI;
	const steps = 24;
	const points = [];
	for (let i = 0; i <= steps; i += 1) {
		const t = startAngle + (delta * i) / steps;
		const px = cx + rx * Math.cos(t) * cosPhi - ry * Math.sin(t) * sinPhi;
		const py = cy + rx * Math.cos(t) * sinPhi + ry * Math.sin(t) * cosPhi;
		points.push([px, py]);
	}
	return points;
}

/** Flatten a path to points so the bounding box can be measured in Node. */
function flatten(d) {
	const tokens = tokenize(d);
	const points = [];
	let i = 0;
	let cmd = null;
	let x = 0;
	let y = 0;
	let startX = 0;
	let startY = 0;
	let lastControl = null;
	const read = (count) => {
		const args = tokens.slice(i, i + count);
		if (args.length !== count || args.some((value) => typeof value !== 'number')) {
			throw new Error(`perintah ${cmd} kekurangan argumen`);
		}
		i += count;
		return args;
	};
	while (i < tokens.length) {
		if (typeof tokens[i] === 'string') cmd = tokens[i];
		i += 1;
		if (cmd == null) throw new Error('path tanpa perintah');
		const rel = cmd === cmd.toLowerCase();
		const upper = cmd.toUpperCase();
		if (upper === 'Z') {
			x = startX;
			y = startY;
			points.push([x, y]);
			lastControl = null;
			continue;
		}
		if (upper === 'M') {
			const [a, b] = read(2);
			x = rel ? x + a : a;
			y = rel ? y + b : b;
			startX = x;
			startY = y;
			points.push([x, y]);
			cmd = rel ? 'l' : 'L';
			lastControl = null;
			continue;
		}
		if (upper === 'L' || upper === 'T') {
			const [a, b] = read(2);
			if (upper === 'L') {
				x = rel ? x + a : a;
				y = rel ? y + b : b;
				points.push([x, y]);
				lastControl = null;
			} else {
				const [rx, ry] = lastControl || [x, y];
				const cx = 2 * x - rx;
				const cy = 2 * y - ry;
				const ex = rel ? x + a : a;
				const ey = rel ? y + b : b;
				for (let s = 1; s <= 8; s += 1) {
					const t = s / 8;
					points.push([
						(1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * ex,
						(1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ey
					]);
				}
				lastControl = [cx, cy];
				x = ex;
				y = ey;
			}
			continue;
		}
		if (upper === 'H' || upper === 'V') {
			const [a] = read(1);
			if (upper === 'H') x = rel ? x + a : a;
			else y = rel ? y + a : a;
			points.push([x, y]);
			lastControl = null;
			continue;
		}
		if (upper === 'C' || upper === 'S') {
			const args = upper === 'C' ? read(6) : read(4);
			let c1x;
			let c1y;
			if (upper === 'C') {
				c1x = rel ? x + args[0] : args[0];
				c1y = rel ? y + args[1] : args[1];
			} else {
				const [rx, ry] = lastControl || [x, y];
				c1x = 2 * x - rx;
				c1y = 2 * y - ry;
			}
			const offset = upper === 'C' ? 2 : 0;
			const c2x = rel ? x + args[offset] : args[offset];
			const c2y = rel ? y + args[offset + 1] : args[offset + 1];
			const ex = rel ? x + args[offset + 2] : args[offset + 2];
			const ey = rel ? y + args[offset + 3] : args[offset + 3];
			for (let s = 1; s <= 12; s += 1) {
				const t = s / 12;
				points.push([cubicAt(x, c1x, c2x, ex, t), cubicAt(y, c1y, c2y, ey, t)]);
			}
			lastControl = [c2x, c2y];
			x = ex;
			y = ey;
			continue;
		}
		if (upper === 'Q') {
			const [a, b, c, d2] = read(4);
			const qx = rel ? x + a : a;
			const qy = rel ? y + b : b;
			const ex = rel ? x + c : c;
			const ey = rel ? y + d2 : d2;
			for (let s = 1; s <= 8; s += 1) {
				const t = s / 8;
				points.push([
					(1 - t) * (1 - t) * x + 2 * (1 - t) * t * qx + t * t * ex,
					(1 - t) * (1 - t) * y + 2 * (1 - t) * t * qy + t * t * ey
				]);
			}
			lastControl = [qx, qy];
			x = ex;
			y = ey;
			continue;
		}
		if (upper === 'A') {
			const [rx, ry, rotation, largeArc, sweep, ex2, ey2] = read(7);
			const ex = rel ? x + ex2 : ex2;
			const ey = rel ? y + ey2 : ey2;
			for (const [px, py] of arcPoints(x, y, rx, ry, rotation, largeArc, sweep, ex, ey)) {
				points.push([px, py]);
			}
			x = ex;
			y = ey;
			lastControl = null;
			continue;
		}
		throw new Error(`perintah tak didukung "${cmd}"`);
	}
	return points;
}

function bboxOf(d, w, h) {
	const points = flatten(d);
	const xs = points.map((point) => point[0]);
	const ys = points.map((point) => point[1]);
	if (points.length === 0) throw new Error('path tanpa titik');
	if (!xs.every(Number.isFinite) || !ys.every(Number.isFinite)) throw new Error('koordinat bukan finite');
	return {
		minX: Math.min(...xs),
		minY: Math.min(...ys),
		maxX: Math.max(...xs),
		maxY: Math.max(...ys)
	};
}

// Every registered type, once, at its default size.
const seen = new Set();
const entries = [];
for (const shapes of Object.values(ALL_SHAPE_REGISTRIES)) {
	if (!Array.isArray(shapes)) continue;
	for (const shape of shapes) {
		if (!shape?.type || seen.has(shape.type)) continue;
		seen.add(shape.type);
		entries.push(shape.type);
	}
}
assert(entries.length === registeredShapeTypes().length, `cakupan penuh: ${entries.length}/${registeredShapeTypes().length} type terdaftar`);

const TOLERANCE = 0.75;
let boxesChecked = 0;
let glyphChecked = 0;
let worstOverflow = null;
for (const type of entries) {
	const { width, height } = getDefaultNodeSize(type);
	const d = getShapePath(type, width, height);
	assert(typeof d === 'string' && d.trim().length > 0, `${type}: path tidak kosong`);
	let box;
	try {
		box = bboxOf(d, width, height);
	} catch (error) {
		assert(false, `${type}: path valid (${error.message})`);
		continue;
	}
	const overflow = Math.max(
		-TOLERANCE - box.minX,
		-TOLERANCE - box.minY,
		box.maxX - (width + TOLERANCE),
		box.maxY - (height + TOLERANCE)
	);
	if (overflow > 0 && (!worstOverflow || overflow > worstOverflow.overflow)) {
		worstOverflow = { type, overflow, box, width, height };
	}
	boxesChecked += 1;
	const glyph = getShapeGlyphPath(type, width, height);
	if (glyph) {
		try {
			const gBox = bboxOf(glyph, width, height);
			const gOverflow = Math.max(
				-TOLERANCE - gBox.minX,
				-TOLERANCE - gBox.minY,
				gBox.maxX - (width + TOLERANCE),
				gBox.maxY - (height + TOLERANCE)
			);
			assert(gOverflow <= 0, `${type}: glyph muat di kotak (lebih ${gOverflow.toFixed(2)}px)`);
			glyphChecked += 1;
		} catch (error) {
			assert(false, `${type}: glyph valid (${error.message})`);
		}
	}
}
assert(boxesChecked === entries.length, `semua bbox terhitung: ${boxesChecked}/${entries.length}`);
assert(!worstOverflow, worstOverflow
	? `bbox keluar kotak: ${worstOverflow.type} +${worstOverflow.overflow.toFixed(2)}px (${JSON.stringify(worstOverflow.box)} vs ${worstOverflow.width}x${worstOverflow.height})`
	: `semua bbox muat di ukuran default (toleransi ${TOLERANCE}px)`);
console.log(`  info - ${glyphChecked} glyph ikut diperiksa`);

// The rack shapes keep their bay count: the fix must not regress to the
// old three bare lines.
const serverPath = getShapePath('server', 120, 60);
const serverBox = bboxOf(serverPath, 120, 60);
assert((serverPath.match(/A /g) || []).length >= 4, 'server: punya indikator LED');
assert(serverBox.minX >= -TOLERANCE && serverBox.maxX <= 120 + TOLERANCE, 'server: muat di 120x60');
const rackPath = getShapePath('server-rack', 120, 110);
assert((rackPath.match(/A /g) || []).length >= 4, 'server-rack: punya indikator LED');
assert(rackPath !== serverPath, 'server-rack memakai kotak 120x110 yang berbeda');

console.log(`\nW16 shape geometry: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
