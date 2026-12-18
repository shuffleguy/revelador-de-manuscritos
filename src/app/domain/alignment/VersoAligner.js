import { estimateBackground } from '../imaging/background.js';
import { bilinearSampler, downsampleInk, normalizedCrossCorrelation } from '../imaging/sampling.js';

/**
 * Alinha a foto da página anterior (já espelhada) com a página atual,
 * para que a tinta que atravessou o papel possa ser subtraída.
 *
 * Três estágios, do grosso ao fino:
 * 1. escala e deslocamento em 1/16 da resolução, testando a metade esquerda e a direita;
 * 2. escala, giro e deslocamento em 1/4 da resolução;
 * 3. deslocamento por blocos em 1/2 da resolução, que acompanha curvas e dobras da página.
 */
export class VersoAligner {
  /**
   * @param {Float32Array} front cinza da página atual
   * @param {Float32Array} mirroredVerso cinza da página anterior, espelhada e no mesmo tamanho
   */
  constructor(front, mirroredVerso, width, height) {
    this.front = front;
    this.verso = mirroredVerso;
    this.width = width;
    this.height = height;
    /** @type {null | {ink: Float32Array, confidence: Float32Array, transform: object}} */
    this.result = null;
  }

  /** Calcula (uma vez) e devolve o alinhamento. */
  align() {
    if (this.result) return this.result;
    const coarse = this.coarseSearch();
    const fine = this.refine(coarse);
    this.result = this.localAlign(fine);
    return this.result;
  }

  /**
   * Clareia a tinta do verso onde o alinhamento é confiável.
   * @param {Float32Array} gray imagem a corrigir (mesmo tamanho)
   * @param {number} strength 0–1,2
   * @param {number} minConfidence correlação local mínima
   */
  subtract(gray, strength, minConfidence) {
    const { ink, confidence } = this.align();
    const out = new Float32Array(gray.length);
    for (let i = 0; i < out.length; i++) {
      let w = (confidence[i] - minConfidence) / 0.15;
      w = w < 0 ? 0 : w > 1 ? 1 : w;
      out[i] = gray[i] + strength * w * ink[i];
    }
    return out;
  }

  coarseSearch() {
    const F = downsampleInk(this.front, this.width, this.height, 16);
    const V = downsampleInk(this.verso, this.width, this.height, 16);
    let best = { score: -2 };
    for (const side of [
      [0.06, 0.5],
      [0.5, 0.94],
    ]) {
      const region = regionOf(F, side);
      const R = Math.round(F.width * 0.14);
      for (let s = 0.86; s <= 1.141; s += 0.02) {
        const warped = similarity(V, s, 0, 0, 0);
        for (let dy = -R; dy <= R; dy++) {
          for (let dx = -R; dx <= R; dx++) {
            const score = normalizedCrossCorrelation(F, region, warped, dx, dy, 1);
            if (score > best.score) best = { score, scale: s, dx, dy, side };
          }
        }
      }
    }
    return best;
  }

  refine(coarse) {
    const F = downsampleInk(this.front, this.width, this.height, 4);
    const V = downsampleInk(this.verso, this.width, this.height, 4);
    const region = regionOf(F, coarse.side);
    let best = { score: -2 };
    for (let s = coarse.scale - 0.02; s <= coarse.scale + 0.021; s += 0.01) {
      for (let deg = -1.5; deg <= 1.51; deg += 0.5) {
        const theta = (deg * Math.PI) / 180;
        const warped = similarity(V, s, theta, 0, 0);
        for (let dy = coarse.dy * 4 - 5; dy <= coarse.dy * 4 + 5; dy++) {
          for (let dx = coarse.dx * 4 - 5; dx <= coarse.dx * 4 + 5; dx++) {
            const score = normalizedCrossCorrelation(F, region, warped, dx, dy, 3);
            if (score > best.score) best = { score, scale: s, theta, dx, dy };
          }
        }
      }
    }
    return best;
  }

  localAlign(t) {
    const { width: W, height: H } = this;
    const F = downsampleInk(this.front, W, H, 2);
    const V2 = downsampleInk(this.verso, W, H, 2);
    const G = similarity(V2, t.scale, t.theta, t.dx * 2, t.dy * 2);
    const T = 40;
    const R = 6;
    const nx = Math.ceil(F.width / T);
    const ny = Math.ceil(F.height / T);
    const fx = new Float32Array(nx * ny);
    const fy = new Float32Array(nx * ny);
    const fc = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const region = { x: i * T, y: j * T, w: Math.min(T, F.width - i * T), h: Math.min(T, F.height - j * T) };
        if (region.w < 12 || region.h < 12) continue;
        let best = -1;
        let bx = 0;
        let by = 0;
        for (let dy = -R; dy <= R; dy++) {
          for (let dx = -R; dx <= R; dx++) {
            const c = normalizedCrossCorrelation(F, region, G, dx, dy, 2);
            if (c > best) [best, bx, by] = [c, dx, dy];
          }
        }
        fx[j * nx + i] = bx;
        fy[j * nx + i] = by;
        fc[j * nx + i] = best;
      }
    }
    const field = { nx, ny, tile: T * 2, dx: median3(fx, nx, ny), dy: median3(fy, nx, ny), c: median3(fc, nx, ny) };
    const aligned = new Float32Array(W * H);
    const confidence = new Float32Array(W * H);
    const sample = bilinearSampler(this.verso, W, H, 255);
    const cx = W / 2;
    const cy = H / 2;
    const cs = Math.cos(t.theta) / t.scale;
    const sn = Math.sin(t.theta) / t.scale;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = x + t.dx * 4 + 2 * fieldAt(field, field.dx, x, y) - cx;
        const py = y + t.dy * 4 + 2 * fieldAt(field, field.dy, x, y) - cy;
        aligned[y * W + x] = sample(cx + cs * px - sn * py, cy + sn * px + cs * py);
        confidence[y * W + x] = fieldAt(field, field.c, x, y);
      }
    }
    const paper = estimateBackground(aligned, W, H);
    const ink = new Float32Array(W * H);
    for (let i = 0; i < ink.length; i++) ink[i] = Math.max(0, paper[i] - aligned[i]);
    return { ink, confidence, transform: { scale: t.scale, angle: (t.theta * 180) / Math.PI, score: t.score } };
  }
}

function regionOf(img, [a, b]) {
  return {
    x: Math.round(img.width * a),
    y: Math.round(img.height * 0.05),
    w: Math.round(img.width * (b - a)),
    h: Math.round(img.height * 0.9),
  };
}

/** Escala + giro em torno do centro + deslocamento, para imagens de tinta. */
function similarity(img, scale, theta, dx, dy) {
  const { width: w, height: h } = img;
  const out = new Float32Array(w * h);
  const cx = w / 2;
  const cy = h / 2;
  const c = Math.cos(theta) / scale;
  const s = Math.sin(theta) / scale;
  const sample = bilinearSampler(img.data, w, h, 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + dx - cx;
      const py = y + dy - cy;
      out[y * w + x] = sample(cx + c * px - s * py, cy + s * px + c * py);
    }
  }
  return { data: out, width: w, height: h };
}

function median3(a, nx, ny) {
  const out = new Float32Array(a.length);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const v = [];
      for (let b = -1; b <= 1; b++) {
        for (let c = -1; c <= 1; c++) {
          const x = i + c;
          const y = j + b;
          if (x >= 0 && y >= 0 && x < nx && y < ny) v.push(a[y * nx + x]);
        }
      }
      v.sort((p, q) => p - q);
      out[j * nx + i] = v[v.length >> 1];
    }
  }
  return out;
}

function fieldAt(field, values, x, y) {
  const { nx, ny, tile } = field;
  let fx = x / tile - 0.5;
  let fy = y / tile - 0.5;
  fx = fx < 0 ? 0 : fx > nx - 1 ? nx - 1 : fx;
  fy = fy < 0 ? 0 : fy > ny - 1 ? ny - 1 : fy;
  const x0 = fx | 0;
  const y0 = fy | 0;
  const x1 = Math.min(x0 + 1, nx - 1);
  const y1 = Math.min(y0 + 1, ny - 1);
  const ax = fx - x0;
  const ay = fy - y0;
  return (values[y0 * nx + x0] * (1 - ax) + values[y0 * nx + x1] * ax) * (1 - ay) + (values[y1 * nx + x0] * (1 - ax) + values[y1 * nx + x1] * ax) * ay;
}
