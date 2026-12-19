import { byId, h, rangeField } from '../dom.js';
import { describeTransform } from './FilterPanel.js';
import { effectiveLayout, singleSide } from '../../state.js';

/** Textos de cada lado, no livro aberto. */
const SIDES = [
  { side: 'previous', title: 'Página anterior', where: 'atrás do lado esquerdo' },
  { side: 'next', title: 'Página seguinte', where: 'atrás do lado direito' },
];
const SINGLE = { title: 'Outra face da folha', where: 'atrás da página inteira' };
const LAYOUT_NAME = { spread: 'livro aberto', single: 'página única' };

const EXPLAIN = {
  spread:
    'Num livro aberto, a tinta que atravessa a página esquerda vem da página direita da foto <b>anterior</b>, e a que atravessa a página direita vem da página esquerda da foto <b>seguinte</b>. O app espelha cada uma, põe atrás do lado certo e alinha sozinho.',
  single:
    'Numa página única (uma carta, uma folha avulsa ou a foto de uma só página do livro), a tinta que atravessa vem da <b>outra face da mesma folha</b>. Abra a foto dessa face: o app a espelha, põe atrás da página inteira e alinha sozinho.',
};
const GHOST = {
  spread: 'Vermelho: página anterior. Azul: página seguinte. A sombra deve cair exatamente sobre os riscos atravessados; se não cair, ajuste à mão.',
  single: 'A sombra vermelha é a outra face da folha. Ela deve cair exatamente sobre os riscos atravessados; se não cair, ajuste à mão.',
};

/**
 * Aba Verso: escolhe o tipo de foto (livro aberto ou página única), abre as fotos de trás,
 * escolhe alinhamento automático ou manual, ajusta à mão e mostra a sombra.
 */
export class VersoPanel {
  constructor(store, controller) {
    this.store = store;
    this.controller = controller;
    this.cards = SIDES.map((info) => this.renderCard(info));
    byId('backing-cards').append(...this.cards.map((c) => c.root));
    this.renderGhostControls();
    this.renderLayoutControls();
    store.select(
      (s) => ({ p: s.backing.previous, n: s.backing.next, d: s.diagnostics, l: s.layout }),
      () => this.update(),
    );
  }

  renderLayoutControls() {
    const select = /** @type {HTMLSelectElement} */ (byId('layout-mode'));
    select.addEventListener('change', () => this.controller.setLayout(/** @type {any} */ (select.value)));
    this.layoutSelect = select;
    // Botões do topo: na página única só há uma foto de trás.
    this.headerPrevious = byId('open-previous-label');
    this.headerNext = byId('open-next-label');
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
    const titleText = h('span', {}, title);
    const whereText = h('small', {}, where);
    const markEl = h('span', { className: `mark ${side}` });
    const root = h(
      'div',
      { className: 'backing' },
      h('h3', {}, markEl, titleText, whereText),
      fileName,
      h('div', { className: 'chips' }, open),
      controls,
    );
    return { side, root, fileName, mode, sliders, info, controls, open, titleText, whereText, markEl, title, where };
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
    const state = this.store.getState();
    const { backing, diagnostics, layout } = state;
    const current = effectiveLayout(state);
    const single = current === 'single';
    const singleSideKey = singleSide(state);

    if (this.layoutSelect.value !== layout.mode) this.layoutSelect.value = layout.mode;
    this.layoutSelect.options[0].textContent = state.document.loaded ? `Automático (${LAYOUT_NAME[layout.detected]})` : 'Automático';
    byId('layout-detected').textContent =
      layout.mode === 'auto' || !state.document.loaded
        ? ''
        : `Detectado: ${LAYOUT_NAME[layout.detected]}. Você escolheu: ${LAYOUT_NAME[current]}.`;
    byId('layout-detected').hidden = !byId('layout-detected').textContent;
    byId('verso-explain').innerHTML = EXPLAIN[current];
    byId('ghost-explain').textContent = GHOST[current];
    byId('ghost-toggle').textContent = single ? 'Mostrar sombra da outra face' : 'Mostrar sombra das vizinhas';
    this.headerPrevious.firstChild.textContent = single ? 'Outra face' : 'Página anterior';
    this.headerPrevious.title = single ? 'Abrir a foto da outra face da folha' : 'Abrir a foto da página anterior do livro';
    this.headerNext.hidden = single;

    for (const card of this.cards) {
      const visible = !single || card.side === singleSideKey;
      card.root.hidden = !visible;
      card.titleText.textContent = single ? SINGLE.title : card.title;
      card.whereText.textContent = single ? SINGLE.where : card.where;
      card.markEl.className = `mark ${single ? 'previous' : card.side}`;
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
