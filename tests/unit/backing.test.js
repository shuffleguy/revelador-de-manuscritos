import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BackingPageAligner } from '../../src/app/domain/alignment/BackingPageAligner.js';
import { createDefaultRegistry, FilterPipeline } from '../../src/app/domain/filters/index.js';
import { Raster } from '../../src/app/domain/imaging/Raster.js';
import { ProcessingSession } from '../../src/app/services/ProcessingSession.js';

const W = 1600;
const H = 1000;
const PAPER = 230;

/** Gerador determinístico para os "traços" sintéticos. */
function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Página com "escrita": traços curtos espalhados entre x0 e x1. */
function writing(seed, x0, x1) {
  const img = new Float32Array(W * H).fill(PAPER);
  const r = rng(seed);
  for (let n = 0; n < 900; n++) {
    const x = Math.floor(x0 + r() * (x1 - x0 - 40));
    const y = Math.floor(60 + r() * (H - 120));
    const len = 10 + Math.floor(r() * 30);
    for (let k = 0; k < len; k++) for (let t = 0; t < 3; t++) img[(y + t) * W + x + k] = 40;
  }
  return img;
}

function mirror(img) {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = img[y * W + (W - 1 - x)];
  return out;
}

/** Monta a foto principal: escrita própria + tinta da vizinha espelhada, deslocada e mais clara. */
function scene(shiftX, shiftY) {
  const previousSpread = writing(7, W / 2 + 40, W - 40); // página direita da foto anterior
  const backing = mirror(previousSpread);
  const front = writing(11, 40, W / 2 - 40);
  const bleedOnly = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W / 2; x++) {
      const sx = x - shiftX;
      const sy = y - shiftY;
      if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
      const ink = PAPER - backing[sy * W + sx];
      if (ink > 0) {
        const i = y * W + x;
        if (front[i] === PAPER) bleedOnly[i] = 1;
        front[i] = Math.min(front[i], PAPER - 0.4 * ink);
      }
    }
  }
  return { front, backing, bleedOnly };
}

const meanOn = (data, mask) => {
  let s = 0;
  let n = 0;
  for (let i = 0; i < data.length; i++) if (mask[i]) [s, n] = [s + data[i], n + 1];
  return s / n;
};

test('alinha sozinho a página anterior e apaga a tinta que atravessou', () => {
  const { front, backing, bleedOnly } = scene(14, -9);
  const aligner = new BackingPageAligner(front, backing, W, H, { xFrom: 0, xTo: W / 2 });
  const resolved = aligner.resolve({ mode: 'auto' });
  const auto = aligner.autoAlignment();
  assert.ok(Math.abs(auto.dx * 4 + 14) <= 4 && Math.abs(auto.dy * 4 - 9) <= 4, `deslocamento achado: ${auto.dx * 4}, ${auto.dy * 4}`);
  const pipeline = new FilterPipeline(createDefaultRegistry());
  const { raster } = pipeline.run(Raster.fromGray(W, H, front), ['verso'], { verso: { strength: 0.4, minConfidence: 0.1 } }, { backings: [resolved] });
  const before = PAPER - meanOn(front, bleedOnly);
  const after = PAPER - meanOn(raster.gray, bleedOnly);
  assert.ok(Math.abs(after) < before * 0.35, `sobra de tinta: antes ${before.toFixed(1)}, depois ${after.toFixed(1)}`);
});

test('no modo manual, o deslocamento informado posiciona a sombra', () => {
  const { front, backing, bleedOnly } = scene(20, 0);
  const aligner = new BackingPageAligner(front, backing, W, H, { xFrom: 0, xTo: W / 2 });
  const right = aligner.resolve({ mode: 'manual', dx: 20, dy: 0 });
  const wrong = aligner.resolve({ mode: 'manual', dx: -20, dy: 0 });
  assert.ok(meanOn(right.ink, bleedOnly) > 2 * meanOn(wrong.ink, bleedOnly));
  assert.equal(right.transform.mode, 'manual');
});

test('cada vizinha só age no seu lado da dobra', () => {
  const { front, backing } = scene(0, 0);
  const aligner = new BackingPageAligner(front, backing, W, H, { xFrom: 0, xTo: W / 2 });
  const { ink } = aligner.resolve({ mode: 'manual' });
  let outside = 0;
  for (let y = 0; y < H; y++) for (let x = W / 2 + 40; x < W; x++) outside += ink[y * W + x];
  assert.equal(outside, 0);
});

test('a sessão aceita página anterior e seguinte e devolve a sombra', () => {
  const session = new ProcessingSession();
  const rgba = new Uint8ClampedArray(400 * 300 * 4).fill(220);
  session.loadDocument(400, 300, rgba);
  session.loadBacking('previous', new Float32Array(400 * 300).fill(220));
  session.loadBacking('next', new Float32Array(400 * 300).fill(220));
  const result = session.process({ filters: [], params: {}, geometry: null, backing: { previous: { mode: 'manual' }, next: { mode: 'manual' } }, ghost: true });
  assert.equal(result.ghost.rgba.length, 400 * 300 * 4);
  assert.deepEqual(Object.keys(result.diagnostics.backing).sort(), ['next', 'previous']);
  assert.throws(() => session.loadBacking('outro', new Float32Array(400 * 300)), /Lado desconhecido/);
});
