import { byId, draggable, pointerToImage } from '../dom.js';

const SVG = 'http://www.w3.org/2000/svg';

/** Cantos arrastáveis do recorte, desenhados sobre a imagem inteira. */
export class CropOverlay {
  constructor(store, controller) {
    this.store = store;
    this.controller = controller;
    this.svg = byId('crop-overlay');
    this.polygon = document.createElementNS(SVG, 'polygon');
    this.svg.append(this.polygon);
    this.handles = [0, 1, 2, 3].map((i) => {
      const c = document.createElementNS(SVG, 'circle');
      c.setAttribute('aria-label', `Canto ${i + 1}`);
      this.svg.append(c);
      draggable(c, {
        onMove: (e) => {
          const { width, height } = this.store.getState().document;
          this.controller.moveCorner(i, pointerToImage(e, byId('picture'), width, height));
        },
      });
      return c;
    });
    store.select((s) => ({ editing: s.crop.editing, draft: s.crop.draft, d: s.document, z: s.view.zoom }), () => this.render());
    new ResizeObserver(() => this.render()).observe(byId('picture'));
  }

  render() {
    const { crop, document: doc } = this.store.getState();
    const visible = crop.editing && crop.draft && doc.loaded;
    this.svg.toggleAttribute('hidden', !visible);
    if (!visible) return;
    this.svg.setAttribute('viewBox', `0 0 ${doc.width} ${doc.height}`);
    const displayed = byId('picture').getBoundingClientRect().width || 1;
    const radius = (22 * doc.width) / displayed;
    this.polygon.setAttribute('points', crop.draft.corners.map((p) => p.join(',')).join(' '));
    crop.draft.corners.forEach(([x, y], i) => {
      this.handles[i].setAttribute('cx', x);
      this.handles[i].setAttribute('cy', y);
      this.handles[i].setAttribute('r', radius);
    });
  }
}
