import { Filter, range } from '../Filter.js';
import { sauvola } from '../../imaging/sauvola.js';

export class BinarizeFilter extends Filter {
  constructor() {
    super({
      id: 'pb',
      label: 'Preto e branco',
      description: 'Binariza com limiar adaptado a cada vizinhança (Sauvola).',
      params: [range('window', 'Janela', 11, 101, 2, 41), range('sensitivity', 'Sensibilidade', 0.02, 0.5, 0.01, 0.12)],
    });
  }

  apply(raster, { window, sensitivity }) {
    return raster.withChannels([sauvola(raster.gray, raster.width, raster.height, window, sensitivity)]);
  }
}
