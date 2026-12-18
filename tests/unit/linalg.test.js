import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eigenSymmetric3, solveLinear } from '../../src/app/domain/imaging/linalg.js';
import { approx } from './helpers.js';

test('solveLinear resolve um sistema 3×3', () => {
  const x = solveLinear(
    [
      [2, 1, -1],
      [-3, -1, 2],
      [-2, 1, 2],
    ],
    [8, -11, -3],
  );
  assert.ok(approx(x[0], 2) && approx(x[1], 3) && approx(x[2], -1));
});

test('solveLinear recusa sistema singular', () => {
  assert.throws(() => solveLinear([[1, 2], [2, 4]], [1, 2]), RangeError);
});

test('eigenSymmetric3 reconstrói a matriz (V·D·Vᵀ)', () => {
  const m = [
    [4, 1, 0.5],
    [1, 3, 0.2],
    [0.5, 0.2, 2],
  ];
  const { values, vectors } = eigenSymmetric3(m);
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) {
      const v = [0, 1, 2].reduce((s, k) => s + vectors[a][k] * values[k] * vectors[b][k], 0);
      assert.ok(approx(v, m[a][b], 1e-6), `posição ${a},${b}`);
    }
  }
});
