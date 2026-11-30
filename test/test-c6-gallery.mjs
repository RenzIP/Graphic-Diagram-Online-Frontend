// C6: bukti terukur untuk perapian galeri template dan renderer pratinjau.
// Fokus pada label utuh, marker screen-space, sequence, dan tipografi kartu.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { LANDING_TEMPLATES } from '../lib/web/landingData.js';
import { DIAGRAM_TEMPLATES, getDocumentTemplate } from '../lib/utils/templates.js';
import {
  renderDiagramThumbnail,
  THUMBNAIL_EDGE_STROKE,
  THUMBNAIL_MARKER_WIDTH,
  THUMBNAIL_MIN_FONT_SIZE
} from '../lib/web/diagramThumbnail.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const landingCss = read('../app/landing.css');
const globalCss = read('../app/globals.css');
const pageSource = read('../app/page.js');
const primitives = read('../components/ui/WebPrimitives.js');
const icons = read('../lib/web/templateIcons.js');

function labelsOf(svg, className) {
  return [...svg.matchAll(new RegExp(`class="${className}"[^>]*>([^<]+)<`, 'g'))].map((match) => match[1]);
}

function extractBlock(source, selector) {
  const start = source.indexOf(selector);
  assert.ok(start >= 0, `${selector}: blok ada`);
  const open = source.indexOf('{', start);
  const close = source.indexOf('}', open);
  return source.slice(open + 1, close);
}

test('c6.template ID dan isi dokumen tidak berubah, alias hanya untuk pratinjau', () => {
  assert.deepEqual(Object.keys(DIAGRAM_TEMPLATES), [
    'flowchart', 'erd', 'usecase', 'sequence', 'mindmap',
    'orgchart', 'network', 'bpmn', 'wireframe'
  ]);
  assert.deepEqual(LANDING_TEMPLATES.map((item) => item.key), [
    'flowchart', 'orgchart', 'erd', 'network', 'sequence', 'bpmn', 'wireframe', 'mindmap'
  ]);
  for (const item of LANDING_TEMPLATES) {
    const state = DIAGRAM_TEMPLATES[item.key];
    assert.equal(item.href, `/dashboard?template=${item.key}`, `${item.key}: tautan tetap`);
    assert.equal(state.nodes.length, Number(item.meta.split(' ')[0]), `${item.key}: meta node jujur`);
    for (const node of state.nodes) {
      if (node.thumbLabel !== undefined) {
        assert.ok(node.label.length > node.thumbLabel.length, `${item.key}/${node.id}: alias lebih pendek`);
        assert.notEqual(node.label, node.thumbLabel, `${item.key}/${node.id}: alias bukan label dokumen`);
      }
    }
  }
  assert.deepEqual(LANDING_TEMPLATES.filter((item) => item.wide).map((item) => item.key), ['network']);
});

test('c6.metadata pratinjau tidak ikut tersimpan ke dokumen atau DSL', () => {
  for (const [key, state] of Object.entries(DIAGRAM_TEMPLATES)) {
    const clean = getDocumentTemplate(key);
    assert.ok(!('thumbLayout' in clean), `${key}: tanpa thumbLayout di dokumen`);
    assert.ok(!('thumbColumns' in clean), `${key}: tanpa thumbColumns di dokumen`);
    const expectedNodes = state.nodes.map((node) => {
      const copy = { ...node };
      delete copy.thumbLabel;
      return copy;
    });
    assert.deepEqual(clean.nodes, expectedNodes, `${key}: node dokumen tanpa alias`);
    assert.deepEqual(clean.edges, state.edges, `${key}: sambungan tidak berubah`);
    assert.equal(clean.nodes.length, state.nodes.length, `${key}: jumlah node sama`);
    assert.equal(clean.edges.length, state.edges.length, `${key}: jumlah sambungan sama`);
  }
  assert.equal(getDocumentTemplate('tidak-ada'), null);
});

test('c6.label penting tampil utuh tanpa elipsis', () => {
  const expected = {
    orgchart: ['Direktur', 'Kepala', 'Staf'],
    erd: ['Pelanggan', 'Pesanan', 'Produk', 'Detail'],
    network: ['Internet', 'Firewall', 'LB', 'Server', 'Cache', 'DB'],
    flowchart: ['Mulai', 'Selesai', 'Keputusan'],
    wireframe: ['Navbar', 'Hero', 'Kartu', 'Footer'],
    mindmap: ['Peluncuran', 'Pemasaran', 'Produk', 'Tim', 'Anggaran', 'Risiko', 'Jadwal']
  };
  for (const [key, wanted] of Object.entries(expected)) {
    const svg = renderDiagramThumbnail(DIAGRAM_TEMPLATES[key]);
    const shown = labelsOf(svg, 'dt-node-label');
    for (const label of wanted) assert.ok(shown.includes(label), `${key}: "${label}" terbaca (${shown.join(', ')})`);
    assert.ok(!svg.includes('…'), `${key}: tanpa elipsis`);
  }
  const sequenceSvg = renderDiagramThumbnail(DIAGRAM_TEMPLATES.sequence);
  assert.deepEqual(labelsOf(sequenceSvg, 'dt-lifeline-label'), ['Pengguna', 'Web', 'API', 'DB']);
  assert.equal(labelsOf(sequenceSvg, 'dt-node-label').length, 0, 'aktivasi padat tidak berlabel');
});

test('c6.sequence memuat lifeline, kotak aktivasi, dan enam pesan horizontal berurutan', () => {
  const svg = renderDiagramThumbnail(DIAGRAM_TEMPLATES.sequence);
  assert.equal((svg.match(/data-lifeline="true"/g) ?? []).length, 4);
  assert.equal((svg.match(/data-activation="true"/g) ?? []).length, 12);
  assert.equal((svg.match(/class="dt-lifeline-line"/g) ?? []).length, 4);
  const messages = [...svg.matchAll(/class="dt-edge" d="M ([\d.]+) ([\d.]+) L ([\d.]+) ([\d.]+)"/g)].map((match) => ({
    x1: Number(match[1]), y1: Number(match[2]), x2: Number(match[3]), y2: Number(match[4])
  }));
  assert.equal(messages.length, 6, 'enam pesan');
  for (const message of messages) {
    assert.ok(Math.abs(message.y1 - message.y2) < 0.1, 'pesan horizontal');
    assert.ok(Math.abs(message.x2 - message.x1) > 2, 'pesan punya panjang');
  }
  for (let index = 1; index < messages.length; index += 1) {
    assert.ok(messages[index].y1 > messages[index - 1].y1, 'urutan pesan menurun');
  }
  assert.equal((svg.match(/marker-end="url\(#dt-[^)]+\)"/g) ?? []).length, 6, 'kepala panah di enam pesan');
});

test('c6.setiap sambungan punya path dan marker terbatas', () => {
  for (const [key, state] of Object.entries(DIAGRAM_TEMPLATES)) {
    const svg = renderDiagramThumbnail(state);
    const paths = svg.match(/class="dt-edge" d="/g) ?? [];
    assert.equal(paths.length, state.edges.length, `${key}: path untuk tiap sambungan`);
    assert.ok(!/class="dt-edge" d="M ([\d.]+) ([\d.]+) L \1 \2"/.test(svg), `${key}: tidak ada path nol`);
    for (const match of svg.matchAll(/markerUnits="strokeWidth" markerWidth="([\d.]+)" markerHeight="([\d.]+)"/g)) {
      assert.equal(Number(match[1]), THUMBNAIL_MARKER_WIDTH, `${key}: lebar marker tunggal`);
      assert.ok(Number(match[1]) >= 5 && Number(match[1]) <= 6, `${key}: marker ~6px layar`);
      assert.ok(Number(match[2]) >= 3 && Number(match[2]) <= 4.5, `${key}: tinggi marker proporsional`);
    }
    assert.ok(svg.includes(`stroke-width="${THUMBNAIL_EDGE_STROKE}" vector-effect="non-scaling-stroke"`), `${key}: garis 1,25px layar`);
    if ((svg.match(/<marker /g) ?? []).length > 0) {
      assert.ok(svg.includes('refX="10"'), `${key}: kepala panah di ujung garis`);
    }
  }
  assert.equal(THUMBNAIL_MIN_FONT_SIZE, 8);
});

test('c6.tipografi kartu dan jangkar nav memenuhi ukuran yang ditetapkan', () => {
  const title = extractBlock(globalCss, '.web-card-title');
  const description = extractBlock(globalCss, '.web-card-description');
  const meta = extractBlock(globalCss, '.web-template-meta');
  const preview = extractBlock(globalCss, '.web-template-preview');
  const cardDescription = extractBlock(globalCss, '.web-template-description');
  const section = extractBlock(landingCss, '.landing-section');
  assert.match(title, /font-size:\s*15px/, 'judul 15px');
  assert.match(description, /font-size:\s*13px/, 'deskripsi 13px');
  assert.match(meta, /font-size:\s*12px/, 'meta 12px');
  assert.match(meta, /font-variant-numeric:\s*tabular-nums/, 'meta tabular-nums');
  assert.match(meta, /color:\s*var\(--text-muted\)/, 'meta memakai teks netral, bukan aksen kecil');
  assert.match(preview, /flex:\s*1 1 auto/, 'bingkai pratinjau tumbuh');
  assert.match(preview, /min-height:\s*120px/, 'bingkai pratinjau punya batas bawah');
  assert.doesNotMatch(cardDescription, /text-overflow|white-space:\s*nowrap/, 'deskripsi tidak dipotong');
  assert.match(section, /scroll-margin-top:\s*80px/, 'nav 64px + 16px');
  assert.match(primitives, /wide \? ' is-wide' : ''/, 'kartu menerima penanda lebar');
  assert.match(landingCss, /\.is-wide \{ grid-column: span 2; grid-row: span 1; \}/, 'kartu lebar menutup sel');
});

test('c6.ikon judul unik per template', () => {
  const block = icons.slice(icons.indexOf('TEMPLATE_TITLE_ICONS'), icons.indexOf('export default'));
  const keys = ['flowchart', 'erd', 'network', 'sequence', 'mindmap', 'orgchart', 'bpmn', 'wireframe'];
  const values = keys.map((key) => {
    const match = block.match(new RegExp(`${key}:\\s*(\\w+)`));
    assert.ok(match, `${key}: punya ikon`);
    return match[1];
  });
  assert.equal(new Set(values).size, values.length, `${values.join(', ')} semuanya berbeda`);
  assert.match(pageSource, /TEMPLATE_TITLE_ICONS\[item\.key\]/, 'landing memakai pemetaan per template');
  assert.match(pageSource, /wide=\{item\.wide\}/, 'landing meneruskan penanda lebar');
});
