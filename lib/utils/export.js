// P7 export options. Defaults preserve the frozen P0-P6 behaviour exactly:
// 2x raster, transparent except JPG (which cannot store alpha), 40px margin.
// `background: null` means transparent (no canvas fill).
import { getVisibleNodes } from './containers.js';
import {
  collectInlineProperties,
  EXPORT_INLINE_PROPERTIES,
  EXPORT_URL_PROPERTIES,
  getExportBounds,
  hasExportContent,
  limitExportSize,
  resolveExportPalette,
  validateExportSvg
} from './exportMath.js';

const EXPORT_DEFAULTS = { scale: 2, background: null, margin: 40 };

function exportError(message) {
  const error = new Error(message);
  error.name = "ExportError";
  return error;
}

function notifyExport(message, kind = 'info') {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("gradiol:export-notice", { detail: { message, kind } }));
}

async function waitForFonts() {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try { await document.fonts.ready; } catch (e) { /* font readiness is best-effort */ }
  }
}

function normalizeExportOptions(options) {
  const scale = Number(options?.scale);
  return {
    scale: [1, 2, 3, 4].includes(scale) ? scale : EXPORT_DEFAULTS.scale,
    background: options?.background === "white" ? "#ffffff" : null,
    margin: Number.isFinite(Number(options?.margin))
      ? Math.max(0, Math.min(200, Number(options.margin)))
      : EXPORT_DEFAULTS.margin
  };
}

// The frozen normalizer stays byte-for-byte compatible with P7 tests. The
// visible "Ikuti tema" choice is resolved here into an opaque colour so a
// standalone SVG/raster never falls back to dark tokens for a light diagram.
function resolveExportBackground(svgElement, options, normalized) {
  if (options?.background === "white") return "#ffffff";
  if (options?.background !== "theme") return normalized.background;
  const sources = [document.documentElement, svgElement?.parentElement].filter(Boolean);
  for (const source of sources) {
    const style = window.getComputedStyle(source);
    const fromToken = style.getPropertyValue("--canvas").trim();
    if (fromToken && fromToken !== "transparent") return fromToken;
    const surface = style.backgroundColor;
    if (surface && surface !== "rgba(0, 0, 0, 0)" && surface !== "transparent") return surface;
  }
  return document.documentElement.getAttribute("data-theme") === "light" ? "#ffffff" : "#0f172a";
}

function exportOptionsFor(svgElement, options, state = null) {
  const settings = normalizeExportOptions(options);
  settings.background = resolveExportBackground(svgElement, options, settings);
  settings.backgroundColor = settings.background;
  settings.choice = ["transparent", "white", "theme"].includes(options?.background)
    ? options.background
    : (settings.background ? "theme" : "transparent");
  const tokens = { canvas: settings.background };
  if (typeof window !== "undefined" && window.getComputedStyle) {
    for (const source of [document.documentElement, svgElement?.parentElement, svgElement].filter(Boolean)) {
      const computed = window.getComputedStyle(source);
      for (const [key, token] of Object.entries({
        fill: "--node-default-fill", stroke: "--node-default-stroke", text: "--text",
        muted: "--text-muted", border: "--border-strong", accent: "--accent"
      })) {
        const value = computed.getPropertyValue(token).trim();
        if (value && !tokens[key]) tokens[key] = value;
      }
    }
  }
  settings.palette = resolveExportPalette(settings.choice, tokens);
  settings.state = state;
  return settings;
}

async function assertExportable(state) {
  await waitForFonts();
  if (!hasExportContent(state)) throw exportError("Diagram kosong. Tambahkan simpul sebelum mengekspor.");
}

async function exportPNG(svgElement, state, filename = "diagram.png", selection = null, options = {}) {
  await assertExportable(state);
  const settings = exportOptionsFor(svgElement, options, state);
  const prepared = await prepareSvgForExport(svgElement, state, selection, settings);
  await exportRaster(prepared.svg, prepared.width, prepared.height, filename, "image/png", settings.background, settings);
}
async function exportJPG(svgElement, state, filename = "diagram.jpg", selection = null, options = {}) {
  await assertExportable(state);
  // JPEG has no alpha channel. A transparent request is composited onto the
  // white palette; theme/white requests keep their chosen palette.
  const choice = options?.background === "theme" || options?.background === "white" ? options.background : "white";
  const settings = exportOptionsFor(svgElement, { ...options, background: choice }, state);
  const prepared = await prepareSvgForExport(svgElement, state, selection, settings);
  await exportRaster(prepared.svg, prepared.width, prepared.height, filename, "image/jpeg", settings.backgroundColor, settings);
}
async function exportWebP(svgElement, state, filename = "diagram.webp", selection = null, options = {}) {
  await assertExportable(state);
  const settings = exportOptionsFor(svgElement, options, state);
  const prepared = await prepareSvgForExport(svgElement, state, selection, settings);
  await exportRaster(prepared.svg, prepared.width, prepared.height, filename, "image/webp", settings.background, settings);
}
async function exportSVG(svgElement, state, filename = "diagram.svg", selection = null, options = {}) {
  await assertExportable(state);
  const settings = exportOptionsFor(svgElement, options, state);
  const prepared = await prepareSvgForExport(svgElement, state, selection, settings);
  downloadBlob(new Blob([prepared.source], { type: "image/svg+xml;charset=utf-8" }), filename);
}

// next/font families are hashed and unavailable inside a standalone data-URL
// SVG. A generic stack keeps exported text readable and metrics predictable.
function exportFontFamily(computedFamily) {
  const value = String(computedFamily || "");
  if (/mono/i.test(value)) return "ui-monospace, SFMono-Regular, Menlo, monospace";
  if (/serif/i.test(value) && !/sans-serif/i.test(value)) return 'Georgia, "Times New Roman", serif';
  return "Arial, Helvetica, sans-serif";
}

// Self-contained SVG: resolve nested CSS variables such as
// `var(--node-default-fill, var(--surface-elevated))` to literal colours before
// the clone is serialized into an isolated data URL.
function resolveCssVariables(value, computedRoots) {
  let result = String(value || "");
  for (let pass = 0; pass < 6 && result.indexOf("var(") >= 0; pass += 1) {
    result = result.replace(/var\((--[a-z0-9-]+)(?:\s*,\s*([^()]+))?\)/gi, (match, name, fallback) => {
      for (const computed of computedRoots) {
        const resolved = computed.getPropertyValue(name).trim();
        if (resolved) return resolved;
      }
      return String(fallback || "transparent").trim();
    });
  }
  return result;
}

function resolveCloneTheme(originalSvg, clone) {
  if (typeof window === "undefined" || !window.getComputedStyle) return;
  const sources = [document.documentElement, originalSvg?.parentElement, originalSvg].filter(Boolean);
  const computedRoots = sources.map((source) => window.getComputedStyle(source));
  clone.querySelectorAll("*").forEach((el) => {
    for (const attr of ["fill", "stroke", "stop-color"]) {
      const value = el.getAttribute(attr);
      if (!value || value.indexOf("var(") < 0) continue;
      el.setAttribute(attr, resolveCssVariables(value, computedRoots));
    }
    const inlineStyle = el.getAttribute("style");
    if (inlineStyle && inlineStyle.indexOf("var(") >= 0) {
      el.setAttribute("style", resolveCssVariables(inlineStyle, computedRoots));
    }
  });
  const tokens = [
    "--canvas", "--surface-elevated", "--surface", "--panel", "--text", "--text-muted",
    "--border-strong", "--border", "--accent", "--node-default-fill", "--node-default-stroke"
  ];
  for (const token of tokens) {
    const resolved = computedRoots.map((computed) => computed.getPropertyValue(token).trim()).find(Boolean);
    if (resolved) clone.style.setProperty(token, resolved);
  }
  if (document.documentElement?.getAttribute("data-theme") === "light") {
    clone.setAttribute("data-theme", "light");
  }
}

// Copy resolved presentation values onto the clone while it still mirrors the
// live DOM one-for-one. After this pass the clone has no class names, no style
// attributes and no CSS variables, so it survives being loaded as a standalone
// SVG in an <img>, a tab, or another application.
function inlineComputedStyles(originalSvg, clone, palette = {}) {
  if (typeof window === "undefined" || !window.getComputedStyle) return;
  const originals = [originalSvg, ...originalSvg.querySelectorAll("*")];
  const clones = [clone, ...clone.querySelectorAll("*")];
  for (let index = 0; index < Math.min(originals.length, clones.length); index += 1) {
    const source = originals[index];
    const target = clones[index];
    const sourceAttributes = {};
    for (const property of EXPORT_INLINE_PROPERTIES) {
      const attribute = source.getAttribute(property);
      if (attribute !== null) sourceAttributes[property] = attribute;
    }
    const attributes = collectInlineProperties(window.getComputedStyle(source), palette, sourceAttributes);
    // URL references are kept from the explicit attribute so gradients,
    // filters, markers and masks survive even where computed styles hide them.
    for (const property of EXPORT_URL_PROPERTIES) {
      if (/url\(#/.test(String(sourceAttributes[property] || ""))) {
        attributes[property] = sourceAttributes[property];
      }
    }
    for (const [property, value] of Object.entries(attributes)) target.setAttribute(property, value);
  }
}

// Called only after the UI-removal selectors have run, because those legacy
// selectors still need the original class names.
function stripCloneStyling(clone) {
  clone.querySelectorAll("*").forEach((element) => {
    element.removeAttribute("class");
    element.removeAttribute("style");
  });
  clone.removeAttribute("style");
  clone.removeAttribute("class");
  clone.removeAttribute("data-theme");
}

function base64FromBuffer(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

// Embed only same-origin font files that are actually referenced by exported
// text. No application stylesheet is copied; the SVG stays self-contained.
async function embedUsedFonts(originalSvg, clone) {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const used = new Set();
  clone.querySelectorAll("[font-family]").forEach((element) => {
    for (const family of String(element.getAttribute("font-family") || "").split(",")) {
      const clean = family.trim().replace(/^["']|["']$/g, "").toLowerCase();
      if (clean) used.add(clean);
    }
  });
  if (used.size === 0) return;
  const rules = new Set();
  for (const sheet of Array.from(document.styleSheets || [])) {
    let cssRules = [];
    try { cssRules = Array.from(sheet.cssRules || []); } catch (e) { continue; }
    for (const rule of cssRules) {
      const isFontFace = rule.type === 5 || (typeof CSSFontFaceRule !== "undefined" && rule instanceof CSSFontFaceRule);
      if (!isFontFace) continue;
      const family = String(rule.style?.fontFamily || "").replace(/^["']|["']$/g, "").toLowerCase();
      if (!used.has(family)) continue;
      const match = String(rule.style?.src || rule.cssText || "").match(/url\((["']?)(.*?)\1\)/i);
      if (!match) continue;
      let parsed;
      // A CSSFontFaceRule src is relative to its stylesheet, not to the page.
      // Resolving against document.baseURI produced /media/... 404s and fonts
      // that could not be embedded in the standalone SVG.
      try { parsed = new URL(match[2], sheet.href || document.baseURI || window.location.href); } catch (e) { continue; }
      if (parsed.origin !== window.location.origin) continue;
      try {
        const response = await fetch(parsed.href);
        if (!response.ok) continue;
        const data = base64FromBuffer(await response.arrayBuffer());
        const extension = (parsed.pathname.split(".").pop() || "woff2").toLowerCase();
        const format = extension === "ttf" ? "truetype" : extension === "otf" ? "opentype" : extension;
        rules.add(
          `@font-face{font-family:"${family}";src:url(data:font/${extension};base64,${data}) format("${format}");` +
          `font-weight:${rule.style.fontWeight || "normal"};font-style:${rule.style.fontStyle || "normal"};}`
        );
      } catch (e) { /* A font that cannot be fetched is not exported. */ }
    }
  }
  if (rules.size === 0) return;
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.setAttribute("data-gradiol-export-fonts", "true");
  style.textContent = Array.from(rules).join("\n");
  let defs = Array.from(clone.children).find((element) => element.tagName?.toLowerCase() === "defs");
  if (!defs) {
    defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    clone.prepend(defs);
  }
  defs.appendChild(style);
}

// Capture rich style data from the LIVE original DOM before cloning.
// foreignObject content (HTML divs styled via React) does NOT survive a
// canvas-based raster export reliably, so we capture explicit values that
// we can re-apply as inline attributes on a plain SVG <text> element.
function captureLabelData(originalSvg) {
  const labels = [];
  originalSvg.querySelectorAll("foreignObject").forEach((fo) => {
    // Inline edit textarea — we don't want to render this in the export
    if (fo.querySelector("textarea")) {
      labels.push(null);
      return;
    }
    // Connector handles foreignObject — identified by its `opacity-0`
    // hover-only container.
    const hoverHandles = Array.from(fo.querySelectorAll("div")).find((d) => {
      const cn = typeof d.className === "string" ? d.className : "";
      return cn.indexOf("opacity-0") >= 0 && cn.indexOf("relative") >= 0;
    });
    if (hoverHandles) {
      labels.push(null);
      return;
    }
    // Shape label — any flex label container, including left/right/top/bottom
    // aligned labels that W7c made possible through the inspector.
    const labelDiv = Array.from(fo.querySelectorAll("div")).find((d) => {
      const cn = typeof d.className === "string" ? d.className : "";
      return cn.indexOf("flex") >= 0 && cn.indexOf("h-full") >= 0 && cn.indexOf("w-full") >= 0;
    });
    if (!labelDiv) {
      labels.push(null);
      return;
    }
    const computed = window.getComputedStyle(labelDiv);
    const justification = computed.justifyContent || "";
    const alignment = computed.alignItems || "";
    labels.push({
      text: labelDiv.textContent || "",
      nodeId: fo.closest("[data-gradiol-node-id]")?.getAttribute("data-gradiol-node-id") || null,
      edgeId: fo.closest("[data-gradiol-edge-id]")?.getAttribute("data-gradiol-edge-id") || null,
      fill: computed.color || "#e2e8f0",
      fontFamily: computed.fontFamily || exportFontFamily(""),
      fontSize: computed.fontSize || "14px",
      fontWeight: computed.fontWeight || "500",
      fontStyle: computed.fontStyle || "normal",
      textDecoration: computed.textDecoration || "none",
      letterSpacing: computed.letterSpacing || "normal",
      textAnchor: justification.indexOf("end") >= 0 ? "end" : justification.indexOf("start") >= 0 ? "start" : "middle",
      verticalAlign: alignment.indexOf("end") >= 0 ? "end" : alignment.indexOf("start") >= 0 ? "start" : "middle",
      x: parseFloat(fo.getAttribute("x") || "0"),
      y: parseFloat(fo.getAttribute("y") || "0"),
      width: parseFloat(fo.getAttribute("width") || "0"),
      height: parseFloat(fo.getAttribute("height") || "0"),
    });
  });
  return labels;
}

// SVG <text> does NOT auto-wrap. Measure with the same generic font stack the
// export uses instead of guessing character width, so lines do not clip.
function measureLabelText(text, label) {
  const px = parseFloat(label.fontSize) || 14;
  if (typeof document === "undefined") return String(text || "").length * px * 0.55;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return String(text || "").length * px * 0.55;
  ctx.font = [label.fontStyle !== "normal" ? label.fontStyle : "", label.fontWeight || "500", label.fontSize || "14px", label.fontFamily || "Arial, Helvetica, sans-serif"]
    .filter(Boolean)
    .join(" ");
  return ctx.measureText(String(text || "")).width;
}

function wrapLabelLines(text, maxWidth, label) {
  const paragraphs = (text || "").split("\n");
  const lines = [];
  paragraphs.forEach((p) => {
    if (!p.trim()) {
      lines.push("");
      return;
    }
    const words = p.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      return;
    }
    let current = "";
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (measureLabelText(candidate, label) <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
  });
  return lines.length ? lines : [""];
}

function buildSvgTextFromLabel(label) {
  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  const cx = label.x + label.width / 2;
  const cy = label.y + label.height / 2;
  const anchor = label.textAnchor || "middle";
  const tx = anchor === "start" ? label.x + 8 : anchor === "end" ? label.x + label.width - 8 : cx;
  text.setAttribute("x", String(tx));
  text.setAttribute("y", String(cy));
  text.setAttribute("text-anchor", anchor === "start" ? "start" : anchor === "end" ? "end" : "middle");
  text.setAttribute("dominant-baseline", "central");
  text.setAttribute("fill", label.fill);
  text.setAttribute("font-family", label.fontFamily);
  text.setAttribute("font-size", label.fontSize);
  text.setAttribute("font-weight", label.fontWeight);
  text.setAttribute("style", "white-space: pre;");
  if (label.fontStyle && label.fontStyle !== "normal") {
    text.setAttribute("font-style", label.fontStyle);
  }
  if (label.textDecoration && label.textDecoration !== "none") {
    text.setAttribute("text-decoration", label.textDecoration);
  }
  if (label.letterSpacing && label.letterSpacing !== "normal") {
    text.setAttribute("letter-spacing", label.letterSpacing);
  }
  // The shape's foreignObject had `p-2` (8px) padding; respect it so wrapping
  // matches what the user sees on the canvas.
  const innerWidth = Math.max(20, label.width - 16);
  const lines = wrapLabelLines(label.text || "", innerWidth, label);
  const lineCount = lines.length;
  const verticalBias = label.verticalAlign === "start" ? -0.3 : label.verticalAlign === "end" ? 0.3 : 0;
  const firstShiftEm = (lineCount > 1 ? -((lineCount - 1) * 1.2) / 2 : 0) + verticalBias;
  lines.forEach((line, i) => {
    const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
    tspan.setAttribute("x", String(tx));
    if (i === 0 && firstShiftEm !== 0) {
      tspan.setAttribute("dy", `${firstShiftEm}em`);
    } else if (i > 0) {
      tspan.setAttribute("dy", "1.2em");
    }
    tspan.textContent = line;
    text.appendChild(tspan);
  });
  return text;
}

function convertLabelsToText(clone, labels) {
  const clonedFOs = Array.from(clone.querySelectorAll("foreignObject"));
  clonedFOs.forEach((fo, index) => {
    const label = labels[index];
    if (!label) return;
    if (!label.text || !label.text.trim()) return;
    const svgText = buildSvgTextFromLabel(label);
    fo.parentNode.replaceChild(svgText, fo);
  });
}

// Selection export removes whole rendered objects after label conversion, so
// the label array still lines up with the live DOM. The full-diagram path is
// untouched: an absent selection keeps every existing export selector.
function filterExportSelection(clone, selection) {
  if (!selection) return;
  const keepNodes = new Set(selection.nodes || []);
  const keepEdges = new Set(selection.edges || []);
  clone.querySelectorAll("g[data-gradiol-node-id]").forEach((el) => {
    if (!keepNodes.has(el.getAttribute("data-gradiol-node-id"))) el.remove();
  });
  clone.querySelectorAll("g[data-gradiol-edge-id]").forEach((el) => {
    if (!keepEdges.has(el.getAttribute("data-gradiol-edge-id"))) el.remove();
  });
}

async function prepareSvgForExport(originalSvg, state, selection, options = EXPORT_DEFAULTS) {
  if (!hasExportContent(state)) throw exportError("Diagram kosong. Tambahkan simpul sebelum mengekspor.");
  await waitForFonts();

  // 1. Capture label styles from the LIVE DOM *before* cloning.
  const labelData = captureLabelData(originalSvg);
  const clone = originalSvg.cloneNode(true);

  // 2. Resolve theme tokens and computed presentation while the clone still
  //    mirrors the live DOM one-for-one. No application CSS is copied.
  resolveCloneTheme(originalSvg, clone);
  inlineComputedStyles(originalSvg, clone, options?.palette || {});

  // 3. Convert shape labels BEFORE removing UI foreignObjects. labelData is
  //    indexed against the original DOM, which interleaves each label with a
  //    hover-only handle; removing handles first shifts every later index and
  //    silently drops most node labels.
  convertLabelsToText(clone, labelData);

  // 4. Remove UI-only elements so they don't appear in the export. Legacy
  //    class-based selectors still work because styling is stripped later.
  const uiSelectors = [
    'rect[class*="fill-indigo-500/10"]',
    'path[stroke-dasharray="5,5"]',
    "rect.dashed",
    '[class*="fill-indigo-500/20"]',
    'rect[class*="cursor-nw-resize"],rect[class*="cursor-ne-resize"],rect[class*="cursor-sw-resize"],rect[class*="cursor-se-resize"]',
    'path[d="M0,0 L11,11 L4.8,11 L0,20 Z"]',
    'rect[fill="url(#canvas-grid)"]',
    '[data-gradiol-ui="true"]',
  ];
  uiSelectors.forEach((selector) => {
    try {
      clone.querySelectorAll(selector).forEach((el) => {
        // Legacy selector also matched user dashed edges. Keep those; only
        // UI-only paths (marked explicitly) are removed from export.
        if (selector === 'path[stroke-dasharray="5,5"]' && el.getAttribute('data-gradiol-edge') === 'true') return;
        el.remove();
      });
    } catch (e) {
      // selector may be unsupported in some browsers
    }
  });

  // 5. Drop any remaining foreignObjects (edit textareas + connector handles).
  clone.querySelectorAll("foreignObject").forEach((fo) => fo.remove());
  filterExportSelection(clone, selection);

  // 6. Reset only the canvas pan/zoom group, never node transforms.
  const contentGroup = Array.from(clone.children).find((element) => (
    element.tagName?.toLowerCase() === "g" && element.hasAttribute("transform")
  ));
  if (contentGroup) contentGroup.setAttribute("transform", "");

  // 7. Bounds come from the model, including rotation, shadows and waypoints.
  const bounds = getExportBounds(state, options?.margin);
  const { x, y, width: w, height: h } = bounds;
  clone.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  clone.setAttribute("width", `${w}`);
  clone.setAttribute("height", `${h}`);
  clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  // 8. A background rectangle must paint BEHIND the diagram, never after it.
  if (options?.backgroundColor) {
    const background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    background.setAttribute("x", String(x));
    background.setAttribute("y", String(y));
    background.setAttribute("width", String(w));
    background.setAttribute("height", String(h));
    background.setAttribute("fill", options.backgroundColor);
    background.setAttribute("data-gradiol-export-background", "true");
    clone.insertBefore(background, clone.firstChild);
  }

  stripCloneStyling(clone);
  await embedUsedFonts(originalSvg, clone);

  const source = serializeSvgSource(clone);
  const visibleNodes = getVisibleNodes(state || {});
  const edges = Array.isArray(state?.edges) ? state.edges : [];
  // Text is validated against labels the canvas actually rendered and kept.
  // Some edge labels are suppressed by collision layout, and selection export
  // removes whole objects, so counting raw model labels would reject a correct
  // export.
  const keepNodes = new Set((selection?.nodes || []).map(String));
  const keepEdges = new Set((selection?.edges || []).map(String));
  const renderedLabels = labelData.filter((label) => {
    if (!label || !String(label.text ?? "").trim()) return false;
    if (!selection) return true;
    return keepNodes.has(String(label.nodeId)) || keepEdges.has(String(label.edgeId));
  }).length;
  const expected = {
    nodes: visibleNodes.length,
    edges: edges.length,
    minText: renderedLabels
  };
  const validation = validateExportSvg(source, expected);
  if (!validation.ok) throw exportError(`Ekspor SVG tidak valid: ${validation.errors.join("; ")}`);
  return { svg: clone, width: w, height: h, source, bounds, validation };
}

function serializeSvgSource(svgElement) {
  const serializer = new XMLSerializer();
  let source = serializer.serializeToString(svgElement);
  if (!source.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)) {
    source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return source;
}

function serializeForRaster(svgElement) {
  return new Blob([serializeSvgSource(svgElement)], { type: "image/svg+xml;charset=utf-8" });
}

function hasCanvasContent(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  const step = Math.max(1, Math.floor(Math.min(width, height) / 200));
  let reference = null;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const offset = (y * width + x) * 4;
      const key = `${data[offset]},${data[offset + 1]},${data[offset + 2]},${data[offset + 3]}`;
      if (reference === null) reference = key;
      else if (key !== reference) return true;
    }
  }
  // A uniform canvas is blank even when the uniform pixel is the requested
  // background colour; a real diagram always changes at least one pixel.
  return false;
}

function rasterToCanvas(svgElement, width, height, settings, bgColor) {
  return new Promise((resolve, reject) => {
    const svgUrl = URL.createObjectURL(serializeForRaster(svgElement));
    const img = new Image();
    let settled = false;
    const cleanup = () => URL.revokeObjectURL(svgUrl);
    const fail = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    img.onerror = () => fail(new Error("SVG rasterization failed"));
    img.onload = async () => {
      try {
        await waitForFonts();
        if (typeof img.decode === "function") await img.decode().catch(() => {});
        const limit = limitExportSize(width, height, settings?.scale ?? EXPORT_DEFAULTS.scale, {
          minScale: settings?.minScale || 0.01
        });
        if (settings) {
          settings.effectiveScale = limit.scale;
          settings.sizeNotice = limit.notice;
        }
        if (limit.reduced && limit.notice && !settings?.notice) notifyExport(limit.notice, "warning");
        const canvas = document.createElement("canvas");
        canvas.width = limit.width;
        canvas.height = limit.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas 2D context unavailable");
        ctx.scale(limit.scale, limit.scale);
        if (bgColor) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        if (!hasCanvasContent(canvas)) throw exportError("Raster kosong setelah dirender.");
        settled = true;
        cleanup();
        resolve(canvas);
      } catch (error) {
        fail(error);
      }
    };
    img.src = svgUrl;
  });
}

function canvasToBlob(canvas, mimeType) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? null), mimeType, 0.95));
}

function simplifySvgForFallback(svgElement, palette = {}) {
  const copy = svgElement.cloneNode(true);
  copy.querySelectorAll("*").forEach((element) => {
    element.removeAttribute("filter");
    element.removeAttribute("mask");
    element.removeAttribute("clip-path");
    for (const attribute of ["fill", "stroke", "stop-color"]) {
      const value = String(element.getAttribute(attribute) || "");
      if (!/url\(#/.test(value)) continue;
      const fallback = attribute === "fill"
        ? (palette.fill || "#ffffff")
        : attribute === "stroke"
          ? (palette.stroke || "#333333")
          : (palette.text || "#333333");
      element.setAttribute(attribute, fallback);
    }
  });
  return copy;
}

async function exportRaster(svgElement, width, height, filename, mimeType, bgColor, settings) {
  let canvas;
  try {
    canvas = await rasterToCanvas(svgElement, width, height, settings, bgColor);
  } catch (error) {
    if (error?.name !== "ExportError" || !/Raster kosong/.test(error.message)) {
      console.error("Export failed", error);
      throw error;
    }
    notifyExport("Raster kosong; ekspor menggunakan gaya sederhana.", "warning");
    canvas = await rasterToCanvas(
      simplifySvgForFallback(svgElement, settings?.palette || {}),
      width,
      height,
      settings,
      bgColor
    );
  }
  const blob = await canvasToBlob(canvas, mimeType);
  if (!blob) throw exportError("Browser gagal membuat berkas gambar.");
  downloadBlob(blob, filename);
}

/** P7 direct PDF download. The "Cetak" print command stays in the registry. */
async function exportPDF(svgElement, state, filename = "diagram.pdf", selection = null, options = {}) {
  await assertExportable(state);
  const settings = exportOptionsFor(svgElement, options, state);
  settings.backgroundColor = settings.background || "#ffffff";
  settings.minScale = 2;
  const prepared = await prepareSvgForExport(svgElement, state, selection, settings);
  const { svg: preparedSvg, width, height } = prepared;
  try {
    const canvas = await rasterToCanvas(preparedSvg, width, height, settings, settings.background || "#ffffff");
    const png = canvas.toDataURL("image/png");
    // Loaded lazily so the PDF bundle is not parsed until a user asks for PDF.
    const { jsPDF } = await import("jspdf");
    // 96 CSS px per inch -> 72 PDF points per inch.
    const pageWidth = Math.max(1, width) * 0.75;
    const pageHeight = Math.max(1, height) * 0.75;
    const doc = new jsPDF({
      orientation: pageWidth >= pageHeight ? "landscape" : "portrait",
      unit: "pt",
      format: [pageWidth, pageHeight],
      // Keep the embedded raster inspectable and reproducible in e2e checks.
      compress: false
    });
    // "NONE" keeps the embedded PNG byte-readable for verification and
    // avoids a second lossy compression pass over the already-rasterised art.
    doc.addImage(png, "PNG", 0, 0, pageWidth, pageHeight, undefined, "NONE");
    doc.save(filename);
  } catch (error) {
    console.error("PDF export failed", error);
    throw error;
  }
}

/** P7 copy-as-image. Returns false (with a reason in the caller) when unsupported. */
async function copyImageToClipboard(svgElement, state, selection = null, options = {}) {
  if (typeof navigator === "undefined" || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    return false;
  }
  try {
    await assertExportable(state);
    const settings = exportOptionsFor(svgElement, options, state);
    const prepared = await prepareSvgForExport(svgElement, state, selection, settings);
    const { svg: preparedSvg, width, height } = prepared;
    const canvas = await rasterToCanvas(preparedSvg, width, height, settings, settings.background);
    const blob = await canvasToBlob(canvas, "image/png");
    if (!blob) return false;
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch (error) {
    console.error("Copy image failed", error);
    return false;
  }
}
function exportJSON(state, filename = "diagram.json") {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  downloadBlob(blob, filename);
}
function exportDSL(dslText, filename = "diagram.dsl") {
  const blob = new Blob([dslText], { type: "text/plain" });
  downloadBlob(blob, filename);
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Chromium can still be reading the blob when the click returns. Revoking
  // synchronously produced net::ERR_FILE_NOT_FOUND console errors even though
  // the download succeeded.
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
/** Shared preview used by the dialog: the same prepared SVG as real exports. */
async function createExportPreview(svgElement, state, selection = null, options = {}) {
  if (!svgElement || !hasExportContent(state)) {
    return { empty: true, url: "", width: 0, height: 0, outputWidth: 0, outputHeight: 0, bytes: 0 };
  }
  try {
    await assertExportable(state);
    const settings = exportOptionsFor(svgElement, options, state);
    const prepared = await prepareSvgForExport(svgElement, state, selection, settings);
    const limit = limitExportSize(prepared.width, prepared.height, settings.scale);
    return {
      empty: false,
      source: prepared.source,
      url: URL.createObjectURL(new Blob([prepared.source], { type: "image/svg+xml;charset=utf-8" })),
      width: prepared.width,
      height: prepared.height,
      outputWidth: limit.width,
      outputHeight: limit.height,
      limited: limit.reduced,
      notice: limit.notice,
      bytes: new Blob([prepared.source]).size
    };
  } catch (error) {
    return { empty: false, error: String(error.message || error) };
  }
}

export {
  createExportPreview,
  hasExportContent,
  copyImageToClipboard,
  exportDSL,
  exportJPG,
  exportJSON,
  exportPDF,
  exportPNG,
  exportSVG,
  exportWebP,
  EXPORT_DEFAULTS,
  normalizeExportOptions
};
