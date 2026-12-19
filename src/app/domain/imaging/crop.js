import { Raster } from './Raster.js';

/**
 * Recorta um retângulo da imagem (coordenadas inteiras, já dentro dos limites).
 * @param {Raster} raster
 * @param {{x:number,y:number,width:number,height:number}} rect
 */
export function cropRaster(raster, { x, y, width, height }) {
  const channels = raster.channels.map((src) => {
    const out = new Float32Array(width * height);
    for (let row = 0; row < height; row++) {
      const from = (y + row) * raster.width + x;
      out.set(src.subarray(from, from + width), row * width);
    }
    return out;
  });
  return new Raster(width, height, channels);
}

/** Prende um retângulo aos limites da imagem e arredonda para pixels inteiros. */
export function clampRect({ x, y, width, height }, imageWidth, imageHeight) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(imageWidth, Math.ceil(x + width));
  const y1 = Math.min(imageHeight, Math.ceil(y + height));
  if (x1 - x0 < 1 || y1 - y0 < 1) throw new RangeError('Área fora da imagem');
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
