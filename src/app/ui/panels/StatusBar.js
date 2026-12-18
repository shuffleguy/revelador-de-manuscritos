import { byId } from '../dom.js';

export class StatusBar {
  constructor(store, controller) {
    const message = byId('status');
    const tip = byId('tip');
    byId('save-image').addEventListener('click', () => controller.run(() => controller.saveImage()));
    store.select((s) => s.status, ({ message: m, tip: t, busy }) => {
      message.textContent = m;
      tip.textContent = t;
      document.body.classList.toggle('busy', busy);
    });
  }
}
