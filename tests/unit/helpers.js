/** Utilitários compartilhados pelos testes. */
export function filled(width, height, value) {
  return new Float32Array(width * height).fill(value);
}

/** Desenha um retângulo num canal de cinza. */
export function rect(data, width, x0, y0, x1, y1, value) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data[y * width + x] = value;
}

export function approx(a, b, tolerance = 1e-6) {
  return Math.abs(a - b) <= tolerance;
}
