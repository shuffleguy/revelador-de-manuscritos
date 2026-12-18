import { byId, rangeField } from '../dom.js';

/** Controles da régua e da lupa. */
export class ReadingPanel {
  constructor(store, controller) {
    const c = controller;
    byId('line-up').addEventListener('click', () => c.stepLine(-1));
    byId('line-down').addEventListener('click', () => c.stepLine(1));
    const r = store.getState().reading;
    const fields = [
      rangeField({ id: 'ruler-height', label: 'Altura da régua', min: 1, max: 8, step: 0.1, value: r.rulerHeight, onInput: (v) => c.setReading({ rulerHeight: v }) }),
      rangeField({ id: 'ruler-shade', label: 'Escurecer', min: 0, max: 0.9, step: 0.05, value: r.shade, onInput: (v) => c.setReading({ shade: v }) }),
      rangeField({ id: 'loupe-zoom', label: 'Aumento da lupa', min: 1.5, max: 6, step: 0.5, value: r.loupeZoom, wide: true, onInput: (v) => c.setReading({ loupeZoom: v }) }),
    ];
    byId('reading-fields').append(...fields.map((f) => f.field));

    const loupe = byId('toggle-loupe');
    const ruler = byId('toggle-ruler');
    loupe.addEventListener('click', () => {
      const on = !store.getState().reading.loupeOn;
      c.setReading({ loupeOn: on });
      if (on) c.setTip('Lupa: toque e arraste sobre a imagem.');
    });
    ruler.addEventListener('click', () => c.setReading({ rulerOn: !store.getState().reading.rulerOn }));
    store.select((s) => s.reading.loupeOn, (on) => loupe.setAttribute('aria-pressed', String(on)));
    store.select((s) => s.reading.rulerOn, (on) => ruler.setAttribute('aria-pressed', String(on)));
  }
}
