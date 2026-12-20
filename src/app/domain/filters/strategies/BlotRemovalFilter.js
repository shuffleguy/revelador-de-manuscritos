import { Filter, pixelScale, range } from '../Filter.js';
import { extractStrokes } from '../../imaging/morphology.js';

export class BlotRemovalFilter extends Filter {
  constructor() {
    super({
      id: 'borrao',
      label: 'Tirar borrões e manchas',
      description: 'Apaga manchas e borrões mais grossos que o traço da pena. Aumente se as letras sumirem.',
      params: [range('strokeSize', 'Tamanho máximo do traço', 3, 20, 1, 7)],
    });
  }

  apply(raster, { strokeSize }, context = {}) {
    const radius = Math.max(1, Math.round(strokeSize * pixelScale(raster, context)));
    return raster.withChannels([extractStrokes(raster.gray, raster.width, raster.height, radius)]);
  }
}
