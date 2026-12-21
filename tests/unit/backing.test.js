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
  const { raster } = pipeline.run(Raster.fromGray(W, H, front), ['verso'], { verso: { mode: 'separar', strength: 1, minConfidence: 0.1 } }, { backings: [resolved] });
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
  const result = session.process({ filters: [], params: {}, geometry: null, backing: { previous: { mode: 'manual' }, next: { mode: 'manual' } }, ghost: true, layout: 'spread' });
  assert.equal(result.ghost.rgba.length, 400 * 300 * 4);
  assert.deepEqual(Object.keys(result.diagnostics.backing).sort(), ['next', 'previous']);
  assert.throws(() => session.loadBacking('outro', new Float32Array(400 * 300)), /Lado desconhecido/);
});

test('página única: a outra face age na largura inteira; livro aberto: cada vizinha numa metade', async () => {
  const { ProcessingSession } = await import('../../src/app/services/ProcessingSession.js');
  const W = 400, H = 300;
  // Página clara com riscos escuros em toda a largura.
  const rgba = new Uint8ClampedArray(W * H * 4);
  const back = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const ink = y % 30 < 3 && x % 17 < 9;
    const v = ink ? 150 : 220;
    rgba.set([v, v, v, 255], i * 4);
    back[i] = ink ? 90 : 230;
  }
  const s = new ProcessingSession();
  const info = s.loadDocument(W, H, rgba);
  assert.ok(['single', 'spread'].includes(info.layout));
  s.loadBacking('next', back.slice());
  const ghost = (layout) => s.process({ filters: [], params: {}, geometry: null, backing: { next: { mode: 'manual' } }, ghost: true, layout }).ghost;
  const tinted = (frame, x0, x1) => {
    let n = 0;
    for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; if (frame.rgba[i] !== frame.rgba[i + 2]) n++; }
    return n;
  };
  const single = ghost('single');
  assert.ok(tinted(single, 0, W * 0.4) > 0, 'na página única, a metade esquerda também recebe a outra face');
  assert.ok(tinted(single, W * 0.6, W) > 0);
  const spread = ghost('spread');
  assert.equal(tinted(spread, 0, Math.round(W * 0.4)), 0, 'no livro aberto, a seguinte não age na metade esquerda');
  assert.ok(tinted(spread, W * 0.6, W) > 0);
});

test('tirar o verso: tinta só de trás volta ao papel; cruzada com a da frente, a frente continua escura; nunca mais branco que o papel', async () => {
  const { VersoFilter } = await import('../../src/app/domain/filters/strategies/VersoFilter.js');
  const { Raster } = await import('../../src/app/domain/imaging/Raster.js');
  const W = 64, H = 64, paper = 220;
  const g = new Float32Array(W * H).fill(paper);
  const ink = new Float32Array(W * H);
  const conf = new Float32Array(W * H).fill(1);
  const bleedOnly = 10 * W + 10, crossed = 20 * W + 20, wider = 30 * W + 30;
  g[bleedOnly] = paper - 60; ink[bleedOnly] = 60 / 0.55;   // vazamento puro
  g[crossed] = 40; ink[crossed] = 60 / 0.55;               // vazamento sobre a escrita
  ink[wider] = 80 / 0.55;                                  // tinta de trás onde não vazou nada
  const f = new VersoFilter();
  const out = f.apply(Raster.fromGray(W, H, g), { ...f.defaults(), mode: 'separar' }, { backings: [{ ink, confidence: conf }], diagnostics: {} }).gray;
  assert.ok(Math.abs(out[bleedOnly] - paper) < 6, `vazamento puro volta ao papel (${out[bleedOnly]})`);
  assert.ok(out[crossed] < 80, `a escrita da frente continua escura (${out[crossed]})`);
  assert.ok(out[wider] <= paper + 1, `não fica mais branco que o papel (${out[wider]})`);
});

test('destacar o verso (método da 1.5): a frente fica como estava e o vazamento clareia, até passar do papel', async () => {
  const { VersoFilter } = await import('../../src/app/domain/filters/strategies/VersoFilter.js');
  const { Raster } = await import('../../src/app/domain/imaging/Raster.js');
  const W = 32, H = 32, paper = 200;
  const g = new Float32Array(W * H).fill(paper);
  const ink = new Float32Array(W * H);
  const conf = new Float32Array(W * H).fill(1);
  const front = 5 * W + 5, bleed = 10 * W + 10;
  g[front] = 30;
  g[bleed] = paper - 40; ink[bleed] = 100;
  const f = new VersoFilter();
  assert.equal(f.defaults().mode, 'destacar');
  const out = f.apply(Raster.fromGray(W, H, g), f.defaults(), { backings: [{ ink, confidence: conf }], diagnostics: {} }).gray;
  assert.equal(out[front], 30);
  assert.ok(Math.abs(out[bleed] - (paper - 40 + 0.55 * 100)) < 1e-3, `soma 0,55 × a tinta de trás (${out[bleed]})`);
  assert.ok(out[bleed] > paper);
});
