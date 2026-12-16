// One browser run of the browser version, against the built ui/dist-web and the
// fake model from serve.mjs: start page, share, ask, ring, black out (checked
// pixel by pixel in the sent picture), next, done, the floating window when the
// browser has it, and the example with no model call.
// Run: npm run build:web, then node --test test/web/e2e.playwright.mjs
// Set SPOTTER_CHROME to a Chromium binary to use another one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from './serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, '..', '..', 'test-results');
fs.mkdirSync(shots, { recursive: true });

const FLAGS = [
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--auto-select-desktop-capture-source=Entire screen',
  '--no-first-run',
];

test('start, share, ask, ring, black out, next, done, floating, and the example', async (t) => {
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

  // Start page: one primary button, the example running, the app link.
  await page.goto(srv.url + '/');
  await page.waitForSelector('text=Stuck on a screen?');
  assert.equal(await page.getByRole('link', { name: 'Get the app for Mac, Windows and Linux' }).getAttribute('href'), 'https://github.com/ergini/spotter/releases/latest');
  assert.equal(await page.getByRole('link', { name: 'Ergin' }).last().getAttribute('href'), 'https://ergini.com');
  await page.screenshot({ path: path.join(shots, '1-start.png') });

  // Share: the picker is granted by the fake flags. Chrome also opens the floating
  // window when it can, from the same click.
  const floatSupported = await page.evaluate(() => 'documentPictureInPicture' in window);
  await page.getByRole('button', { name: 'Share a window' }).click();
  await page.waitForSelector('canvas[role="img"]');
  await page.waitForFunction(() => document.querySelector('video') && true);
  await page.waitForTimeout(600);

  // Ask: the first move rings a box, the answer says where it is in words.
  await page.fill('input[aria-label="What do you want to do?"]', 'Add a VAT rate here');
  await page.click('button:has-text("Ask")');
  await page.waitForSelector('text=Open Settings, the gear at the top right.');
  assert.equal(await page.getByText('Top right', { exact: true }).count(), 1, 'the answer says where the spot is, in words');
  await page.screenshot({ path: path.join(shots, '2-ring.png') });

  // Black out the bottom left corner before the next picture is sent.
  await page.click('summary:has-text("More")');
  await page.click('button:has-text("Black out something")');
  const box = await page.locator('canvas[role="img"]').boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height - 4);
  await page.mouse.down();
  await page.mouse.move(box.x - 12, box.y - 12, { steps: 5 });
  await page.mouse.up();
  await page.click('button:has-text("Done blacking out")');

  await page.click('button:has-text("Next")');
  await page.waitForFunction(() => [...document.querySelectorAll('p')].some((p) => p.textContent === 'Choose Tax rates.'));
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
  assert.ok(dark < 12, `the blacked out area should be black in the sent picture, average was ${dark}`);

  // Done: the done line with the link appears, and Next is off.
  await page.click('button:has-text("Next")');
  await page.waitForSelector('text=Done.');
  assert.equal(await page.getByRole('button', { name: 'Next' }).isDisabled(), true);
  assert.equal(srv.state.calls, 3);
  await page.screenshot({ path: path.join(shots, '3-done.png') });

  // Floating window: when the browser has Document Picture-in-Picture, it is open
  // and carries the same controls. Without it, the page says Chrome or Edge is needed.
  if (floatSupported) {
    const floating = await page.evaluate(() => !!documentPictureInPicture.window);
    assert.equal(floating, true, 'the floating window opened with the share');
    const pipText = await page.evaluate(() => documentPictureInPicture.window.document.body.innerText);
    assert.ok(pipText.includes('Next') && pipText.includes('Stop'), 'the floating window has Next and Stop');

    // Closed by the person: the page brings it back with one button.
    await page.evaluate(() => documentPictureInPicture.window.close());
    await page.waitForSelector('button:has-text("Show the floating window")');
    await page.click('button:has-text("Show the floating window")');
    await page.waitForFunction(() => !!documentPictureInPicture.window);
  } else {
    assert.equal(await page.getByText('Floating needs Chrome or Edge 116 or newer').count(), 1, 'the page says Chrome or Edge is needed');
  }

  // Try it: the example, scripted, nothing sent. Two moves by clicking the ringed
  // thing itself, the rest with Next.
  const tryPage = await context.newPage();
  tryPage.on('pageerror', (e) => errors.push(String(e)));
  await tryPage.goto(srv.url + '/#example');
  await tryPage.waitForSelector('text=You asked');
  await tryPage.click('nav span:has-text("Settings")');
  await tryPage.click('[data-target="demo-tax"]');
  await tryPage.waitForSelector('text=Press Add rate.');
  await tryPage.waitForTimeout(700);
  await tryPage.screenshot({ path: path.join(shots, '4-example.png') });
  await tryPage.click('button:has-text("Next")');
  await tryPage.click('button:has-text("Next")');
  await tryPage.waitForSelector('text=Done.');
  await tryPage.screenshot({ path: path.join(shots, '5-example-done.png') });
  assert.equal(srv.state.calls, 3, 'the example must not call the model');

  assert.deepEqual(errors, [], 'no page errors');
});
