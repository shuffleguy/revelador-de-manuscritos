import { FilterRegistry } from './FilterRegistry.js';
import { ChannelFilter } from './strategies/ChannelFilter.js';
import { VersoFilter } from './strategies/VersoFilter.js';
import { BackgroundFilter } from './strategies/BackgroundFilter.js';
import { BlotRemovalFilter } from './strategies/BlotRemovalFilter.js';
import { SharpenFilter } from './strategies/SharpenFilter.js';
import { LocalContrastFilter } from './strategies/LocalContrastFilter.js';
import { LevelsFilter } from './strategies/LevelsFilter.js';
import { BinarizeFilter } from './strategies/BinarizeFilter.js';
import { InvertFilter } from './strategies/InvertFilter.js';
import { FalseColorFilter } from './strategies/FalseColorFilter.js';

export { FilterPipeline } from './FilterPipeline.js';
export { FilterSelection } from './FilterSelection.js';
export { FilterRegistry } from './FilterRegistry.js';

/**
 * Fábrica do registro padrão. A ordem abaixo é a ordem de aplicação.
 * (Ponto único de mudança para incluir ou reordenar filtros.)
 */
export function createDefaultRegistry() {
  return new FilterRegistry()
    .register(new ChannelFilter())
    .register(new VersoFilter())
    .register(new BackgroundFilter())
    .register(new BlotRemovalFilter())
    .register(new SharpenFilter())
    .register(new LocalContrastFilter())
    .register(new LevelsFilter())
    .register(new BinarizeFilter())
    .register(new InvertFilter())
    .register(new FalseColorFilter());
}
