/**
 * Limiar de Sauvola com imagens integrais: limiar = média × (1 + k × (desvio/R − 1)),
 * calculado na vizinhança de cada pixel.
 * @returns {Float32Array} o limiar de cada pixel
 */
export function sauvolaThreshold(data, width, height, windowSize, k, dynamicRange = 128) {
  const w1 = width + 1;
  const sum = new Float64Array(w1 * (height + 1));
  const sq = new Float64Array(w1 * (height + 1));
  for (let y = 0; y < height; y++) {
    let rs = 0;
    let rq = 0;
    for (let x = 0; x < width; x++) {
      const v = data[y * width + x];
      rs += v;
      rq += v * v;
      sum[(y + 1) * w1 + x + 1] = sum[y * w1 + x + 1] + rs;
      sq[(y + 1) * w1 + x + 1] = sq[y * w1 + x + 1] + rq;
    }
  }
  const r = windowSize >> 1;
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const ya = Math.max(0, y - r);
    const yb = Math.min(height, y + r + 1);
    for (let x = 0; x < width; x++) {
      const xa = Math.max(0, x - r);
      const xb = Math.min(width, x + r + 1);
      const n = (yb - ya) * (xb - xa);
      const s = sum[yb * w1 + xb] - sum[ya * w1 + xb] - sum[yb * w1 + xa] + sum[ya * w1 + xa];
      const q = sq[yb * w1 + xb] - sq[ya * w1 + xb] - sq[yb * w1 + xa] + sq[ya * w1 + xa];
      const mean = s / n;
      const sd = Math.sqrt(Math.max(0, q / n - mean * mean));
      out[y * width + x] = mean * (1 + k * (sd / dynamicRange - 1));
    }
  }
  return out;
}

/**
 * Binarização de Sauvola, com corte seco.
 * @returns {Float32Array} 0 (tinta) ou 255 (papel)
 */
export function sauvola(data, width, height, windowSize, k, dynamicRange = 128) {
  const t = sauvolaThreshold(data, width, height, windowSize, k, dynamicRange);
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) out[i] = data[i] > t[i] ? 255 : 0;
  return out;
}
