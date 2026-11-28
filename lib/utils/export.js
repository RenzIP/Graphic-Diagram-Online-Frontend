// P7 export options. Defaults preserve the frozen P0-P6 behaviour exactly:
// 2x raster, transparent except JPG (which cannot store alpha), 40px margin.
// `background: null` means transparent (no canvas fill).
import { getNodeBounds } from './bounds.js';
import { getVisibleNodes } from './containers.js';

const EXPORT_MAX_DIMENSION = 16384;

const EXPORT_DEFAULTS = { scale: 2, background: null, margin: 40 };

function normalizeExportOptions(options) {
  const scale = Number(options?.scale);
  return {
    scale: [1, 2, 3].includes(scale) ? scale : EXPORT_DEFAULTS.scale,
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

function exportOptionsFor(svgElement, options) {
  const settings = normalizeExportOptions(options);
  settings.background = resolveExportBackground(svgElement, options, settings);
  settings.backgroundColor = settings.background;
  return settings;
}

async function exportPNG(svgElement, state, filename = "diagram.png", selection = null, options = {}) {
  const settings = exportOptionsFor(svgElement, options);
  const { svg: preparedSvg, width, height } = prepareSvgForExport(svgElement, state, selection, settings);
  await exportRaster(preparedSvg, width, height, filename, "image/png", settings.background, settings);
}
async function exportJPG(svgElement, state, filename = "diagram.jpg", selection = null, options = {}) {
  const settings = exportOptionsFor(svgElement, options);
  settings.backgroundColor = "#ffffff";
  const { svg: preparedSvg, width, height } = prepareSvgForExport(svgElement, state, selection, settings);
  // JPEG has no alpha channel: always composite onto white, even when the user
  // asked for a transparent background elsewhere.
  await exportRaster(preparedSvg, width, height, filename, "image/jpeg", "#ffffff", settings);
}
async function exportWebP(svgElement, state, filename = "diagram.webp", selection = null, options = {}) {
  const settings = exportOptionsFor(svgElement, options);
  const { svg: preparedSvg, width, height } = prepareSvgForExport(svgElement, state, selection, settings);
  await exportRaster(preparedSvg, width, height, filename, "image/webp", settings.background, settings);
}
function exportSVG(svgElement, state, filename = "diagram.svg", selection = null, options = {}) {
  const { svg: preparedSvg } = prepareSvgForExport(svgElement, state, selection, exportOptionsFor(svgElement, options));
  const serializer = new XMLSerializer();
  let source = serializer.serializeToString(preparedSvg);
  if (!source.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)) {
    source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  downloadBlob(blob, filename);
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
      fill: computed.color || "#e2e8f0",
      fontFamily: exportFontFamily(computed.fontFamily),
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

function prepareSvgForExport(originalSvg, state, selection, options = EXPORT_DEFAULTS) {
  // 1. Capture label styles from the LIVE DOM *before* cloning.
  const labelData = captureLabelData(originalSvg);

  const clone = originalSvg.cloneNode(true);

  // 2. Embed CSS so any leftover Tailwind classes on shapes/strokes still resolve.
  let cssText = "";
  for (const styleSheet of document.styleSheets) {
    try {
      for (const rule of styleSheet.cssRules) {
        cssText += rule.cssText + "\n";
      }
    } catch (e) {
      // Ignore CORS errors for external stylesheets
    }
  }
  const defs =
    clone.querySelector("defs") ||
    document.createElementNS("http://www.w3.org/2000/svg", "defs");
  if (!clone.querySelector("defs")) clone.prepend(defs);
  const styleEl = document.createElementNS("http://www.w3.org/2000/svg", "style");
  styleEl.textContent = cssText;
  defs.appendChild(styleEl);

  // 3. Remove UI-only elements so they don't appear in the export.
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

  // 3b. Make the clone independent of the host document's theme tokens.
  resolveCloneTheme(originalSvg, clone);

  // 4. Convert shape-label foreignObjects into reliable SVG <text> elements,
  //    then drop any remaining foreignObjects (edit textareas + connector handles).
  convertLabelsToText(clone, labelData);
  clone.querySelectorAll("foreignObject").forEach((fo) => fo.remove());
  filterExportSelection(clone, selection);

  // 5. Reset pan/zoom transform — we re-derive a tight viewBox below.
  const contentGroup = clone.querySelector("g[transform]");
  if (contentGroup) {
    contentGroup.setAttribute("transform", "");
  }

  // 6. Compute a tight viewBox from visible, rotated node bounds plus any
  //    manually placed edge waypoints, so nothing is cropped or padded away.
  const padding = Number.isFinite(options?.margin) ? options.margin : EXPORT_DEFAULTS.margin;
  const boundsPoints = [];
  getVisibleNodes(state || {}).forEach((node) => {
    const box = getNodeBounds(node);
    boundsPoints.push([box.x, box.y], [box.x + box.width, box.y + box.height]);
  });
  (Array.isArray(state?.edges) ? state.edges : []).forEach((edge) => {
    const waypoints = Array.isArray(edge?.waypoints) ? edge.waypoints : [];
    waypoints.forEach((point) => {
      if (Number.isFinite(Number(point?.x)) && Number.isFinite(Number(point?.y))) {
        boundsPoints.push([Number(point.x), Number(point.y)]);
      }
    });
  });
  let x = 0;
  let y = 0;
  let w = originalSvg.clientWidth || 1;
  let h = originalSvg.clientHeight || 1;
  if (boundsPoints.length) {
    const xs = boundsPoints.map((point) => point[0]);
    const ys = boundsPoints.map((point) => point[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    x = minX - padding;
    y = minY - padding;
    w = Math.max(1, maxX - minX + padding * 2);
    h = Math.max(1, maxY - minY + padding * 2);
  }
  clone.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  clone.setAttribute("width", `${w}`);
  clone.setAttribute("height", `${h}`);
  clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
  // Ensure the export rasterizer composites cleanly on top of any background.
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  if (options?.backgroundColor) {
    const background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    background.setAttribute("x", String(x));
    background.setAttribute("y", String(y));
    background.setAttribute("width", String(w));
    background.setAttribute("height", String(h));
    background.setAttribute("fill", options.backgroundColor);
    background.setAttribute("data-gradiol-export-background", "true");
    clone.insertBefore(background, defs.nextSibling);
  }
  return { svg: clone, width: w, height: h };
}
function serializeForRaster(svgElement) {
  const serializer = new XMLSerializer();
  let source = serializer.serializeToString(svgElement);
  if (!source.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)) {
    source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return new Blob([source], { type: "image/svg+xml;charset=utf-8" });
}

function rasterToCanvas(svgElement, width, height, settings, bgColor) {
  return new Promise((resolve, reject) => {
    const svgUrl = URL.createObjectURL(serializeForRaster(svgElement));
    const img = new Image();
    const cleanup = () => URL.revokeObjectURL(svgUrl);
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const requestedScale = settings?.scale ?? EXPORT_DEFAULTS.scale;
        const largestSide = Math.max(1, width, height);
        const scale = Math.max(0.01, Math.min(requestedScale, EXPORT_MAX_DIMENSION / largestSide));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas 2D context unavailable");
        ctx.scale(scale, scale);
        if (bgColor) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        cleanup();
        resolve(canvas);
      } catch (error) {
        cleanup();
        reject(error);
      }
    };
    img.onerror = () => {
      cleanup();
      reject(new Error("SVG rasterization failed"));
    };
    img.src = svgUrl;
  });
}

function canvasToBlob(canvas, mimeType) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? null), mimeType, 0.95));
}

async function exportRaster(svgElement, width, height, filename, mimeType, bgColor, settings) {
  try {
    const canvas = await rasterToCanvas(svgElement, width, height, settings, bgColor);
    const blob = await canvasToBlob(canvas, mimeType);
    if (blob) downloadBlob(blob, filename);
  } catch (error) {
    console.error("Export failed", error);
    throw error;
  }
}

/** P7 direct PDF download. The "Cetak" print command stays in the registry. */
async function exportPDF(svgElement, state, filename = "diagram.pdf", selection = null, options = {}) {
  const settings = exportOptionsFor(svgElement, options);
  settings.backgroundColor = settings.background || "#ffffff";
  const { svg: preparedSvg, width, height } = prepareSvgForExport(svgElement, state, selection, settings);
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
      compress: true
    });
    doc.addImage(png, "PNG", 0, 0, pageWidth, pageHeight);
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
    const settings = exportOptionsFor(svgElement, options);
    const { svg: preparedSvg, width, height } = prepareSvgForExport(svgElement, state, selection, settings);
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
  URL.revokeObjectURL(url);
}
export {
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
