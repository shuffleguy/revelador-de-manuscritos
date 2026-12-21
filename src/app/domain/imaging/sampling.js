/**
 * Amostragem bilinear com valor de fora configurável.
 * @returns {(x:number,y:number)=>number}
 */
export function bilinearSampler(data, width, height, outside = 0) {
  return (x, y) => {
    if (x < 0 || y < 0 || x > width - 1 || y > height - 1) return outside;
    const x0 = x | 0;
    const y0 = y | 0;
    const x1 = Math.min(x0 + 1, width - 1);
    const y1 = Math.min(y0 + 1, height - 1);
    const fx = x - x0;
    const fy = y - y0;
    return (
      (data[y0 * width + x0] * (1 - fx) + data[y0 * width + x1] * fx) * (1 - fy) +
      (data[y1 * width + x0] * (1 - fx) + data[y1 * width + x1] * fx) * fy
    );
  };
}

/**
 * Reduz por um fator inteiro (média) e devolve "tinta" (255 − cinza).
 * @returns {{data:Float32Array,width:number,height:number}}
 */
export function downsampleInk(data, width, height, factor) {
  const sw = Math.floor(width / factor);
  const sh = Math.floor(height / factor);
  const out = new Float32Array(sw * sh);
  const area = factor * factor;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      let s = 0;
      for (let j = 0; j < factor; j++) {
        const row = (y * factor + j) * width + x * factor;
        for (let i = 0; i < factor; i++) s += data[row + i];
      }
      out[y * sw + x] = 255 - s / area;
    }
  }
  return { data: out, width: sw, height: sh };
}

/**
 * Correlação cruzada normalizada entre uma região de A e a mesma região de B deslocada.
 * @param {{data:Float32Array,width:number,height:number}} a
 * @param {{x:number,y:number,w:number,h:number}} region em A
 * @param {{data:Float32Array,width:number,height:number}} b
 * @param {number} dx
 * @param {number} dy
 * @param {number} [stride]
 * @returns {number} −1 a 1; −1 se não houver sobreposição suficiente
 */
export function normalizedCrossCorrelation(a, region, b, dx, dy, stride = 1) {
  let n = 0;
  let sa = 0;
  let sb = 0;
  let saa = 0;
  let sbb = 0;
  let sab = 0;
  for (let y = region.y; y < region.y + region.h; y += stride) {
    const yy = y + dy;
    if (yy < 0 || yy >= b.height) continue;
    for (let x = region.x; x < region.x + region.w; x += stride) {
      const xx = x + dx;
      if (xx < 0 || xx >= b.width) continue;
      const va = a.data[y * a.width + x];
      const vb = b.data[yy * b.width + xx];
      n++;
      sa += va;
      sb += vb;
      saa += va * va;
      sbb += vb * vb;
      sab += va * vb;
    }
  }
  if (n < 50) return -1;
  const varA = saa - (sa * sa) / n;
  const varB = sbb - (sb * sb) / n;
  if (varA <= 1 || varB <= 1) return -1;
  return (sab - (sa * sb) / n) / Math.sqrt(varA * varB);
}

/**
 * Amplia por um fator inteiro com interpolação bicúbica (Catmull-Rom), separável:
 * primeiro as linhas, depois as colunas. Só reorganiza os valores vizinhos que já
 * existem: não inventa detalhe. O pixel novo de saída (X, Y) corresponde ao ponto
 * ((X + 0,5) / fator − 0,5, …) da imagem original.
 * @param {Float32Array} data @param {number} width @param {number} height
 * @param {number} factor inteiro ≥ 1
 * @returns {Float32Array} (width × fator) × (height × fator)
 */
export function upsampleCubic(data, width, height, factor) {
  if (factor === 1) return data;
  const W = width * factor;
  const H = height * factor;
  // Para cada fase (posição dentro do pixel), o primeiro vizinho e os quatro pesos.
  const phases = [];
  for (let p = 0; p < factor; p++) {
    const u = (p + 0.5) / factor - 0.5;
    const base = Math.floor(u);
    phases.push({ base, w: catmullRom(u - base) });
  }
  const clampIndex = (v, max) => (v < 0 ? 0 : v > max ? max : v);
  const rows = new Float32Array(W * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      for (let p = 0; p < factor; p++) {
        const { base, w } = phases[p];
        let acc = 0;
        for (let k = 0; k < 4; k++) acc += w[k] * data[row + clampIndex(x + base - 1 + k, width - 1)];
        rows[y * W + x * factor + p] = acc;
      }
    }
  }
  const out = new Float32Array(W * H);
  for (let y = 0; y < height; y++) {
    for (let p = 0; p < factor; p++) {
      const { base, w } = phases[p];
      const r = [0, 1, 2, 3].map((k) => clampIndex(y + base - 1 + k, height - 1) * W);
      const dst = (y * factor + p) * W;
      for (let X = 0; X < W; X++) {
        out[dst + X] = w[0] * rows[r[0] + X] + w[1] * rows[r[1] + X] + w[2] * rows[r[2] + X] + w[3] * rows[r[3] + X];
      }
    }
  }
  return out;
}

/** Pesos de Catmull-Rom para os vizinhos −1, 0, +1, +2 de um ponto a uma distância t ∈ [0, 1). */
function catmullRom(t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (-t3 + 2 * t2 - t),
    0.5 * (3 * t3 - 5 * t2 + 2),
    0.5 * (-3 * t3 + 4 * t2 + t),
    0.5 * (t3 - t2),
  ];
}

/**
 * Reduz por um fator inteiro tirando a média de cada bloco (blocos da borda podem ser menores).
 * @returns {{data:Float32Array,width:number,height:number}}
 */
export function shrinkMean(data, width, height, factor) {
  const sw = Math.ceil(width / factor);
  const sh = Math.ceil(height / factor);
  const sum = new Float32Array(sw * sh);
  const count = new Float32Array(sw * sh);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const by = ((y / factor) | 0) * sw;
    for (let x = 0; x < width; x++) {
      const k = by + ((x / factor) | 0);
      sum[k] += data[row + x];
      count[k]++;
    }
  }
  for (let k = 0; k < sum.length; k++) sum[k] /= count[k];
  return { data: sum, width: sw, height: sh };
}

/** Amplia de volta (bilinear, centros de pixel alinhados) uma imagem reduzida por shrinkMean. */
export function growBilinear(small, sw, sh, width, height, factor) {
  const out = new Float32Array(width * height);
  const xs0 = new Int32Array(width);
  const xs1 = new Int32Array(width);
  const fx = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    let sx = (x + 0.5) / factor - 0.5;
    if (sx < 0) sx = 0;
    if (sx > sw - 1) sx = sw - 1;
    xs0[x] = Math.floor(sx);
    xs1[x] = Math.min(sw - 1, xs0[x] + 1);
    fx[x] = sx - xs0[x];
  }
  for (let y = 0; y < height; y++) {
    let sy = (y + 0.5) / factor - 0.5;
    if (sy < 0) sy = 0;
    if (sy > sh - 1) sy = sh - 1;
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    const r0 = y0 * sw;
    const r1 = y1 * sw;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const a = small[r0 + xs0[x]] + (small[r0 + xs1[x]] - small[r0 + xs0[x]]) * fx[x];
      const b = small[r1 + xs0[x]] + (small[r1 + xs1[x]] - small[r1 + xs0[x]]) * fx[x];
      out[row + x] = a + (b - a) * fy;
    }
  }
  return out;
}
