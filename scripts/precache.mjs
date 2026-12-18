/**
 * Gera src/precache.js com a lista de arquivos do app e uma versão (hash do conteúdo),
 * usada pelo service worker para funcionar offline e se atualizar sozinho.
 * Uso: node scripts/precache.mjs
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Arquivos que não entram no pré-cache. */
const EXCLUDE = [/^lib\//, /^precache\.js$/, /^sw\.js$/];

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(path)));
    else out.push(path);
  }
  return out;
}

/**
 * @param {string} root pasta servida (src)
 * @returns {Promise<{version: string, files: string[]}>}
 */
export async function buildPrecache(root) {
  const paths = (await walk(root))
    .map((p) => relative(root, p).split(sep).join('/'))
    .filter((p) => !EXCLUDE.some((re) => re.test(p)))
    .sort();
  const hash = createHash('sha256');
  for (const p of paths) {
    hash.update(p);
    hash.update(await readFile(join(root, p)));
  }
  return { version: hash.digest('hex').slice(0, 12), files: ['./', ...paths] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../src/', import.meta.url));
  const manifest = await buildPrecache(root);
  await writeFile(join(root, 'precache.js'), `self.PRECACHE = ${JSON.stringify(manifest, null, 2)};\n`);
  console.log(`precache.js: ${manifest.files.length} arquivos, versão ${manifest.version}`);
}
