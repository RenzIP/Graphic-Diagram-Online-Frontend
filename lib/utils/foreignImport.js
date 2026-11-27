// Dependency-free F6 converters. They read the common subset of Mermaid
// flowcharts and draw.io mxGraph XML and emit the existing GraDiOl DSL. The
// imported document therefore uses the same parser, transformer and merger as
// a normal DSL import; unsupported syntax is skipped rather than guessed.

const IDENTIFIER = '[A-Za-z_][\\w-]*';

function quote(value) {
	return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function uniqueLabels(entries) {
	const used = new Map();
	return new Map(Array.from(entries, ([id, value]) => {
		const base = String(value.label || id).trim() || id;
		const count = used.get(base) ?? 0;
		used.set(base, count + 1);
		const label = count === 0 ? base : `${base} (${id})`;
		return [id, { ...value, label }];
	}));
}

function toDSL(entries, edges, title) {
	const nodes = uniqueLabels(entries);
	const lines = [`@flowchart "${quote(title)}"`];
	for (const { label, type } of nodes.values()) {
		lines.push(`${type} "${quote(label)}"`);
	}
	const seen = new Set();
	for (const edge of edges) {
		const source = nodes.get(edge.source)?.label;
		const target = nodes.get(edge.target)?.label;
		if (!source || !target) continue;
		const key = `${source}\u0000${target}\u0000${edge.label ?? ''}`;
		if (seen.has(key)) continue;
		seen.add(key);
		const label = edge.label ? ` : ${quote(edge.label)}` : '';
		lines.push(`"${quote(source)}" -> "${quote(target)}"${label}`);
	}
	return nodes.size > 0 ? `${lines.join('\n')}\n` : '';
}

export function mermaidToDSL(text, title = 'Mermaid') {
	const source = String(text ?? '');
	const entries = new Map();
	const edges = [];
	const edgePattern = new RegExp(`(${IDENTIFIER})\\s*(?:-->\\|([^|]*)\\|\\s*|--\\s*([^>\\n]*?)\\s*-->|-->|---|-\\.->)\\s*(${IDENTIFIER})`, 'g');
	const nodePattern = new RegExp(`(${IDENTIFIER})\\s*(?:\\[\\s*(?:"([^"]*)"|([^\\]]*))\\s*\\]|\\(\\(\\s*([^)]*)\\s*\\)\\)|\\{\\s*([^}]*)\\s*\\}|\\(\\s*([^)]*)\\s*\\))`, 'g');

	let subgraphDepth = 0;
	for (const rawLine of source.split(/\r?\n/)) {
		const line = rawLine.replace(/%%.*$/, '').trim();
		if (!line || /^(flowchart|graph|classDef|class|style|direction)\b/i.test(line)) continue;
		// Subgraph blocks are outside the supported subset. Skip the whole block,
		// not only its header, so hidden nodes are never invented on the canvas.
		if (/^subgraph\b/i.test(line)) {
			subgraphDepth += 1;
			continue;
		}
		if (/^end\b/i.test(line)) {
			subgraphDepth = Math.max(0, subgraphDepth - 1);
			continue;
		}
		if (subgraphDepth > 0) continue;

		let match;
		while ((match = nodePattern.exec(line))) {
			// The sixth group is the `(label)` shape; omitting it silently renamed
			// nodes to their ids. An explicit shape also wins over an edge-inferred
			// placeholder, but never overwrites an earlier explicit shape.
			const label = (match[2] ?? match[3] ?? match[4] ?? match[5] ?? match[6] ?? match[1]).trim() || match[1];
			const type = match[4] !== undefined ? 'start' : match[5] !== undefined ? 'decision' : 'process';
			if (!entries.has(match[1]) || entries.get(match[1]).inferred) {
				entries.set(match[1], { label, type, inferred: false });
			}
		}
		nodePattern.lastIndex = 0;

		// Shapes are removed only for edge detection, so `A[Mulai] --> B{Keputusan}`
		// is read as the existing `A --> B` relation.
		const stripped = line.replace(nodePattern, (_, id) => id);
		while ((match = edgePattern.exec(stripped))) {
			edges.push({ source: match[1], target: match[4], label: (match[2] ?? match[3] ?? '').trim() });
			for (const id of [match[1], match[4]]) {
				if (!entries.has(id)) entries.set(id, { label: id, type: 'process', inferred: true });
			}
		}
		edgePattern.lastIndex = 0;
	}
	return toDSL(entries, edges, title);
}

function decodeXml(value) {
	return String(value ?? '')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&')
		.replace(/<[^>]*>/g, '')
		.trim();
}

export function drawioToDSL(text, title = 'draw.io') {
	const source = String(text ?? '');
	const entries = new Map();
	const edges = [];
	const cellPattern = /<mxCell\b([^>]*)>/g;
	let match;
	while ((match = cellPattern.exec(source))) {
		const attrs = {};
		for (const attr of match[1].matchAll(/\b([\w-]+)\s*=\s*"([^"]*)"/g)) attrs[attr[1]] = attr[2];
		if (attrs.vertex === '1' && attrs.id) {
			const style = attrs.style ?? '';
			const type = /rhombus|decision/i.test(style) ? 'decision' : /ellipse|circle/i.test(style) ? 'start' : 'process';
			entries.set(attrs.id, { label: decodeXml(attrs.value) || attrs.id, type });
		} else if (attrs.edge === '1' && attrs.source && attrs.target) {
			edges.push({ source: attrs.source, target: attrs.target, label: decodeXml(attrs.value) });
		}
	}
	return toDSL(entries, edges, title);
}

export function foreignToDSL(text, kind) {
	if (kind === 'mermaid') return mermaidToDSL(text);
	if (kind === 'drawio') return drawioToDSL(text);
	return '';
}
