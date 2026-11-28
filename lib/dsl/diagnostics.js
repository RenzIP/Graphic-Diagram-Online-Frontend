import { isValidDiagramType } from '../utils/constants.js';

/**
 * P9: raw-text diagnostics for the DSL dock.
 *
 * This module intentionally does NOT change the parser. It walks the same
 * line grammar a second time and reports only problems that would otherwise
 * be swallowed silently: an unknown statement, an unclosed attribute block,
 * an invalid diagram type, ambiguous duplicate labels, and edges that point
 * at a label that is never declared. Errors block Apply; warnings mark the
 * line but keep the existing permissive behaviour.
 */

function stripInlineComment(line) {
	let inQuote = false;
	for (let index = 0; index < line.length - 1; index += 1) {
		if (line[index] === '"') inQuote = !inQuote;
		else if (!inQuote && line[index] === '/' && line[index + 1] === '/') return line.slice(0, index);
	}
	return line;
}

const META = /^@(\w+)\s+"?([^"]+)"?$/;
const BLOCK_START = /^(\w+)\s+"?([^"]+)"?\s*\{$/;
const QUOTED_NODE = /^(\w+)\s+"([^"]+)"$/;
const SIMPLE_NODE = /^(\w+)\s+([^\s{}"->]+)$/;
const EDGE_PATTERNS = [
	{ regex: /^"?([^"]+)"?\s+--([^-]+)-->\s+"?([^"]+)"?$/, source: 1, target: 3 },
	{ regex: /^"?([^"]+)"?\s+<->\s+"?([^"]+)"?(?:\s*:\s*(.+))?$/, source: 1, target: 2 },
	{ regex: /^"?([^"]+)"?\s+-\.+->?\s+"?([^"]+)"?(?:\s*:\s*(.+))?$/, source: 1, target: 2 },
	{ regex: /^"?([^"]+)"?\s+->\s+"?([^"]+)"?\s*:\s*(.+)$/, source: 1, target: 2 },
	{ regex: /^"?([^"]+)"?\s+->\s+"?([^"]+)"?$/, source: 1, target: 2 }
];

function classify(line) {
	for (const pattern of EDGE_PATTERNS) {
		const match = line.match(pattern.regex);
		if (match) return { kind: 'edge', source: match[pattern.source], target: match[pattern.target] };
	}
	const meta = line.match(META);
	if (meta) return { kind: 'meta', diagramType: meta[1] };
	const block = line.match(BLOCK_START);
	if (block) return { kind: 'node', label: block[2] };
	const quoted = line.match(QUOTED_NODE);
	if (quoted) return { kind: 'node', label: quoted[2] };
	const simple = line.match(SIMPLE_NODE);
	if (simple) return { kind: 'node', label: simple[2] };
	return { kind: 'unknown' };
}

/**
 * @returns {Array<{line:number, severity:'error'|'warning', message:string}>}
 */
export function diagnoseDSL(text) {
	const rawLines = String(text ?? '').split(/\r?\n/);
	const issues = [];
	const seenLabels = new Map();
	const edgeRefs = [];
	let openBlock = null;

	rawLines.forEach((raw, index) => {
		const line = index + 1;
		const trimmed = stripInlineComment(raw).trim();
		if (!trimmed || trimmed.startsWith('//')) return;

		if (openBlock) {
			if (trimmed === '}') openBlock = null;
			return;
		}

		const parsed = classify(trimmed);
		if (parsed.kind === 'node') {
			const key = parsed.label.trim().toLowerCase();
			if (seenLabels.has(key)) {
				issues.push({
					line,
					severity: 'warning',
					message: `Label "${parsed.label}" digunakan lebih dari sekali; nama label harus unik agar DSL tidak ambigu`
				});
			} else {
				seenLabels.set(key, line);
			}
			if (/^\w+\s+"?[^"]+"?\s*\{$/.test(trimmed)) openBlock = { line };
			return;
		}
		if (parsed.kind === 'edge') {
			edgeRefs.push({ line, source: parsed.source, target: parsed.target });
			return;
		}
		if (parsed.kind === 'meta') {
			if (!isValidDiagramType(parsed.diagramType)) {
				issues.push({
					line,
					severity: 'error',
					message: `Jenis diagram "${parsed.diagramType}" tidak dikenal`
				});
			}
			return;
		}
		issues.push({ line, severity: 'error', message: `Baris tidak dikenal: ${trimmed}` });
	});

	if (openBlock) {
		issues.push({ line: openBlock.line, severity: 'error', message: 'Blok atribut tidak ditutup dengan "}"' });
	}

	for (const ref of edgeRefs) {
		for (const endpoint of [ref.source, ref.target]) {
			const key = String(endpoint ?? '').trim().toLowerCase();
			if (!key || seenLabels.has(key)) continue;
			issues.push({
				line: ref.line,
				severity: 'warning',
				message: `Sambungan merujuk "${endpoint}" yang tidak dideklarasikan sebagai node`
			});
		}
	}

	return issues.sort((a, b) => a.line - b.line);
}
