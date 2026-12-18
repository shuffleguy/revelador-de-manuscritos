import { clampByte } from './histogram.js';

/**
 * Equalização adaptativa de histograma com limite de contraste (CLAHE).
 * @param {Float32Array} data
 * @param {number} width
 * @param {number} height
 * @param {number} tiles número de regiões na horizontal
 * @param {number} clipLimit múltiplo da altura média do histograma
 */
export function clahe(data, width, height, tiles, clipLimit) {
  const tx = tiles;
  const ty = Math.max(2, Math.round((tiles * height) / width));
  const tw = Math.ceil(width / tx);
  const th = Math.ceil(height / ty);
  const maps = [];
  for (let j = 0; j < ty; j++) {
    for (let i = 0; i < tx; i++) {
      const hist = new Float32Array(256);
      let n = 0;
      for (let y = j * th; y < Math.min(height, (j + 1) * th); y++) {
        for (let x = i * tw; x < Math.min(width, (i + 1) * tw); x++) {
          hist[clampByte(data[y * width + x])]++;
          n++;
        }
      }
      const limit = Math.max(1, (clipLimit * n) / 256);
      let excess = 0;
      for (let v = 0; v < 256; v++) {
        if (hist[v] > limit) {
          excess += hist[v] - limit;
          hist[v] = limit;
        }
      }
      const add = excess / 256;
      const map = new Float32Array(256);
      let acc = 0;
      for (let v = 0; v < 256; v++) {
        acc += hist[v] + add;
        map[v] = (acc / Math.max(1, n)) * 255;
      }
      maps.push(map);
    }
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    let fy = (y + 0.5) / th - 0.5;
    fy = fy < 0 ? 0 : fy > ty - 1 ? ty - 1 : fy;
    const y0 = fy | 0;
    const y1 = Math.min(y0 + 1, ty - 1);
    const wy = fy - y0;
    for (let x = 0; x < width; x++) {
      let fx = (x + 0.5) / tw - 0.5;
      fx = fx < 0 ? 0 : fx > tx - 1 ? tx - 1 : fx;
      const x0 = fx | 0;
      const x1 = Math.min(x0 + 1, tx - 1);
      const wx = fx - x0;
      const v = clampByte(data[y * width + x]);
      out[y * width + x] =
        (maps[y0 * tx + x0][v] * (1 - wx) + maps[y0 * tx + x1][v] * wx) * (1 - wy) +
        (maps[y1 * tx + x0][v] * (1 - wx) + maps[y1 * tx + x1][v] * wx) * wy;
    }
  }
  return out;
}
