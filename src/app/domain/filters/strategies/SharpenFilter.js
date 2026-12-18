import { Filter, range } from '../Filter.js';
import { unsharpMask } from '../../imaging/blur.js';

export class SharpenFilter extends Filter {
  constructor() {
    super({
      id: 'nitidez',
      label: 'Nitidez',
      description: 'Realça as bordas do traço.',
      params: [range('amount', 'Força', 0.2, 4, 0.1, 1.5), range('radius', 'Raio', 1, 8, 1, 2)],
    });
  }

  apply(raster, { amount, radius }) {
    return raster.withChannels([unsharpMask(raster.gray, raster.width, raster.height, amount, radius)]);
  }
}
