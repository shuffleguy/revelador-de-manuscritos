import { Filter, range } from '../Filter.js';
import { levels } from '../../imaging/histogram.js';

export class LevelsFilter extends Filter {
  constructor() {
    super({
      id: 'niveis',
      label: 'Níveis',
      description: 'Define o que vira preto e branco; o gama clareia ou escurece os tons médios.',
      params: [range('black', 'Preto', 0, 220, 1, 60), range('white', 'Branco', 30, 255, 1, 215), range('gamma', 'Gama (claro ↔ escuro)', 0.3, 3, 0.05, 1.3)],
    });
  }

  apply(raster, { black, white, gamma }) {
    return raster.withChannels([levels(raster.gray, black, white, gamma)]);
  }
}
