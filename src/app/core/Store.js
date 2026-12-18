import { EventEmitter } from './EventEmitter.js';

/**
 * Estado único da interface, com atualização imutável e assinaturas por seletor.
 * Os componentes só leem o estado; mudanças passam pelo controlador (fluxo de mão única).
 */
export class Store {
  constructor(initialState) {
    this.state = deepFreeze(structuredClone(initialState));
    this.events = new EventEmitter();
  }

  getState() {
    return this.state;
  }

  /**
   * @param {object|((s:object)=>object)} patch objeto parcial (mescla no 1º nível e em objetos do 2º) ou função
   */
  setState(patch) {
    const prev = this.state;
    const partial = typeof patch === 'function' ? patch(prev) : patch;
    const next = { ...prev };
    for (const [k, v] of Object.entries(partial)) {
      next[k] = isPlainObject(v) && isPlainObject(prev[k]) ? { ...prev[k], ...v } : v;
    }
    this.state = deepFreeze(next);
    this.events.emit('change', this.state, prev);
  }

  /** Substitui um ramo inteiro do estado, sem mesclar. */
  replace(key, value) {
    const prev = this.state;
    this.state = deepFreeze({ ...prev, [key]: value });
    this.events.emit('change', this.state, prev);
  }

  /** Assina todas as mudanças. */
  subscribe(listener) {
    return this.events.on('change', listener);
  }

  /**
   * Chama o ouvinte só quando o valor escolhido muda (comparação rasa).
   * @template T
   * @param {(s:object)=>T} selector
   * @param {(value:T, state:object)=>void} listener
   * @param {{immediate?: boolean}} [options]
   */
  select(selector, listener, { immediate = true } = {}) {
    let current = selector(this.state);
    if (immediate) listener(current, this.state);
    return this.subscribe((state) => {
      const value = selector(state);
      if (!shallowEqual(value, current)) {
        current = value;
        listener(value, state);
      }
    });
  }
}

export function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => Object.is(a[k], b[k]));
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
}

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}
