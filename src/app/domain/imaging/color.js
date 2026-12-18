import { Raster } from './Raster.js';

/** Luminância Rec. 601. */
export function luminance(r, g, b) {
  const n = r.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = 0.299 * r[i] + 0.587 * g[i] + 0.114 * b[i];
  return out;
}

/** Garante uma imagem de um canal. */
export function toGrayRaster(raster) {
  if (!raster.isColor) return raster;
  const [r, g, b] = raster.channels;
  return Raster.fromGray(raster.width, raster.height, luminance(r, g, b));
}

/**
 * Diz se uma imagem RGB é, na prática, cinza (microfilme, escaneamento em tons de cinza).
 * @param {Raster} raster
 * @param {number} [tolerance] diferença média entre canais abaixo da qual a imagem é cinza
 */
export function isEffectivelyGray(raster, tolerance = 3) {
  if (!raster.isColor) return true;
  const [r, g, b] = raster.channels;
  const step = 97;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < r.length; i += step) {
    sum += Math.abs(r[i] - g[i]) + Math.abs(g[i] - b[i]);
    count++;
  }
  return sum / count <= tolerance;
}

/** Desvio-padrão aproximado (amostragem), usado para escolher o canal de maior contraste. */
export function sampledStdDev(data, step = 7) {
  let sum = 0;
  let sq = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += step) {
    sum += data[i];
    sq += data[i] * data[i];
    n++;
  }
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sq / n - mean * mean));
}
