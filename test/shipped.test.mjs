import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('the CSP only lets the app reach its providers and localhost', () => {
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const connect = csp.split(';').find((d) => d.trim().startsWith('connect-src')).trim();
  assert.equal(connect, "connect-src 'self' https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com https://openrouter.ai http://localhost:* http://127.0.0.1:*");
  assert.ok(!/default-src[^;]*https?:/.test(csp));
  assert.ok(!csp.includes('unsafe-'));
});

test('no script, style or font loads from another host', () => {
  const external = html.match(/(?:src|href)="(https?:\/\/[^"]+)"/g) || [];
  const allowed = external.filter((m) => !/ergini\.com|github\.com/.test(m));
  assert.deepEqual(allowed, []);
});

test('no em dash or en dash in the shipped files', () => {
  const files = ['index.html', 'styles.css', ...fs.readdirSync(path.join(root, 'js')).map((f) => 'js/' + f)];
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    assert.ok(!/[–—]/.test(text), `dash found in ${f}`);
  }
});
