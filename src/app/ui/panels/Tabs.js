import { byId } from '../dom.js';

/** Abas do painel lateral. */
export class Tabs {
  constructor(store, controller) {
    const tabs = [...byId('tabs').querySelectorAll('[role=tab]')];
    for (const t of tabs) t.addEventListener('click', () => controller.run(() => controller.setMode(t.dataset.mode)));
    store.select((s) => s.mode, (mode) => {
      for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.mode === mode));
      for (const p of document.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== mode;
    });
  }
}
