/**
 * Lembra se a pessoa já viu o tutorial. Grava num cookie (pedido do projeto) e também no
 * localStorage, porque alguns ambientes (app instalado, janela do exe, visualizadores
 * embutidos) não guardam cookies. Qualquer um dos dois que diga "visto" basta.
 */
export class TourMemory {
  /**
   * @param {{ cookies?: {get(): string, set(v: string): void} | null, storage?: Storage | null, version?: string }} [deps]
   */
  constructor({ cookies = browserCookies(), storage = browserStorage(), version = '1' } = {}) {
    this.cookies = cookies;
    this.storage = storage;
    this.key = 'revelio_tutorial';
    this.version = version;
  }

  seen() {
    const inCookie = (this.cookies?.get() || '').split(/;\s*/).includes(`${this.key}=${this.version}`);
    let inStorage = false;
    try {
      inStorage = this.storage?.getItem(this.key) === this.version;
    } catch {
      /* armazenamento bloqueado: vale o cookie */
    }
    return inCookie || inStorage;
  }

  markSeen() {
    const oneYear = 60 * 60 * 24 * 365;
    try {
      this.cookies?.set(`${this.key}=${this.version}; max-age=${oneYear}; path=/; SameSite=Lax`);
    } catch {
      /* sem cookies neste ambiente */
    }
    try {
      this.storage?.setItem(this.key, this.version);
    } catch {
      /* sem armazenamento neste ambiente */
    }
  }
}

function browserCookies() {
  if (typeof document === 'undefined') return null;
  return { get: () => document.cookie, set: (value) => (document.cookie = value) };
}

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
