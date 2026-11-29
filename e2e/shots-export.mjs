// W11 visual samples: eight real downloads from the live browser pipeline.
// Output is intentionally git-ignored under e2e/screens/export/.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const outDir = new URL('./screens/export/', import.meta.url);
mkdirSync(outDir, { recursive: true });

const response = await fetch(`${config.apiUrl}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: config.email, password: config.password })
});
const session = await response.json();
if (!session.token) throw new Error('dev login failed');

const { browser } = await launchBrowser();
const formats = ['png', 'jpg', 'svg', 'pdf'];
let saved = 0;
try {
  for (const theme of ['dark', 'light']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    await context.addCookies([{ name: 'auth_token', value: session.token, url: origin, sameSite: 'Lax' }]);
    await context.addInitScript(({ token, theme: applied }) => {
      localStorage.setItem('auth_token', token);
      localStorage.setItem('user_settings', JSON.stringify({ schemaVersion: 1, theme: applied, autoSave: false }));
    }, { token: session.token, theme });
    const page = await context.newPage();
    await page.goto(`${origin}/editor/${config.documentId}`, { waitUntil: 'networkidle', timeout: 60000 });
    for (const format of formats) {
      await page.getByTitle('Ekspor Diagram').first().click();
      await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
      await page.locator('[data-testid="editor-export-scale"]').selectOption('2');
      await page.locator('[data-testid="editor-export-background"]').selectOption('theme');
      await page.locator('[data-testid="editor-export-margin"]').fill('40');
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 20000 }),
        page.locator(`[data-testid="editor-export-format-${format}"]`).click()
      ]);
      await download.saveAs(fileURLToPath(new URL(`${theme}-${format}.${format}`, outDir)));
      saved += 1;
      console.log(`saved ${theme}-${format}.${format}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(`W11 export samples saved: ${saved}`);
