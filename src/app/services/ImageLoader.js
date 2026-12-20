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
   * Tamanho de trabalho para um lado maior escolhido. maxSide 0 = original (só limitado pelo
   * teto de pixels, que protege a memória do aparelho).
   * @returns {{width:number,height:number}}
   */
  static workingSize(source, maxSide) {
    const big = Math.max(source.width, source.height);
    let scale = maxSide > 0 ? Math.min(1, maxSide / big) : 1;
    const area = source.width * source.height * scale * scale;
    if (area > MAX_WORKING_PIXELS) scale *= Math.sqrt(MAX_WORKING_PIXELS / area);
    return { width: Math.max(1, Math.round(source.width * scale)), height: Math.max(1, Math.round(source.height * scale)) };
  }

  /**
   * Redimensiona para caber no lado maior e devolve RGBA.
   * @param {CanvasImageSource & {width:number,height:number}} source
   */
  static toRGBA(source, maxSide) {
    const { width, height } = ImageLoader.workingSize(source, maxSide);
    const ctx = resized(source, width, height).getContext('2d');
    return { width, height, rgba: ctx.getImageData(0, 0, width, height).data };
  }

  /** Cinza espelhado horizontalmente, esticado para o tamanho dado (página anterior). */
  static toMirroredGray(source, width, height) {
    const ctx = canvas(width, height).getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(resized(source, width, height), 0, 0);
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

/**
 * RGBA → arquivo de imagem para exibir num <img> (permite salvar com toque longo).
 * JPEG para fotos; PNG para preto e branco, em que o JPEG borra o contorno das letras.
 * @param {'image/jpeg'|'image/png'} [type]
 */
export async function frameToBlob({ width, height, rgba }, quality = 0.92, type = 'image/jpeg') {
  const c = canvas(width, height);
  c.getContext('2d').putImageData(new ImageData(rgba, width, height), 0, 0);
  return new Promise((resolve) => c.toBlob(resolve, type, quality));
}

/** Teto de pixels da imagem de trabalho (≈ 20 megapixels), mesmo na resolução original. */
export const MAX_WORKING_PIXELS = 20_000_000;

/**
 * Redução de boa qualidade: reduz pela metade enquanto a imagem for mais que o dobro do
 * destino e faz o último passo com suavização alta. Uma redução direta e grande pula pixels
 * e deixa as letras serrilhadas.
 */
function resized(source, width, height) {
  let current = source;
  let w = source.width;
  let h = source.height;
  while (w / 2 >= width && h / 2 >= height) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    current = draw(current, w, h);
  }
  return draw(current, width, height);
}

function draw(source, width, height) {
  const c = canvas(width, height);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return c;
}

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}
