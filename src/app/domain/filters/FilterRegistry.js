/**
 * Registro de filtros (padrão Registry). A ordem de registro é a ordem de aplicação.
 * Novos filtros entram aqui sem alterar o pipeline nem a interface (aberto para extensão).
 */
export class FilterRegistry {
  constructor() {
    /** @type {Map<string, import('./Filter.js').Filter>} */
    this.filters = new Map();
  }

  /** @param {import('./Filter.js').Filter} filter */
  register(filter) {
    if (this.filters.has(filter.id)) throw new Error(`Filtro duplicado: ${filter.id}`);
    this.filters.set(filter.id, filter);
    return this;
  }

  get(id) {
    const f = this.filters.get(id);
    if (!f) throw new Error(`Filtro desconhecido: ${id}`);
    return f;
  }

  has(id) {
    return this.filters.has(id);
  }

  /** @returns {import('./Filter.js').Filter[]} na ordem de aplicação */
  all() {
    return [...this.filters.values()];
  }

  /** Parâmetros padrão de todos os filtros, por id. */
  defaultParams() {
    return Object.fromEntries(this.all().map((f) => [f.id, f.defaults()]));
  }
}
