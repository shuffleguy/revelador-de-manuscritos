/**
 * Imagem em ponto flutuante, independente de DOM.
 * Cada canal é um Float32Array de largura × altura com valores 0–255.
 * Um canal = tons de cinza; três canais = RGB.
 */
export class Raster {
  /**
   * @param {number} width
   * @param {number} height
   * @param {Float32Array[]} channels
   */
  constructor(width, height, channels) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
      throw new RangeError(`Dimensões inválidas: ${width} × ${height}`);
    }
    if (channels.length !== 1 && channels.length !== 3) {
      throw new RangeError(`Número de canais inválido: ${channels.length}`);
    }
    for (const c of channels) {
      if (c.length !== width * height) throw new RangeError('Canal com tamanho diferente da imagem');
    }
    this.width = width;
    this.height = height;
    this.channels = channels;
    Object.freeze(this);
  }

  get size() {
    return this.width * this.height;
  }

  get isColor() {
    return this.channels.length === 3;
  }

  /** @returns {Float32Array} o único canal de uma imagem em cinza */
  get gray() {
    if (this.isColor) throw new TypeError('Imagem colorida não tem canal único');
    return this.channels[0];
  }

  static fromGray(width, height, data) {
    return new Raster(width, height, [data]);
  }

  static fromRGB(width, height, r, g, b) {
    return new Raster(width, height, [r, g, b]);
  }

  /** Converte RGBA de 8 bits (ImageData) em Raster RGB. */
  static fromRGBA(width, height, rgba) {
    const n = width * height;
    const r = new Float32Array(n);
    const g = new Float32Array(n);
    const b = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      r[i] = rgba[j];
      g[i] = rgba[j + 1];
      b[i] = rgba[j + 2];
    }
    return new Raster(width, height, [r, g, b]);
  }

  /** Mesmo tamanho, outros canais. */
  withChannels(channels) {
    return new Raster(this.width, this.height, channels);
  }
}
