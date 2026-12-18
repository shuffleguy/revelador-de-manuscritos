/**
 * Desfoque de caixa separável com somas acumuladas, O(n) independente do raio.
 * Bordas replicadas.
 */
export function boxBlur(data, width, height, radius) {
  const tmp = new Float32Array(width * height);
  const out = new Float32Array(width * height);
  const d = 2 * radius + 1;
  const cx = (x) => (x < 0 ? 0 : x >= width ? width - 1 : x);
  const cy = (y) => (y < 0 ? 0 : y >= height ? height - 1 : y);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let s = 0;
    for (let x = -radius; x <= radius; x++) s += data[row + cx(x)];
    for (let x = 0; x < width; x++) {
      tmp[row + x] = s / d;
      s += data[row + cx(x + radius + 1)] - data[row + cx(x - radius)];
    }
  }
  for (let x = 0; x < width; x++) {
    let s = 0;
    for (let y = -radius; y <= radius; y++) s += tmp[cy(y) * width + x];
    for (let y = 0; y < height; y++) {
      out[y * width + x] = s / d;
      s += tmp[cy(y + radius + 1) * width + x] - tmp[cy(y - radius) * width + x];
    }
  }
  return out;
}

/** Aproximação de gaussiana por três passadas de caixa. */
export function gaussianApprox(data, width, height, radius) {
  return boxBlur(boxBlur(boxBlur(data, width, height, radius), width, height, radius), width, height, radius);
}

/** Máscara de nitidez: original + força × (original − desfocado). */
export function unsharpMask(data, width, height, amount, radius) {
  const blurred = gaussianApprox(data, width, height, radius);
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = data[i] + amount * (data[i] - blurred[i]);
  return out;
}
