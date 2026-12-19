import { Filter, range } from '../Filter.js';
import { estimateBackground } from '../../imaging/background.js';

/**
 * Apaga a tinta que atravessou o papel.
 * Recebe no contexto a tinta já alinhada de cada foto de trás: a outra face (página única)
 * ou a anterior e a seguinte (livro aberto), cada uma já limitada à área em que age.
 */
export class VersoFilter extends Filter {
  constructor() {
    super({
      id: 'verso',
      label: 'Tirar tinta do verso',
      description:
        'Clareia a tinta que atravessou o papel usando as fotos de trás: a outra face da folha, numa página única, ou a página anterior e a seguinte, num livro aberto. Ajuste na aba Verso.',
      params: [range('strength', 'Força', 0, 1.2, 0.05, 0.55), range('minConfidence', 'Só onde alinhou', 0.1, 0.6, 0.05, 0.3)],
    });
  }

  /**
   * A tinta de trás escurece o papel por uma proporção (deixa passar menos luz), então é desfeita
   * dividindo, não somando: onde só há tinta de trás, o pixel volta ao tom do papel; onde ela
   * cruza a escrita da frente, a escrita continua escura. O resultado nunca passa do tom do papel
   * em volta, para não deixar riscos mais brancos que a folha.
   */
  apply(raster, { strength, minConfidence }, context) {
    const backings = context.backings || [];
    if (!backings.length) {
      context.diagnostics.needsVerso = true;
      return raster;
    }
    const g = raster.gray;
    const paper = estimateBackground(g, raster.width, raster.height);
    const transmission = new Float32Array(g.length).fill(1);
    for (const { ink, confidence } of backings) {
      for (let i = 0; i < g.length; i++) {
        if (!ink[i]) continue;
        let w = (confidence[i] - minConfidence) / 0.15;
        w = w < 0 ? 0 : w > 1 ? 1 : w;
        const darkening = Math.min(0.9, (strength * w * ink[i]) / Math.max(paper[i], 1));
        transmission[i] *= 1 - darkening;
      }
    }
    const out = new Float32Array(g.length);
    for (let i = 0; i < g.length; i++) {
      const restored = g[i] / transmission[i];
      out[i] = transmission[i] < 1 ? Math.min(restored, Math.max(g[i], paper[i])) : g[i];
    }
    return raster.withChannels([out]);
  }
}
