import { toGrayRaster } from '../imaging/color.js';

/**
 * Aplica, em ordem, os filtros ligados (padrão Pipeline).
 * Adapta a entrada de cada filtro: converte para cinza quando ele pede cinza
 * e pula filtros de cor quando a imagem já está em cinza.
 */
export class FilterPipeline {
  /** @param {import('./FilterRegistry.js').FilterRegistry} registry */
  constructor(registry) {
    this.registry = registry;
  }

  /**
   * @param {import('../imaging/Raster.js').Raster} raster
   * @param {Iterable<string>} enabled ids dos filtros ligados
   * @param {Record<string, Record<string, number|string>>} params parâmetros por filtro
   * @param {Omit<import('./Filter.js').FilterContext,'diagnostics'>} context
   * @returns {{raster: import('../imaging/Raster.js').Raster, diagnostics: Record<string, unknown>}}
   */
  run(raster, enabled, params, context) {
    const on = new Set(enabled);
    const diagnostics = {};
    let current = raster;
    for (const filter of this.registry.all()) {
      if (!on.has(filter.id)) continue;
      if (filter.input === 'color' && !current.isColor) continue;
      if (filter.input === 'gray') current = toGrayRaster(current);
      const values = filter.constrain({ ...filter.defaults(), ...(params[filter.id] || {}) });
      current = filter.apply(current, values, { ...context, diagnostics });
    }
    return { raster: current, diagnostics };
  }
}
