// Pure SVG path builders for the F2a shape families. Every builder keeps the
// silhouette inside [0,w] x [0,h] so text, anchors and export stay predictable.
// Existing shape paths in shapes.js are untouched; only new ids use these.

const num = (value) => Math.round(value * 1000) / 1000;
const cx = (w) => w / 2;
const cy = (h) => h / 2;
const poly = (points) => `M ${points.map(([x, y]) => `${num(x)} ${num(y)}`).join(' L ')} Z`;

function rect(w, h) {
	return poly([[0, 0], [w, 0], [w, h], [0, h]]);
}

function roundRect(w, h) {
	const r = Math.min(w, h) * 0.15;
	return `M ${num(r)} 0 L ${num(w - r)} 0 A ${num(r)} ${num(r)} 0 0 1 ${num(w)} ${num(r)} L ${num(w)} ${num(h - r)} A ${num(r)} ${num(r)} 0 0 1 ${num(w - r)} ${num(h)} L ${num(r)} ${num(h)} A ${num(r)} ${num(r)} 0 0 1 0 ${num(h - r)} L 0 ${num(r)} A ${num(r)} ${num(r)} 0 0 1 ${num(r)} 0 Z`;
}

function ellipse(w, h) {
	return `M 0 ${num(cy(h))} A ${num(cx(w))} ${num(cy(h))} 0 1 1 ${num(w)} ${num(cy(h))} A ${num(cx(w))} ${num(cy(h))} 0 1 1 0 ${num(cy(h))} Z`;
}

function diamond(w, h) {
	return poly([[cx(w), 0], [w, cy(h)], [cx(w), h], [0, cy(h)]]);
}

function triangle(w, h) {
	return poly([[cx(w), 0], [w, h], [0, h]]);
}

function pentagon(w, h) {
	return poly([[cx(w), 0], [w, h * 0.38], [w * 0.82, h], [w * 0.18, h], [0, h * 0.38]]);
}

function hexagon(w, h) {
	return poly([[w * 0.25, 0], [w * 0.75, 0], [w, cy(h)], [w * 0.75, h], [w * 0.25, h], [0, cy(h)]]);
}

function octagon(w, h) {
	const o = Math.min(w, h) * 0.3;
	return poly([[o, 0], [w - o, 0], [w, o], [w, h - o], [w - o, h], [o, h], [0, h - o], [0, o]]);
}

function star(w, h) {
	const rx = cx(w);
	const ry = cy(h);
	const points = [];
	for (let i = 0; i < 10; i += 1) {
		const angle = (i * Math.PI) / 5 - Math.PI / 2;
		const scale = i % 2 === 0 ? 1 : 0.45;
		points.push([cx(w) + rx * scale * Math.cos(angle), cy(h) + ry * scale * Math.sin(angle)]);
	}
	return poly(points);
}

function cloud(w, h) {
	return `M ${num(w * 0.28)} ${num(h * 0.72)}
		C ${num(w * 0.10)} ${num(h * 0.72)} ${num(w * 0.08)} ${num(h * 0.46)} ${num(w * 0.26)} ${num(h * 0.44)}
		C ${num(w * 0.22)} ${num(h * 0.22)} ${num(w * 0.50)} ${num(h * 0.14)} ${num(w * 0.58)} ${num(h * 0.32)}
		C ${num(w * 0.74)} ${num(w * 0.20)} ${num(w * 0.96)} ${num(h * 0.32)} ${num(w * 0.88)} ${num(h * 0.50)}
		C ${num(w * 0.98)} ${num(h * 0.58)} ${num(w * 0.92)} ${num(h * 0.78)} ${num(w * 0.74)} ${num(h * 0.74)}
		C ${num(w * 0.70)} ${num(h * 0.92)} ${num(w * 0.36)} ${num(h * 0.92)} ${num(w * 0.28)} ${num(h * 0.72)} Z`;
}

function cylinder(w, h) {
	const ry = Math.max(6, Math.min(h * 0.16, w * 0.16));
	const bottom = h - ry;
	return [
		`M 0 ${num(ry)}`,
		`A ${num(cx(w))} ${num(ry)} 0 0 0 ${num(w)} ${num(ry)}`,
		`L ${num(w)} ${num(bottom)}`,
		`A ${num(cx(w))} ${num(ry)} 0 0 1 0 ${num(bottom)}`,
		'Z',
		`M 0 ${num(ry)} A ${num(cx(w))} ${num(ry)} 0 0 1 ${num(w)} ${num(ry)}`
	].join(' ');
}

function document(w, h) {
	return `M 0 0 L ${num(w)} 0 L ${num(w)} ${num(h * 0.84)} Q ${num(w * 0.75)} ${num(h * 0.98)} ${num(cx(w))} ${num(h * 0.84)} T 0 ${num(h * 0.84)} Z`;
}

function note(w, h) {
	const fold = Math.min(w, h) * 0.2;
	return `M 0 0 L ${num(w - fold)} 0 L ${num(w)} ${num(fold)} L ${num(w)} ${num(h)} L 0 ${num(h)} Z
		M ${num(w - fold)} 0 L ${num(w - fold)} ${num(fold)} L ${num(w)} ${num(fold)}`;
}

function callout(w, h) {
	return `M 0 0 L ${num(w)} 0 L ${num(w)} ${num(h * 0.7)} L ${num(w * 0.4)} ${num(h * 0.7)} L ${num(w * 0.2)} ${num(h)} L ${num(w * 0.3)} ${num(h * 0.7)} L 0 ${num(h * 0.7)} Z`;
}

function cross(w, h) {
	const c = Math.min(w, h) * 0.25;
	return poly([
		[c, 0], [w - c, 0], [w - c, c], [w, c], [w, h - c], [w - c, h - c],
		[w - c, h], [c, h], [c, h - c], [0, h - c], [0, c], [c, c]
	]);
}

function plus(w, h) {
	const t = Math.min(w, h) * 0.28;
	const ox = cx(w) - t / 2;
	const oy = cy(h) - t / 2;
	return poly([
		[ox, 0], [ox + t, 0], [ox + t, oy], [w, oy], [w, oy + t],
		[ox + t, oy + t], [ox + t, h], [ox, h], [ox, oy + t], [0, oy + t], [0, oy], [ox, oy]
	]);
}

function chevron(w, h) {
	const head = w * 0.28;
	return poly([[0, 0], [w - head, 0], [w, cy(h)], [w - head, h], [0, h], [head, cy(h)]]);
}

function bracket(w, h, side) {
	const x = side === 'left' ? w * 0.35 : w * 0.65;
	const edge = side === 'left' ? 0 : w;
	const inner = side === 'left' ? w * 0.16 : w * 0.84;
	return poly([
		[x, 0], [edge, 0], [edge, h], [x, h], [x, h * 0.84], [inner, h * 0.84],
		[inner, h * 0.16], [x, h * 0.16]
	]);
}

function curlyBracket(w, h, side) {
	const a = side === 'left' ? w * 0.15 : w * 0.85;
	const b = side === 'left' ? w * 0.55 : w * 0.45;
	const curve = side === 'left' ? 1 : 0;
	return `M ${num(a)} 0 C ${num(b)} ${num(h * 0.06)} ${num(b)} ${num(h * 0.18)} ${num(a)} ${num(h * 0.3)}
		C ${num(b)} ${num(h * 0.4)} ${num(b)} ${num(h * 0.44)} ${num(a)} ${num(cy(h))}
		C ${num(b)} ${num(h * 0.56)} ${num(b)} ${num(h * 0.6)} ${num(a)} ${num(h * 0.7)}
		C ${num(b)} ${num(h * 0.82)} ${num(b)} ${num(h * 0.94)} ${num(a)} ${num(h)}
		L ${num(a + (side === 'left' ? w * 0.1 : -w * 0.1))} ${num(h)}
		L ${num(a + (side === 'left' ? w * 0.1 : -w * 0.1))} 0 Z`;
}

function arrow(w, h, direction = 'right', notched = false) {
	const horizontal = direction === 'right' || direction === 'left';
	// Build every arrow pointing right in a local box, then rotate/mirror into
	// the real node box. This keeps all points inside [0,w] x [0,h].
	const length = horizontal ? w : h;
	const thickness = horizontal ? h : w;
	const head = length * 0.32;
	const half = thickness * 0.28;
	const middle = thickness / 2;
	const local = [
		[0, middle - half],
		[length - head, middle - half],
		[length - head, notched ? middle - half * 0.6 : 0],
		[length, middle],
		[length - head, notched ? middle + half * 0.6 : thickness],
		[length - head, middle + half],
		[0, middle + half]
	];
	const oriented = local.map(([lx, ly]) => {
		if (direction === 'right') return [lx, ly];
		if (direction === 'left') return [w - lx, ly];
		if (direction === 'down') return [ly, lx];
		return [w - ly, h - lx];
	});
	return poly(oriented);
}

function doubleArrow(w, h) {
	const head = w * 0.24;
	const half = h * 0.26;
	return poly([
		[head, cy(h) - half], [head, 0], [0, cy(h)], [head, h], [head, cy(h) + half],
		[w - head, cy(h) + half], [w - head, h], [w, cy(h)], [w - head, 0], [w - head, cy(h) - half]
	]);
}

function trapezoid(w, h, inverted = false) {
	const t = w * 0.2;
	return inverted
		? poly([[t, 0], [w - t, 0], [w, h], [0, h]])
		: poly([[0, 0], [w, 0], [w - t, h], [t, h]]);
}

function parallelogram(w, h) {
	const p = w * 0.2;
	return poly([[p, 0], [w, 0], [w - p, h], [0, h]]);
}

function predefined(w, h) {
	return `${rect(w, h)} M ${num(w * 0.14)} 0 L ${num(w * 0.14)} ${num(h)} M ${num(w * 0.86)} 0 L ${num(w * 0.86)} ${num(h)}`;
}

function wave(w, h) {
	return `M 0 ${num(h * 0.25)}
		C ${num(w * 0.2)} 0 ${num(w * 0.3)} ${num(h)} ${num(w * 0.5)} ${num(h * 0.5)}
		C ${num(w * 0.7)} 0 ${num(w * 0.8)} ${num(h)} ${num(w)} ${num(h * 0.25)}
		L ${num(w)} ${num(h * 0.8)}
		C ${num(w * 0.8)} ${num(h * 1.05)} ${num(w * 0.7)} ${num(h * 0.05)} ${num(w * 0.5)} ${num(h * 0.55)}
		C ${num(w * 0.3)} ${num(h * 1.05)} ${num(w * 0.2)} ${num(h * 0.05)} 0 ${num(h * 0.8)} Z`;
}

function cube(w, h) {
	const d = w * 0.25;
	return `M 0 ${num(d)} L ${num(w - d)} ${num(d)} L ${num(w - d)} ${num(h)} L 0 ${num(h)} Z
		M 0 ${num(d)} L ${num(d)} 0 L ${num(w)} 0 L ${num(w)} ${num(h - d)} L ${num(w - d)} ${num(h)}
		M ${num(w - d)} ${num(d)} L ${num(w)} 0`;
}

function server(w, h) {
	// Rack front panel: four evenly spaced drive bays, each with a small
	// status LED on the left. Everything scales with w/h so the 120x60
	// legacy "server" and the 120x110 "server-rack" both stay proportional.
	const bays = 4;
	const top = h * 0.14;
	const usable = h * 0.72;
	const ledR = Math.max(1.5, Math.min(h * 0.04, w * 0.025));
	const ledCx = w * 0.09;
	const slotX0 = w * 0.2;
	const slotX1 = w * 0.92;
	const parts = [rect(w, h)];
	for (let i = 0; i < bays; i += 1) {
		const cy = top + (usable * (i + 0.5)) / bays;
		parts.push(`M ${num(slotX0)} ${num(cy)} L ${num(slotX1)} ${num(cy)}`);
		parts.push(`M ${num(ledCx - ledR)} ${num(cy)} A ${num(ledR)} ${num(ledR)} 0 1 0 ${num(ledCx + ledR)} ${num(cy)} A ${num(ledR)} ${num(ledR)} 0 1 0 ${num(ledCx - ledR)} ${num(cy)} Z`);
	}
	return parts.join(' ');
}

function envelope(w, h) {
	return `${rect(w, h)} M 0 0 L ${num(cx(w))} ${num(h * 0.55)} L ${num(w)} 0`;
}

function lifeline(w, h) {
	return `M ${num(cx(w))} 0 L ${num(cx(w))} ${num(h)} M 0 0 L ${num(w)} 0 M 0 ${num(h)} L ${num(w)} ${num(h)}`;
}

function bar(w, h) {
	const t = Math.min(h, w * 0.35);
	return rect(w, t);
}

function fragment(w, h) {
	return poly([[0, 0], [w * 0.22, 0], [w * 0.22, h * 0.14], [w, h * 0.14], [w, h], [0, h]]);
}

function component(w, h) {
	return `${rect(w * 0.8, h)} M 0 ${num(h * 0.35)} L ${num(w * 0.2)} ${num(h * 0.35)}
		M ${num(w * 0.8)} ${num(h * 0.35)} L ${num(w)} ${num(h * 0.35)}
		M 0 ${num(h * 0.65)} L ${num(w * 0.2)} ${num(h * 0.65)}
		M ${num(w * 0.8)} ${num(h * 0.65)} L ${num(w)} ${num(h * 0.65)}`;
}

function lollipop(w, h) {
	const r = Math.min(w, h) * 0.16;
	return `M 0 ${num(cy(h))} L ${num(w - r * 2)} ${num(cy(h))}
		M ${num(w - r)} ${num(cy(h) - r)} A ${num(r)} ${num(r)} 0 1 1 ${num(w - r)} ${num(cy(h) + r)}
		A ${num(r)} ${num(r)} 0 1 1 ${num(w - r)} ${num(cy(h) - r)} Z`;
}

function port(w, h) {
	const r = Math.min(w, h) * 0.18;
	return `${rect(w - r * 2, h - r * 2)} M ${num(cx(w))} 0 L ${num(cx(w))} ${num(r)}
		M ${num(cx(w))} ${num(h - r)} L ${num(cx(w))} ${num(h)}`;
}

function task(w, h) {
	return roundRect(w, h);
}

function event(w, h) {
	return ellipse(w, h);
}

function gateway(w, h) {
	return diamond(w, h);
}

function pool(w, h) {
	return `${rect(w, h)} M ${num(w * 0.32)} 0 L ${num(w * 0.32)} ${num(h)}`;
}

function lane(w, h) {
	return `${rect(w, h)} M 0 ${num(cy(h))} L ${num(w)} ${num(cy(h))}`;
}

function group(w, h) {
	return roundRect(w, h);
}

function dimension(w, h) {
	return `M 0 ${num(cy(h))} L ${num(w)} ${num(cy(h))}
		M ${num(w * 0.08)} ${num(h * 0.2)} L ${num(w * 0.08)} ${num(h * 0.8)}
		M ${num(w * 0.92)} ${num(h * 0.2)} L ${num(w * 0.92)} ${num(h * 0.8)}
		M ${num(cx(w) - w * 0.06)} ${num(h * 0.35)} L ${num(cx(w) + w * 0.06)} ${num(h * 0.35)}
		M ${num(cx(w) - w * 0.06)} ${num(h * 0.65)} L ${num(cx(w) + w * 0.06)} ${num(h * 0.65)}`;
}

function elbow(w, h) {
	return `M ${num(w * 0.12)} 0 L ${num(w * 0.12)} ${num(h * 0.7)} L ${num(w)} ${num(h * 0.7)}
		M ${num(w * 0.12)} 0 L ${num(w * 0.02)} ${num(h * 0.12)} M ${num(w * 0.12)} 0 L ${num(w * 0.22)} ${num(h * 0.12)}
		M ${num(w)} ${num(h * 0.7)} L ${num(w * 0.88)} ${num(h * 0.58)} M ${num(w)} ${num(h * 0.7)} L ${num(w * 0.88)} ${num(h * 0.82)}`;
}

// F2b families follow the same rule: the silhouette stays inside the box and
// detail strokes are supplied as glyphs by shapeRegistryF2b.js.
function browser(w, h) {
	return `${rect(w, h)} M 0 ${num(h * 0.18)} L ${num(w)} ${num(h * 0.18)}`;
}

function phoneFrame(w, h) {
	return `${roundRect(w, h)} M ${num(cx(w) - w * 0.18)} ${num(h * 0.05)} L ${num(cx(w) + w * 0.18)} ${num(h * 0.05)}`;
}

function inputField(w, h) {
	return roundRect(w, h);
}

function card(w, h) {
	return roundRect(w, h);
}

function imagePlaceholder(w, h) {
	return rect(w, h);
}

function avatar(w, h) {
	return ellipse(w, h);
}

function navbar(w, h) {
	return rect(w, h);
}

function sidebar(w, h) {
	return `${rect(w, h)} M ${num(w * 0.38)} 0 L ${num(w * 0.38)} ${num(h)}`;
}

function modal(w, h) {
	return `${roundRect(w, h)} M 0 ${num(h * 0.2)} L ${num(w)} ${num(h * 0.2)}`;
}

function slider(w, h) {
	return roundRect(w, h);
}

function toggle(w, h) {
	return roundRect(w, h);
}

function breadcrumb(w, h) {
	return roundRect(w, h);
}

function pagination(w, h) {
	return roundRect(w, h);
}

function list(w, h) {
	return rect(w, h);
}

function calendar(w, h) {
	return `${rect(w, h)} M 0 ${num(h * 0.22)} L ${num(w)} ${num(h * 0.22)}`;
}

function chart(w, h) {
	return rect(w, h);
}

function map(w, h) {
	return rect(w, h);
}

function video(w, h) {
	return rect(w, h);
}

function divider(w, h) {
	return rect(w, h);
}

function personCard(w, h) {
	return roundRect(w, h);
}

function mindmapNode(w, h) {
	return `${roundRect(w, h)} M 0 ${num(cy(h))} L ${num(w * 0.08)} ${num(cy(h))} M ${num(w * 0.92)} ${num(cy(h))} L ${num(w)} ${num(cy(h))}`;
}

function stickyNote(w, h) {
	const fold = Math.min(w, h) * 0.22;
	return `M 0 0 L ${num(w - fold)} 0 L ${num(w)} ${num(fold)} L ${num(w)} ${num(h)} L 0 ${num(h)} Z M ${num(w - fold)} 0 L ${num(w - fold)} ${num(fold)} L ${num(w)} ${num(fold)}`;
}

const FAMILIES = {
	rect,
	roundRect,
	ellipse,
	diamond,
	triangle,
	pentagon,
	hexagon,
	octagon,
	star,
	cloud,
	cylinder,
	document,
	note,
	callout,
	cross,
	plus,
	chevron,
	bracketLeft: (w, h) => bracket(w, h, 'left'),
	bracketRight: (w, h) => bracket(w, h, 'right'),
	curlyLeft: (w, h) => curlyBracket(w, h, 'left'),
	curlyRight: (w, h) => curlyBracket(w, h, 'right'),
	arrowLeft: (w, h) => arrow(w, h, 'left'),
	arrowRight: (w, h) => arrow(w, h, 'right'),
	arrowUp: (w, h) => arrow(w, h, 'up'),
	arrowDown: (w, h) => arrow(w, h, 'down'),
	arrowDouble: doubleArrow,
	arrowNotched: (w, h) => arrow(w, h, 'right', true),
	trapezoid: (w, h) => trapezoid(w, h, false),
	trapezoidInverted: (w, h) => trapezoid(w, h, true),
	parallelogram,
	predefined,
	wave,
	cube,
	server,
	envelope,
	lifeline,
	bar,
	fragment,
	component,
	lollipop,
	port,
	task,
	event,
	gateway,
	pool,
	lane,
	group,
	dimension,
	elbow,
	browser,
	phoneFrame,
	inputField,
	card,
	imagePlaceholder,
	avatar,
	navbar,
	sidebar,
	modal,
	slider,
	toggle,
	breadcrumb,
	pagination,
	list,
	calendar,
	chart,
	map,
	video,
	divider,
	personCard,
	mindmapNode,
	stickyNote
};

/** Path for an F2a family, or null when the type is not in the new registry. */
export function getFamilyPath(family, w, h) {
	const build = FAMILIES[family];
	return build ? build(w, h) : null;
}
