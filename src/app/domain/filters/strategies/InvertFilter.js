import { Filter } from '../Filter.js';
import { invert } from '../../imaging/histogram.js';

export class InvertFilter extends Filter {
  constructor() {
    super({ id: 'negativo', label: 'Negativo', description: 'Negativo, como no leitor de microfilme.', input: 'any' });
  }

  apply(raster) {
    return raster.withChannels(raster.channels.map(invert));
  }
}
