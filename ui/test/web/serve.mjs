// Serves the built browser version (ui/dist-web), plus a fake model at /api/chat
// for the browser test. The fake replies with three scripted moves, the last one done.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist-web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const SCRIPT = [
  { say: 'Open Settings, the gear at the top right.', target: { x: 1000, y: 20, w: 60, h: 40 }, label: 'Settings', done: false, question: null },
  { say: 'Choose Tax rates.', target: { x: 20, y: 10, w: 9999, h: 60 }, label: 'Tax rates', done: false, question: null },
  { say: 'Saved. The rate is on the list now.', target: null, label: '', done: true, question: null },
];

export function startServer(port = 0) {
  const state = { calls: 0, lastBody: null };
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/chat') {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        state.lastBody = JSON.parse(raw);
        const reply = SCRIPT[Math.min(state.calls, SCRIPT.length - 1)];
        state.calls += 1;
        res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
        res.end(JSON.stringify({ message: { role: 'assistant', content: JSON.stringify(reply) } }));
      });
      return;
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }).end();
      return;
    }
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(root + path.sep)) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const { port: p } = server.address();
      resolve({ url: `http://127.0.0.1:${p}`, state, close: () => new Promise((r) => server.close(r)) });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startServer(Number(process.env.PORT || 5180));
  console.log(`Spotter at ${s.url}`);
}
