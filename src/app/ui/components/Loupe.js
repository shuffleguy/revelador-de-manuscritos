import { SETTINGS } from '../../config/settings.js';
import { byId } from '../dom.js';

/** Lente de aumento que segue o ponteiro (no toque, aparece acima do dedo). */
export class Loupe {
  constructor(store) {
    this.store = store;
    this.picture = byId('picture');
    this.lens = byId('loupe');
    this.size = SETTINGS.reading.loupeSize;
    const p = this.picture;
    p.addEventListener('pointerdown', (e) => {
      if (this.active()) {
        e.preventDefault();
        this.show(e);
      }
    });
    p.addEventListener('pointermove', (e) => this.active() && (e.pointerType === 'mouse' || e.buttons) && this.show(e));
    p.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && this.hide());
    p.addEventListener('pointerleave', () => this.hide());
    store.select((s) => s.reading.loupeOn, (on) => {
      p.classList.toggle('loupe-on', on);
      if (!on) this.hide();
    });
  }

  active() {
    const s = this.store.getState();
    return s.reading.loupeOn && !s.crop.editing;
  }

  show(e) {
    const r = this.picture.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return this.hide();
    const z = this.store.getState().reading.loupeZoom;
    const L = this.size;
    const lift = e.pointerType === 'touch' ? -L * 0.75 : 0;
    Object.assign(this.lens.style, {
      left: `${x - L / 2}px`,
      top: `${y - L / 2 + lift}px`,
      width: `${L}px`,
      height: `${L}px`,
      backgroundImage: `url("${byId('result-image').src}")`,
      backgroundSize: `${r.width * z}px ${r.height * z}px`,
      backgroundPosition: `${-(x * z - L / 2)}px ${-(y * z - L / 2)}px`,
    });
    this.lens.hidden = false;
  }

  hide() {
    this.lens.hidden = true;
  }
}
