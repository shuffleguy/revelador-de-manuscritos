import { Filter } from '../Filter.js';
import { flattenBackground } from '../../imaging/background.js';

export class BackgroundFilter extends Filter {
  constructor() {
    super({
      id: 'fundo',
      label: 'Remover fundo',
      description: 'Divide a imagem por uma estimativa do papel: somem sombra, manchas claras e luz desigual.',
      input: 'any',
      combinesWithExclusive: true,
    });
  }

  apply(raster) {
    return raster.withChannels(raster.channels.map((c) => flattenBackground(c, raster.width, raster.height)));
  }
}
