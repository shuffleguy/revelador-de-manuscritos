import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildPrecache } from '../../scripts/precache.mjs';

const root = fileURLToPath(new URL('../../src/', import.meta.url));

test('o pré-cache inclui o app inteiro e deixa de fora o que não deve', async () => {
  const { version, files } = await buildPrecache(root);
  assert.match(version, /^[0-9a-f]{12}$/);
  for (const f of ['./', 'index.html', 'manifest.webmanifest', 'app/main.js', 'app/workers/processing.worker.js', 'vendor/jspdf.umd.min.js']) {
    assert.ok(files.includes(f), f);
  }
  assert.ok(!files.some((f) => f.startsWith('lib/') || f === 'sw.js' || f === 'precache.js'));
});

test('a versão do pré-cache é estável enquanto os arquivos não mudam', async () => {
  assert.equal((await buildPrecache(root)).version, (await buildPrecache(root)).version);
});
