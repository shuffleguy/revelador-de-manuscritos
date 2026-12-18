/**
 * Service worker: deixa o Revelador funcionar offline depois da primeira visita.
 * A lista de arquivos e a versão vêm de precache.js, gerado por scripts/precache.mjs
 * a cada publicação; quando ela muda, o navegador instala a versão nova sozinho.
 */
try {
  importScripts('precache.js');
} catch {
  self.PRECACHE = { version: 'dev', files: [] };
}

const CACHE = `revelador-${self.PRECACHE.version}`;
/** Sem lista gerada (desenvolvimento): sempre busca da rede primeiro, para não servir arquivos velhos. */
const NETWORK_FIRST = self.PRECACHE.version === 'dev';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(self.PRECACHE.files);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('revelador-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // O cliente do Neutralino só existe no aplicativo de computador; na web, devolve um script vazio.
  if (url.pathname.includes('/lib/neutralino/')) {
    event.respondWith(new Response('', { headers: { 'Content-Type': 'text/javascript' } }));
    return;
  }
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = NETWORK_FIRST ? null : await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) {
        const fallback = await cache.match(request, { ignoreSearch: true });
        if (fallback) return fallback;
        if (request.mode === 'navigate') {
          const page = (await cache.match('index.html')) || (await cache.match('./'));
          if (page) return page;
        }
        throw error;
      }
    })(),
  );
});
