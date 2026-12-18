/**
 * Conjunto de filtros ligados, com as regras de exclusividade (objeto de valor imutável).
 * Ligar um filtro exclusivo desliga os que não combinam com ele, e vice-versa.
 */
export class FilterSelection {
  /**
   * @param {import('./FilterRegistry.js').FilterRegistry} registry
   * @param {Iterable<string>} [ids]
   */
  constructor(registry, ids = []) {
    this.registry = registry;
    this.ids = Object.freeze([...new Set(ids)].filter((id) => registry.has(id)));
    Object.freeze(this);
  }

  has(id) {
    return this.ids.includes(id);
  }

  toggle(id) {
    if (this.has(id)) return new FilterSelection(this.registry, this.ids.filter((x) => x !== id));
    const filter = this.registry.get(id);
    let next = [...this.ids, id];
    if (filter.exclusive) {
      next = next.filter((x) => x === id || this.registry.get(x).combinesWithExclusive);
    } else if (!filter.combinesWithExclusive) {
      next = next.filter((x) => !this.registry.get(x).exclusive);
    }
    return new FilterSelection(this.registry, next);
  }

  /** Remove filtros que não se aplicam (ex.: filtros de cor numa imagem cinza). */
  without(predicate) {
    return new FilterSelection(this.registry, this.ids.filter((id) => !predicate(this.registry.get(id))));
  }

  toArray() {
    return [...this.ids];
  }
}
