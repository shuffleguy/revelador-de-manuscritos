/**
 * Converte um Raster em RGBA de 8 bits, pronto para ImageData.
 * @param {import('./Raster.js').Raster} raster
 * @returns {Uint8ClampedArray}
 */
export function rasterToRGBA(raster) {
  const n = raster.size;
  const out = new Uint8ClampedArray(n * 4);
  if (raster.isColor) {
    const [r, g, b] = raster.channels;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      out[j] = r[i];
      out[j + 1] = g[i];
      out[j + 2] = b[i];
      out[j + 3] = 255;
    }
  } else {
    const g = raster.gray;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      out[j] = out[j + 1] = out[j + 2] = g[i];
      out[j + 3] = 255;
    }
  }
  return out;
}
