// Pratinjau diagram murni untuk kartu landing, dashboard, dialog, dan dokumen
// pengguna. Memakai path bentuk dan marker yang sama dengan editor, tanpa
// gambar, tanpa dependency baru, dan tanpa menulis apa pun ke dokumen.

import { getDefaultNodeSize } from '../utils/nodes.js';
import { getShapePath } from '../utils/shapes.js';
import {
  EDGE_MARKER_SHAPES,
  getEdgeMarkerDefinition,
  normalizeEdgeMarker
} from '../utils/constants.js';

export const THUMBNAIL_WIDTH = 240;
export const THUMBNAIL_HEIGHT = 120;
export const THUMBNAIL_MIN_FONT_SIZE = 8;
export const THUMBNAIL_PADDING_RATIO = 0.12;
// Panjang kepala panah ~6,5 px layar: 5,2 satuan marker dikali stroke 1,25 px.
export const THUMBNAIL_MARKER_WIDTH = 5.2;
export const THUMBNAIL_EDGE_STROKE = 1.25;

// Nilai ini dipakai dua arah: SVG memakai var(--dt-*), sedangkan test unit
// mengukur kontras dari palet yang sama. CSS di globals.css memetakan nama
// variabel ini ke nilai gelap/terang sesuai data-theme dokumen.
export const THUMBNAIL_PALETTES = Object.freeze({
  dark: Object.freeze({
    canvas: '#0a0a0b',
    node: '#606068',
    accent: '#c9a96e',
    accentInk: '#14110a',
    stroke: '#d0d0ca',
    edge: '#8c8c86',
    label: '#ecebe7',
    grid: 'rgba(255, 255, 255, 0.055)'
  }),
  light: Object.freeze({
    canvas: '#8c8880',
    node: '#f7f6f2',
    accent: '#1f3a52',
    accentInk: '#ffffff',
    stroke: '#35322d',
    edge: '#25231f',
    label: '#1a1917',
    grid: 'rgba(0, 0, 0, 0.055)'
  })
});

function num(value, fallback = 0) {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function edgeId(end) {
  if (typeof end === 'string') return end;
  if (end && typeof end === 'object') return end.id ?? end.nodeId ?? '';
  return '';
}

function hashKey(value) {
  let hash = 2166136261;
  const text = String(value ?? '');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function estimateWidth(text, fontSize) {
  return String(text).length * fontSize * 0.56;
}

// Aturan baru: tidak ada elipsis. Pilih alias pendek yang utuh bila label
// asli tidak muat; bila alias juga tidak muat, label disembunyikan.
function wholeLabel(source, maxWidth, fontSize) {
  if (!source || maxWidth <= 0 || fontSize < THUMBNAIL_MIN_FONT_SIZE) return '';
  const candidates = [source.label, source.alias]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
  for (const candidate of candidates) {
    if (estimateWidth(candidate, fontSize) <= maxWidth) return candidate;
  }
  return '';
}

function contentKey(content, width, height) {
  try {
    return hashKey(JSON.stringify({ content, width, height }));
  } catch {
    return hashKey(`${width}:${height}`);
  }
}

function themeAttrs(theme) {
  const palette = THUMBNAIL_PALETTES[theme];
  if (!palette) return { attribute: '', style: '' };
  return {
    attribute: ` data-thumbnail-theme="${theme}"`,
    style: ` style="--dt-canvas:${palette.canvas};--dt-node:${palette.node};--dt-accent:${palette.accent};--dt-accent-ink:${palette.accentInk};--dt-stroke:${palette.stroke};--dt-edge:${palette.edge};--dt-label:${palette.label};--dt-grid:${palette.grid}"`
  };
}

function rawNodes(content) {
  const list = Array.isArray(content?.nodes)
    ? content.nodes.filter((node) => node && typeof node === 'object')
    : [];
  return list.map((node) => {
    const type = typeof node.type === 'string' ? node.type : 'process';
    const size = getDefaultNodeSize(type);
    return {
      id: String(node.id ?? ''),
      node,
      type,
      x: num(node.position?.x ?? node.x),
      y: num(node.position?.y ?? node.y),
      w: Math.max(24, num(node.width, size.width || 120)),
      h: Math.max(16, num(node.height, size.height || 60))
    };
  });
}

function mappedNode(item, display) {
  return {
    ...item,
    ...display,
    mapPoint: (x, y) => ({
      x: display.displayX + ((x - item.x) / item.w) * display.displayW,
      y: display.displayY + ((y - item.y) / item.h) * display.displayH
    })
  };
}

function finishLayout(width, height, padX, padY, nodes, scale) {
  const bounds = nodes.length === 0 ? null : {
    minX: Math.min(...nodes.map((item) => item.displayX)),
    minY: Math.min(...nodes.map((item) => item.displayY)),
    maxX: Math.max(...nodes.map((item) => item.displayX + item.displayW)),
    maxY: Math.max(...nodes.map((item) => item.displayY + item.displayH))
  };
  return {
    width,
    height,
    padX,
    padY,
    scale,
    offsetX: 0,
    offsetY: 0,
    nodes,
    bounds
  };
}

function gridLayout(width, height, padX, padY, items, columns) {
  const count = Math.max(1, num(columns, 3));
  const rows = Math.ceil(items.length / count);
  const gapX = 2;
  const gapY = 2;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const cellW = (innerW - (count - 1) * gapX) / count;
  const cellH = (innerH - (rows - 1) * gapY) / rows;
  const nodes = items.map((item, index) => {
    const column = index % count;
    const row = Math.floor(index / count);
    return mappedNode(item, {
      displayX: padX + column * (cellW + gapX),
      displayY: padY + row * (cellH + gapY),
      displayW: cellW,
      displayH: cellH
    });
  });
  return finishLayout(width, height, padX, padY, nodes, 1);
}

function sequenceLayout(width, height, padX, padY, items) {
  const lifelines = items.filter((item) => item.type === 'lifeline');
  const activations = items.filter((item) => item.type !== 'lifeline');
  const headerW = 44;
  const headerH = 16;
  const gapX = lifelines.length > 1
    ? (width - padX * 2 - lifelines.length * headerW) / (lifelines.length - 1)
    : 0;
  const centers = lifelines.map((item, index) => ({
    item,
    x: padX + index * (headerW + gapX),
    center: padX + index * (headerW + gapX) + headerW / 2
  }));

  const rowGroups = [];
  for (const item of activations) {
    const existing = rowGroups.find((group) => Math.abs(group.y - item.y) <= 8);
    if (existing) existing.items.push(item);
    else rowGroups.push({ y: item.y, items: [item] });
  }
  rowGroups.sort((first, second) => first.y - second.y);
  const gapY = 2;
  const available = height - padY * 2 - headerH - 4;
  const rowH = Math.min(11, (available - (rowGroups.length - 1) * gapY) / Math.max(1, rowGroups.length));
  const actW = 9;

  const displayById = new Map();
  for (const life of centers) {
    displayById.set(life.item.id, {
      displayX: life.x,
      displayY: padY,
      displayW: headerW,
      displayH: headerH
    });
  }
  rowGroups.forEach((group, row) => {
    for (const item of group.items) {
      const nearest = centers.reduce((best, current) => (
        Math.abs(current.center - (item.x + item.w / 2)) < Math.abs(best.center - (item.x + item.w / 2)) ? current : best
      ), centers[0]);
      displayById.set(item.id, {
        displayX: nearest.center - actW / 2,
        displayY: padY + headerH + 4 + row * (rowH + gapY),
        displayW: actW,
        displayH: rowH
      });
    }
  });

  const nodes = items.map((item) => mappedNode(item, displayById.get(item.id) ?? {
    displayX: padX,
    displayY: padY,
    displayW: 8,
    displayH: 8
  }));
  return finishLayout(width, height, padX, padY, nodes, 1);
}

function mindmapLayout(width, height, padX, padY, items) {
  const root = items.find((item) => item.type === 'mindmap-root') ?? items[0];
  const branches = items.filter((item) => item.type === 'mindmap-branch');
  const leaves = items.filter((item) => item.type === 'mindmap-leaf');
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const branchW = Math.min(50, innerW * 0.28);
  const branchH = 14;
  const rootW = Math.min(64, innerW * 0.36);
  const rootH = 18;
  const displayById = new Map();
  if (root) {
    displayById.set(root.id, {
      displayX: (width - rootW) / 2,
      displayY: (height - rootH) / 2,
      displayW: rootW,
      displayH: rootH
    });
  }
  const half = Math.ceil(branches.length / 2);
  branches.forEach((item, index) => {
    const left = index < half;
    const row = left ? index : index - half;
    const rows = left ? half : Math.max(1, branches.length - half);
    const step = (innerH - branchH) / Math.max(1, rows);
    displayById.set(item.id, {
      displayX: left ? padX : width - padX - branchW,
      displayY: padY + row * step,
      displayW: branchW,
      displayH: branchH
    });
  });
  leaves.forEach((item, index) => {
    const perSide = Math.max(1, Math.ceil(leaves.length / 2));
    const left = index < perSide;
    const row = left ? index : index - perSide;
    const rows = left ? perSide : Math.max(1, leaves.length - perSide);
    const step = (innerH - 10) / Math.max(1, rows);
    displayById.set(item.id, {
      displayX: left ? padX + 2 : width - padX - 24,
      displayY: padY + row * step,
      displayW: 24,
      displayH: 10
    });
  });
  const nodes = items.map((item) => mappedNode(item, displayById.get(item.id) ?? {
    displayX: padX,
    displayY: padY,
    displayW: 8,
    displayH: 8
  }));
  return finishLayout(width, height, padX, padY, nodes, 1);
}

/**
 * Layout murni untuk test dan renderer. Semua node dipetakan ke viewBox tetap
 * dengan padding 12% pada tiap sumbu. Template padat memakai tata ulang
 * pratinjau agar label penting tetap muat tanpa mengubah data dokumen.
 */
export function getThumbnailLayout(content, options = {}) {
  const width = num(options.width, THUMBNAIL_WIDTH);
  const height = num(options.height, THUMBNAIL_HEIGHT);
  const padX = Math.min(width * THUMBNAIL_PADDING_RATIO, width * 0.3);
  const padY = Math.min(height * THUMBNAIL_PADDING_RATIO, height * 0.3);
  const items = rawNodes(content);

  if (items.length === 0) {
    return { width, height, padX, padY, scale: 1, offsetX: 0, offsetY: 0, nodes: [], bounds: null };
  }

  const mode = content?.thumbLayout;
  if (mode === 'grid') return gridLayout(width, height, padX, padY, items, content.thumbColumns);
  if (mode === 'sequence') return sequenceLayout(width, height, padX, padY, items);
  if (mode === 'mindmap') return mindmapLayout(width, height, padX, padY, items);

  const minX = Math.min(...items.map((item) => item.x));
  const minY = Math.min(...items.map((item) => item.y));
  const maxX = Math.max(...items.map((item) => item.x + item.w));
  const maxY = Math.max(...items.map((item) => item.y + item.h));
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min(
    Math.max(0.01, (width - padX * 2) / spanX),
    Math.max(0.01, (height - padY * 2) / spanY),
    4
  );
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;
  const nodes = items.map((item) => mappedNode(item, {
    displayX: offsetX + (item.x - minX) * scale,
    displayY: offsetY + (item.y - minY) * scale,
    displayW: item.w * scale,
    displayH: item.h * scale
  }));
  return finishLayout(width, height, padX, padY, nodes, scale);
}

function anchorFor(item, other, handle) {
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  const direction = typeof handle === 'string' ? handle.toLowerCase() : '';
  if (direction === 'top') return { x: cx, y: item.y };
  if (direction === 'bottom') return { x: cx, y: item.y + item.h };
  if (direction === 'left') return { x: item.x, y: cy };
  if (direction === 'right') return { x: item.x + item.w, y: cy };

  const dx = other.x + other.w / 2 - cx;
  const dy = other.y + other.h / 2 - cy;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return { x: cx, y: cy };
  const hitX = Math.abs(dx) < 0.001 ? Infinity : (item.w / 2) / Math.abs(dx);
  const hitY = Math.abs(dy) < 0.001 ? Infinity : (item.h / 2) / Math.abs(dy);
  const ratio = Math.min(hitX, hitY);
  return { x: cx + dx * ratio, y: cy + dy * ratio };
}

function markerDefinition(value, fallback) {
  const raw = value ?? fallback;
  if (raw === 'none') return null;
  const normalized = normalizeEdgeMarker(raw);
  const shape = EDGE_MARKER_SHAPES[normalized];
  if (!shape) return null;
  const definition = getEdgeMarkerDefinition(raw) || getEdgeMarkerDefinition(normalized);
  return {
    id: normalized,
    shape,
    filled: Boolean(definition?.filled)
  };
}

function emptySvg(options, theme) {
  const { width, height } = options;
  const attrs = themeAttrs(theme);
  const dots = gridDots(width, height);
  return `<svg class="diagram-thumbnail" viewBox="0 0 ${width} ${height}" role="img" aria-label="Diagram kosong"${attrs.attribute}${attrs.style}>` +
    `<rect class="dt-canvas" x="0" y="0" width="${width}" height="${height}" fill="var(--dt-canvas, #0a0a0b)"/>${dots}` +
    `<rect class="dt-fallback" x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="10" fill="var(--dt-node, #606068)" stroke="var(--dt-stroke, #d0d0ca)" stroke-width="1"/>` +
    `<path d="M${width / 2 - 8} ${height / 2}h16m-8-8v16" stroke="var(--dt-edge, #8c8c86)" stroke-width="1.25" fill="none"/></svg>`;
}

function gridDots(width, height) {
  const parts = [];
  for (let y = 8; y < height; y += 16) {
    for (let x = 8; x < width; x += 16) {
      parts.push(`<circle class="dt-grid-dot" cx="${x}" cy="${y}" r="0.45" fill="var(--dt-grid, rgba(255, 255, 255, 0.055))"/>`);
    }
  }
  return parts.join('');
}

function markerDefs(markers, key) {
  if (markers.size === 0) return '';
  const parts = ['<defs>'];
  for (const marker of markers.values()) {
    const id = `dt-${key}-${marker.id}`;
    parts.push(
      `<marker id="${id}" viewBox="0 0 10 7" refX="10" refY="3.5" markerUnits="strokeWidth" markerWidth="${THUMBNAIL_MARKER_WIDTH}" markerHeight="${(THUMBNAIL_MARKER_WIDTH * 0.7).toFixed(2)}" orient="auto-start-reverse">` +
      `<path d="${escapeXml(marker.shape)}" fill="${marker.filled ? 'var(--dt-edge, #8c8c86)' : 'none'}" stroke="var(--dt-edge, #8c8c86)" stroke-width="1.1"/></marker>`
    );
  }
  parts.push('</defs>');
  return parts.join('');
}

function labelPieces(className, text, fontSize, x, y, boxX, boxY, boxW, boxH, fill, knockoutFill) {
  return [
    `<rect class="${className}-knockout" x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxW.toFixed(2)}" height="${boxH.toFixed(2)}" rx="2" fill="${knockoutFill}"/>`,
    `<text class="${className}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="middle" font-size="${fontSize.toFixed(2)}" font-family="var(--font-sans, sans-serif)" fill="${fill}">${escapeXml(text)}</text>`
  ];
}

/**
 * Result: SVG string with fixed viewBox. Callers inject it inline so CSS
 * variables from the active theme resolve; `role="img"` keeps it accessible.
 * `options.theme` is used by unit tests and export-like callers that need a
 * self-contained palette instead of the active document theme.
 */
export function renderDiagramThumbnail(content, options = {}) {
  const width = num(options.width, THUMBNAIL_WIDTH);
  const height = num(options.height, THUMBNAIL_HEIGHT);
  const theme = options.theme === 'dark' || options.theme === 'light' ? options.theme : null;
  if (!Array.isArray(content?.nodes) || content.nodes.length === 0) {
    return emptySvg({ width, height }, theme);
  }

  const layout = getThumbnailLayout(content, options);
  const key = contentKey(content, width, height);
  const attrs = themeAttrs(theme);
  const byId = new Map(layout.nodes.filter((item) => item.id).map((item) => [item.id, item]));
  const parts = [
    `<svg class="diagram-thumbnail" viewBox="0 0 ${width} ${height}" role="img" aria-label="Pratinjau diagram: ${layout.nodes.length} node"${attrs.attribute}${attrs.style}>`,
    `<rect class="dt-canvas" x="0" y="0" width="${width}" height="${height}" fill="var(--dt-canvas, #0a0a0b)"/>`,
    gridDots(width, height)
  ];

  const sequence = content?.thumbLayout === 'sequence';
  if (sequence) {
    for (const item of layout.nodes.filter((node) => node.type === 'lifeline')) {
      const centerX = item.displayX + item.displayW / 2;
      parts.push(
        `<path class="dt-lifeline-line" d="M ${centerX.toFixed(2)} ${(item.displayY + item.displayH).toFixed(2)} V ${(height - layout.padY).toFixed(2)}" fill="none" stroke="var(--dt-edge, #8c8c86)" stroke-width="1.25" vector-effect="non-scaling-stroke" stroke-dasharray="3 3"/>`
      );
    }
  }

  const compact = Boolean(content?.thumbLayout);
  const effectiveFontSize = compact
    ? THUMBNAIL_MIN_FONT_SIZE
    : Math.min(10, Math.max(THUMBNAIL_MIN_FONT_SIZE, 10 * layout.scale));
  const rawEdges = Array.isArray(content.edges)
    ? content.edges.filter((edge) => edge && typeof edge === 'object')
    : [];
  const drawnEdges = [];
  const markers = new Map();
  for (const edge of rawEdges) {
    const from = byId.get(String(edgeId(edge.source)));
    const to = byId.get(String(edgeId(edge.target)));
    if (!from || !to || from === to) continue;
    const start = anchorFor(from, to, edge.sourceHandle);
    const end = anchorFor(to, from, edge.targetHandle);
    const markerStart = markerDefinition(edge.markerStart, 'none');
    const markerEnd = markerDefinition(edge.markerEnd, 'arrow');
    if (markerStart) markers.set(markerStart.id, markerStart);
    if (markerEnd) markers.set(markerEnd.id, markerEnd);
    const a = from.mapPoint(start.x, start.y);
    const b = to.mapPoint(end.x, end.y);
    drawnEdges.push({
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      edge,
      markerStart,
      markerEnd
    });
  }
  parts.push(markerDefs(markers, key));

  for (const item of drawnEdges) {
    const startAttrs = item.markerStart ? ` marker-start="url(#dt-${key}-${item.markerStart.id})"` : '';
    const endAttrs = item.markerEnd ? ` marker-end="url(#dt-${key}-${item.markerEnd.id})"` : '';
    parts.push(
      `<path class="dt-edge" d="M ${item.x1.toFixed(2)} ${item.y1.toFixed(2)} L ${item.x2.toFixed(2)} ${item.y2.toFixed(2)}" fill="none" stroke="var(--dt-edge, #8c8c86)" stroke-width="${THUMBNAIL_EDGE_STROKE}" vector-effect="non-scaling-stroke" stroke-linecap="round"${startAttrs}${endAttrs}/>`
    );

    // Label sambungan hanya tampil bila teks utuh atau aliasnya muat pada
    // ukuran efektif minimal 8px. Tidak ada ellipsis.
    const fontSize = Math.min(10, 9 * layout.scale);
    const lineLength = Math.hypot(item.x2 - item.x1, item.y2 - item.y1);
    const text = compact ? '' : wholeLabel({ label: item.edge.label, alias: item.edge.thumbLabel }, lineLength - 10, fontSize);
    if (text) {
      const midX = (item.x1 + item.x2) / 2;
      const midY = (item.y1 + item.y2) / 2;
      const boxW = estimateWidth(text, fontSize) + 6;
      const boxH = fontSize * 1.16;
      parts.push(...labelPieces(
        'dt-edge-label', text, fontSize, midX, midY + fontSize * 0.34,
        midX - boxW / 2, midY - boxH / 2, boxW, boxH,
        'var(--dt-edge, #8c8c86)', 'var(--dt-canvas, #0a0a0b)'
      ));
    }
  }

  for (const item of layout.nodes) {
    const x = item.displayX;
    const y = item.displayY;
    const w = item.displayW;
    const h = item.displayH;
    const isAccent = item === layout.nodes[0];
    const nodeFill = isAccent ? 'var(--dt-accent, #c9a96e)' : 'var(--dt-node, #606068)';
    const labelFill = isAccent ? 'var(--dt-accent-ink, #14110a)' : 'var(--dt-label, #ecebe7)';
    const radius = num(item.node.style?.cornerRadius, 0);
    let path;
    try {
      path = getShapePath(item.type, w, h, radius) || '';
    } catch {
      path = '';
    }
    if (!path.startsWith('M')) path = `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`;
    const activation = sequence && item.type !== 'lifeline' ? ' data-activation="true"' : '';
    const lifeline = sequence && item.type === 'lifeline' ? ' data-lifeline="true"' : '';
    parts.push(
      `<g class="dt-node"${activation}${lifeline} transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">` +
      `<path d="${escapeXml(path)}" fill="${nodeFill}" stroke="var(--dt-stroke, #d0d0ca)" stroke-width="0.9" fill-rule="evenodd"/>`
    );

    const fontSize = effectiveFontSize;
    if (w >= fontSize * 2 && h >= fontSize + 1) {
      const alias = item.node.thumbLabel;
      if (item.type === 'lifeline') {
        const text = wholeLabel({ label: item.node.label ?? item.node.text, alias }, w - 6, fontSize);
        if (text) {
          const boxW = Math.min(w - 1, estimateWidth(text, fontSize) + 6);
          const boxH = Math.min(h - 1, fontSize * 1.16);
          const textY = h / 2 + fontSize * 0.34;
          parts.push(...labelPieces(
            'dt-lifeline-label', text, fontSize, w / 2, textY,
            (w - boxW) / 2, h / 2 - boxH / 2, boxW, boxH,
            labelFill, nodeFill
          ));
        }
      } else {
        const text = wholeLabel({ label: item.node.label ?? item.node.text, alias }, w - 8, fontSize);
        if (text) {
          const boxW = Math.min(w - 1, estimateWidth(text, fontSize) + 6);
          const boxH = Math.min(h - 1, fontSize * 1.16);
          const textY = h / 2 + fontSize * 0.34;
          parts.push(...labelPieces(
            'dt-node-label', text, fontSize, w / 2, textY,
            (w - boxW) / 2, h / 2 - boxH / 2, boxW, boxH,
            labelFill, nodeFill
          ));
        }
      }
    }
    parts.push('</g>');
  }

  parts.push('</svg>');
  return parts.join('');
}

export default renderDiagramThumbnail;
