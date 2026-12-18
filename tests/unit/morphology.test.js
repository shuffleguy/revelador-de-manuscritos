import { test } from 'node:test';
import assert from 'node:assert/strict';
import { squareExtremum, extractStrokes } from '../../src/app/domain/imaging/morphology.js';
import { filled, rect } from './helpers.js';

function bruteForce(data, w, h, r, isMax) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = isMax ? -Infinity : Infinity;
      for (let j = -r; j <= r; j++) {
        for (let i = -r; i <= r; i++) {
          const xx = x + i;
          const yy = y + j;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h) v = isMax ? Math.max(v, data[yy * w + xx]) : Math.min(v, data[yy * w + xx]);
        }
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

test('máximo e mínimo deslizantes (van Herk) batem com a força bruta', () => {
  const w = 23;
  const h = 17;
  const data = Float32Array.from({ length: w * h }, (_, i) => (i * 7919) % 256);
  for (const r of [1, 2, 4]) {
    for (const isMax of [true, false]) {
      assert.deepEqual(squareExtremum(data, w, h, r, isMax), bruteForce(data, w, h, r, isMax), `r=${r} max=${isMax}`);
    }
  }
});

test('extractStrokes mantém o traço fino e apaga a mancha grande', () => {
  const w = 80;
  const h = 60;
  const img = filled(w, h, 230);
  rect(img, w, 10, 30, 70, 32, 30); // traço de 2 px
  rect(img, w, 40, 5, 70, 25, 30); // mancha de 30 × 20 px
  const out = extractStrokes(img, w, h, 4);
  assert.ok(out[31 * w + 20] < 100, 'o traço continua escuro');
  assert.ok(out[15 * w + 55] > 200, 'o centro da mancha fica claro');
});
