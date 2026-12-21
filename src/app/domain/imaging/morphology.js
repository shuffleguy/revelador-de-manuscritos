import { stretch } from './histogram.js';

/**
 * Máximo ou mínimo em janela deslizante pelo algoritmo de van Herk / Gil-Werman:
 * O(n) por linha, independente do tamanho da janela.
 * @param {Float32Array} src
 * @param {Float32Array} dst
 * @param {number} n comprimento da linha
 * @param {number} k largura da janela (ímpar)
 * @param {boolean} isMax
 * @param {{p:Float32Array,g:Float32Array,h:Float32Array}} buf buffers reaproveitados
 */
export function slidingExtremum(src, dst, n, k, isMax, buf) {
  const r = (k - 1) >> 1;
  const m = n + 2 * r;
  const { p, g, h } = buf;
  // Laços separados para máximo e mínimo: comparar direto é bem mais rápido que chamar Math.max.
  if (isMax) {
    for (let i = 0; i < m; i++) p[i] = i < r || i >= n + r ? -Infinity : src[i - r];
    for (let i = 0; i < m; i++) g[i] = i % k === 0 || g[i - 1] < p[i] ? p[i] : g[i - 1];
    for (let i = m - 1; i >= 0; i--) h[i] = i === m - 1 || (i + 1) % k === 0 || h[i + 1] < p[i] ? p[i] : h[i + 1];
    for (let j = 0; j < n; j++) dst[j] = h[j] > g[j + k - 1] ? h[j] : g[j + k - 1];
  } else {
    for (let i = 0; i < m; i++) p[i] = i < r || i >= n + r ? Infinity : src[i - r];
    for (let i = 0; i < m; i++) g[i] = i % k === 0 || g[i - 1] > p[i] ? p[i] : g[i - 1];
    for (let i = m - 1; i >= 0; i--) h[i] = i === m - 1 || (i + 1) % k === 0 || h[i + 1] > p[i] ? p[i] : h[i + 1];
    for (let j = 0; j < n; j++) dst[j] = h[j] < g[j + k - 1] ? h[j] : g[j + k - 1];
  }
}

/** Filtro de máximo (dilatação) ou mínimo (erosão) em janela quadrada de lado 2r+1. */
export function squareExtremum(data, width, height, radius, isMax) {
  const k = 2 * radius + 1;
  const len = Math.max(width, height) + 2 * k;
  const buf = { p: new Float32Array(len), g: new Float32Array(len), h: new Float32Array(len) };
  const tmp = new Float32Array(width * height);
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    slidingExtremum(data.subarray(y * width, (y + 1) * width), tmp.subarray(y * width, (y + 1) * width), width, k, isMax, buf);
  }
  const col = new Float32Array(height);
  const res = new Float32Array(height);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) col[y] = tmp[y * width + x];
    slidingExtremum(col, res, height, k, isMax, buf);
    for (let y = 0; y < height; y++) out[y * width + x] = res[y];
  }
  return out;
}

/** Máximo ou mínimo numa cruz 3×3 (o pixel e seus 4 vizinhos diretos). */
function crossExtremum(data, width, height, isMax) {
  const out = new Float32Array(data.length);
  const s = isMax ? 1 : -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      // Com s = −1, o maior de (−v) é o menor de v: um só laço serve aos dois casos.
      let v = s * data[i];
      if (x > 0 && s * data[i - 1] > v) v = s * data[i - 1];
      if (x < width - 1 && s * data[i + 1] > v) v = s * data[i + 1];
      if (y > 0 && s * data[i - width] > v) v = s * data[i - width];
      if (y < height - 1 && s * data[i + width] > v) v = s * data[i + width];
      out[i] = s * v;
    }
  }
  return out;
}

/**
 * Máximo ou mínimo numa janela octogonal de raio r: um quadrado seguido de passos em cruz
 * (que somam um losango). O octógono é quase redondo, então uma mancha apagada pela metade
 * não deixa um resto com forma de quadrado.
 */
export function octagonExtremum(data, width, height, radius, isMax) {
  const diamond = Math.round(radius * 0.6);
  const square = Math.round((radius - diamond) / 1);
  let out = square > 0 ? squareExtremum(data, width, height, square, isMax) : data;
  for (let k = 0; k < diamond; k++) out = crossExtremum(out, width, height, isMax);
  return out;
}

/** Fechamento morfológico: dilatação seguida de erosão. Apaga traços escuros mais finos que a janela. */
export function closing(data, width, height, radius) {
  return octagonExtremum(octagonExtremum(data, width, height, radius, true), width, height, radius, false);
}

/**
 * Isola traços finos (escrita) e descarta manchas maiores que a janela.
 * Resultado: papel branco, escrita escura (inverso do "black-hat").
 */
export function extractStrokes(data, width, height, radius) {
  const closed = closing(data, width, height, radius);
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = 255 - (closed[i] - data[i]);
  return stretch(out, 0.2, 99.9);
}
