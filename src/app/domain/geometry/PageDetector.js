import { Quad } from './Quad.js';

/**
 * Encontra páginas claras sobre fundo escuro (microfilme, foto de livro sobre a mesa).
 * Limiar de Otsu numa versão reduzida, componentes conexos grandes e cantos extremos.
 */
export class PageDetector {
  /**
   * @param {{factor?: number, minAreaRatio?: number, maxPages?: number}} [options]
   */
  constructor({ factor = 8, minAreaRatio = 0.12, maxPages = 2 } = {}) {
    this.factor = factor;
    this.minAreaRatio = minAreaRatio;
    this.maxPages = maxPages;
  }

  /**
   * @param {Float32Array} gray
   * @returns {Quad[]} páginas ordenadas da esquerda para a direita
   */
  detectPages(gray, width, height) {
    const f = this.factor;
    const sw = Math.floor(width / f);
    const sh = Math.floor(height / f);
    if (sw < 4 || sh < 4) return [];
    const small = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        let t = 0;
        for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) t += gray[(y * f + j) * width + x * f + i];
        small[y * sw + x] = t / (f * f);
      }
    }
    const threshold = otsu(small);
    return connectedComponents(small, sw, sh, (v) => v > threshold)
      .filter((px) => px.length >= sw * sh * this.minAreaRatio)
      .map((px) => cornersOf(px, sw, f, width, height))
      .sort((a, b) => a.cx - b.cx)
      .slice(0, this.maxPages)
      .map((c) => c.quad);
  }

  /** Um recorte que cobre todas as páginas detectadas, ou a imagem inteira. */
  detectSpread(gray, width, height) {
    const pages = this.detectPages(gray, width, height);
    if (!pages.length) return Quad.fullImage(width, height);
    if (pages.length === 1) return pages[0];
    const first = pages[0].corners;
    const last = pages[pages.length - 1].corners;
    return new Quad([first[0], last[1], last[2], first[3]]);
  }
}

export function otsu(values) {
  const hist = new Float64Array(256);
  for (const v of values) hist[v < 0 ? 0 : v > 255 ? 255 : v | 0]++;
  const n = values.length;
  let total = 0;
  for (let i = 0; i < 256; i++) total += i * hist[i];
  let sumB = 0;
  let weightB = 0;
  let best = -1;
  let threshold = 128;
  for (let i = 0; i < 256; i++) {
    weightB += hist[i];
    if (!weightB) continue;
    const weightF = n - weightB;
    if (!weightF) break;
    sumB += i * hist[i];
    const mB = sumB / weightB;
    const mF = (total - sumB) / weightF;
    const between = weightB * weightF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      threshold = i;
    }
  }
  return threshold;
}

/** Componentes conexos (vizinhança 4) dos pixels que satisfazem o predicado. */
export function connectedComponents(values, width, height, predicate) {
  const seen = new Uint8Array(values.length);
  const comps = [];
  for (let i = 0; i < values.length; i++) {
    if (seen[i] || !predicate(values[i])) continue;
    const stack = [i];
    const pixels = [];
    seen[i] = 1;
    while (stack.length) {
      const p = stack.pop();
      pixels.push(p);
      const x = p % width;
      const y = (p / width) | 0;
      const neighbors = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1];
      for (const q of neighbors) {
        if (q >= 0 && !seen[q] && predicate(values[q])) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    comps.push(pixels);
  }
  return comps;
}

function cornersOf(pixels, sw, f, width, height) {
  let tl = [Infinity, 0, 0];
  let tr = [-Infinity, 0, 0];
  let br = [-Infinity, 0, 0];
  let bl = [Infinity, 0, 0];
  let cx = 0;
  for (const p of pixels) {
    const x = p % sw;
    const y = (p / sw) | 0;
    cx += x;
    if (x + y < tl[0]) tl = [x + y, x, y];
    if (x + y > br[0]) br = [x + y, x + 1, y + 1];
    if (x - y > tr[0]) tr = [x - y, x + 1, y];
    if (x - y < bl[0]) bl = [x - y, x, y + 1];
  }
  const toFull = (c) => [Math.min(width, c[1] * f), Math.min(height, c[2] * f)];
  return { cx: cx / pixels.length, quad: new Quad([tl, tr, br, bl].map(toFull)) };
}
