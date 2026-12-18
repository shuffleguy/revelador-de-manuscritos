import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LineDetector, neighborLine, typicalLineSpacing } from '../../src/app/domain/reading/LineDetector.js';
import { adjustAnchors, lineIndexAt, setAnchor } from '../../src/app/domain/transcription/LineAnchors.js';
import { filled, rect } from './helpers.js';

test('LineDetector encontra o centro de cada linha de texto', () => {
  const w = 400;
  const h = 600;
  const img = filled(w, h, 240);
  const centers = [100, 180, 260, 340, 420];
  for (const c of centers) rect(img, w, 40, c - 8, 360, c + 8, 40);
  const lines = new LineDetector().detect(img, w, h);
  assert.equal(lines.length, centers.length);
  lines.forEach((y, i) => assert.ok(Math.abs(y - centers[i]) <= 3, `linha ${i}: ${y}`));
  assert.equal(typicalLineSpacing(lines, h), 80);
});

test('neighborLine anda para a próxima linha ou, sem linhas, um espaçamento', () => {
  assert.equal(neighborLine([100, 180, 260], 100, 1, 80), 180);
  assert.equal(neighborLine([100, 180, 260], 180, -1, 80), 100);
  assert.equal(neighborLine([], 50, 1, 30), 80);
});

test('âncoras de linha acompanham inserções e remoções', () => {
  assert.equal(lineIndexAt('a\nb\nc', 3), 1);
  let anchors = setAnchor([], 0, 100);
  anchors = setAnchor(anchors, 1, 180);
  assert.deepEqual(adjustAnchors(anchors, 2, 3, 1), [100, null, 180]);
  assert.deepEqual(adjustAnchors([100, 180, 260], 3, 2, 0), [100, 260]);
});
