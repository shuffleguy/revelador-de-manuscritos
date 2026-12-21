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
   * @param {{key:string, store:Map<string,{raster:any,diagnostics:object}>, used:Set<string>}} [memo]
   *   guarda o resultado de cada etapa: ao mexer num filtro, os anteriores não se refazem.
   *   `key` descreve a entrada (foto, vizinhas, tipo de foto); cada etapa soma o seu filtro e ajustes.
   * @returns {{raster: import('../imaging/Raster.js').Raster, diagnostics: Record<string, unknown>}}
   */
  run(raster, enabled, params, context, memo) {
    const on = new Set(enabled);
    const diagnostics = {};
    let current = raster;
    let key = memo?.key ?? '';
    for (const filter of this.registry.all()) {
      if (!on.has(filter.id)) continue;
      if (filter.input === 'color' && !current.isColor) continue;
      const values = filter.constrain({ ...filter.defaults(), ...(params[filter.id] || {}) });
      const inputKey = key;
      key = `${key}|${filter.id}:${JSON.stringify(values)}`;
      const hit = memo?.store.get(key);
      if (hit) {
        current = hit.raster;
        Object.assign(diagnostics, hit.diagnostics);
        memo.used.add(key);
        continue;
      }
      if (filter.input === 'gray') current = toGrayRaster(current);
      const own = {};
      current = filter.apply(current, values, { ...context, diagnostics: own, cacheKey: memo ? inputKey : '' });
      Object.assign(diagnostics, own);
      if (memo) {
        memo.store.set(key, { raster: current, diagnostics: own });
        memo.used.add(key);
      }
    }
    return { raster: current, diagnostics, key };
  }
}
