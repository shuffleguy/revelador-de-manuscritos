import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProcessingSession } from '../../src/app/services/ProcessingSession.js';
import { boxBlur } from '../../src/app/domain/imaging/blur.js';
import { shrinkMean, growBilinear } from '../../src/app/domain/imaging/sampling.js';

function page(w, h) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = (i / w) | 0;
    const v = y % 30 < 4 && x % 50 > 8 ? 50 : 220 - ((x * 7 + y * 3) % 20);
    rgba.set([v, v, v, 255], i * 4);
  }
  return rgba;
}

function countingSession() {
  const session = new ProcessingSession();
  const calls = {};
  for (const f of session.registry.all()) {
    const apply = f.apply.bind(f);
    f.apply = (...args) => {
      calls[f.id] = (calls[f.id] || 0) + 1;
      return apply(...args);
    };
  }
  return { session, calls };
}

test('ao mexer só no último filtro, os anteriores não se refazem, e o resultado é o mesmo', () => {
  const [w, h] = [400, 300];
  const { session, calls } = countingSession();
  session.loadDocument(w, h, page(w, h));
  const filters = ['fundo', 'borrao', 'niveis'];
  session.process({ filters, params: {}, geometry: null });
  const changed = session.process({ filters, params: { niveis: { gamma: 1.4 } }, geometry: null });
  assert.deepEqual(calls, { fundo: 1, borrao: 1, niveis: 2 });
  const fresh = new ProcessingSession();
  fresh.loadDocument(w, h, page(w, h));
  const expected = fresh.process({ filters, params: { niveis: { gamma: 1.4 } }, geometry: null });
  assert.deepEqual(changed.rgba, expected.rgba);
});

test('uma foto nova invalida o que estava guardado', () => {
  const [w, h] = [200, 150];
  const { session, calls } = countingSession();
  session.loadDocument(w, h, page(w, h));
  session.process({ filters: ['fundo'], params: {}, geometry: null });
  session.loadDocument(w, h, page(w, h));
  session.process({ filters: ['fundo'], params: {}, geometry: null });
  assert.equal(calls.fundo, 2);
});

test('a prévia sai reduzida, com o mesmo formato, e não muda o resultado final', () => {
  const [w, h] = [1000, 700];
  const session = new ProcessingSession();
  session.loadDocument(w, h, page(w, h));
  const full = session.process({ filters: ['fundo', 'pb'], params: {}, geometry: null });
  const preview = session.process({ filters: ['fundo', 'pb'], params: {}, geometry: null, preview: 500 });
  assert.equal(preview.preview, true);
  assert.deepEqual([preview.width, preview.height], [500, 350]);
  const again = session.process({ filters: ['fundo', 'pb'], params: {}, geometry: null });
  assert.deepEqual(again.rgba, full.rgba);
});

test('reduzir e ampliar de volta preserva uma rampa suave', () => {
  const [w, h] = [9, 7];
  const data = new Float32Array(w * h).map((_, i) => (i % w) * 10 + ((i / w) | 0));
  const small = shrinkMean(data, w, h, 2);
  assert.deepEqual([small.width, small.height], [5, 4]);
  const back = growBilinear(small.data, small.width, small.height, w, h, 2);
  for (let y = 1; y < h - 2; y++) for (let x = 1; x < w - 2; x++) assert.ok(Math.abs(back[y * w + x] - data[y * w + x]) < 1e-3);
});

test('o desfoque de caixa bate com a média feita à mão, inclusive nas bordas', () => {
  const [w, h, r] = [6, 5, 2];
  const data = new Float32Array(w * h).map((_, i) => (i * 37) % 11);
  const out = boxBlur(data, w, h, r);
  const at = (x, y) => data[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) s += at(x + dx, y + dy);
      assert.ok(Math.abs(out[y * w + x] - s / 25) < 1e-4);
    }
  }
});
