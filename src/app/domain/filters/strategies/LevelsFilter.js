import { Filter, range } from '../Filter.js';
import { levels } from '../../imaging/histogram.js';

/** Distância mínima entre o preto e o branco: abaixo disso a imagem vira só preto e branco chapados. */
export const MIN_LEVELS_GAP = 25;

export class LevelsFilter extends Filter {
  constructor() {
    super({
      id: 'niveis',
      label: 'Níveis',
      description: 'Define o que vira preto e branco; o gama clareia ou escurece os tons médios.',
      params: [range('black', 'Preto', 0, 200, 1, 60), range('white', 'Branco', 55, 255, 1, 215), range('gamma', 'Gama (claro ↔ escuro)', 0.4, 2.5, 0.05, 1.3)],
    });
  }

  /** O preto nunca alcança o branco: o controle que não foi mexido cede espaço. */
  constrain(values, changed) {
    let { black, white } = values;
    if (white - black >= MIN_LEVELS_GAP) return values;
    if (changed === 'white') black = Math.max(0, white - MIN_LEVELS_GAP);
    else white = Math.min(255, black + MIN_LEVELS_GAP);
    if (white - black < MIN_LEVELS_GAP) black = white - MIN_LEVELS_GAP;
    return { ...values, black, white };
  }

  apply(raster, { black, white, gamma }) {
    return raster.withChannels([levels(raster.gray, black, white, gamma)]);
  }
}
