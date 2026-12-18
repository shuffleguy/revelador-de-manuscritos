import { Raster } from '../imaging/Raster.js';
import { rectToQuadHomography } from './homography.js';

/**
 * Recorte em perspectiva + giro fino.
 * Cada pixel da saída é girado em torno do centro e levado ao quadrilátero de origem.
 * @param {Raster} raster
 * @param {{quad: import('./Quad.js').Quad, angle?: number}} geometry ângulo em graus
 * @param {number} [scale] fator de escala da saída (prévia reduzida)
 * @returns {Raster}
 */
export function warpPerspective(raster, geometry, scale = 1) {
  const { width: W, height: H } = raster;
  const { width: w0, height: h0 } = geometry.quad.outputSize;
  const M = rectToQuadHomography(geometry.quad.corners, w0, h0);
  const w = Math.max(4, Math.round(w0 * scale));
  const h = Math.max(4, Math.round(h0 * scale));
  const src = raster.channels;
  const dst = src.map(() => new Float32Array(w * h));
  const a = ((geometry.angle || 0) * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cx = w0 / 2;
  const cy = h0 / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / scale - cx;
      const v = y / scale - cy;
      const px = cx + ca * u - sa * v;
      const py = cy + sa * u + ca * v;
      const z = M[6] * px + M[7] * py + 1;
      const X = (M[0] * px + M[1] * py + M[2]) / z;
      const Y = (M[3] * px + M[4] * py + M[5]) / z;
      const o = y * w + x;
      if (X < 0 || Y < 0 || X > W - 1 || Y > H - 1) {
        for (const d of dst) d[o] = 255;
        continue;
      }
      const x0 = X | 0;
      const y0 = Y | 0;
      const x1 = Math.min(x0 + 1, W - 1);
      const y1 = Math.min(y0 + 1, H - 1);
      const fx = X - x0;
      const fy = Y - y0;
      const i00 = y0 * W + x0;
      const i01 = y0 * W + x1;
      const i10 = y1 * W + x0;
      const i11 = y1 * W + x1;
      for (let k = 0; k < src.length; k++) {
        const s = src[k];
        dst[k][o] = (s[i00] * (1 - fx) + s[i01] * fx) * (1 - fy) + (s[i10] * (1 - fx) + s[i11] * fx) * fy;
      }
    }
  }
  return new Raster(w, h, dst);
}
