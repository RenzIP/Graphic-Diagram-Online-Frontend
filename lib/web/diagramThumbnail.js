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

function fitLabel(value, maxWidth, fontSize) {
  const text = String(value ?? '').trim();
  if (!text || maxWidth <= 0) return '';
  if (estimateWidth(text, fontSize) <= maxWidth) return text;
  const usable = Math.floor(maxWidth / (fontSize * 0.56));
  if (usable < 2) return '';
  return `${text.slice(0, usable - 1).trimEnd()}…`;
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

/**
 * Layout murni untuk test dan renderer. Semua node dipetakan ke viewBox tetap
 * dengan padding 12% pada tiap sumbu, terpusat, dan batas tidak terpotong.
 */
export function getThumbnailLayout(content, options = {}) {
  const width = num(options.width, THUMBNAIL_WIDTH);
  const height = num(options.height, THUMBNAIL_HEIGHT);
  const padX = Math.min(width * THUMBNAIL_PADDING_RATIO, width * 0.3);
  const padY = Math.min(height * THUMBNAIL_PADDING_RATIO, height * 0.3);
  const rawNodes = Array.isArray(content?.nodes)
    ? content.nodes.filter((node) => node && typeof node === 'object')
    : [];

  const nodes = rawNodes.map((node) => {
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

  if (nodes.length === 0) {
    return { width, height, padX, padY, scale: 1, offsetX: 0, offsetY: 0, nodes: [], bounds: null };
  }

  const minX = Math.min(...nodes.map((item) => item.x));
  const minY = Math.min(...nodes.map((item) => item.y));
  const maxX = Math.max(...nodes.map((item) => item.x + item.w));
  const maxY = Math.max(...nodes.map((item) => item.y + item.h));
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min(
    Math.max(0.01, (width - padX * 2) / spanX),
    Math.max(0.01, (height - padY * 2) / spanY),
    4
  );
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;
  const mapX = (value) => offsetX + (value - minX) * scale;
  const mapY = (value) => offsetY + (value - minY) * scale;

  const mapped = nodes.map((item) => ({
    ...item,
    displayX: mapX(item.x),
    displayY: mapY(item.y),
    displayW: item.w * scale,
    displayH: item.h * scale
  }));

  return {
    width,
    height,
    padX,
    padY,
    scale,
    offsetX,
    offsetY,
    nodes: mapped,
    bounds: {
      minX: mapX(minX),
      minY: mapY(minY),
      maxX: mapX(maxX),
      maxY: mapY(maxY)
    }
  };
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
      `<marker id="${id}" viewBox="0 0 10 7" refX="10" refY="3.5" markerWidth="8" markerHeight="8" orient="auto-start-reverse" markerUnits="userSpaceOnUse">` +
      `<path d="${escapeXml(marker.shape)}" fill="${marker.filled ? 'var(--dt-edge, #8c8c86)' : 'none'}" stroke="var(--dt-edge, #8c8c86)" stroke-width="1.1"/></marker>`
    );
  }
  parts.push('</defs>');
  return parts.join('');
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
    drawnEdges.push({
      x1: layout.offsetX + (start.x - (layout.bounds?.minX ?? 0)) * layout.scale,
      y1: layout.offsetY + (start.y - (layout.bounds?.minY ?? 0)) * layout.scale,
      x2: layout.offsetX + (end.x - (layout.bounds?.minX ?? 0)) * layout.scale,
      y2: layout.offsetY + (end.y - (layout.bounds?.minY ?? 0)) * layout.scale,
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
      `<path class="dt-edge" d="M ${item.x1.toFixed(2)} ${item.y1.toFixed(2)} L ${item.x2.toFixed(2)} ${item.y2.toFixed(2)}" fill="none" stroke="var(--dt-edge, #8c8c86)" stroke-width="1.25" stroke-linecap="round"${startAttrs}${endAttrs}/>`
    );

    // Edge labels are secondary. They only appear when the effective font can
    // stay at or above the readability floor and the line has room for them.
    const label = String(item.edge.label ?? '').trim();
    const fontSize = Math.min(10, 9 * layout.scale);
    const lineLength = Math.hypot(item.x2 - item.x1, item.y2 - item.y1);
    if (label && fontSize >= THUMBNAIL_MIN_FONT_SIZE && lineLength > 24) {
      const text = fitLabel(label, lineLength - 12, fontSize);
      if (text) {
        const midX = (item.x1 + item.x2) / 2;
        const midY = (item.y1 + item.y2) / 2 - 2;
        const boxW = estimateWidth(text, fontSize) + 8;
        const boxH = fontSize + 5;
        parts.push(
          `<rect class="dt-edge-label-knockout" x="${(midX - boxW / 2).toFixed(2)}" y="${(midY - boxH / 2).toFixed(2)}" width="${boxW.toFixed(2)}" height="${boxH.toFixed(2)}" rx="3" fill="var(--dt-canvas, #0a0a0b)"/>`
        );
        parts.push(
          `<text class="dt-edge-label" x="${midX.toFixed(2)}" y="${(midY + fontSize * 0.35).toFixed(2)}" text-anchor="middle" font-size="${fontSize.toFixed(2)}" font-family="var(--font-sans, sans-serif)" fill="var(--dt-edge, #8c8c86)">${escapeXml(text)}</text>`
        );
      }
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
    parts.push(
      `<g class="dt-node" transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">` +
      `<path d="${escapeXml(path)}" fill="${nodeFill}" stroke="var(--dt-stroke, #d0d0ca)" stroke-width="0.9" fill-rule="evenodd"/>`
    );

    const rawLabel = String(item.node.label ?? item.node.text ?? '').trim();
    const fontSize = Math.min(10, Math.max(THUMBNAIL_MIN_FONT_SIZE, 10 * layout.scale));
    if (rawLabel && w >= fontSize * 2.4 && h >= fontSize + 5) {
      const text = fitLabel(rawLabel, w - 10, fontSize);
      if (text) {
        const boxW = Math.min(w - 2, estimateWidth(text, fontSize) + 8);
        const boxH = Math.min(h - 2, fontSize + 4);
        const textY = h / 2 + fontSize * 0.35;
        parts.push(
          `<rect class="dt-node-label-knockout" x="${((w - boxW) / 2).toFixed(2)}" y="${(textY - fontSize).toFixed(2)}" width="${boxW.toFixed(2)}" height="${boxH.toFixed(2)}" rx="2" fill="${nodeFill}"/>`
        );
        parts.push(
          `<text class="dt-node-label" x="${(w / 2).toFixed(2)}" y="${textY.toFixed(2)}" text-anchor="middle" font-size="${fontSize.toFixed(2)}" font-family="var(--font-sans, sans-serif)" fill="${labelFill}">${escapeXml(text)}</text>`
        );
      }
    }
    parts.push('</g>');
  }

  parts.push('</svg>');
  return parts.join('');
}

export default renderDiagramThumbnail;
