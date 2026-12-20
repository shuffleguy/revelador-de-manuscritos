import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BinarizeFilter } from '../../src/app/domain/filters/strategies/BinarizeFilter.js';
import { upsampleCubic } from '../../src/app/domain/imaging/sampling.js';
import { Raster } from '../../src/app/domain/imaging/Raster.js';
import { ProcessingSession } from '../../src/app/services/ProcessingSession.js';
import { ImageLoader } from '../../src/app/services/ImageLoader.js';

/** Papel com um traço diagonal escuro: o caso em que a escadinha aparece. */
function diagonal(W = 90, H = 60) {
  const g = new Float32Array(W * H).fill(220);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.abs(y - 0.6 * x - 5) / Math.hypot(1, 0.6);
      if (d < 3) g[y * W + x] = 45;
    }
  }
  return Raster.fromGray(W, H, g);
}

test('a ampliação bicúbica dobra o tamanho e preserva áreas lisas', () => {
  const W = 7;
  const H = 5;
  const flat = new Float32Array(W * H).fill(200);
  const out = upsampleCubic(flat, W, H, 2);
  assert.equal(out.length, W * 2 * H * 2);
  for (const v of out) assert.ok(Math.abs(v - 200) < 1e-3);
  assert.equal(upsampleCubic(flat, W, H, 1), flat, 'fator 1 devolve a própria imagem');
});

test('o preto e branco em alta definição sai com o dobro do tamanho e a mesma leitura', () => {
  const f = new BinarizeFilter();
  const raster = diagonal();
  const normal = f.apply(raster, f.defaults(), { diagnostics: {}, pageWidth: 2400 });
  const hd = f.apply(raster, f.defaults(), { diagnostics: {}, upscale: 2, pageWidth: 2400 });
  assert.equal(hd.width, raster.width * 2);
  assert.equal(hd.height, raster.height * 2);
  // Mesma decisão de tinta e papel, ponto a ponto, longe das bordas do traço.
  let agree = 0;
  let total = 0;
  for (let y = 0; y < raster.height; y++) {
    for (let x = 0; x < raster.width; x++) {
      const a = normal.gray[y * raster.width + x] < 128;
      const b = hd.gray[(2 * y) * hd.width + 2 * x] < 128;
      total++;
      if (a === b) agree++;
    }
  }
  assert.ok(agree / total > 0.97, `concordância ${agree / total}`);
});

test('o contorno em alta definição tem degraus menores', () => {
  const f = new BinarizeFilter();
  const raster = diagonal();
  const seco = { ...f.defaults(), edge: 'seco' };
  const hd = f.apply(raster, seco, { diagnostics: {}, upscale: 2, pageWidth: 2400 });
  const normal = f.apply(raster, seco, { diagnostics: {}, pageWidth: 2400 });
  // Borda superior do traço, coluna a coluna: o maior salto entre colunas vizinhas.
  const maxStep = (r, s) => {
    let worst = 0;
    let prev = null;
    for (let x = 4 * s; x < r.width - 4 * s; x++) {
      let top = 0;
      while (top < r.height && r.gray[top * r.width + x] >= 128) top++;
      const pos = top / s;
      if (prev !== null) worst = Math.max(worst, Math.abs(pos - prev));
      prev = pos;
    }
    return worst;
  };
  assert.ok(maxStep(hd, 2) < maxStep(normal, 1), 'degraus da alta definição menores que os do tamanho normal');
});

/** Sessão com uma página simples carregada. */
function session() {
  const W = 160;
  const H = 120;
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const x = i % W;
    const y = (i / W) | 0;
    const v = y > 50 && y < 58 && x > 20 && x < 140 ? 40 : 225;
    rgba.set([v, v, v, 255], i * 4);
  }
  const s = new ProcessingSession();
  s.loadDocument(W, H, rgba);
  return s;
}

test('o refinamento devolve a área pedida no dobro do tamanho', () => {
  const s = session();
  const params = {};
  s.process({ filters: ['fundo', 'pb'], params, geometry: null });
  const rect = { x: 30, y: 40, width: 50, height: 30 };
  const out = s.refineRegion({ filters: ['fundo', 'pb'], params, geometry: null, rect, scale: 2 });
  assert.deepEqual(out.rect, rect);
  assert.equal(out.width, 100);
  assert.equal(out.height, 60);
  assert.equal(out.rgba.length, 100 * 60 * 4);
  // Linha do traço: preta no meio da área; papel branco acima.
  const px = (x, y) => out.rgba[(y * out.width + x) * 4];
  assert.ok(px(50, (54 - 40) * 2) < 60);
  assert.equal(px(50, 4), 255);
});

test('o refinamento recusa quando o preto e branco está desligado', () => {
  const s = session();
  assert.throws(() => s.refineRegion({ filters: ['fundo'], params: {}, geometry: null, rect: { x: 0, y: 0, width: 10, height: 10 } }));
});

test('no mosaico, só a variante preto e branco é ampliada', () => {
  const s = session();
  const rect = { x: 20, y: 40, width: 60, height: 30 };
  const out = s.processRegion({
    geometry: null,
    rect,
    params: {},
    scale: 2,
    variants: [
      { id: 'contraste', filters: ['fundo', 'clahe', 'niveis'] },
      { id: 'pb', filters: ['fundo', 'pb'] },
    ],
  });
  assert.equal(out.original.width, 60);
  assert.equal(out.variants[0].width, 60);
  assert.equal(out.variants[1].width, 120);
  assert.equal(out.variants[1].height, 60);
});

test('a resolução original usa o tamanho da foto, até o teto de pixels', () => {
  assert.deepEqual(ImageLoader.workingSize({ width: 5000, height: 3500 }, 0), { width: 5000, height: 3500 });
  assert.deepEqual(ImageLoader.workingSize({ width: 5000, height: 3500 }, 2400), { width: 2400, height: 1680 });
  const huge = ImageLoader.workingSize({ width: 10000, height: 8000 }, 0);
  assert.ok(huge.width * huge.height <= 20_000_000 * 1.001);
  assert.ok(Math.abs(huge.width / huge.height - 1.25) < 0.01);
});

test('níveis: o preto nunca alcança o branco', async () => {
  const { LevelsFilter, MIN_LEVELS_GAP } = await import('../../src/app/domain/filters/strategies/LevelsFilter.js');
  const f = new LevelsFilter();
  const a = f.constrain({ black: 180, white: 150, gamma: 1 }, 'black');
  assert.equal(a.white - a.black, MIN_LEVELS_GAP);
  assert.equal(a.black, 180);
  const b = f.constrain({ black: 180, white: 150, gamma: 1 }, 'white');
  assert.equal(b.white, 150);
  assert.equal(b.white - b.black, MIN_LEVELS_GAP);
});

test('nitidez forte não cria auréola em volta do traço', async () => {
  const { SharpenFilter } = await import('../../src/app/domain/filters/strategies/SharpenFilter.js');
  const f = new SharpenFilter();
  const W = 60;
  const g = new Float32Array(W * W).fill(200);
  for (let y = 0; y < W; y++) for (let x = 28; x < 32; x++) g[y * W + x] = 60;
  const out = f.apply(Raster.fromGray(W, W, g), { amount: 2.5, radius: 3 }, { diagnostics: {}, pageWidth: 2400 }).gray;
  const max = Math.max(...out);
  const min = Math.min(...out);
  assert.ok(max <= 210 + 1e-3, `papel não estoura para branco (${max})`);
  assert.ok(min >= 50 - 1e-3, `tinta não estoura para preto (${min})`);
});

test('contraste local poupa o papel liso', async () => {
  const { clahe } = await import('../../src/app/domain/imaging/clahe.js');
  const W = 80;
  const g = new Float32Array(W * W);
  let seed = 7;
  for (let i = 0; i < g.length; i++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    g[i] = 200 + (seed / 2147483648) * 6;
  }
  const out = clahe(g, W, W, 4, 5);
  const spread = (a) => Math.max(...a) - Math.min(...a);
  assert.ok(spread(out) < 40, `o grão continua discreto (${spread(out).toFixed(1)})`);
});
