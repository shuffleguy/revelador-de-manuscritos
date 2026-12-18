/**
 * Aplicativo web instalável: registra o service worker (uso offline) e
 * expõe o pedido de instalação do navegador.
 */
export function registerServiceWorker({ isDesktop }) {
  const secure = location.protocol === 'https:' || location.hostname === 'localhost';
  if (isDesktop || !secure || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register(new URL('../../../sw.js', import.meta.url)).catch(() => {
    /* sem uso offline, o app continua funcionando */
  });
}

/** Guarda o evento de instalação e avisa quando o app pode ser instalado. */
export class InstallPrompt {
  constructor() {
    this.event = null;
    this.listeners = new Set();
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.event = e;
      this.notify();
    });
    addEventListener('appinstalled', () => {
      this.event = null;
      this.notify();
    });
  }

  get available() {
    return Boolean(this.event);
  }

  onChange(listener) {
    this.listeners.add(listener);
    listener(this.available);
  }

  notify() {
    for (const l of this.listeners) l(this.available);
  }

  /** @returns {Promise<boolean>} true se a pessoa aceitou instalar */
  async prompt() {
    if (!this.event) return false;
    const e = this.event;
    this.event = null;
    this.notify();
    await e.prompt();
    const { outcome } = await e.userChoice;
    return outcome === 'accepted';
  }
}
