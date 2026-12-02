// Minimal static file server for game/ on localhost:8080 (Node 22 standard library only).

import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 8080;
const GAME_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), 'game');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
};

function resolveAssetPath(rawUrl: string): string | null {
  const pathname = (rawUrl.split('?')[0] || '/').replace(/^\/+/, '');
  const relative = pathname === '' ? 'index.html' : decodeURIComponent(pathname);
  const fullPath = resolve(GAME_ROOT, relative);
  if (fullPath !== GAME_ROOT && !fullPath.startsWith(`${GAME_ROOT}/`)) {
    return null;
  }
  return fullPath;
}

const server = createServer((req, res) => {
  const target = resolveAssetPath(req.url || '/');
  if (!target) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let filePath = target;
  try {
    const info = statSync(filePath);
    if (info.isDirectory()) {
      filePath = join(filePath, 'index.html');
    }
    const body = readFileSync(filePath);
    const mime = MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Serving game/ on ${HOST}:${PORT}`);
});
