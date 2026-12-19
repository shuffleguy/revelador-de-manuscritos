import { byId, h, pointerToImage } from '../dom.js';

/**
 * Mosaico de variantes: toque numa palavra e veja o trecho em quatro tratamentos.
 * Segurar uma imagem mostra a foto original no lugar, para comparar.
 */
export class VariantInspector {
  constructor(store, controller) {
    this.store = store;
    this.controller = controller;
    this.picture = byId('picture');
    this.mark = byId('inspect-mark');
    this.panel = byId('inspector');
    this.bind();
  }

  active() {
    const s = this.store.getState();
    return s.view.tool === 'variants' && !s.crop.editing && s.output.width > 0;
  }

  bind() {
    const { store, controller } = this;
    this.picture.addEventListener('click', (e) => {
      if (!this.active()) return;
      const { width, height } = store.getState().output;
      controller.inspectAt(pointerToImage(e, this.picture, width, height));
    });
    addEventListener('keydown', (e) => e.key === 'Escape' && store.getState().inspect.open && controller.closeInspect());
    store.select((s) => s.view.tool === 'variants' && !s.crop.editing, (on) => this.picture.classList.toggle('variants-on', on));
    store.select((s) => ({ i: s.inspect, o: s.output }), ({ i, o }) => this.render(i, o));
  }

  render(inspect, output) {
    const { rect } = inspect;
    this.mark.hidden = !(inspect.open && rect && output.width);
    if (!this.mark.hidden) {
      Object.assign(this.mark.style, {
        left: `${(rect.x / output.width) * 100}%`,
        top: `${(rect.y / output.height) * 100}%`,
        width: `${(rect.width / output.width) * 100}%`,
        height: `${(rect.height / output.height) * 100}%`,
      });
    }
    this.panel.hidden = !inspect.open;
    if (!inspect.open) return this.panel.replaceChildren();
    this.place(rect, output);

    const close = h('button', { className: 'inspector-close', 'aria-label': 'Fechar', onClick: () => this.controller.closeInspect() }, '×');
    const header = h('div', { className: 'inspector-head' },
      h('strong', {}, 'Variantes do trecho'),
      h('span', {}, inspect.busy ? 'Montando…' : 'Segure uma imagem para ver a foto original'),
      close,
    );
    const grid = h('div', { className: `inspector-grid${inspect.busy ? ' busy' : ''}` },
      ...inspect.tiles.map((tile) => this.tile(tile, inspect.originalUrl)),
    );
    if (!inspect.tiles.length) grid.append(h('p', { className: 'inspector-wait' }, 'Processando o trecho…'));
    this.panel.replaceChildren(header, grid);
  }

  /**
   * Põe o painel acima das barras do visor e, se o trecho marcado estiver na metade
   * de baixo da área visível, no alto, para não cobrir a marcação.
   */
  place(rect, output) {
    const viewport = byId('viewport').getBoundingClientRect();
    const stage = byId('stage').getBoundingClientRect();
    const bars = stage.bottom - viewport.bottom;
    const picture = this.picture.getBoundingClientRect();
    const markMiddle = picture.top + ((rect.y + rect.height / 2) / output.height) * picture.height;
    const onTop = markMiddle > viewport.top + viewport.height / 2;
    Object.assign(this.panel.style, onTop
      ? { top: '8px', bottom: 'auto', maxHeight: `${viewport.height - 16}px` }
      : { top: 'auto', bottom: `${bars + 8}px`, maxHeight: `${viewport.height - 16}px` });
  }

  tile(tile, originalUrl) {
    const img = h('img', { src: tile.url, alt: `Trecho com ${tile.label}`, draggable: 'false' });
    const swap = (url) => () => (img.src = url);
    img.addEventListener('pointerdown', swap(originalUrl));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) img.addEventListener(ev, swap(tile.url));
    img.addEventListener('contextmenu', (e) => e.preventDefault());
    return h('figure', { className: 'inspector-tile' },
      img,
      h('figcaption', {},
        h('span', {}, tile.label),
        h('button', { className: 'chip', title: 'Aplicar este tratamento à página inteira', onClick: () => this.controller.useVariant(tile.id) }, 'Aplicar'),
      ),
    );
  }
}
