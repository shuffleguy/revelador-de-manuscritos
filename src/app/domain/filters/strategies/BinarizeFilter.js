import { Filter, pixelScale, range } from '../Filter.js';
import { sauvolaThreshold } from '../../imaging/sauvola.js';
import { bilinearSampler, upsampleCubic } from '../../imaging/sampling.js';
import { connectedToStrong, smallSpecks } from '../../imaging/specks.js';

/** Largura da transição suave entre tinta e papel, como fração do contraste da página. */
const SOFT_FRACTION = 0.25;
/** Escurecimento mínimo (fração do contraste da página) para um ponto contar como tinta segura. */
const STRONG_FRACTION = 0.45;
/** Quanto o limiar se afrouxa, no máximo, para os pontos fracos ligados a tinta segura. */
const RECOVER_SPAN = 0.15;

/** Posições de amostra dentro de cada pixel no contorno suave (2 × 2). */
const SUB = [-0.25, 0.25];

/**
 * Preto e branco com limiar adaptado a cada vizinhança (Sauvola).
 * - Contorno suave: cada pixel é avaliado em quatro pontos internos, sobre a imagem e o limiar
 *   interpolados, e recebe a fração coberta por tinta. As bordas ganham um meio-tom fino e
 *   deixam de ficar em escadinha, sobretudo em imagens pequenas; o fundo continua branco.
 * - Ignorar tinta clara: só vira preto o que for bem mais escuro que o papel da página. A
 *   tinta que atravessou o papel é mais clara que a escrita; sem isso, o limiar local a pinta
 *   de preto onde não há letra por perto.
 * - Tirar pontinhos: apaga manchas de tinta soltas menores que o tamanho escolhido.
 * - Recuperar traço fraco (histerese): primeiro marca a tinta segura, bem escura; depois aceita
 *   também os pontos fracos ligados a ela. A parte apagada de uma letra volta, presa à parte
 *   forte; uma mancha fraca solta, sem ligação com escrita, fica de fora.
 * - Alta definição (context.upscale = 2): a decisão "tinta ou papel" é tomada numa grade duas
 *   vezes mais fina, sobre a imagem e o limiar ampliados por interpolação bicúbica. O contorno
 *   das letras sai liso em vez de em degraus. Usado no mosaico e nas áreas vistas com zoom.
 */
export class BinarizeFilter extends Filter {
  constructor() {
    super({
      id: 'pb',
      label: 'Preto e branco',
      description:
        'Deixa a tinta preta e o papel branco, decidindo pela vizinhança de cada ponto. O contorno suave tira a escadinha das letras; "Tirar pontinhos" apaga sujeira e restos do verso.',
      params: [
        range('window', 'Janela', 11, 101, 2, 41),
        range('sensitivity', 'Sensibilidade', 0.02, 0.5, 0.01, 0.12),
        {
          id: 'edge',
          label: 'Contorno',
          type: 'select',
          options: [
            { value: 'suave', label: 'Suave' },
            { value: 'seco', label: 'Seco (só preto e branco)' },
          ],
          default: 'suave',
        },
        range('faint', 'Ignorar tinta clara', 0, 80, 1, 35),
        range('specks', 'Tirar pontinhos', 0, 80, 2, 10),
        range('recover', 'Recuperar traço fraco', 0, 100, 5, 50),
      ],
    });
  }

  apply(raster, { window, sensitivity, edge = 'suave', faint = 0, specks = 0, recover = 0 }, context = {}) {
    const { width, height } = raster;
    const gray = raster.gray;
    // Janela e pontinhos acompanham o tamanho da página: o mesmo ajuste vale em qualquer resolução.
    const scale = pixelScale(raster, context);
    const win = Math.max(11, Math.round((window * scale) / 2) * 2 + 1);
    const threshold = sauvolaThreshold(gray, width, height, win, sensitivity);
    // Num pedaço da página (área com zoom), o tom do papel e da tinta vem da página inteira:
    // medido só no pedaço, a tinta clara do verso pode parecer a mais escura e virar letra.
    const [darkest, paper] = context.levels || pageLevels(gray);
    if (faint > 0) {
      // "faint" % da distância entre a tinta mais escura e o papel: acima disso, é papel.
      const ceiling = paper - (paper - darkest) * (faint / 100);
      for (let i = 0; i < threshold.length; i++) if (threshold[i] > ceiling) threshold[i] = ceiling;
    }
    const range = Math.max(1, paper - darkest);
    const loosen = (recover / 100) * RECOVER_SPAN * range;
    const strongLevel = paper - STRONG_FRACTION * range;
    const weak = new Uint8Array(width * height);
    const strong = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) {
      const g = gray[i];
      if (g <= threshold[i] + loosen) weak[i] = 1;
      if (g <= threshold[i] && g <= strongLevel) strong[i] = 1;
    }
    const ink = recover > 0 ? connectedToStrong(weak, strong, width, height) : thresholded(gray, threshold);
    // Os pontos fracos aceitos são desenhados quase pretos (limiar logo acima deles); o resto, com o limiar normal.
    const recoveredLift = Math.max(10, range * SOFT_FRACTION) * 0.4;
    if (loosen > 0) for (let i = 0; i < ink.length; i++) if (ink[i] && gray[i] > threshold[i]) threshold[i] = gray[i] + recoveredLift;
    const removed = smallSpecks(ink, width, height, Math.round(specks * scale * scale));
    for (let i = 0; i < ink.length; i++) {
      // Mancha fraca solta, rejeitada pela histerese: some de vez, sem meio-tom.
      if (!ink[i] && weak[i] && recover > 0) removed[i] = 1;
    }
    const up = Math.max(1, Math.round(context.upscale || 1));
    if (up > 1) return upscaled(raster, { gray, threshold, ink, removed, edge, band: Math.max(10, (paper - darkest) * SOFT_FRACTION), scale: up });
    const out = new Float32Array(width * height);

    if (edge === 'seco') {
      for (let i = 0; i < out.length; i++) out[i] = ink[i] && !removed[i] ? 0 : 255;
      return raster.withChannels([out]);
    }

    const band = Math.max(10, (paper - darkest) * SOFT_FRACTION);
    const g = bilinearSampler(gray, width, height, 255);
    const t = bilinearSampler(threshold, width, height, 0);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (removed[i] || nearRemoved(removed, ink, i, x, y, width, height)) {
          out[i] = 255;
          continue;
        }
        let covered = 0;
        for (const sy of SUB) {
          for (const sx of SUB) {
            const d = g(x + sx, y + sy) - t(x + sx, y + sy);
            covered += smoothstep(-band / 2, band / 2, d);
          }
        }
        out[i] = 255 * (covered / 4);
      }
    }
    return raster.withChannels([out]);
  }
}

/**
 * Saída ampliada: cada pixel novo compara a imagem e o limiar interpolados (bicúbica).
 * As manchas apagadas usam a decisão do pixel original mais próximo.
 */
function upscaled(raster, { gray, threshold, ink, removed, edge, band, scale }) {
  const { width, height } = raster;
  const W = width * scale;
  const H = height * scale;
  const g = upsampleCubic(gray, width, height, scale);
  const t = upsampleCubic(threshold, width, height, scale);
  const out = new Float32Array(W * H);
  const half = band / 2;
  for (let Y = 0; Y < H; Y++) {
    const y = (Y / scale) | 0;
    for (let X = 0; X < W; X++) {
      const x = (X / scale) | 0;
      const i = y * width + x;
      const o = Y * W + X;
      if (removed[i] || nearRemoved(removed, ink, i, x, y, width, height)) {
        out[o] = 255;
        continue;
      }
      const d = g[o] - t[o];
      out[o] = edge === 'seco' ? (d <= 0 ? 0 : 255) : 255 * smoothstep(-half, half, d);
    }
  }
  return new raster.constructor(W, H, [out]);
}

/** Decisão simples, sem histerese: escuro abaixo do limiar. */
function thresholded(gray, threshold) {
  const ink = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) ink[i] = gray[i] <= threshold[i] ? 1 : 0;
  return ink;
}

/** Pixel de papel colado a uma mancha apagada: some junto, para não deixar uma auréola cinza. */
function nearRemoved(removed, ink, i, x, y, width, height) {
  if (ink[i]) return false;
  for (let dy = -1; dy <= 1; dy++) {
    const ny = y + dy;
    if (ny < 0 || ny >= height) continue;
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      if (nx >= 0 && nx < width && removed[ny * width + nx]) return true;
    }
  }
  return false;
}

/** Tinta mais escura e papel de uma imagem em cinza (percentis 2% e 90%). @returns {[number, number]} */
export function pageLevels(gray) {
  return percentiles(gray, 0.02, 0.9);
}

/** Percentis aproximados de uma imagem em tons de cinza (0–255), por histograma. */
function percentiles(gray, ...qs) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[Math.max(0, Math.min(255, gray[i] | 0))]++;
  return qs.map((q) => {
    const target = q * gray.length;
    let acc = 0;
    for (let v = 0; v < 256; v++) if ((acc += hist[v]) >= target) return v;
    return 255;
  });
}

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
