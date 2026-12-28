// Real-browser check: node scripts/browser/smoke.mjs <chromium|firefox|webkit>
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import * as playwright from 'playwright';

const name = process.argv[2] ?? 'chromium';
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const base = `http://127.0.0.1:4179${process.env.GITHUB_ACTIONS ? '/aerion/' : '/'}`;
let browser;
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(base)).ok) break; } catch { /* starting */ } await new Promise(r => setTimeout(r, 250)); }
  browser = await playwright[name].launch(name === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : name === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false, 'webgl.enable-debug-renderer-info': false } } : {});
  for (const [lang, viewport, label] of [['es', { width: 1366, height: 768 }, 'Explorar'], ['en', { width: 390, height: 844 }, 'Explore'], ['de', { width: 360, height: 740 }, 'Auto'], ['fr', { width: 1024, height: 768 }, 'Explorer'], ['pt', { width: 1920, height: 1080 }, 'Explorar']]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}?lang=${lang}`);
    await page.getByRole('button', { name: label }).first().waitFor({ timeout: 30000 });
    await page.waitForFunction(() => !document.querySelector('.loader-letter'), null, { timeout: 30000 });
    assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      clipped: [...document.querySelectorAll('.headline-line')].filter(line => {
        const range = document.createRange(); range.selectNodeContents(line);
        return range.getBoundingClientRect().right > line.parentElement.getBoundingClientRect().right + 8;
      }).map(line => line.textContent),
    }));
    assert.ok(layout.overflow <= 0, `${lang}: page wider than the screen by ${layout.overflow}px`);
    assert.deepEqual(layout.clipped, [], `${lang}: clipped headlines`);
    // The 3D car either loads or the page explains itself; both are valid without a GPU.
    await page.waitForFunction(() => document.querySelector('.vehicle-fallback.opacity-0') || document.querySelector('.graphics-recovery'), null, { timeout: 90000 });
    const threeD = await page.evaluate(() => !document.querySelector('.graphics-recovery'));
    assert.deepEqual(errors.filter(message => !/WebGL|context/i.test(message)), [], `${lang}: page errors`);
    console.log(`PASS ${name} ${lang} ${viewport.width}x${viewport.height} — ${threeD ? '3D car loaded' : 'no WebGL here, recovery message shown'}`);
    await page.close();
  }
} finally {
  await browser?.close();
  try { process.kill(-server.pid); } catch { /* already closed */ }
}
