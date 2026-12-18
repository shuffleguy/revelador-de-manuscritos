import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProcessingSession } from '../../src/app/services/ProcessingSession.js';

function grayRGBA(w, h, fill) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = fill(i % w, Math.floor(i / w));
    rgba.set([v, v, v, 255], i * 4);
  }
  return rgba;
}

test('ProcessingSession processa, recorta e detecta linhas', () => {
  const w = 300;
  const h = 200;
  const session = new ProcessingSession();
  const info = session.loadDocument(w, h, grayRGBA(w, h, (x, y) => (y % 40 < 8 && x > 30 && x < 270 ? 40 : 230)));
  assert.equal(info.isColor, false);
  const result = session.process({ filters: ['niveis'], params: {}, geometry: null });
  assert.equal(result.rgba.length, w * h * 4);
  assert.ok(result.lines.length >= 4);
  const cropped = session.process({ filters: [], params: {}, geometry: { corners: [[0, 0], [150, 0], [150, 100], [0, 100]], angle: 0 } });
  assert.deepEqual([cropped.width, cropped.height], [150, 100]);
});

test('ProcessingSession sem imagem recusa os comandos', () => {
  assert.throws(() => new ProcessingSession().process({ filters: [], params: {}, geometry: null }), /Nenhuma imagem/);
});
