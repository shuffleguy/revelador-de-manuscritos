import { luminance } from '../domain/imaging/color.js';

/**
 * Lê arquivos de imagem e os converte para os formatos que o processamento usa.
 */
export class ImageLoader {
  /** @param {File|Blob} file */
  static async fromFile(file) {
    const url = URL.createObjectURL(file);
    try {
      return await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Formato de imagem não suportado'));
        img.src = url;
      });
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }

  /**
   * Redimensiona para caber no lado maior e devolve RGBA.
   * @param {CanvasImageSource & {width:number,height:number}} source
   */
  static toRGBA(source, maxSide) {
    const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
    const width = Math.round(source.width * scale);
    const height = Math.round(source.height * scale);
    const ctx = canvas(width, height).getContext('2d');
    ctx.drawImage(source, 0, 0, width, height);
    return { width, height, rgba: ctx.getImageData(0, 0, width, height).data };
  }

  /** Cinza espelhado horizontalmente, esticado para o tamanho dado (página anterior). */
  static toMirroredGray(source, width, height) {
    const ctx = canvas(width, height).getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(source, 0, 0, width, height);
    const d = ctx.getImageData(0, 0, width, height).data;
    const n = width * height;
    const r = new Float32Array(n);
    const g = new Float32Array(n);
    const b = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      r[i] = d[j];
      g[i] = d[j + 1];
      b[i] = d[j + 2];
    }
    return luminance(r, g, b);
  }
}

/** RGBA → URL de JPEG para exibir num <img> (permite salvar com toque longo). */
export async function frameToBlob({ width, height, rgba }, quality = 0.92) {
  const c = canvas(width, height);
  c.getContext('2d').putImageData(new ImageData(rgba, width, height), 0, 0);
  return new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', quality));
}

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}
