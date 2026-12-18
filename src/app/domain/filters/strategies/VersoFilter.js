import { Filter, range } from '../Filter.js';

export class VersoFilter extends Filter {
  constructor() {
    super({
      id: 'verso',
      label: 'Tirar tinta do verso',
      description:
        'Espelha a página anterior, alinha sozinho (inclusive curvas da página) e clareia a tinta que atravessou o papel, só onde o alinhamento é confiável.',
      params: [range('strength', 'Força', 0, 1.2, 0.05, 0.55), range('minConfidence', 'Só onde alinhou', 0.1, 0.6, 0.05, 0.3)],
    });
  }

  apply(raster, { strength, minConfidence }, context) {
    if (!context.verso) {
      context.diagnostics.needsVerso = true;
      return raster;
    }
    const out = context.verso.subtract(raster.gray, strength, minConfidence);
    context.diagnostics.verso = context.verso.result.transform;
    return raster.withChannels([out]);
  }
}
