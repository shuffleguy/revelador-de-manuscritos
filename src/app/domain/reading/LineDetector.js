/**
 * Detecta os centros das linhas de texto pelo perfil horizontal de tinta.
 */
export class LineDetector {
  /** @param {{marginRatio?: number}} [options] */
  constructor({ marginRatio = 0.1 } = {}) {
    this.marginRatio = marginRatio;
  }

  /**
   * @param {Float32Array} gray
   * @param {{inverted?: boolean}} [options] true quando a imagem está em negativo
   * @returns {number[]} coordenadas y dos centros, em ordem
   */
  detect(gray, width, height, { inverted = false } = {}) {
    const x0 = Math.round(width * this.marginRatio);
    const x1 = Math.round(width * (1 - this.marginRatio));
    const rows = new Float64Array(height);
    for (let y = 0; y < height; y++) {
      let t = 0;
      for (let x = x0; x < x1; x += 2) {
        const v = gray[y * width + x];
        t += inverted ? v : 255 - v;
      }
      rows[y] = t;
    }
    const r = Math.max(2, Math.round(height / 220));
    const smooth = new Float64Array(height);
    for (let y = 0; y < height; y++) {
      let t = 0;
      let n = 0;
      for (let k = -r; k <= r; k++) {
        const yy = y + k;
        if (yy >= 0 && yy < height) {
          t += rows[yy];
          n++;
        }
      }
      smooth[y] = t / n;
    }
    const mean = smooth.reduce((a, b) => a + b, 0) / height;
    const gap = Math.max(2, Math.round(height / 60));
    const lines = [];
    for (let y = 1; y < height - 1; y++) {
      if (smooth[y] < mean * 1.05 || smooth[y] < smooth[y - 1] || smooth[y] < smooth[y + 1]) continue;
      let isPeak = true;
      for (let k = -gap; k <= gap && isPeak; k++) {
        const yy = y + k;
        if (yy >= 0 && yy < height && smooth[yy] > smooth[y]) isPeak = false;
      }
      if (!isPeak) continue;
      let end = y;
      while (end + 1 < height && smooth[end + 1] === smooth[y]) end++;
      const center = Math.round((y + end) / 2);
      if (!lines.length || center - lines[lines.length - 1] >= gap) lines.push(center);
      y = end;
    }
    return lines;
  }
}

/** Espaçamento típico entre linhas (mediana), ou um padrão proporcional à altura. */
export function typicalLineSpacing(lines, height) {
  if (lines.length < 3) return height / 30;
  const gaps = [];
  for (let i = 1; i < lines.length; i++) gaps.push(lines[i] - lines[i - 1]);
  gaps.sort((a, b) => a - b);
  return gaps[gaps.length >> 1];
}

/** Próxima linha acima (−1) ou abaixo (+1) de uma posição. */
export function neighborLine(lines, position, direction, spacing) {
  const tolerance = spacing * 0.35;
  const found =
    direction > 0 ? lines.find((y) => y > position + tolerance) : [...lines].reverse().find((y) => y < position - tolerance);
  return found ?? position + direction * spacing;
}
