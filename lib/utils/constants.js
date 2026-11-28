import { EXTRA_SHAPES_BY_CATEGORY } from './shapeRegistry.js';
import { F2B_SHAPES_BY_CATEGORY } from './shapeRegistryF2b.js';

// F2b libraries are additive and kept separate from the frozen NODE_SHAPES
// object, so the seven F2a libraries and their blank/all aliases stay intact.
export const NODE_SHAPES_F2B = F2B_SHAPES_BY_CATEGORY;

const DEFAULT_GRID_SIZE = 20;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 5;
const DEFAULT_ZOOM = 1;
const DEFAULT_NODE_WIDTH = 120;
const DEFAULT_NODE_HEIGHT = 60;
const MIN_NODE_WIDTH = 50;
const MIN_NODE_HEIGHT = 30;
const MAX_HISTORY_SIZE = 50;
const NODE_COLORS = [
  { name: "Indigo", value: "indigo" },
  { name: "Purple", value: "purple" },
  { name: "Cyan", value: "cyan" },
  { name: "Emerald", value: "emerald" },
  { name: "Amber", value: "amber" },
  { name: "Red", value: "red" },
  { name: "Pink", value: "pink" },
  { name: "Slate", value: "slate" }
];
// F4a swatches point at Fase V tokens so they stay correct in dark and light.
const NODE_PALETTE = [
  { id: "neutral", name: "Netral", token: "var(--swatch-neutral)", hex: "#8c8c86" },
  { id: "champagne", name: "Champagne", token: "var(--swatch-champagne)", hex: "#c9a96e" },
  { id: "sage", name: "Sage", token: "var(--swatch-sage)", hex: "#5fa37c" },
  { id: "brick", name: "Brick", token: "var(--swatch-brick)", hex: "#c4635b" },
  { id: "slateblue", name: "Slate blue", token: "var(--swatch-slate-blue)", hex: "#6c8ebf" },
  { id: "ivory", name: "Ivory", token: "var(--swatch-ivory)", hex: "#ecebe7" }
];
const DIAGRAM_TYPES = [
  { id: "flowchart", name: "Flowchart", icon: "\u2B21" },
  { id: "erd", name: "ER Diagram", icon: "\u229E" },
  { id: "usecase", name: "Use Case", icon: "\u25CE" },
  { id: "sequence", name: "Sequence", icon: "\u21C5" },
  { id: "mindmap", name: "Mind Map", icon: "\u2726" },
  { id: "blank", name: "Blank Diagram", icon: "\u2B1C" }
];
const DIAGRAM_TYPE_IDS = DIAGRAM_TYPES.map((type) => type.id);
function isValidDiagramType(value) {
  return DIAGRAM_TYPE_IDS.includes(value);
}
// W7: sambungan baru mengikuti gaya ortogonal membulat seperti draw.io.
// Tipe lama tidak diubah; hanya edge yang dibuat setelah W7 yang memakai ini.
const DEFAULT_EDGE_TYPE = "orthogonal-rounded";
const DEFAULT_EDGE_CORNER_RADIUS = 12;

/** Satu-satunya tempat yang menentukan gaya sambungan baru. */
function getNewEdgeFields() {
  return {
    type: DEFAULT_EDGE_TYPE,
    cornerRadius: DEFAULT_EDGE_CORNER_RADIUS,
    markerEnd: "arrow"
  };
}

const EDGE_TYPES = [
  { id: "default", name: "Bezier", aliases: ["bezier"] },
  // Registered alias only: old data keeps its value, rendering stays identical.
  { id: "bezier", name: "Bezier (alias)", aliasOf: "default" },
  { id: "straight", name: "Straight (legacy)" },
  // Additive style: same straight segments, but an automatic detour is allowed.
  { id: "straight-avoid", name: "Lurus hindar node" },
  // Legacy step keeps its historical rounded 8px corners.
  { id: "step", name: "Orthogonal (Legacy)" },
  { id: "orthogonal", name: "Orthogonal" },
  { id: "orthogonal-rounded", name: "Orthogonal Membulat" },
  { id: "entity-relation", name: "Entity Relation", aliases: ["er"] }
];

const EDGE_MARKER_SHAPES = {
  classic: "M 0 0 L 10 3.5 L 0 7 Z",
  block: "M 0 0 L 8 0 L 10 3.5 L 8 7 L 0 7 Z",
  open: "M 0 0 L 10 3.5 L 0 7",
  oval: "M 5 0 A 3.5 3.5 0 1 1 5 7 A 3.5 3.5 0 1 1 5 0",
  diamond: "M 0 3.5 L 5 0 L 10 3.5 L 5 7 Z",
  "diamond-open": "M 0 3.5 L 5 0 L 10 3.5 L 5 7 Z",
  "crowfoot-one": "M 0 3.5 L 10 3.5 M 4 0 L 10 3.5 M 4 7 L 10 3.5",
  "crowfoot-many": "M 0 3.5 L 10 3.5 M 0 0 L 10 3.5 M 0 7 L 10 3.5 M 5.5 1.5 L 5.5 5.5",
  "crowfoot-zero-one": "M 0 0 A 2 2 0 1 0 0 7 A 2 2 0 1 0 0 0 M 5 0 L 5 7 M 5 3.5 L 10 3.5",
  "crowfoot-zero-many": "M 0 0 A 2 2 0 1 0 0 7 A 2 2 0 1 0 0 0 M 4 0 L 10 3.5 M 4 7 L 10 3.5 M 4 3.5 L 10 3.5"
};

// Aliases keep legacy stored values rendering exactly as before. "block" is a
// new canonical value; old "arrowclosed" remains the classic triangle.
const EDGE_MARKER_TYPES = [
  { id: "none", name: "None", shape: "none", filled: false },
  { id: "classic", name: "Classic", shape: "classic", filled: true, aliases: ["arrow", "arrowclosed"] },
  { id: "block", name: "Block", shape: "block", filled: true },
  { id: "open", name: "Open", shape: "open", filled: false, aliases: ["arrowopen"] },
  { id: "oval", name: "Oval", shape: "oval", filled: false, aliases: ["circle"] },
  { id: "diamond-filled", name: "Diamond isi", shape: "diamond", filled: true, aliases: ["diamond"] },
  { id: "diamond-open", name: "Diamond kosong", shape: "diamond-open", filled: false },
  { id: "crowfoot-one", name: "Crow foot one", shape: "crowfoot-one", filled: false },
  { id: "crowfoot-many", name: "Crow foot many", shape: "crowfoot-many", filled: false },
  { id: "crowfoot-zero-one", name: "Crow foot zero or one", shape: "crowfoot-zero-one", filled: false },
  { id: "crowfoot-zero-many", name: "Crow foot zero or many", shape: "crowfoot-zero-many", filled: false }
];
const NODE_SHAPES = {
  general: [
    { type: "process", label: "Rectangle", icon: "\u25AD" },
    { type: "rounded", label: "Rounded", icon: "\u25A2" },
    { type: "ellipse", label: "Ellipse", icon: "\u25CB" },
    { type: "triangle", label: "Triangle", icon: "\u25B3" },
    { type: "diamond", label: "Diamond", icon: "\u25C7" },
    { type: "parallelogram", label: "Parallelogram", icon: "\u25B1" },
    { type: "hexagon", label: "Hexagon", icon: "\u2394" },
    { type: "octagon", label: "Octagon", icon: "\u{1F6D1}" },
    { type: "trapezoid", label: "Trapezoid", icon: "\u23E2" },
    { type: "star", label: "Star", icon: "\u2605" },
    { type: "cloud", label: "Cloud", icon: "\u2601" },
    { type: "note", label: "Note", icon: "\u{1F4DD}" },
    { type: "callout", label: "Callout", icon: "\u{1F4AC}" },
    { type: "cylinder", label: "Cylinder", icon: "\u26C1" },
    { type: "cube", label: "Cube", icon: "\u{1F4E6}" },
    { type: "cross", label: "Cross", icon: "\u271A" },
    { type: "text", label: "Text", icon: "T" },
    ...EXTRA_SHAPES_BY_CATEGORY.general
  ],
  flowchart: [
    { type: "start-end", label: "Start / End", icon: "\u2B2D" },
    { type: "process", label: "Process", icon: "\u25AD" },
    { type: "decision", label: "Decision", icon: "\u25C7" },
    { type: "terminator", label: "Terminator", icon: "\u2B2C" },
    { type: "input-output", label: "Input / Output", icon: "\u25B1" },
    { type: "manual-input", label: "Manual Input", icon: "\u2328" },
    { type: "manual-operation", label: "Manual Op", icon: "\u2699" },
    { type: "preparation", label: "Preparation", icon: "\u2B21" },
    { type: "delay", label: "Delay", icon: "D" },
    { type: "display", label: "Display", icon: "\u{1F5A5}" },
    { type: "document", label: "Document", icon: "\u{1F4C4}" },
    { type: "multi-document", label: "Multi-Document", icon: "\u{1F4DA}" },
    { type: "database", label: "Database", icon: "\u26C1" },
    { type: "internal-storage", label: "Internal Storage", icon: "\u25A6" },
    { type: "collate", label: "Collate", icon: "\u29D6" },
    { type: "off-page", label: "Off-Page Connector", icon: "\u2B07" },
    ...EXTRA_SHAPES_BY_CATEGORY.flowchart
  ],
  uml: [
    { type: "actor", label: "Actor", icon: "\uC6C3" },
    { type: "usecase", label: "Use Case", icon: "\u2B2D" },
    { type: "class", label: "Class", icon: "\u25AD" },
    { type: "interface", label: "Interface", icon: "\u25CB" },
    { type: "package", label: "Package", icon: "\u{1F4C1}" },
    { type: "note", label: "Note", icon: "\u{1F4DD}" },
    { type: "process", label: "Object", icon: "\u25AD" },
    ...EXTRA_SHAPES_BY_CATEGORY.uml
  ],
  erd: [
    { type: "entity", label: "Entity", icon: "\u25AD" },
    { type: "weak-entity", label: "Weak Entity", icon: "\u25F3" },
    { type: "attribute", label: "Attribute", icon: "\u25CB" },
    { type: "relationship", label: "Relationship", icon: "\u25C7" },
    ...EXTRA_SHAPES_BY_CATEGORY.erd
  ],
  bpmn: [
    { type: "start-event", label: "Start Event", icon: "\u25CB" },
    { type: "intermediate-event", label: "Intermediate", icon: "\u25CE" },
    { type: "end-event", label: "End Event", icon: "\u25C9" },
    { type: "gateway", label: "Gateway", icon: "\u25C7" },
    { type: "process", label: "Task", icon: "\u25AD" },
    ...EXTRA_SHAPES_BY_CATEGORY.bpmn
  ],
  network: [
    { type: "server", label: "Server", icon: "\u{1F5A5}" },
    { type: "database", label: "DB Server", icon: "\u26C1" },
    { type: "cloud", label: "Cloud", icon: "\u2601" },
    ...EXTRA_SHAPES_BY_CATEGORY.network
  ],
  arrows: [
    { type: "arrow-left", label: "Left Arrow", icon: "\u2190" },
    { type: "arrow-right", label: "Right Arrow", icon: "\u2192" },
    ...EXTRA_SHAPES_BY_CATEGORY.arrows
  ]
};
// Combined view for UI navigation only; never rebuilds ALL_SHAPES or mutates
// the frozen NODE_SHAPES object used by legacy tests and exports.
export const ALL_SHAPE_REGISTRIES = { ...NODE_SHAPES, ...NODE_SHAPES_F2B };
const edgeTypeMap = /* @__PURE__ */ new Map();
for (const type of EDGE_TYPES) {
  edgeTypeMap.set(type.id, type);
  for (const alias of type.aliases ?? []) {
    if (!edgeTypeMap.has(alias)) edgeTypeMap.set(alias, { ...type, id: alias, aliasOf: type.id });
  }
}

const edgeMarkerMap = /* @__PURE__ */ new Map();
for (const marker of EDGE_MARKER_TYPES) {
  edgeMarkerMap.set(marker.id, marker);
  for (const alias of marker.aliases ?? []) {
    if (!edgeMarkerMap.has(alias)) edgeMarkerMap.set(alias, { ...marker, id: alias, aliasOf: marker.id });
  }
}

function getEdgeTypeDefinition(value) {
  return value ? edgeTypeMap.get(value) ?? null : null;
}

function isEdgeType(value) {
  return typeof value === "string" && edgeTypeMap.has(value);
}

function normalizeEdgeType(value) {
  const definition = getEdgeTypeDefinition(value);
  return definition ? definition.aliasOf ?? definition.id : "default";
}

function getEdgeMarkerDefinition(value) {
  return value ? edgeMarkerMap.get(value) ?? null : null;
}

function isEdgeMarker(value) {
  return typeof value === "string" && edgeMarkerMap.has(value);
}

function normalizeEdgeMarker(value) {
  const definition = getEdgeMarkerDefinition(value);
  if (!definition) return value ? "classic" : "none";
  return definition.aliasOf ?? definition.id;
}

function hasEdgeMarker(value) {
  return !!value && value !== "none";
}

const allShapesMap = /* @__PURE__ */ new Map();
Object.values(NODE_SHAPES).flat().forEach((s) => allShapesMap.set(s.type, s));
const ALL_SHAPES = Array.from(allShapesMap.values());
NODE_SHAPES["blank"] = ALL_SHAPES;
NODE_SHAPES["all"] = ALL_SHAPES;
const API_BASE_URL = (() => {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) {
    return "http://localhost:8080/api";
  }
  return url.endsWith("/api") ? url : `${url}/api`;
})();
// Browsers block insecure ws:// connections opened from an https:// page
// (Mixed Content). Whenever the current page is served over HTTPS, force the
// WebSocket URL to wss:// so a misconfigured env var can't break collaboration.
const enforceSecureWs = (url) => {
  if (typeof window !== "undefined" && window.location.protocol === "https:" && url.startsWith("ws://")) {
    return "wss://" + url.slice("ws://".length);
  }
  return url;
};
const WS_BASE_URL = (() => {
  if (process.env.NEXT_PUBLIC_WS_URL) {
    return enforceSecureWs(process.env.NEXT_PUBLIC_WS_URL);
  }
  const apiURL = process.env.NEXT_PUBLIC_API_URL;
  if (!apiURL) {
    return "ws://localhost:8080/ws";
  }
  const wsProtocol = apiURL.startsWith("https") ? "wss" : "ws";
  const base = apiURL.replace(/^https?:\/\//, "");
  const cleaned = base.replace(/\/api$/, "").replace(/\/$/, "");
  return enforceSecureWs(`${wsProtocol}://${cleaned}/ws`);
})();
export {
  ALL_SHAPES,
  API_BASE_URL,
  DEFAULT_EDGE_CORNER_RADIUS,
  DEFAULT_EDGE_TYPE,
  DEFAULT_GRID_SIZE,
  DEFAULT_NODE_HEIGHT,
  DEFAULT_NODE_WIDTH,
  DEFAULT_ZOOM,
  DIAGRAM_TYPES,
  isValidDiagramType,
  EDGE_MARKER_SHAPES,
  EDGE_MARKER_TYPES,
  EDGE_TYPES,
  getEdgeMarkerDefinition,
  getEdgeTypeDefinition,
  getNewEdgeFields,
  hasEdgeMarker,
  isEdgeMarker,
  isEdgeType,
  MAX_HISTORY_SIZE,
  MAX_ZOOM,
  MIN_NODE_HEIGHT,
  MIN_NODE_WIDTH,
  MIN_ZOOM,
  normalizeEdgeMarker,
  normalizeEdgeType,
  NODE_COLORS,
  NODE_PALETTE,
  NODE_SHAPES,
  WS_BASE_URL
};
