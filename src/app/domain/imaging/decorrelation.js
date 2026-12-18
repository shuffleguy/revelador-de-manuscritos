import { eigenSymmetric3 } from './linalg.js';

/**
 * Estiramento de decorrelação em YCbCr (técnica do DStretch).
 * Diferenças sutis de cor viram cores falsas fortes.
 * @param {Float32Array[]} rgb
 * @param {number} sigma desvio-padrão alvo de cada componente
 * @returns {Float32Array[]} rgb
 */
export function decorrelationStretch(rgb, sigma) {
  const [r, g, b] = rgb;
  const n = r.length;
  const Y = new Float32Array(n);
  const Cb = new Float32Array(n);
  const Cr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    Y[i] = 0.299 * r[i] + 0.587 * g[i] + 0.114 * b[i];
    Cb[i] = 128 - 0.168736 * r[i] - 0.331264 * g[i] + 0.5 * b[i];
    Cr[i] = 128 + 0.5 * r[i] - 0.418688 * g[i] - 0.081312 * b[i];
  }
  const X = [Y, Cb, Cr];
  const step = Math.max(1, Math.floor(n / 200000));
  const mean = [0, 0, 0];
  let m = 0;
  for (let i = 0; i < n; i += step) {
    for (let k = 0; k < 3; k++) mean[k] += X[k][i];
    m++;
  }
  for (let k = 0; k < 3; k++) mean[k] /= m;
  const cov = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < n; i += step) {
    const d = [X[0][i] - mean[0], X[1][i] - mean[1], X[2][i] - mean[2]];
    for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) cov[a][c] += (d[a] * d[c]) / m;
  }
  const { values, vectors } = eigenSymmetric3(cov);
  const scale = values.map((v) => sigma / Math.sqrt(Math.max(v, 1e-4)));
  const T = [0, 1, 2].map((a) => [0, 1, 2].map((c) => [0, 1, 2].reduce((s, k) => s + vectors[a][k] * scale[k] * vectors[c][k], 0)));
  const outR = new Float32Array(n);
  const outG = new Float32Array(n);
  const outB = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d0 = X[0][i] - mean[0];
    const d1 = X[1][i] - mean[1];
    const d2 = X[2][i] - mean[2];
    const y = 128 + T[0][0] * d0 + T[0][1] * d1 + T[0][2] * d2;
    const cb = T[1][0] * d0 + T[1][1] * d1 + T[1][2] * d2;
    const cr = T[2][0] * d0 + T[2][1] * d1 + T[2][2] * d2;
    outR[i] = y + 1.402 * cr;
    outG[i] = y - 0.344136 * cb - 0.714136 * cr;
    outB[i] = y + 1.772 * cb;
  }
  return [outR, outG, outB];
}
