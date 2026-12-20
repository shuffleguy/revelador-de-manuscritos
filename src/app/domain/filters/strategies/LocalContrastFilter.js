import { Filter, range } from '../Filter.js';
import { clahe } from '../../imaging/clahe.js';

export class LocalContrastFilter extends Filter {
  constructor() {
    super({
      id: 'clahe',
      label: 'Contraste local',
      description: 'Contraste região por região (CLAHE). Regiões de papel liso são poupadas, para o grão não virar ruído.',
      params: [range('tiles', 'Regiões', 2, 12, 1, 8), range('clip', 'Limite', 1, 5, 0.25, 2.5)],
    });
  }

  apply(raster, { tiles, clip }) {
    return raster.withChannels([clahe(raster.gray, raster.width, raster.height, tiles, clip)]);
  }
}
