import { Filter, range } from '../Filter.js';
import { decorrelationStretch } from '../../imaging/decorrelation.js';

export class FalseColorFilter extends Filter {
  constructor() {
    super({
      id: 'corfalsa',
      label: 'Cor falsa (decorrelação)',
      description: 'Cor falsa no estilo DStretch, para fotos coloridas. Desliga os filtros de tons de cinza.',
      input: 'color',
      colorOnly: true,
      exclusive: true,
      params: [range('sigma', 'Intensidade', 20, 75, 1, 55)],
    });
  }

  apply(raster, { sigma }) {
    return raster.withChannels(decorrelationStretch(raster.channels, sigma));
  }
}
