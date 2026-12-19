import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProcessingSession } from '../../src/app/services/ProcessingSession.js';
import { regionAround, variantsFor } from '../../src/app/domain/inspection/variants.js';
import { cropRaster } from '../../src/app/domain/imaging/crop.js';
import { Raster } from '../../src/app/domain/imaging/Raster.js';

/** Página clara com riscos escuros e um degradê colorido. */
function scene(width = 600, height = 400) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const ink = y % 40 < 4 && x % 23 < 15 ? 120 : 0;
      rgba[i] = 220 - ink;
      rgba[i + 1] = 205 - ink + (x / width) * 20;
      rgba[i + 2] = 180 - ink;
      rgba[i + 3] = 255;
    }
  }
  return { width, height, rgba };
}

test('a área do mosaico fica dentro da imagem, mesmo tocando na borda', () => {
  for (const point of [[0, 0], [599, 399], [300, 200]]) {
    const r = regionAround(point, 600, 400);
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 600 && r.y + r.height <= 400);
    assert.ok(r.width >= 240 && r.height >= 90);
  }
});

test('imagem cinza troca a cor falsa pela variante de nitidez', () => {
  assert.deepEqual(variantsFor(true).map((v) => v.id), ['contraste', 'corfalsa', 'pb', 'negativo']);
  assert.deepEqual(variantsFor(false).map((v) => v.id), ['contraste', 'nitidez', 'pb', 'negativo']);
});

test('recorte copia os pixels certos', () => {
  const r = Raster.fromGray(4, 3, Float32Array.from({ length: 12 }, (_, i) => i));
  assert.deepEqual([...cropRaster(r, { x: 1, y: 1, width: 2, height: 2 }).gray], [5, 6, 9, 10]);
});

test('o mosaico devolve o trecho original e uma imagem por variante, todas do mesmo tamanho', () => {
  const session = new ProcessingSession();
  const { width, height, rgba } = scene();
  session.loadDocument(width, height, rgba);
  const rect = regionAround([300, 200], width, height);
  const result = session.processRegion({ geometry: null, rect, params: {}, variants: variantsFor(true) });
  assert.deepEqual(result.rect, rect);
  assert.equal(result.original.rgba.length, rect.width * rect.height * 4);
  assert.equal(result.variants.length, 4);
  for (const v of result.variants) assert.equal(v.rgba.length, rect.width * rect.height * 4);
  const negative = result.variants.find((v) => v.id === 'negativo').rgba;
  const mean = (a) => a.reduce((s, x, i) => (i % 4 === 3 ? s : s + x), 0) / (a.length * 0.75);
  assert.ok(mean(negative) < mean(result.original.rgba), 'o negativo escurece o fundo claro');
});

test('o mosaico respeita o recorte com perspectiva', () => {
  const session = new ProcessingSession();
  const { width, height, rgba } = scene();
  session.loadDocument(width, height, rgba);
  const geometry = { corners: [[50, 40], [550, 40], [550, 360], [50, 360]] };
  const page = session.renderOriginal(geometry);
  const rect = regionAround([page.width / 2, page.height / 2], page.width, page.height);
  const result = session.processRegion({ geometry, rect, params: {}, variants: variantsFor(true).slice(0, 1) });
  const row = rect.y * page.width + rect.x;
  assert.deepEqual([...result.original.rgba.slice(0, 4)], [...page.rgba.slice(row * 4, row * 4 + 4)]);
});

test('a seleção arrastada vale em qualquer direção, fica dentro da imagem e ignora arrastes mínimos', async () => {
  const { selectionBetween } = await import('../../src/app/domain/inspection/variants.js');
  assert.deepEqual(selectionBetween([300, 220], [100, 120], 600, 400), { x: 100, y: 120, width: 200, height: 100 });
  assert.deepEqual(selectionBetween([-50, -10], [700, 90], 600, 400), { x: 0, y: 0, width: 600, height: 90 });
  assert.equal(selectionBetween([100, 100], [108, 300], 600, 400), null);
});
