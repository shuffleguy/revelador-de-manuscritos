/**
 * Servidor estático mínimo para desenvolver no navegador (módulos ES e Web Worker
 * não funcionam abrindo o arquivo direto do disco). Sem dependências.
 * Uso: npm run dev  →  http://localhost:5173
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('src');
const port = Number(process.env.PORT) || 5173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(root, path));
    if (!file.startsWith(root)) throw Object.assign(new Error('fora da raiz'), { code: 'EACCES' });
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(await readFile(file));
  } catch {
    // Fora do aplicativo de computador o cliente do Neutralino não existe: devolve um vazio.
    if (req.url.startsWith('/lib/neutralino/')) return res.writeHead(200, { 'Content-Type': types['.js'] }).end('');
    res.writeHead(404).end('Não encontrado');
  }
}).listen(port, () => console.log(`Revelador em http://localhost:${port}`));
