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
