/**
 * @typedef {{id:string,label:string,type:'range',min:number,max:number,step:number,default:number}} RangeParam
 * @typedef {{id:string,label:string,type:'select',options:{value:string,label:string}[],default:string}} SelectParam
 * @typedef {RangeParam|SelectParam} FilterParam
 *
 * @typedef {object} FilterContext
 * @property {{ink: Float32Array, confidence: Float32Array}[]} [backings] tinta já alinhada das páginas vizinhas
 * @property {Record<string, unknown>} diagnostics informações devolvidas à interface
 */

/**
 * Contrato de um filtro (padrão Strategy). Cada filtro descreve a si mesmo
 * (rótulo, parâmetros, tipo de entrada), e a interface é gerada a partir disso.
 * Para criar um filtro novo: estender esta classe e registrá-la em createDefaultRegistry.
 */
export class Filter {
  /**
   * @param {object} spec
   * @param {string} spec.id
   * @param {string} spec.label
   * @param {string} spec.description
   * @param {'any'|'gray'|'color'} [spec.input] o que o filtro espera receber
   * @param {FilterParam[]} [spec.params]
   * @param {boolean} [spec.colorOnly] só faz sentido em fotos coloridas
   * @param {boolean} [spec.exclusive] desliga os filtros que não combinam com ele
   * @param {boolean} [spec.combinesWithExclusive] pode ficar ligado junto de um filtro exclusivo
   */
  constructor({ id, label, description, input = 'gray', params = [], colorOnly = false, exclusive = false, combinesWithExclusive = false }) {
    if (new.target === Filter) throw new TypeError('Filter é abstrata');
    Object.assign(this, { id, label, description, input, params, colorOnly, exclusive, combinesWithExclusive });
    Object.freeze(this.params);
  }

  /** Valores padrão de todos os parâmetros. */
  defaults() {
    return Object.fromEntries(this.params.map((p) => [p.id, p.default]));
  }

  /**
   * Ajusta valores que dependem uns dos outros (ex.: preto sempre abaixo do branco).
   * @param {Record<string, number|string>} values valores do filtro
   * @param {string} [changed] parâmetro que o usuário acabou de mexer
   * @returns {Record<string, number|string>}
   */
  // eslint-disable-next-line no-unused-vars
  constrain(values, changed) {
    return values;
  }

  /**
   * @abstract
   * @param {import('../imaging/Raster.js').Raster} raster
   * @param {Record<string, number|string>} params
   * @param {FilterContext} context
   * @returns {import('../imaging/Raster.js').Raster}
   */
  // eslint-disable-next-line no-unused-vars
  apply(raster, params, context) {
    throw new Error(`${this.id}: apply não implementado`);
  }
}

/** Largura de referência: os parâmetros em pixels foram calibrados para uma página com este lado. */
export const REFERENCE_WIDTH = 2400;

/**
 * Fator para converter parâmetros em pixels conforme o tamanho da página: o mesmo valor
 * age igual nas resoluções Rápida, Normal, Alta e Original. Num pedaço da página
 * (mosaico, zoom), vale a largura da página inteira, informada em context.pageWidth.
 */
export function pixelScale(raster, context = {}) {
  return (context.pageWidth || raster.width) / REFERENCE_WIDTH;
}

/** Atalho para declarar um parâmetro numérico. */
export const range = (id, label, min, max, step, value) => ({ id, label, type: 'range', min, max, step, default: value });
