import { byId, h, rangeField } from '../dom.js';
import { describeTransform } from './FilterPanel.js';

/** Textos de cada lado. */
const SIDES = [
  { side: 'previous', title: 'Página anterior', where: 'atrás do lado esquerdo' },
  { side: 'next', title: 'Página seguinte', where: 'atrás do lado direito' },
];

/**
 * Aba Verso: abre as páginas vizinhas, escolhe alinhamento automático ou manual,
 * ajusta à mão e mostra a sombra.
 */
export class VersoPanel {
  constructor(store, controller) {
    this.store = store;
    this.controller = controller;
    this.cards = SIDES.map((info) => this.renderCard(info));
    byId('backing-cards').append(...this.cards.map((c) => c.root));
    this.renderGhostControls();
    store.select(
      (s) => ({ p: s.backing.previous, n: s.backing.next, d: s.diagnostics }),
      () => this.update(),
    );
  }

  renderCard({ side, title, where }) {
    const c = this.controller;
    const input = h('input', { type: 'file', accept: 'image/*' });
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      input.value = '';
      if (f) c.run(() => c.openBacking(side, f));
    });
    const open = h('label', { className: 'chip' }, 'Abrir foto', input);
    const remove = h('button', { className: 'chip', onclick: () => c.run(() => c.removeBacking(side)) }, 'Remover');
    const reset = h('button', { className: 'chip', onclick: () => c.resetBackingAdjust(side) }, 'Zerar ajuste');
    const fileName = h('p', { className: 'file-name' });
    const mode = h(
      'select',
      { id: `backing-${side}-mode`, onchange: (e) => c.setBacking(side, { mode: e.target.value }) },
      h('option', { value: 'auto' }, 'Automático (com ajuste fino)'),
      h('option', { value: 'manual' }, 'Manual'),
    );
    const field = (key, label, min, max, step) =>
      rangeField({ id: `backing-${side}-${key}`, label, min, max, step, value: this.store.getState().backing[side][key], onInput: (v) => c.setBacking(side, { [key]: v }) });
    const sliders = {
      dx: field('dx', 'Mover ↔', -300, 300, 1),
      dy: field('dy', 'Mover ↕', -300, 300, 1),
      scale: field('scale', 'Escala', 0.8, 1.2, 0.005),
      angle: field('angle', 'Giro (graus)', -5, 5, 0.1),
    };
    const info = h('p', { className: 'info' });
    const controls = h(
      'div',
      {},
      h('div', { className: 'inline-field' }, h('label', { for: mode.id }, 'Alinhamento'), mode),
      h('div', { className: 'fields' }, ...Object.values(sliders).map((s) => s.field)),
      info,
      h('div', { className: 'chips' }, reset, remove),
    );
    const root = h(
      'div',
      { className: 'backing' },
      h('h3', {}, h('span', { className: `mark ${side}` }), title, h('small', {}, where)),
      fileName,
      h('div', { className: 'chips' }, open),
      controls,
    );
    return { side, root, fileName, mode, sliders, info, controls, open };
  }

  renderGhostControls() {
    const toggle = byId('ghost-toggle');
    toggle.addEventListener('click', () => this.controller.setGhost(!this.store.getState().backing.ghost));
    const opacity = rangeField({
      id: 'ghost-opacity',
      label: 'Intensidade da sombra',
      min: 0.1,
      max: 1,
      step: 0.05,
      value: this.store.getState().view.ghostOpacity,
      wide: true,
      onInput: (v) => this.store.setState({ view: { ghostOpacity: v } }),
    });
    byId('ghost-fields').append(opacity.field);
    this.store.select((s) => s.backing.ghost, (on) => {
      toggle.setAttribute('aria-pressed', String(on));
      opacity.field.hidden = !on;
    });
  }

  update() {
    const { backing, diagnostics } = this.store.getState();
    for (const card of this.cards) {
      const b = backing[card.side];
      card.fileName.textContent = b.loaded ? b.name : 'Nenhuma foto aberta.';
      card.controls.hidden = !b.loaded;
      card.open.firstChild.textContent = b.loaded ? 'Trocar foto' : 'Abrir foto';
      card.mode.value = b.mode;
      for (const [key, s] of Object.entries(card.sliders)) {
        const value = String(b[key]);
        if (s.input.value !== value) s.input.value = value;
        s.output.textContent = value;
      }
      card.sliders.scale.field.hidden = b.mode !== 'manual';
      card.sliders.angle.field.hidden = b.mode !== 'manual';
      const t = diagnostics.backing?.[card.side];
      card.info.textContent = t ? describeTransform(t) : '';
    }
  }
}
