import { boxBlur } from '../imaging/blur.js';
import { Raster } from '../imaging/Raster.js';
import { warpPerspective } from './PerspectiveWarp.js';

/**
 * Mede a inclinação das linhas de texto pelo método do perfil de projeção:
 * o ângulo certo concentra a tinta em faixas, maximizando a variância das somas por linha.
 */
export class DeskewEstimator {
  /** @param {{range?: number, step?: number, previewWidth?: number}} [options] */
  constructor({ range = 6, step = 0.2, previewWidth = 520 } = {}) {
    this.range = range;
    this.step = step;
    this.previewWidth = previewWidth;
  }

  /**
   * @param {Float32Array} gray imagem inteira em cinza
   * @param {import('./Quad.js').Quad} quad região a medir
   * @returns {number} ângulo em graus, com uma casa decimal, no mesmo sentido usado por warpPerspective
   */
  estimate(gray, width, height, quad) {
    const scale = Math.min(1, this.previewWidth / quad.outputSize.width);
    const preview = warpPerspective(Raster.fromGray(width, height, gray), { quad, angle: 0 }, scale);
    const { width: w, height: h } = preview;
    const src = preview.gray;
    const blurred = boxBlur(boxBlur(src, w, h, 6), w, h, 6);
    const ink = new Float32Array(w * h);
    for (let i = 0; i < ink.length; i++) ink[i] = Math.max(0, blurred[i] - src[i]);
    return Math.round(this.bestAngle(ink, w, h) * 10) / 10;
  }

  bestAngle(ink, w, h) {
    let best = 0;
    let bestScore = -1;
    const cx = w / 2;
    const cy = h / 2;
    const rows = new Float64Array(h);
    for (let deg = -this.range; deg <= this.range + 1e-9; deg += this.step) {
      const r = (deg * Math.PI) / 180;
      const ca = Math.cos(r);
      const sa = Math.sin(r);
      let mean = 0;
      for (let y = 0; y < h; y++) {
        let t = 0;
        for (let x = 0; x < w; x += 2) {
          const u = x - cx;
          const v = y - cy;
          const X = Math.round(cx + ca * u - sa * v);
          const Y = Math.round(cy + sa * u + ca * v);
          if (X >= 0 && Y >= 0 && X < w && Y < h) t += ink[Y * w + X];
        }
        rows[y] = t;
        mean += t;
      }
      mean /= h;
      let score = 0;
      for (let y = 0; y < h; y++) score += (rows[y] - mean) ** 2;
      if (score > bestScore) {
        bestScore = score;
        best = deg;
      }
    }
    return best;
  }
}
