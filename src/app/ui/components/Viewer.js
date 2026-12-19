import { byId } from '../dom.js';

/**
 * Visor: imagem processada, original para comparação, divisor e zoom.
 * As camadas sobrepostas (recorte, régua, lupa) ficam dentro de `picture`.
 */
export class Viewer {
  constructor(store, controller) {
    this.store = store;
    this.controller = controller;
    this.scroller = byId('viewport');
    this.picture = byId('picture');
    this.result = byId('result-image');
    this.original = byId('original-image');
    this.ghost = byId('ghost-image');
    this.divider = byId('divider');
    this.split = byId('split');
    this.labels = [byId('label-before'), byId('label-after')];
    this.bind();
  }

  bind() {
    const { store } = this;
    this.split.addEventListener('input', () => store.setState({ view: { split: Number(this.split.value) } }));
    for (const b of document.querySelectorAll('[data-zoom]')) {
      b.addEventListener('click', () => store.setState({ view: { zoom: Number(b.dataset.zoom) } }));
    }
    store.select((s) => s.output.url, (url) => url && (this.result.src = url));
    store.select((s) => s.original.url, (url) => url && (this.original.src = url));
    store.select(
      (s) => ({ url: s.output.ghostUrl, on: s.backing.ghost, opacity: s.view.ghostOpacity }),
      ({ url, on, opacity }) => {
        this.ghost.hidden = !(on && url);
        if (url) this.ghost.src = url;
        this.ghost.style.opacity = String(opacity);
      },
    );
    store.select((s) => s.view.zoom, (zoom) => {
      this.picture.style.width = `${zoom * 100}%`;
      for (const b of document.querySelectorAll('[data-zoom]')) b.setAttribute('aria-pressed', String(Number(b.dataset.zoom) === zoom));
    });
    store.select(
      (s) => ({ split: s.view.split, editing: s.crop.editing, brush: s.view.tool === 'brush' }),
      ({ split, editing, brush }) => {
        const show = !editing;
        this.original.hidden = !show;
        // Com o pincel, a foto original cobre tudo e a imagem tratada aparece só onde se pinta.
        this.original.style.clipPath = brush ? 'none' : `inset(0 ${100 - split}% 0 0)`;
        this.divider.style.left = `${split}%`;
        this.divider.hidden = !show || brush || split === 0 || split === 100;
        for (const l of this.labels) l.hidden = !show || brush;
      },
    );
  }

  /** Rola o visor para deixar uma altura da imagem à vista. */
  reveal(y, imageHeight) {
    const px = (y / imageHeight) * this.picture.getBoundingClientRect().height;
    const { scrollTop, clientHeight } = this.scroller;
    if (px < scrollTop + 40 || px > scrollTop + clientHeight - 40) this.scroller.scrollTop = px - clientHeight * 0.35;
  }
}
