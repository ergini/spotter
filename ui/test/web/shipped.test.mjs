import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const html = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8');

test('the CSP only lets the app reach its providers and localhost', () => {
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const connect = csp.split(';').find((d) => d.trim().startsWith('connect-src')).trim();
  assert.equal(connect, "connect-src 'self' https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com https://openrouter.ai http://localhost:* http://127.0.0.1:*");
  assert.ok(!/default-src[^;]*https?:/.test(csp));
  assert.ok(!csp.includes('unsafe-'));
});

test('the built page loads nothing from another host, and uses relative paths', (t) => {
  const dist = path.join(root, 'dist-web');
  if (!fs.existsSync(path.join(dist, 'index.html'))) return t.skip('run npm run build:web first');
  const built = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const refs = built.match(/(?:src|href)="[^"]+"/g) || [];
  for (const r of refs) assert.ok(!/^(src|href)="(https?:)?\/\//.test(r), `absolute reference: ${r}`);
  assert.ok(!/(?:src|href)="\//.test(built), 'no root-relative references');
  const external = built.match(/https?:\/\/[^"'\s)]+/g) || [];
  const allowed = external.filter((u) => !/ergini\.com|github\.com|w3\.org|react\.dev|base-ui\.com|localhost|127\.0\.0\.1|aistudio\.google\.com|platform\.(claude|openai)\.com|api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com|openrouter\.ai/.test(u));
  assert.deepEqual(allowed, []);
  const css = fs.readdirSync(path.join(dist, 'assets')).filter((f) => f.endsWith('.css'));
  for (const f of css) {
    const text = fs.readFileSync(path.join(dist, 'assets', f), 'utf8');
    assert.ok(!/url\(\s*["']?https?:/.test(text), `remote url in ${f}`);
  }
});

test('no em dash or en dash in the shipped files', () => {
  const dirs = ['web', 'src/web'];
  const files = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(html|css|tsx?|js|mjs|svg)$/.test(f.name) && !p.includes('/test/')) files.push(p);
    }
  };
  for (const d of dirs) walk(path.join(root, d));
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    assert.ok(!/[–—]/.test(text), `dash found in ${path.relative(root, f)}`);
  }
});
