// One browser run: share, ask, ring, zoom, cover (checked pixel by pixel in the
// sent picture), next, done, then try-it mode. Uses the fake model from serve.mjs.
// Locally, set SPOTTER_CHROME to a Chromium binary; in CI Playwright's own one is used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from './serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, '..', 'test-results');
fs.mkdirSync(shots, { recursive: true });

const FLAGS = [
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--auto-select-desktop-capture-source=Entire screen',
  '--no-first-run',
];

test('share, ask, ring, cover, next, done, and try it', async (t) => {
  const srv = await startServer(0);
  t.after(() => srv.close());
  const browser = await chromium.launch({
    executablePath: process.env.SPOTTER_CHROME || undefined,
    headless: true,
    args: process.env.CI && process.platform === 'linux' ? [...FLAGS, '--no-sandbox'] : FLAGS,
  });
  t.after(() => browser.close());

  const context = await browser.newContext({ viewport: { width: 1200, height: 860 } });
  await context.addInitScript((base) => {
    sessionStorage.setItem('spotter.settings', JSON.stringify({
      provider: 'ollama', key: '', model: 'fake', baseUrl: base, remember: false,
    }));
  }, srv.url);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(srv.url + '/');
  await page.click('#btn-share');
  await page.waitForSelector('#work:not([hidden])');
  await page.waitForFunction(() => document.getElementById('video').readyState >= 2);

  // Ask: the first move rings a box and shows the zoom.
  await page.fill('#ask-text', 'Add a VAT rate here');
  await page.click('#ask button[type="submit"]');
  await page.waitForSelector('#ring:not([hidden])');
  assert.equal(await page.textContent('#say'), 'Open Settings, the gear at the top right.');
  assert.equal(await page.isVisible('#zoom'), true);
  await page.screenshot({ path: path.join(shots, '1-ring.png') });

  // Cover the left part before the next picture is sent.
  await page.click('#more summary');
  await page.click('#btn-cover');
  const box = await page.locator('#covers').boundingBox();
  // From the middle out past the corner: the block stops at the picture's edge.
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height - 4);
  await page.mouse.down();
  await page.mouse.move(box.x - 12, box.y - 12, { steps: 5 });
  await page.mouse.up();
  await page.click('#btn-cover');
  assert.equal(await page.locator('#covers .cover').count(), 1, 'one cover area is drawn');

  // Next: the second picture arrives with its left part black, and the
  // out-of-bounds box is clamped so the ring stays on the picture.
  await page.click('#btn-next');
  await page.waitForFunction(() => document.getElementById('say').textContent === 'Choose Tax rates.');
  const sent = srv.state.lastBody.messages[1].images[0];
  const dark = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const part = ctx.getImageData(0, 0, Math.floor(img.width * 0.4), img.height).data;
    let sum = 0;
    for (let i = 0; i < part.length; i += 4) sum += (part[i] + part[i + 1] + part[i + 2]) / 3;
    return sum / (part.length / 4);
  }, sent);
  assert.ok(dark < 12, `covered area should be black, average was ${dark}`);
  await page.screenshot({ path: path.join(shots, '2-next.png') });

  // Done: no ring, the done line with the link appears.
  await page.click('#btn-next');
  await page.waitForSelector('#done:not([hidden])');
  assert.equal(await page.isHidden('#ring'), true);
  assert.equal(await page.isDisabled('#btn-next'), true);
  assert.equal(await page.locator('#done a').last().getAttribute('href'), 'https://ergini.com/spotter#work');
  assert.equal(srv.state.calls, 3);
  await page.screenshot({ path: path.join(shots, '3-done.png') });

  // Try it, no key, no network: the scripted run walks the example screen.
  const tryPage = await context.newPage();
  await tryPage.goto(srv.url + '/');
  await tryPage.click('#btn-try');
  await tryPage.waitForSelector('#ring:not([hidden])');
  // Two moves by clicking the ringed thing itself, two with Next.
  await tryPage.waitForTimeout(700);
  await tryPage.screenshot({ path: path.join(shots, '4-try-it.png') });
  await tryPage.click('#demo-settings');
  await tryPage.click('#demo-tax');
  await tryPage.waitForSelector('#demo-add');
  await tryPage.waitForTimeout(700);
  const ring = await tryPage.locator('#ring').boundingBox();
  const add = await tryPage.locator('#demo-add').boundingBox();
  assert.ok(ring.x < add.x && ring.y < add.y && ring.x + ring.width > add.x + add.width && ring.y + ring.height > add.y + add.height, 'the ring goes around the button');
  await tryPage.click('#btn-next');
  await tryPage.click('#btn-next');
  await tryPage.waitForSelector('#done:not([hidden])');
  await tryPage.screenshot({ path: path.join(shots, '5-try-it-done.png') });
  assert.equal(srv.state.calls, 3, 'try it must not call the model');

  assert.deepEqual(errors, [], 'no page errors');
});
