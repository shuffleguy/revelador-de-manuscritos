import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BinarizeFilter } from '../../src/app/domain/filters/strategies/BinarizeFilter.js';
import { smallSpecks } from '../../src/app/domain/imaging/specks.js';
import { Raster } from '../../src/app/domain/imaging/Raster.js';

/** Papel claro com um traço escuro grosso, um risco claro (tinta do verso) e um ponto solto. */
function page(W = 120, H = 80) {
  const g = new Float32Array(W * H).fill(225);
  for (let y = 30; y < 38; y++) for (let x = 10; x < 70; x++) g[y * W + x] = 40; // letra
  for (let y = 55; y < 58; y++) for (let x = 15; x < 100; x++) g[y * W + x] = 185; // verso claro
  g[10 * W + 100] = 40; g[10 * W + 101] = 40; // pontinho
  return Raster.fromGray(W, H, g);
}
const run = (params) => {
  const f = new BinarizeFilter();
  return f.apply(page(), { ...f.defaults(), ...params }, { diagnostics: {}, pageWidth: 2400 }).gray;
};
const at = (g, x, y, W = 120) => g[y * W + x];

test('o traço escuro fica preto e o papel fica branco', () => {
  const g = run({});
  assert.ok(at(g, 40, 34) < 30);
  assert.equal(at(g, 40, 15), 255);
});

test('ignorar tinta clara apaga o risco do verso; sem isso, ele vira preto', () => {
  assert.ok(at(run({ faint: 0, specks: 0, recover: 0 }), 50, 56) < 128, 'o limiar local pinta o risco claro');
  assert.equal(at(run({ faint: 35 }), 50, 56), 255);
  assert.ok(at(run({ faint: 35 }), 40, 34) < 30, 'a letra continua');
});

test('tirar pontinhos apaga a mancha solta e mantém a letra', () => {
  assert.ok(at(run({ specks: 0, faint: 0, recover: 0 }), 100, 10) < 255);
  const g = run({ specks: 10 });
  assert.equal(at(g, 100, 10), 255);
  assert.equal(at(g, 101, 10), 255);
  assert.ok(at(g, 40, 34) < 30);
});

test('contorno suave: meio-tom só na borda; seco: só 0 e 255', () => {
  const soft = run({ edge: 'suave' });
  const hard = run({ edge: 'seco' });
  assert.ok([...hard].every((v) => v === 0 || v === 255));
  const mids = [...soft].filter((v) => v > 0 && v < 255).length;
  assert.ok(mids > 0, 'há meio-tom na borda');
  assert.ok(mids < soft.length * 0.1, 'só nas bordas');
});

test('manchas: grupos pequenos marcados, grupos grandes preservados', () => {
  const W = 10, H = 5, ink = new Uint8Array(W * H);
  ink[0] = 1; ink[1] = 1; // 2 px
  for (let x = 4; x < 10; x++) ink[2 * W + x] = 1; // 6 px
  const r = smallSpecks(ink, W, H, 4);
  assert.equal(r[0], 1);
  assert.equal(r[2 * W + 5], 0);
});

test('histerese: o risco claro solto some mesmo sem "ignorar tinta clara"', () => {
  assert.equal(at(run({ faint: 0, specks: 0, recover: 50 }), 50, 56), 255);
  assert.ok(at(run({ faint: 0, specks: 0, recover: 50 }), 40, 34) < 30, 'a letra continua');
});

test('histerese: a parte fraca de uma letra volta, presa à parte forte', () => {
  const W = 120;
  const H = 80;
  const g = new Float32Array(W * H).fill(225);
  for (let y = 30; y < 38; y++) for (let x = 10; x < 60; x++) g[y * W + x] = 40; // parte forte
  for (let y = 31; y < 37; y++) for (let x = 60; x < 90; x++) g[y * W + x] = 168; // continuação apagada
  const f = new BinarizeFilter();
  const apply = (recover) => f.apply(Raster.fromGray(W, H, g), { ...f.defaults(), recover }, { diagnostics: {}, pageWidth: 2400 }).gray;
  assert.ok(apply(0)[34 * W + 75] > 150, 'sem recuperar, o fim da letra quase some');
  assert.ok(apply(100)[34 * W + 75] < 128, 'recuperando, o fim da letra volta');
});
