import { byId, draggable, pointerToImage } from '../dom.js';

/** Faixa que destaca a linha em leitura e escurece o resto. */
export class ReadingRuler {
  constructor(store, controller, viewer) {
    this.store = store;
    this.controller = controller;
    this.viewer = viewer;
    this.above = byId('ruler-above');
    this.band = byId('ruler-band');
    this.below = byId('ruler-below');
    draggable(this.band, {
      onMove: (e) => {
        const { width, height } = this.store.getState().output;
        this.controller.moveRulerTo(pointerToImage(e, byId('picture'), width, height)[1]);
      },
      onEnd: () => this.controller.snapRuler(),
    });
    addEventListener('keydown', (e) => {
      if (!this.store.getState().reading.rulerOn || /TEXTAREA|INPUT|SELECT/.test(document.activeElement?.tagName || '')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.controller.stepLine(e.key === 'ArrowDown' ? 1 : -1);
      }
    });
    store.select((s) => ({ r: s.reading, o: s.output, e: s.crop.editing }), () => this.render());
    store.select((s) => s.reading.rulerY, (y) => this.store.getState().reading.rulerOn && y >= 0 && this.viewer.reveal(y, this.store.getState().output.height), { immediate: false });
  }

  render() {
    const { reading, output, crop } = this.store.getState();
    const show = reading.rulerOn && !crop.editing && output.height > 0;
    for (const el of [this.above, this.band, this.below]) el.hidden = !show;
    if (!show) return;
    const half = this.controller.rulerBandHeight() / 2;
    const top = Math.max(0, reading.rulerY - half);
    const bottom = Math.min(output.height, reading.rulerY + half);
    const pct = (v) => `${(v / output.height) * 100}%`;
    const shade = `rgba(15, 11, 9, ${reading.shade})`;
    Object.assign(this.above.style, { top: '0', height: pct(top), background: shade });
    Object.assign(this.band.style, { top: pct(top), height: pct(bottom - top) });
    Object.assign(this.below.style, { top: pct(bottom), bottom: '0', height: '', background: shade });
  }
}
