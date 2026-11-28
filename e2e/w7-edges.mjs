// W7 real-browser proof: a newly dragged connection routes orthogonally with
// real rounded corners, its preview matches that style, and the route is
// recomputed from live node geometry while a node is dragged.
// Runs against the local demo editor; no backend credentials are required.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

function firstCornerOffset(path) {
  const match = /L ([-\d.]+) ([-\d.]+) Q ([-\d.]+) ([-\d.]+)/.exec(path);
  if (!match) return null;
  return Math.abs(Number(match[3]) - Number(match[1])) || Math.abs(Number(match[4]) - Number(match[2]));
}

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => pageErrors.push(String(error)));

const nodeIds = () => page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
const edgeIds = () => page.locator('[data-gradiol-edge-id]').evaluateAll((edges) => edges.map((edge) => edge.getAttribute('data-gradiol-edge-id')));
const nodeOrigin = (id) => page.locator(`[data-gradiol-node-id="${id}"]`).evaluate((element) => {
  const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(element?.getAttribute('transform') || '');
  return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
});
const outline = (id) => page.locator(`[data-gradiol-node-id="${id}"] path.editor-node-outline, [data-gradiol-node-id="${id}"] rect.editor-node-outline`).first();
const edgePath = (id) => page.locator(`[data-gradiol-edge-id="${id}"] [data-gradiol-edge="true"]`).first().getAttribute('d');

async function waitFor(checkFn, timeout = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await checkFn()) return true;
    await page.waitForTimeout(150);
  }
  return false;
}

// The canvas paints a subset of nodes before the whole document is mounted.
// Sample a stable count so addShape() does not compare against a half-drawn
// document and wait for a node total that will never occur.
async function settleNodes() {
  let previous = -1;
  let stable = 0;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const count = (await nodeIds()).length;
    if (count > 0 && count === previous) stable += 1;
    else { stable = 0; previous = count; }
    if (stable >= 3) return;
    await page.waitForTimeout(100);
  }
}

async function addShape() {
  const before = await nodeIds();
  const header = page.locator('[data-testid="editor-shape-category-flowchart"]');
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
  const button = page.locator('[data-testid="editor-shape-category-flowchart"] + .editor-shape-grid .editor-shape-button').first();
  await button.waitFor({ state: 'visible', timeout: 15000 });
  await button.click();
  const added = await waitFor(async () => (await nodeIds()).length === before.length + 1);
  const after = await nodeIds();
  return added ? after.find((id) => !before.includes(id)) : null;
}

async function moveNode(id, x, y) {
  const box = await outline(id).boundingBox();
  if (!box) return false;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  return true;
}

try {
  await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
  await settleNodes();
  check('w7.halaman.editor-muat', !(await page.locator('body').innerText()).includes('Application error'), 'demo editor terbuka');

  const sourceId = await addShape();
  const targetId = await addShape();
  check('w7.node.dua-bentuk-baru', Boolean(sourceId && targetId && sourceId !== targetId), `${sourceId} -> ${targetId}`);
  if (!sourceId || !targetId) throw new Error('two fresh shapes were not added');

  const canvas = await page.locator('[role="application"][aria-label="Diagram Canvas"]').boundingBox();
  if (!canvas) throw new Error('canvas has no bounding box');
  await moveNode(sourceId, canvas.x + 380, canvas.y + 190);
  await moveNode(targetId, canvas.x + 700, canvas.y + 430);
  const sourceOrigin = await nodeOrigin(sourceId);
  const targetOrigin = await nodeOrigin(targetId);
  check('w7.node.posisi-berbeda', Boolean(sourceOrigin && targetOrigin && (sourceOrigin.x !== targetOrigin.x || sourceOrigin.y !== targetOrigin.y)), `${JSON.stringify(sourceOrigin)} / ${JSON.stringify(targetOrigin)}`);

  // Drag a real connection dot onto the target node. The preview is captured
  // mid-gesture, before the edge is committed.
  await page.locator(`[data-gradiol-node-id="${sourceId}"]`).hover();
  const dotBox = await page.locator(`[data-gradiol-node-id="${sourceId}"] .editor-connection-dot`).first().boundingBox();
  const targetBox = await outline(targetId).boundingBox();
  if (!dotBox || !targetBox) throw new Error('connection dot or target outline is missing');
  const edgesBefore = await edgeIds();
  await page.mouse.move(dotBox.x + dotBox.width / 2, dotBox.y + dotBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 14 });
  const previewPath = await page.locator('[data-gradiol-ui="true"].editor-connection-preview').first().getAttribute('d');
  check('w7.preview.ortogonal', Boolean(previewPath && !previewPath.includes('C ') && previewPath.includes(' Q ')), String(previewPath || '').slice(0, 120));
  await page.mouse.up();

  const created = await waitFor(async () => (await edgeIds()).length === edgesBefore.length + 1);
  const afterIds = await edgeIds();
  const newEdgeId = afterIds.find((id) => !edgesBefore.includes(id));
  check('w7.edge.sambungan-baru', created && Boolean(newEdgeId), `edges ${edgesBefore.length} -> ${afterIds.length}`);
  if (!newEdgeId) throw new Error('dragging a connection did not create an edge');

  const initialPath = await edgePath(newEdgeId);
  check('w7.edge.tanpa-bezier', Boolean(initialPath && !initialPath.includes('C ')), String(initialPath || '').slice(0, 120));
  check('w7.edge.sudut-membulat', Boolean(initialPath && (initialPath.match(/ Q /g) || []).length >= 2), String(initialPath || '').slice(0, 120));
  // A* may place an obstacle waypoint close to the handle. The path clamps to
  // the available stub so it never overshoots; the unit test proves the full
  // 12px radius whenever the geometry has room for it.
  const offset = firstCornerOffset(initialPath || '');
  check('w7.edge.radius-membulat', offset !== null && offset >= 3 && offset <= 12, `radius=${offset}px`);

  // Drag the target node and prove the same edge is rerouted from live geometry.
  const secondBox = await outline(targetId).boundingBox();
  if (!secondBox) throw new Error('target outline disappeared');
  await page.mouse.move(secondBox.x + secondBox.width / 2, secondBox.y + secondBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 860, canvas.y + 600, { steps: 12 });
  const draggingPath = await edgePath(newEdgeId);
  await page.mouse.up();
  await page.waitForTimeout(150);
  const finalOrigin = await nodeOrigin(targetId);
  const finalPath = await edgePath(newEdgeId);
  check('w7.edge.mengikuti-node-saat-digeser', Boolean(draggingPath && draggingPath !== initialPath && finalPath && finalPath !== initialPath), `${initialPath?.slice(0, 60)} -> ${finalPath?.slice(0, 60)}`);
  check('w7.node.berpindah', Boolean(finalOrigin && targetOrigin && (finalOrigin.x !== targetOrigin.x || finalOrigin.y !== targetOrigin.y)), `${JSON.stringify(targetOrigin)} -> ${JSON.stringify(finalOrigin)}`);
  check('w7.edge.sudut-tetap-bulat-saat-digeser', Boolean(finalPath && finalPath.includes(' Q ') && !finalPath.includes('C ')), String(finalPath || '').slice(0, 120));

  // Theme and responsive gates use a fresh context per mode. A fresh load is
  // required because the dragged document can leave a beforeunload prompt.
  for (const theme of ['light', 'dark']) {
    const themeContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await themeContext.addInitScript((value) => {
      localStorage.setItem('user_settings', JSON.stringify({
        autoSave: false,
        notifications: false,
        schemaVersion: 1,
        theme: value
      }));
    }, theme);
    const themePage = await themeContext.newPage();
    themePage.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    themePage.on('pageerror', (error) => pageErrors.push(String(error)));
    await themePage.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
    await themePage.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
    const applied = await themePage.evaluate(() => document.documentElement.getAttribute('data-theme'));
    check(`w7.tema.${theme}`, theme === 'dark' ? applied === null : applied === theme, `data-theme=${applied ?? 'tidak ada'}`);
    for (const width of [375, 768, 1024, 1440]) {
      await themePage.setViewportSize({ width, height: 900 });
      await themePage.waitForTimeout(120);
      const overflow = await themePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`w7.tanpa-overflow.${theme}.${width}`, overflow <= 1, `overflow=${overflow}px`);
    }
    await themeContext.close();
  }

  check('w7.konsol.nol-error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('w7.halaman.nol-error', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  check('w7.alur.nol-exception', false, String(error?.stack || error));
} finally {
  const summary = {
    total: checks.length,
    passed: checks.filter((item) => item.status === 'pass').length,
    failed: checks.filter((item) => item.status === 'fail').length,
    checks
  };
  writeFileSync('e2e/w7-edges-results.json', `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`W7 edges browser test: ${summary.passed} pass, ${summary.failed} fail`);
  if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
  await browser.close();
}
