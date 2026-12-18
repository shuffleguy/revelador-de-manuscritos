import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quad } from '../../src/app/domain/geometry/Quad.js';
import { applyHomography, rectToQuadHomography } from '../../src/app/domain/geometry/homography.js';
import { warpPerspective } from '../../src/app/domain/geometry/PerspectiveWarp.js';
import { PageDetector } from '../../src/app/domain/geometry/PageDetector.js';
import { DeskewEstimator } from '../../src/app/domain/geometry/DeskewEstimator.js';
import { Raster } from '../../src/app/domain/imaging/Raster.js';
import { approx, filled, rect } from './helpers.js';

test('a homografia leva os cantos do retângulo aos cantos do quadrilátero', () => {
  const corners = [
    [10, 20],
    [300, 5],
    [320, 250],
    [0, 260],
  ];
  const H = rectToQuadHomography(corners, 200, 100);
  const rectCorners = [
    [0, 0],
    [200, 0],
    [200, 100],
    [0, 100],
  ];
  rectCorners.forEach(([x, y], i) => {
    const [X, Y] = applyHomography(H, x, y);
    assert.ok(approx(X, corners[i][0], 1e-6) && approx(Y, corners[i][1], 1e-6));
  });
});

test('Quad: girar quatro vezes volta ao original; metades dividem no meio', () => {
  const q = Quad.fullImage(100, 50);
  assert.deepEqual(q.rotated().rotated().rotated().rotated().toJSON(), q.toJSON());
  assert.deepEqual(q.half(0).toJSON(), [[0, 0], [50, 0], [50, 50], [0, 50]]);
  assert.equal(q.outputSize.width, 100);
});

test('recorte da imagem inteira sem giro devolve a mesma imagem', () => {
  const w = 30;
  const h = 20;
  const data = Float32Array.from({ length: w * h }, (_, i) => i % 255);
  const out = warpPerspective(Raster.fromGray(w, h, data), { quad: new Quad([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]]), angle: 0 });
  assert.equal(out.width, w - 1);
  assert.ok(approx(out.gray[5 * out.width + 7], data[5 * w + 7], 1e-3));
});

test('PageDetector encontra duas páginas claras sobre fundo escuro, da esquerda para a direita', () => {
  const w = 640;
  const h = 400;
  const img = filled(w, h, 20);
  rect(img, w, 40, 40, 300, 360, 220);
  rect(img, w, 340, 40, 600, 360, 220);
  const pages = new PageDetector().detectPages(img, w, h);
  assert.equal(pages.length, 2);
  assert.ok(pages[0].corners[0][0] < pages[1].corners[0][0]);
  const [tl] = pages[0].corners;
  assert.ok(Math.abs(tl[0] - 40) <= 8 && Math.abs(tl[1] - 40) <= 8);
});

test('DeskewEstimator mede a inclinação de linhas tortas', () => {
  const w = 800;
  const h = 600;
  const img = filled(w, h, 230);
  const a = (3 * Math.PI) / 180;
  for (let y = 0; y < h; y++) {
    for (let x = 100; x < 700; x++) {
      const yy = (y - h / 2) * Math.cos(a) - (x - w / 2) * Math.sin(a) + h / 2;
      if (yy % 40 < 6 && y > 80 && y < 520) img[y * w + x] = 40;
    }
  }
  const angle = new DeskewEstimator().estimate(img, w, h, Quad.fullImage(w, h));
  assert.ok(Math.abs(Math.abs(angle) - 3) <= 0.3, `ângulo medido: ${angle}`);
});
