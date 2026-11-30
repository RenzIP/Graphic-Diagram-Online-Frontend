import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { EDGE_MARKER_SHAPES } from '../lib/utils/constants.js';
import { getShapePath } from '../lib/utils/shapes.js';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';
import {
  getThumbnailLayout,
  renderDiagramThumbnail,
  THUMBNAIL_MIN_FONT_SIZE,
  THUMBNAIL_PALETTES
} from '../lib/web/diagramThumbnail.js';

const cssPath = fileURLToPath(new URL('../app/globals.css', import.meta.url));
const css = readFileSync(cssPath, 'utf8');

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function luminance(hex) {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((index) => {
    const channel = Number.parseInt(value.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first, second) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function safeSvg(svg, label) {
  assert.ok(svg.startsWith('<svg class="diagram-thumbnail"'), `${label}: svg root`);
  assert.ok(!svg.includes('undefined'), `${label}: no undefined`);
  assert.ok(!svg.includes('NaN'), `${label}: no NaN`);
  assert.ok(!/gradient|glow|filter=/.test(svg), `${label}: no gradient/glow/filter`);
  assert.ok(svg.includes('class="dt-grid-dot"'), `${label}: subtle dot grid`);
}

const cssKey = {
  canvas: 'canvas',
  node: 'node',
  accent: 'accent',
  accentInk: 'accent-ink',
  stroke: 'stroke',
  edge: 'edge',
  label: 'label',
  grid: 'grid'
};

test('c2.thumbnail palettes are separate, explicit, and measurable', () => {
  for (const [name, palette] of Object.entries(THUMBNAIL_PALETTES)) {
    assert.ok(contrast(palette.node, palette.canvas) >= 3, `${name}: node/canvas >= 3:1`);
    assert.ok(contrast(palette.accent, palette.canvas) >= 3, `${name}: accent/canvas >= 3:1`);
    assert.ok(contrast(palette.label, palette.node) >= 4.5, `${name}: label/node >= 4.5:1`);
    assert.ok(contrast(palette.accentInk, palette.accent) >= 4.5, `${name}: accent ink/accent >= 4.5:1`);
    assert.ok(contrast(palette.edge, palette.canvas) >= 3, `${name}: edge/canvas >= 3:1`);
    assert.ok(contrast(palette.stroke, palette.node) >= 3, `${name}: stroke/node >= 3:1`);

    const darkStart = css.indexOf(':root {');
    const lightStart = css.indexOf(":root[data-theme='light']");
    const block = name === 'dark'
      ? css.slice(darkStart, lightStart)
      : css.slice(lightStart, css.indexOf('}', lightStart));
    for (const [key, value] of Object.entries(palette)) {
      assert.ok(block.includes(`--dt-${cssKey[key]}: ${value};`), `${name}: CSS owns --dt-${cssKey[key]}`);
    }
  }
  assert.notEqual(THUMBNAIL_PALETTES.dark.node, THUMBNAIL_PALETTES.light.node);
  assert.notEqual(THUMBNAIL_PALETTES.dark.canvas, THUMBNAIL_PALETTES.light.canvas);
});

test('c2.thumbnail self-contained themes render their measured palettes', () => {
  for (const [name, palette] of Object.entries(THUMBNAIL_PALETTES)) {
    const svg = renderDiagramThumbnail(DIAGRAM_TEMPLATES.flowchart, { theme: name });
    safeSvg(svg, name);
    assert.ok(svg.includes(`data-thumbnail-theme="${name}"`), `${name}: theme marker`);
    for (const value of Object.values(palette)) {
      assert.ok(svg.includes(value), `${name}: inline ${value}`);
    }
  }
});

test('c2.thumbnail scale keeps every node inside the 12% padding', () => {
  for (const [id, state] of Object.entries(DIAGRAM_TEMPLATES)) {
    const layout = getThumbnailLayout(state);
    assert.ok(layout.scale > 0 && layout.scale <= 4, `${id}: bounded scale`);
    assert.ok(layout.bounds.minX >= layout.padX - 0.01, `${id}: left padding`);
    assert.ok(layout.bounds.maxX <= layout.width - layout.padX + 0.01, `${id}: right padding`);
    assert.ok(layout.bounds.minY >= layout.padY - 0.01, `${id}: top padding`);
    assert.ok(layout.bounds.maxY <= layout.height - layout.padY + 0.01, `${id}: bottom padding`);
    for (const node of layout.nodes) {
      assert.ok(node.displayX >= layout.padX - 0.01, `${id}/${node.id}: node left`);
      assert.ok(node.displayY >= layout.padY - 0.01, `${id}/${node.id}: node top`);
      assert.ok(node.displayX + node.displayW <= layout.width - layout.padX + 0.01, `${id}/${node.id}: node right`);
      assert.ok(node.displayY + node.displayH <= layout.height - layout.padY + 0.01, `${id}/${node.id}: node bottom`);
    }
    const svg = renderDiagramThumbnail(state);
    safeSvg(svg, id);
    assert.match(svg, /stroke-width="1\.25"/, `${id}: edge stroke width`);
    assert.ok((svg.match(/class="dt-edge"/g) ?? []).length === state.edges.length, `${id}: edge count`);
    assert.ok((svg.match(/class="dt-node"/g) ?? []).length === state.nodes.length, `${id}: node count`);
  }
});

test('c2.thumbnail uses editor shape and marker geometry', () => {
  for (const [id, state] of Object.entries(DIAGRAM_TEMPLATES)) {
    const svg = renderDiagramThumbnail(state);
    const layout = getThumbnailLayout(state);
    for (const node of layout.nodes) {
      const radius = Number.isFinite(Number(node.node.style?.cornerRadius))
        ? Number(node.node.style.cornerRadius)
        : 0;
      const path = getShapePath(node.type, node.displayW, node.displayH, radius) || '';
      assert.ok(svg.includes(`d="${escapeXml(path)}"`), `${id}/${node.type}: same shape path as editor`);
    }
  }
  const erd = renderDiagramThumbnail(DIAGRAM_TEMPLATES.erd);
  for (const marker of ['crowfoot-one', 'crowfoot-many']) {
    assert.ok(erd.includes(`d="${escapeXml(EDGE_MARKER_SHAPES[marker])}"`), `${marker}: same marker path as editor`);
  }
  const unknown = renderDiagramThumbnail({
    nodes: [{ id: '1', type: 'bentuk-tidak-ada', position: { x: 0, y: 0 }, label: 'A' }],
    edges: [{ source: '1', target: '2' }]
  });
  assert.ok(unknown.includes('M 0 0 L'), 'unknown shapes get a safe rectangle fallback');
  assert.equal((unknown.match(/class="dt-edge"/g) ?? []).length, 0, 'dangling edges are skipped');
});

test('c2.thumbnail hides secondary labels below the readability floor', () => {
  const sequence = renderDiagramThumbnail(DIAGRAM_TEMPLATES.sequence);
  assert.equal((sequence.match(/class="dt-node-label"/g) ?? []).length, 0, 'dense activation labels are hidden');

  const erd = renderDiagramThumbnail(DIAGRAM_TEMPLATES.erd);
  const erdLabels = (erd.match(/class="dt-node-label"/g) ?? []).length;
  assert.ok(erdLabels > 0, 'primary entity labels are kept');
  assert.equal((erd.match(/class="dt-node-label-knockout"/g) ?? []).length, erdLabels, 'each node label has a knock-out');

  const flowchart = renderDiagramThumbnail(DIAGRAM_TEMPLATES.flowchart);
  assert.equal((flowchart.match(/class="dt-edge-label"/g) ?? []).length, 0, 'small edge labels are hidden');

  const sourceNode = { id: '1', type: 'process', label: 'Laporan penjualan bulanan yang sangat panjang', position: { x: 0, y: 0 }, width: 40, height: 20 };
  const shortNode = { id: '2', type: 'process', label: 'Arsip', position: { x: 70, y: 0 }, width: 40, height: 20 };
  const readable = renderDiagramThumbnail({
    nodes: [{ ...sourceNode, thumbLabel: 'Laporan' }, shortNode],
    edges: [{ source: '1', target: '2', label: 'Ya' }]
  });
  const nodeLabels = (readable.match(/class="dt-node-label"/g) ?? []).length;
  assert.equal(nodeLabels, 2, 'full alias and fitting label survive');
  assert.ok(!readable.includes('…'), 'no truncated label is rendered');
  assert.ok(readable.includes('>Laporan</text>'), 'alias is written in full');
  assert.match(readable, /class="dt-node-label"[^>]*font-size="(8|9|10)(\.\d+)?"/, 'node label font >= 8px');
  assert.equal((readable.match(/class="dt-node-label-knockout"/g) ?? []).length, nodeLabels);
  assert.ok((readable.match(/class="dt-edge-label"/g) ?? []).length === 1, 'readable edge label is shown');
  assert.ok((readable.match(/class="dt-edge-label-knockout"/g) ?? []).length === 1, 'edge label has a knock-out');

  const hidden = renderDiagramThumbnail({ nodes: [sourceNode, shortNode], edges: [] });
  assert.equal((hidden.match(/class="dt-node-label"/g) ?? []).length, 1, 'unaliased text that cannot fit is hidden');
  assert.ok(!hidden.includes('…'), 'hidden label leaves no ellipsis behind');
  assert.ok(THUMBNAIL_MIN_FONT_SIZE === 8, 'readability floor is explicit');
});
