/**
 * Desfoque de caixa separável com somas acumuladas, O(n) independente do raio.
 * Bordas replicadas. A passada vertical anda linha por linha (somas por coluna),
 * para ler a memória em sequência: é bem mais rápida em imagens grandes.
 */
export function boxBlur(data, width, height, radius) {
  const n = width * height;
  const tmp = new Float32Array(n);
  const out = new Float32Array(n);
  if (radius <= 0) {
    out.set(data);
    return out;
  }
  const inv = 1 / (2 * radius + 1);
  const last = width - 1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let s = data[row] * radius;
    for (let x = 0; x <= radius; x++) s += data[row + (x > last ? last : x)];
    for (let x = 0; x < width; x++) {
      tmp[row + x] = s * inv;
      const add = x + radius + 1;
      const sub = x - radius;
      s += data[row + (add > last ? last : add)] - data[row + (sub < 0 ? 0 : sub)];
    }
  }
  const sums = new Float64Array(width);
  const lastRow = (height - 1) * width;
  for (let x = 0; x < width; x++) sums[x] = tmp[x] * radius;
  for (let y = 0; y <= radius; y++) {
    const row = (y > height - 1 ? height - 1 : y) * width;
    for (let x = 0; x < width; x++) sums[x] += tmp[row + x];
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const addY = y + radius + 1;
    const subY = y - radius;
    const addRow = addY > height - 1 ? lastRow : addY * width;
    const subRow = subY < 0 ? 0 : subY * width;
    for (let x = 0; x < width; x++) {
      out[row + x] = sums[x] * inv;
      sums[x] += tmp[addRow + x] - tmp[subRow + x];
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
