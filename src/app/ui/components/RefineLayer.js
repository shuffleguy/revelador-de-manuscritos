import { SETTINGS } from '../../config/settings.js';
import { debounce } from '../../core/debounce.js';
import { byId } from '../dom.js';

/**
 * Alta definição da área vista com zoom. No preto e branco ampliado, espera a rolagem parar,
 * pede ao processamento a parte à vista refeita numa grade duas vezes mais fina e a põe por
 * cima da imagem, exatamente sobre aquela área. Ao rolar, mudar o zoom ou reprocessar, a
 * camada some e é pedida de novo.
 */
export class RefineLayer {
  constructor(store, controller) {
    this.store = store;
    this.controller = controller;
    this.img = byId('refine-image');
    this.scroller = byId('viewport');
    this.picture = byId('picture');
    this.schedule = debounce(() => this.request(), 250);
    this.scroller.addEventListener('scroll', () => this.schedule(), { passive: true });
    globalThis.addEventListener('resize', () => this.schedule());
    store.select(
      (s) => ({ url: s.output.url, zoom: s.view.zoom, pb: s.filters.includes('pb'), editing: s.crop.editing, tool: s.view.tool }),
      () => {
        // Fora do aviso de mudança em andamento: limpar aqui dentro faria outros ouvintes
        // receberem o estado antigo depois do novo e reexibirem a área velha.
        queueMicrotask(() => controller.clearRefine());
        this.schedule();
      },
      { immediate: false },
    );
    store.select((s) => s.refine, (r) => this.show(r));
  }

  request() {
    if (!this.controller.canRefine()) return;
    const rect = this.visibleRect();
    if (rect) this.controller.refineView(rect);
  }

  /** Parte da imagem à vista no visor, em pixels da imagem processada (com uma folga em volta). */
  visibleRect() {
    const { output } = this.store.getState();
    const pic = this.picture.getBoundingClientRect();
    const view = this.scroller.getBoundingClientRect();
    if (!pic.width || !pic.height) return null;
    const left = Math.max(pic.left, view.left);
    const right = Math.min(pic.right, view.right);
    const top = Math.max(pic.top, view.top);
    const bottom = Math.min(pic.bottom, view.bottom);
    if (right <= left || bottom <= top) return null;
    const sx = output.width / pic.width;
    const sy = output.height / pic.height;
    let width = (right - left) * sx * 1.05;
    let height = (bottom - top) * sy * 1.05;
    const cx = ((left + right) / 2 - pic.left) * sx;
    const cy = ((top + bottom) / 2 - pic.top) * sy;
    const area = width * height;
    if (area > SETTINGS.refineMaxPixels) {
      const k = Math.sqrt(SETTINGS.refineMaxPixels / area);
      width *= k;
      height *= k;
    }
    width = Math.min(output.width, width);
    height = Math.min(output.height, height);
    const x = Math.min(Math.max(0, cx - width / 2), output.width - width);
    const y = Math.min(Math.max(0, cy - height / 2), output.height - height);
    return { x: Math.floor(x), y: Math.floor(y), width: Math.ceil(width), height: Math.ceil(height) };
  }

  show() {
    const { output, refine } = this.store.getState();
    const { url, rect } = refine;
    if (!url || !rect || !output.width) {
      this.img.hidden = true;
      this.img.removeAttribute('src');
      return;
    }
    const pct = (v, total) => `${(v / total) * 100}%`;
    Object.assign(this.img.style, {
      left: pct(rect.x, output.width),
      top: pct(rect.y, output.height),
      width: pct(rect.width, output.width),
      height: pct(rect.height, output.height),
    });
    this.img.src = url;
    this.img.hidden = false;
  }
}
