import { Filter, range } from '../Filter.js';

/**
 * Apaga a tinta das páginas vizinhas que atravessou o papel.
 * Recebe no contexto a tinta já alinhada de cada vizinha (anterior e seguinte).
 */
export class VersoFilter extends Filter {
  constructor() {
    super({
      id: 'verso',
      label: 'Tirar tinta do verso',
      description:
        'Coloca a página anterior atrás do lado esquerdo e a seguinte atrás do lado direito, alinha e clareia a tinta que atravessou o papel. Ajuste na aba Verso.',
      params: [range('strength', 'Força', 0, 1.2, 0.05, 0.55), range('minConfidence', 'Só onde alinhou', 0.1, 0.6, 0.05, 0.3)],
    });
  }

  apply(raster, { strength, minConfidence }, context) {
    const backings = context.backings || [];
    if (!backings.length) {
      context.diagnostics.needsVerso = true;
      return raster;
    }
    const g = raster.gray;
    const out = Float32Array.from(g);
    for (const { ink, confidence } of backings) {
      for (let i = 0; i < out.length; i++) {
        if (!ink[i]) continue;
        let w = (confidence[i] - minConfidence) / 0.15;
        w = w < 0 ? 0 : w > 1 ? 1 : w;
        out[i] += strength * w * ink[i];
      }
    }
    return raster.withChannels([out]);
  }
}
