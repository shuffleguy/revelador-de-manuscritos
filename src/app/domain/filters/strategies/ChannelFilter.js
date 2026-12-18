import { Filter } from '../Filter.js';
import { stretch } from '../../imaging/histogram.js';
import { sampledStdDev } from '../../imaging/color.js';
import { Raster } from '../../imaging/Raster.js';

export class ChannelFilter extends Filter {
  constructor() {
    super({
      id: 'canal',
      label: 'Canal de cor',
      description: 'Mostra um só canal de cor; o automático escolhe o de maior contraste.',
      input: 'color',
      colorOnly: true,
      params: [
        {
          id: 'channel',
          label: 'Canal',
          type: 'select',
          default: 'auto',
          options: [
            { value: 'auto', label: 'Automático' },
            { value: '0', label: 'Vermelho' },
            { value: '1', label: 'Verde' },
            { value: '2', label: 'Azul' },
          ],
        },
      ],
    });
  }

  apply(raster, { channel }) {
    let index = Number(channel);
    if (channel === 'auto') {
      const spread = raster.channels.map((c) => sampledStdDev(c));
      index = spread.indexOf(Math.max(...spread));
    }
    return Raster.fromGray(raster.width, raster.height, stretch(raster.channels[index]));
  }
}
