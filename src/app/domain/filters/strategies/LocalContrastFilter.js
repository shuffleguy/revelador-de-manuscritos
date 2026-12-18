import { Filter, range } from '../Filter.js';
import { clahe } from '../../imaging/clahe.js';

export class LocalContrastFilter extends Filter {
  constructor() {
    super({
      id: 'clahe',
      label: 'Contraste local',
      description: 'Contraste região por região (CLAHE).',
      params: [range('tiles', 'Regiões', 2, 16, 1, 8), range('clip', 'Limite', 1, 8, 0.5, 2.5)],
    });
  }

  apply(raster, { tiles, clip }) {
    return raster.withChannels([clahe(raster.gray, raster.width, raster.height, tiles, clip)]);
  }
}
