/**
 * Estima o papel (fundo claro) de uma imagem: máximo por bloco, que ignora a escrita,
 * suavizado e reamostrado em resolução plena.
 */
export function estimateBackground(data, width, height) {
  const block = Math.max(6, Math.round(Math.max(width, height) / 160));
  const sw = Math.ceil(width / block);
  const sh = Math.ceil(height / block);
  let small = new Float32Array(sw * sh);
  for (let y = 0; y < height; y++) {
    const by = ((y / block) | 0) * sw;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const k = by + ((x / block) | 0);
      const v = data[row + x];
      if (v > small[k]) small[k] = v;
    }
  }
  small = smoothSmall(small, sw, sh, 2, 3);
  return upsampleBilinear(small, sw, sh, width, height, block, 8);
}

function smoothSmall(src, w, h, r, passes) {
  let a = src;
  for (let p = 0; p < passes; p++) {
    const t = new Float32Array(w * h);
    const o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        let m = 0;
        for (let d = -r; d <= r; d++) {
          const xx = x + d;
          if (xx >= 0 && xx < w) {
            s += a[y * w + xx];
            m++;
          }
        }
        t[y * w + x] = s / m;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        let m = 0;
        for (let d = -r; d <= r; d++) {
          const yy = y + d;
          if (yy >= 0 && yy < h) {
            s += t[yy * w + x];
            m++;
          }
        }
        o[y * w + x] = s / m;
      }
    }
    a = o;
  }
  return a;
}

function upsampleBilinear(small, sw, sh, width, height, block, floor) {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    let fy = (y + 0.5) / block - 0.5;
    fy = fy < 0 ? 0 : fy > sh - 1 ? sh - 1 : fy;
    const y0 = fy | 0;
    const y1 = Math.min(y0 + 1, sh - 1);
    const wy = fy - y0;
    for (let x = 0; x < width; x++) {
      let fx = (x + 0.5) / block - 0.5;
      fx = fx < 0 ? 0 : fx > sw - 1 ? sw - 1 : fx;
      const x0 = fx | 0;
      const x1 = Math.min(x0 + 1, sw - 1);
      const wx = fx - x0;
      const v =
        (small[y0 * sw + x0] * (1 - wx) + small[y0 * sw + x1] * wx) * (1 - wy) +
        (small[y1 * sw + x0] * (1 - wx) + small[y1 * sw + x1] * wx) * wy;
      out[y * width + x] = v < floor ? floor : v;
    }
  }
  return out;
}

/** Divide a imagem pelo papel estimado: some sombra, mancha clara e luz desigual. */
export function flattenBackground(data, width, height, paperLevel = 242) {
  const bg = estimateBackground(data, width, height);
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = (data[i] / bg[i]) * paperLevel;
  return out;
}
