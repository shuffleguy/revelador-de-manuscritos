import { estimateBackground } from '../imaging/background.js';
import { bilinearSampler, downsampleInk, normalizedCrossCorrelation } from '../imaging/sampling.js';

/**
 * Ajuste de uma página de trás: automático (com ajuste fino) ou manual.
 * dx e dy em pixels da imagem principal; positivo move a sombra para a direita e para baixo.
 * @typedef {{mode: 'auto'|'manual', dx: number, dy: number, scale: number, angle: number}} Adjustment
 */
export const DEFAULT_ADJUSTMENT = Object.freeze({ mode: 'auto', dx: 0, dy: 0, scale: 1, angle: 0 });

/**
 * Coloca uma página vizinha (já espelhada) atrás de um lado da página principal
 * e mede onde a tinta dela aparece, para que possa ser apagada.
 *
 * Num livro aberto, a metade esquerda da foto principal é o verso da página direita
 * da foto anterior; a metade direita é o verso da página esquerda da foto seguinte.
 * Espelhando a foto inteira da vizinha, a página certa já cai do lado certo;
 * este alinhador trabalha só no lado que lhe cabe ([xFrom, xTo]).
 *
 * Alinhamento automático em três estágios, do grosso ao fino:
 * 1. escala e deslocamento em 1/16 da resolução;
 * 2. escala, giro e deslocamento em 1/4;
 * 3. deslocamento por blocos em 1/2, que acompanha a curvatura e as dobras da página.
 */
export class BackingPageAligner {
  /**
   * @param {Float32Array} front cinza da página principal
   * @param {Float32Array} backing cinza da vizinha, espelhada e no mesmo tamanho
   * @param {number} width
   * @param {number} height
   * @param {{xFrom: number, xTo: number}} side faixa horizontal em que esta vizinha age
   */
  constructor(front, backing, width, height, { xFrom, xTo }) {
    Object.assign(this, { front, backing, width, height, xFrom, xTo });
    this.margin = Math.round(width * 0.015);
    this.auto = null;
    this.cache = { key: '', value: null };
  }

  /** Alinhamento automático, calculado uma única vez. */
  autoAlignment() {
    if (!this.auto) {
      const coarse = this.coarseSearch();
      const fine = this.refine(coarse);
      this.auto = { ...fine, field: this.localField(fine) };
    }
    return this.auto;
  }

  /**
   * Tinta da vizinha na posição da página principal, e a confiança em cada ponto.
   * @param {Partial<Adjustment>} adjustment
   * @returns {{ink: Float32Array, confidence: Float32Array, transform: {mode:string, scale:number, angle:number, score:number|null}}}
   */
  resolve(adjustment) {
    const adj = { ...DEFAULT_ADJUSTMENT, ...adjustment };
    const key = JSON.stringify(adj);
    if (this.cache.key === key) return this.cache.value;
    const value = adj.mode === 'manual' ? this.manual(adj) : this.automatic(adj);
    this.cache = { key, value };
    return value;
  }

  automatic(adj) {
    const t = this.autoAlignment();
    const { field } = t;
    const out = this.render({
      scale: t.scale,
      theta: t.theta,
      offset: (x, y) => [t.dx * 4 + 2 * fieldAt(field, field.dx, x, y) - adj.dx, t.dy * 4 + 2 * fieldAt(field, field.dy, x, y) - adj.dy],
      confidence: (x, y) => fieldAt(field, field.c, x, y),
    });
    return { ...out, transform: { mode: 'auto', scale: t.scale, angle: (t.theta * 180) / Math.PI, score: t.score } };
  }

  manual(adj) {
    const out = this.render({
      scale: adj.scale,
      theta: (adj.angle * Math.PI) / 180,
      offset: () => [-adj.dx, -adj.dy],
      confidence: () => 1,
    });
    return { ...out, transform: { mode: 'manual', scale: adj.scale, angle: adj.angle, score: null } };
  }

  /** Reamostra a vizinha em resolução plena e mede a tinta dela sobre o papel. */
  render({ scale, theta, offset, confidence }) {
    const { width: W, height: H } = this;
    const aligned = new Float32Array(W * H).fill(255);
    const conf = new Float32Array(W * H);
    const weight = new Float32Array(W);
    for (let x = 0; x < W; x++) weight[x] = this.sideWeight(x);
    const sample = bilinearSampler(this.backing, W, H, 255);
    const cx = W / 2;
    const cy = H / 2;
    const cs = Math.cos(theta) / scale;
    const sn = Math.sin(theta) / scale;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (weight[x] <= 0) continue;
        const [ox, oy] = offset(x, y);
        const px = x + ox - cx;
        const py = y + oy - cy;
        aligned[y * W + x] = sample(cx + cs * px - sn * py, cy + sn * px + cs * py);
        conf[y * W + x] = confidence(x, y);
      }
    }
    const paper = estimateBackground(aligned, W, H);
    const ink = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        ink[i] = Math.max(0, paper[i] - aligned[i]) * weight[x];
      }
    }
    return { ink, confidence: conf };
  }

  /** 1 dentro do lado, 0 fora, com transição suave junto à dobra. */
  sideWeight(x) {
    const m = this.margin;
    const ramp = (v) => Math.max(0, Math.min(1, (v + m) / (2 * m)));
    const left = this.xFrom <= 0 ? 1 : ramp(x - this.xFrom);
    const right = this.xTo >= this.width ? 1 : ramp(this.xTo - x);
    return Math.min(left, right);
  }

  /** Região de busca, em proporções da largura, longe das bordas e da dobra. */
  region(img) {
    const a = this.xFrom / this.width + 0.03;
    const b = this.xTo / this.width - 0.03;
    return {
      x: Math.round(img.width * a),
      y: Math.round(img.height * 0.05),
      w: Math.max(4, Math.round(img.width * (b - a))),
      h: Math.round(img.height * 0.9),
    };
  }

  coarseSearch() {
    const F = downsampleInk(this.front, this.width, this.height, 16);
    const V = downsampleInk(this.backing, this.width, this.height, 16);
    const region = this.region(F);
    const R = Math.round(F.width * 0.14);
    let best = { score: -2, scale: 1, dx: 0, dy: 0 };
    for (let s = 0.86; s <= 1.141; s += 0.02) {
      const warped = similarity(V, s, 0, 0, 0);
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const score = normalizedCrossCorrelation(F, region, warped, dx, dy, 1);
          if (score > best.score) best = { score, scale: s, dx, dy };
        }
      }
    }
    return best;
  }

  refine(coarse) {
    const F = downsampleInk(this.front, this.width, this.height, 4);
    const V = downsampleInk(this.backing, this.width, this.height, 4);
    const region = this.region(F);
    let best = { score: -2, scale: coarse.scale, theta: 0, dx: coarse.dx * 4, dy: coarse.dy * 4 };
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

  /** Deslocamento fino por blocos, só no lado desta vizinha. */
  localField(t) {
    const F = downsampleInk(this.front, this.width, this.height, 2);
    const V = downsampleInk(this.backing, this.width, this.height, 2);
    const G = similarity(V, t.scale, t.theta, t.dx * 2, t.dy * 2);
    const T = 40;
    const R = 6;
    const nx = Math.ceil(F.width / T);
    const ny = Math.ceil(F.height / T);
    const dx = new Float32Array(nx * ny);
    const dy = new Float32Array(nx * ny);
    const c = new Float32Array(nx * ny);
    const valid = new Uint8Array(nx * ny);
    const from = this.xFrom / 2 - T;
    const to = this.xTo / 2 + T;
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const region = { x: i * T, y: j * T, w: Math.min(T, F.width - i * T), h: Math.min(T, F.height - j * T) };
        if (region.w < 12 || region.h < 12 || region.x + region.w < from || region.x > to) continue;
        let best = -1;
        let bx = 0;
        let by = 0;
        for (let v = -R; v <= R; v++) {
          for (let u = -R; u <= R; u++) {
            const score = normalizedCrossCorrelation(F, region, G, u, v, 2);
            if (score > best) [best, bx, by] = [score, u, v];
          }
        }
        const k = j * nx + i;
        [dx[k], dy[k], c[k], valid[k]] = [bx, by, best, 1];
      }
    }
    return { nx, ny, tile: T * 2, dx: median3(dx, valid, nx, ny), dy: median3(dy, valid, nx, ny), c: median3(c, valid, nx, ny) };
  }
}

/** Escala + giro em torno do centro + deslocamento, para imagens de tinta reduzidas. */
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

/** Mediana 3×3 só entre blocos calculados. */
function median3(a, valid, nx, ny) {
  const out = new Float32Array(a.length);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!valid[j * nx + i]) continue;
      const v = [];
      for (let b = -1; b <= 1; b++) {
        for (let c = -1; c <= 1; c++) {
          const x = i + c;
          const y = j + b;
          if (x >= 0 && y >= 0 && x < nx && y < ny && valid[y * nx + x]) v.push(a[y * nx + x]);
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
