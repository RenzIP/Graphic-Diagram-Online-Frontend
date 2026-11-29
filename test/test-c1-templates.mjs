// C1 pure contracts: the nine stable template ids must contain the structure
// their Indonesian titles promise, without inventing registry types.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';
import { isRegisteredShapeType } from '../lib/utils/shapeCatalog.js';
import { isEdgeMarker, isEdgeType } from '../lib/utils/constants.js';
import { getEdgeGeometry } from '../lib/utils/geometry.js';

const ids = Object.keys(DIAGRAM_TEMPLATES);
const rectOf = (node) => ({
	x: node.position.x,
	y: node.position.y,
	width: node.width,
	height: node.height
});
const overlaps = (a, b) => {
	const first = rectOf(a);
	const second = rectOf(b);
	return first.x < second.x + second.width && first.x + first.width > second.x
		&& first.y < second.y + second.height && first.y + first.height > second.y;
};

test('c1. all nine stable ids keep valid, connected content', () => {
	assert.deepEqual(ids, ['flowchart', 'erd', 'usecase', 'sequence', 'mindmap', 'orgchart', 'network', 'bpmn', 'wireframe'], 'stable ids unchanged');
	for (const id of ids) {
		const template = DIAGRAM_TEMPLATES[id];
		const byId = new Map(template.nodes.map((node) => [node.id, node]));
		assert.equal(byId.size, template.nodes.length, `${id} has unique node ids`);
		assert.ok(template.nodes.length >= 4, `${id} has a usable node count`);
		assert.ok(template.edges.length >= 3, `${id} has a usable edge count`);
		for (const node of template.nodes) {
			assert.ok(isRegisteredShapeType(node.type), `${id}/${node.id} uses a registered shape`);
			assert.ok(node.label && node.label.trim().length > 0, `${id}/${node.id} has a label`);
			assert.ok(Number.isFinite(node.position?.x) && Number.isFinite(node.position?.y), `${id}/${node.id} has a finite position`);
		}
		for (const edge of template.edges) {
			assert.ok(byId.has(edge.source) && byId.has(edge.target), `${id}/${edge.id} references real nodes`);
			assert.ok(isEdgeType(edge.type), `${id}/${edge.id} uses a registered edge type`);
			assert.ok(edge.markerEnd === 'none' || isEdgeMarker(edge.markerEnd), `${id}/${edge.id} uses a registered marker`);
		}
	}
});

test('c1. flowchart branches, ER entities, org hierarchy and wireframe are real structures', () => {
	const flowchart = DIAGRAM_TEMPLATES.flowchart;
	const decision = flowchart.nodes.find((node) => node.type === 'decision');
	assert.equal(flowchart.nodes.filter((node) => node.type === 'start-end').length, 2);
	assert.equal(flowchart.edges.filter((edge) => edge.source === decision.id).length, 2, 'decision has both branches');
	assert.ok(flowchart.edges.some((edge) => edge.label === 'Ya'));
	assert.ok(flowchart.edges.some((edge) => edge.label === 'Tidak'));

	const erd = DIAGRAM_TEMPLATES.erd;
	assert.ok(erd.nodes.every((node) => node.type === 'entity' && node.data?.attributes?.length >= 3));
	assert.ok(erd.edges.every((edge) => edge.markerStart === 'crowfoot-one' && edge.markerEnd === 'crowfoot-many'));

	const org = DIAGRAM_TEMPLATES.orgchart;
	assert.equal(org.nodes.filter((node) => node.type === 'org-manager-card').length, 4);
	assert.equal(org.nodes.filter((node) => node.type === 'org-person-card').length, 6);
	assert.ok(org.edges.every((edge) => edge.type === 'step'));

	const wireframe = DIAGRAM_TEMPLATES.wireframe;
	const kinds = wireframe.nodes.map((node) => node.type);
	for (const kind of ['wireframe-browser', 'wireframe-navbar', 'wireframe-textarea', 'wireframe-button', 'wireframe-card']) {
		assert.ok(kinds.includes(kind), `wireframe contains ${kind}`);
	}
	assert.equal(wireframe.nodes.filter((node) => node.type === 'wireframe-card').length, 3);
});

test('c1. sequence messages are horizontal and activations do not collide', () => {
	const sequence = DIAGRAM_TEMPLATES.sequence;
	const byId = new Map(sequence.nodes.map((node) => [node.id, node]));
	assert.equal(sequence.nodes.filter((node) => node.type === 'lifeline').length, 4);
	const activations = sequence.nodes.filter((node) => node.type === 'process');
	assert.equal(activations.length, 12);
	assert.ok(activations.every((node) => node.width === 16 && node.height === 28));
	assert.equal(sequence.edges.length, 6);
	for (const edge of sequence.edges) {
		assert.equal(edge.type, 'straight');
		assert.equal(edge.markerEnd, 'arrow');
		assert.ok(edge.label, `${edge.id} is a labelled message`);
		const source = byId.get(edge.source);
		const target = byId.get(edge.target);
		const geometry = getEdgeGeometry(source, target, edge);
		assert.equal(Math.round(geometry.source.y), Math.round(geometry.target.y), `${edge.id} is horizontal`);
	}
	for (let i = 0; i < activations.length; i += 1) {
		for (let j = i + 1; j < activations.length; j += 1) {
			assert.ok(!overlaps(activations[i], activations[j]), `activation ${i} does not overlap ${j}`);
		}
	}
	for (const id of ['flowchart', 'orgchart', 'erd', 'usecase', 'mindmap', 'network', 'bpmn', 'wireframe']) {
		const nodes = DIAGRAM_TEMPLATES[id].nodes;
		for (let i = 0; i < nodes.length; i += 1) {
			for (let j = i + 1; j < nodes.length; j += 1) {
				assert.ok(!overlaps(nodes[i], nodes[j]), `${id}: ${nodes[i].id} does not overlap ${nodes[j].id}`);
			}
		}
	}
});

test('c1. DSL round-trip preserves the new template content', async () => {
	const { serializeToText } = await import('../lib/dsl/serializer.js');
	const { mergeDSL } = await import('../lib/dsl/merger.js');
	for (const id of ids) {
		const template = JSON.parse(JSON.stringify(DIAGRAM_TEMPLATES[id]));
		const text = serializeToText(template, 'flowchart', id);
		const merged = mergeDSL(text, template);
		assert.equal(merged.nodes.length, template.nodes.length, `${id} keeps its nodes`);
		assert.deepEqual(
			[...merged.nodes].map((node) => node.label).sort(),
			[...template.nodes].map((node) => node.label).sort(),
			`${id} keeps its labels`
		);
	}
});
