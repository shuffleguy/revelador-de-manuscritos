import { Filter, pixelScale, range } from '../Filter.js';
import { unsharpMask } from '../../imaging/blur.js';
import { squareExtremum } from '../../imaging/morphology.js';

/** Quanto o resultado pode passar do tom mais claro ou mais escuro da vizinhança. */
const HALO_MARGIN = 10;

export class SharpenFilter extends Filter {
  constructor() {
    super({
      id: 'nitidez',
      label: 'Nitidez',
      description: 'Realça as bordas do traço, sem criar auréolas em volta das letras.',
      params: [range('amount', 'Força', 0.2, 2.5, 0.1, 1.2), range('radius', 'Raio', 1, 5, 1, 2)],
    });
  }

  apply(raster, { amount, radius }, context = {}) {
    const { width, height, gray } = raster;
    const r = Math.max(1, Math.round(radius * pixelScale(raster, context)));
    const sharp = unsharpMask(gray, width, height, amount, r);
    // Sem auréola: cada pixel fica dentro da faixa de tons dos vizinhos (com uma folga pequena).
    // A borda fica mais firme, mas não surge a linha clara e a linha escura em volta da letra.
    const lo = squareExtremum(gray, width, height, 1, false);
    const hi = squareExtremum(gray, width, height, 1, true);
    for (let i = 0; i < sharp.length; i++) {
      const min = lo[i] - HALO_MARGIN;
      const max = hi[i] + HALO_MARGIN;
      sharp[i] = sharp[i] < min ? min : sharp[i] > max ? max : sharp[i];
    }
    return raster.withChannels([sharp]);
  }
}
