import { byId, pointerToImage } from '../dom.js';

/**
 * Pincel de realce: a página aparece como na foto, e só onde se pinta aparece a imagem tratada.
 * A máscara fica em coordenadas da imagem; ao trocar de filtro, a área pintada se atualiza sozinha.
 */
export class BrushLayer {
  constructor(store, controller) {
    this.store = store;
    this.controller = controller;
    this.picture = byId('picture');
    this.result = /** @type {HTMLImageElement} */ (byId('result-image'));
    this.original = /** @type {HTMLImageElement} */ (byId('original-image'));
    this.canvas = /** @type {HTMLCanvasElement} */ (byId('brush-layer'));
    this.cursor = byId('brush-cursor');
    this.ctx = this.canvas.getContext('2d');
    this.mask = document.createElement('canvas');
    this.maskCtx = this.mask.getContext('2d');
    this.last = null;
    this.frame = 0;
    this.bind();
    controller.compositeProvider = () => this.composite();
  }

  active() {
    const s = this.store.getState();
    return s.view.tool === 'brush' && !s.crop.editing && s.output.width > 0;
  }

  bind() {
    const { store, canvas } = this;
    store.select(
      (s) => ({ on: s.view.tool === 'brush' && !s.crop.editing }),
      ({ on }) => {
        canvas.hidden = !on;
        this.picture.classList.toggle('brush-on', on);
        if (on) this.schedule();
      },
    );
    store.select((s) => ({ w: s.output.width, h: s.output.height }), ({ w, h }) => this.resize(w, h));
    // Outra foto aberta (mesmo com o mesmo tamanho): a pintura da anterior não vale mais.
    store.select((s) => s.document.id, () => this.clear(), { immediate: false });
    this.result.addEventListener('load', () => this.schedule());

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active()) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      this.last = this.toImage(e);
      this.dab(this.last);
    });
    canvas.addEventListener('pointermove', (e) => {
      this.moveCursor(e);
      if (!this.last) return;
      const point = this.toImage(e);
      this.stroke(this.last, point);
      this.last = point;
    });
    const end = () => {
      if (this.last) this.controller.setBrush({ painted: true });
      this.last = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => (this.cursor.hidden = true));
    store.select((s) => s.view.tool, (tool) => tool !== 'brush' && (this.cursor.hidden = true));
  }

  /** Círculo que mostra o tamanho do pincel (só com mouse ou caneta; no toque o dedo cobre). */
  moveCursor(e) {
    if (e.pointerType === 'touch') return;
    const r = this.picture.getBoundingClientRect();
    const { size, erase } = this.store.getState().brush;
    Object.assign(this.cursor.style, { left: `${e.clientX - r.left}px`, top: `${e.clientY - r.top}px`, width: `${size}px`, height: `${size}px` });
    this.cursor.classList.toggle('erase', erase);
    this.cursor.hidden = false;
  }

  /** Imagem nova com outro tamanho (outro arquivo, recorte, resolução): começa sem pintura. */
  resize(width, height) {
    if (!width || !height) return;
    if (this.mask.width === width && this.mask.height === height) return;
    for (const c of [this.mask, this.canvas]) Object.assign(c, { width, height });
    this.controller.setBrush({ painted: false });
  }

  clear() {
    this.maskCtx.clearRect(0, 0, this.mask.width, this.mask.height);
    this.controller.setBrush({ painted: false });
    this.schedule();
  }

  toImage(e) {
    const { width, height } = this.store.getState().output;
    return pointerToImage(e, this.picture, width, height);
  }

  /** Raio do pincel em pixels da imagem (o controle é em pixels da tela). */
  radius() {
    const { size } = this.store.getState().brush;
    return ((size / 2) * this.mask.width) / this.picture.getBoundingClientRect().width;
  }

  stroke([x0, y0], [x1, y1]) {
    const r = this.radius();
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * 0.35)));
    for (let i = 1; i <= steps; i++) this.dab([x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps], false);
    this.schedule();
  }

  /** Uma pincelada redonda, com a borda suave para não deixar degrau entre as duas imagens. */
  dab([x, y], render = true) {
    const r = this.radius();
    const ctx = this.maskCtx;
    const gradient = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = this.store.getState().brush.erase ? 'destination-out' : 'source-over';
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    if (render) this.schedule();
  }

  schedule() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  /** Camada visível = imagem tratada recortada pela máscara. */
  render() {
    const { ctx, canvas } = this;
    if (!canvas.width || !this.result.complete || !this.result.naturalWidth) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.mask, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(this.result, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Foto original com o realce por cima, para salvar. Nulo quando o pincel não está em uso. */
  async composite() {
    const { brush } = this.store.getState();
    if (!this.active() || !brush.painted) return null;
    this.render();
    const out = document.createElement('canvas');
    Object.assign(out, { width: this.canvas.width, height: this.canvas.height });
    const ctx = out.getContext('2d');
    ctx.drawImage(this.original, 0, 0, out.width, out.height);
    ctx.drawImage(this.canvas, 0, 0);
    return new Promise((resolve) => out.toBlob(resolve, 'image/jpeg', 0.92));
  }
}
