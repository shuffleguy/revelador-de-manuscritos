/**
 * Estica o contraste entre dois percentis.
 * @param {Float32Array} data
 * @param {number} [lowPercent]
 * @param {number} [highPercent]
 */
export function stretch(data, lowPercent = 0.3, highPercent = 99.7) {
  const hist = new Uint32Array(256);
  const n = data.length;
  for (let i = 0; i < n; i++) hist[clampByte(data[i])]++;
  let acc = 0;
  let lo = 0;
  let hi = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc < (n * lowPercent) / 100) lo = v;
    if (acc < (n * highPercent) / 100) hi = v;
  }
  if (hi <= lo) hi = lo + 1;
  const k = 255 / (hi - lo);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (data[i] - lo) * k;
  return out;
}

export function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Pontos de preto e branco com gama.
 * @param {Float32Array} data
 * @param {number} black
 * @param {number} white
 * @param {number} gamma >1 escurece os tons médios
 */
export function levels(data, black, white, gamma) {
  const out = new Float32Array(data.length);
  const span = Math.max(1, white - black);
  for (let i = 0; i < data.length; i++) {
    let v = (data[i] - black) / span;
    v = v < 0 ? 0 : v > 1 ? 1 : v;
    out[i] = 255 * Math.pow(v, gamma);
  }
  return out;
}

export function invert(data) {
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = 255 - data[i];
  return out;
}
