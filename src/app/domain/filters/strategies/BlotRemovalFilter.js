import { Filter, range } from '../Filter.js';
import { extractStrokes } from '../../imaging/morphology.js';

/** Resolução de referência em que o tamanho do traço foi calibrado. */
const REFERENCE_WIDTH = 2400;

export class BlotRemovalFilter extends Filter {
  constructor() {
    super({
      id: 'borrao',
      label: 'Tirar borrões e manchas',
      description: 'Apaga manchas e borrões mais grossos que o traço da pena. Aumente se as letras sumirem.',
      params: [range('strokeSize', 'Tamanho máximo do traço', 2, 24, 1, 7)],
    });
  }

  apply(raster, { strokeSize }) {
    const radius = Math.max(1, Math.round((strokeSize * raster.width) / REFERENCE_WIDTH));
    return raster.withChannels([extractStrokes(raster.gray, raster.width, raster.height, radius)]);
  }
}
