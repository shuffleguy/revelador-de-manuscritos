import { Filter, range, pixelScale } from '../Filter.js';
import { estimateBackground } from '../../imaging/background.js';
import { boxBlur, gaussianApprox } from '../../imaging/blur.js';
import { shrinkMean, growBilinear } from '../../imaging/sampling.js';

const ROUNDS = 4;
const TILE = 160;
const GAIN_QUANTILE = 0.5;
/** Abaixo desta largura não há pontos suficientes para medir o vazamento: usa o clareamento simples. */
const SMALL_PAGE = 1200;
/** Acima disto (pixels), a separação das faces corre em meia resolução. */
const HALF_RES_PIXELS = 2_000_000;
const MEMO_SIZE = 3;
/** Força 1 no método "destacar" = o padrão da versão 1.5. */
const HIGHLIGHT_GAIN = 0.55;
const MAX_GAIN = 0.85;
const MIN_OTHER = 0.06;
const CORE_FRACTION = 0.5;
const CONFIDENCE_RAMP = 0.15;

/**
 * Apaga a tinta que atravessou o papel, separando as duas faces juntas.
 *
 * A foto de trás mostra a escrita de trás e também a escrita da frente vazada para lá.
 * Se ela fosse usada inteira, a escrita da frente seria confundida com mancha. Por isso o
 * filtro limpa as duas: tira da foto de trás o que veio da frente, usa o que sobrou para limpar
 * a frente, e repete algumas vezes até as duas pararem de mudar.
 *
 * As contas são feitas em absorção (logaritmo da luz que passa), em que as tintas das duas faces
 * se somam. O vazamento é desfocado pelo papel, então a outra face é desfocada antes de ser
 * descontada, e quanto ela vaza é medido sozinho em cada região da folha.
 */
export class VersoFilter extends Filter {
  constructor() {
    super({
      id: 'verso',
      label: 'Tirar tinta do verso',
      description:
        'Usa as fotos de trás (a outra face da folha, ou a página anterior e a seguinte de um livro aberto) para tirar a tinta que atravessou o papel. "Destacar" deixa a escrita da frente intacta e pinta o vazamento de branco; "Apagar" separa as duas faces e devolve o papel, melhor para o preto e branco. Ajuste na aba Verso.',
      params: [
        {
          id: 'mode',
          label: 'Método',
          type: 'select',
          options: [
            { value: 'destacar', label: 'Destacar o verso em branco' },
            { value: 'separar', label: 'Apagar o verso (separar as faces)' },
          ],
          default: 'destacar',
        },
        range('strength', 'Força', 0, 2, 0.05, 1),
        range('minConfidence', 'Só onde alinhou', 0.1, 0.6, 0.05, 0.3),
      ],
    });
  }

  apply(raster, { mode = 'destacar', strength, minConfidence }, context) {
    const backings = context.backings || [];
    if (!backings.length) {
      context.diagnostics.needsVerso = true;
      return raster;
    }
    if (mode === 'destacar') return highlight(raster, backings, strength, minConfidence);
    const { width: w, height: h } = raster;
    const g = raster.gray;
    // A largura da página inteira decide o método, mesmo numa prévia reduzida.
    if ((context.fullWidth || context.pageWidth || w) < SMALL_PAGE) return lightenOnly(raster, backings, minConfidence);
    const n = g.length;
    const paper = estimateBackground(g, w, h);
    const front = new Float32Array(n);
    for (let i = 0; i < n; i++) front[i] = absorbance(g[i], paper[i]);

    // A separação das faces não depende da força: fica guardada e só o último passo se refaz.
    const key = context.cacheKey ? `${context.cacheKey}|${minConfidence}` : '';
    this.memo ??= new Map();
    let bleed = key ? this.memo.get(key) : null;
    if (!bleed) {
      bleed = this.estimateBleed(front, paper, backings, minConfidence, w, h, pixelScale(raster, context));
      if (key) {
        // Guarda poucas separações (a do tamanho cheio e a da prévia), as mais recentes.
        this.memo.set(key, bleed);
        while (this.memo.size > MEMO_SIZE) this.memo.delete(this.memo.keys().next().value);
      }
    }

    const result = new Float32Array(n);
    let erased = 0;
    for (let i = 0; i < n; i++) {
      const v = front[i] - strength * bleed[i];
      const clean = v > 0 ? v : 0;
      if (clean >= front[i]) {
        result[i] = g[i];
        continue;
      }
      const restored = paper[i] * Math.exp(-clean);
      result[i] = Math.min(restored, Math.max(g[i], paper[i]));
      if (result[i] - g[i] > 4) erased++;
    }
    context.diagnostics.versoErased = erased / n;
    return raster.withChannels([result]);
  }

  /**
   * Quanto a tinta de trás escurece cada ponto da frente, em absorção. Em fotos grandes, as
   * rodadas correm em meia resolução: o vazamento já chega desfocado pelo papel, então perde
   * pouco, e o trabalho cai para um quarto.
   */
  estimateBleed(frontFull, paper, backings, minConfidence, w, h, scale) {
    const n = w * h;
    const factor = n > HALF_RES_PIXELS ? 2 : 1;
    const observedFull = backings.map(({ ink, confidence }) => {
      const a = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        if (!ink[i]) continue;
        let c = (confidence[i] - minConfidence) / CONFIDENCE_RAMP;
        c = c < 0 ? 0 : c > 1 ? 1 : c;
        if (c) a[i] = c * absorbance(paper[i] - ink[i], paper[i]);
      }
      return a;
    });
    let front = frontFull;
    let sw = w;
    let sh = h;
    let observed = observedFull;
    if (factor > 1) {
      const small = shrinkMean(frontFull, w, h, factor);
      [front, sw, sh] = [small.data, small.width, small.height];
      observed = observedFull.map((a) => shrinkMean(a, w, h, factor).data);
    }
    const sn = sw * sh;
    const radius = Math.max(1, Math.round((1.5 * scale) / factor));
    const tile = Math.max(24, Math.round((TILE * scale) / factor));
    const backs = observed.map((a) => ({ observed: a, clean: a }));
    let clean = front;
    let bleed = new Float32Array(sn);
    for (let round = 0; round < ROUNDS; round++) {
      // 1. Tira de cada foto de trás o vazamento da frente (como a frente está agora).
      const frontBlur = gaussianApprox(clean, sw, sh, radius);
      for (const b of backs) {
        const gain = gainMap(b.observed, frontBlur, sw, sh, tile);
        const out = new Float32Array(sn);
        for (let i = 0; i < sn; i++) {
          const v = b.observed[i] - gain[i] * frontBlur[i];
          out[i] = v > 0 ? v : 0;
        }
        b.clean = out;
      }
      // 2. Tira da frente o vazamento do que sobrou atrás.
      const backBlur = new Float32Array(sn);
      for (const b of backs) {
        const blurred = gaussianApprox(b.clean, sw, sh, radius);
        for (let i = 0; i < sn; i++) backBlur[i] += blurred[i];
      }
      const gain = gainMap(front, backBlur, sw, sh, tile);
      bleed = new Float32Array(sn);
      const out = new Float32Array(sn);
      for (let i = 0; i < sn; i++) {
        bleed[i] = gain[i] * backBlur[i];
        const v = front[i] - bleed[i];
        out[i] = v > 0 ? v : 0;
      }
      clean = out;
    }
    return factor > 1 ? growBilinear(bleed, sw, sh, w, h, factor) : bleed;
  }
}

/**
 * O método da versão 1.5: soma à foto a tinta de trás, já alinhada. A escrita da frente fica
 * intacta e escura; onde só havia vazamento, o traço passa do tom do papel e aparece em branco,
 * fácil de o olho ignorar. Uma passada só: é instantâneo.
 */
function highlight(raster, backings, strength, minConfidence) {
  const g = raster.gray;
  const out = Float32Array.from(g);
  const k = HIGHLIGHT_GAIN * strength;
  for (const { ink, confidence } of backings) {
    for (let i = 0; i < out.length; i++) {
      if (!ink[i]) continue;
      let c = (confidence[i] - minConfidence) / CONFIDENCE_RAMP;
      c = c < 0 ? 0 : c > 1 ? 1 : c;
      out[i] += k * c * ink[i];
    }
  }
  return raster.withChannels([out]);
}

function absorbance(value, paper) {
  const p = Math.max(paper, 1);
  const v = Math.min(Math.max(value, p * 0.03), p);
  return Math.log(p / v);
}

/**
 * Quanto a outra face vaza para esta, região por região: a razão entre a tinta desta face e a da
 * outra, onde a outra tem tinta. Usa um quantil baixo, porque onde as duas escritas se cruzam a
 * razão sobe sem que o vazamento seja maior. O mapa é suavizado para não deixar degraus.
 */
function gainMap(own, other, w, h, tile) {
  const tx = Math.ceil(w / tile);
  const ty = Math.ceil(h / tile);
  const values = new Float32Array(tx * ty).fill(NaN);
  const all = [];
  for (let by = 0; by < ty; by++) {
    for (let bx = 0; bx < tx; bx++) {
      // Só o miolo dos traços da outra face: na borda desfocada, um pequeno erro de alinhamento
      // já faz a razão cair para perto de zero.
      const levels = scratchA.reset();
      for (let y = by * tile; y < Math.min(h, (by + 1) * tile); y += 2) {
        for (let x = bx * tile; x < Math.min(w, (bx + 1) * tile); x += 2) {
          const v = other[y * w + x];
          if (v > MIN_OTHER) levels.push(v);
        }
      }
      if (levels.length < 40) continue;
      const core = Math.max(MIN_OTHER, CORE_FRACTION * levels.quantile(0.9));
      const ratios = scratchB.reset();
      for (let y = by * tile; y < Math.min(h, (by + 1) * tile); y += 2) {
        for (let x = bx * tile; x < Math.min(w, (bx + 1) * tile); x += 2) {
          const i = y * w + x;
          if (other[i] > core) ratios.push(own[i] / other[i]);
        }
      }
      if (ratios.length < 20) continue;
      const q = Math.min(MAX_GAIN, ratios.quantile(GAIN_QUANTILE));
      values[by * tx + bx] = q;
      all.push(q);
    }
  }
  all.sort((a, b) => a - b);
  const fallback = all.length ? all[Math.floor(all.length / 2)] : 0;
  const map = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const by = Math.min(ty - 1, Math.floor(y / tile));
    for (let x = 0; x < w; x++) {
      const v = values[by * tx + Math.min(tx - 1, Math.floor(x / tile))];
      map[y * w + x] = Number.isNaN(v) ? fallback : v;
    }
  }
  return boxBlur(map, w, h, Math.round(tile / 2));
}


/**
 * Clareamento simples, para fotos pequenas: divide pela luz que a tinta de trás tirou, sem
 * separar as faces. O resultado nunca passa do tom do papel em volta.
 */
function lightenOnly(raster, backings, minConfidence) {
  const g = raster.gray;
  const paper = estimateBackground(g, raster.width, raster.height);
  const transmission = new Float32Array(g.length).fill(1);
  for (const { ink, confidence } of backings) {
    for (let i = 0; i < g.length; i++) {
      if (!ink[i]) continue;
      let c = (confidence[i] - minConfidence) / CONFIDENCE_RAMP;
      c = c < 0 ? 0 : c > 1 ? 1 : c;
      transmission[i] *= 1 - Math.min(0.9, (0.55 * c * ink[i]) / Math.max(paper[i], 1));
    }
  }
  const out = new Float32Array(g.length);
  for (let i = 0; i < g.length; i++) {
    out[i] = transmission[i] < 1 ? Math.min(g[i] / transmission[i], Math.max(g[i], paper[i])) : g[i];
  }
  return raster.withChannels([out]);
}

/** Lista de números reaproveitada entre blocos, com quantil por ordenação numérica nativa. */
class Scratch {
  constructor() {
    this.data = new Float32Array(4096);
    this.length = 0;
  }

  reset() {
    this.length = 0;
    return this;
  }

  push(v) {
    if (this.length === this.data.length) {
      const bigger = new Float32Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    this.data[this.length++] = v;
  }

  quantile(q) {
    const view = this.data.subarray(0, this.length).sort();
    return view[Math.floor(this.length * q)];
  }
}

const scratchA = new Scratch();
const scratchB = new Scratch();
