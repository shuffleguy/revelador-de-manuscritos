import { byId, h } from '../dom.js';

const PADDING = 6;
const GAP = 12;
const SVG = 'http://www.w3.org/2000/svg';

/**
 * Tutorial guiado: escurece a tela, recorta um "buraco" sobre cada controle do passo (um por
 * controle, mesmo que estejam longe um do outro) e mostra um balão explicando o uso. Abre sozinho na primeira visita; o botão "?" do topo abre de novo.
 */
export class GuidedTour {
  /**
   * @param {import('../../config/tour.js').TOUR_STEPS} steps
   * @param {import('../../infrastructure/storage/TourMemory.js').TourMemory} memory
   */
  constructor(store, controller, steps, memory) {
    this.store = store;
    this.controller = controller;
    this.steps = steps;
    this.memory = memory;
    this.index = -1;
    this.root = null;
    this.onViewportChange = () => this.position();
    this.onKey = (e) => this.key(e);
    byId('open-tour').addEventListener('click', () => this.start());
  }

  /** Abre na primeira visita, quando a página já está desenhada. */
  startIfFirstVisit(delay = 700) {
    if (!this.memory.seen()) setTimeout(() => this.start(), delay);
  }

  start() {
    if (this.root) return;
    this.previousMode = this.store.getState().mode;
    this.root = this.build();
    document.body.append(this.root);
    addEventListener('resize', this.onViewportChange);
    addEventListener('scroll', this.onViewportChange, true);
    addEventListener('keydown', this.onKey, true);
    this.index = -1;
    this.go(1);
  }

  /** Fecha o tutorial e lembra que a pessoa já o viu (cookie + armazenamento local). */
  finish() {
    if (!this.root) return;
    this.memory.markSeen();
    removeEventListener('resize', this.onViewportChange);
    removeEventListener('scroll', this.onViewportChange, true);
    removeEventListener('keydown', this.onKey, true);
    this.root.remove();
    this.root = null;
    if (this.previousMode && this.store.getState().mode !== this.previousMode) this.controller.setMode(this.previousMode);
    byId('open-tour').focus({ preventScroll: true });
  }

  build() {
    // Máscara em SVG: a tela escura com um furo arredondado para cada controle destacado.
    this.mask = document.createElementNS(SVG, 'svg');
    this.mask.setAttribute('class', 'tour-mask');
    this.mask.setAttribute('aria-hidden', 'true');
    this.title = h('h2', { id: 'tour-title' });
    this.text = h('p');
    this.counter = h('span', { className: 'tour-counter' });
    this.back = h('button', { className: 'tour-button', onClick: () => this.go(-1) }, 'Voltar');
    this.next = h('button', { className: 'tour-button primary', onClick: () => this.go(1) }, 'Próximo');
    this.skip = h('button', { className: 'tour-skip', onClick: () => this.finish() }, 'Pular tutorial');
    this.card = h('div', { className: 'tour-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title' },
      this.title,
      this.text,
      h('div', { className: 'tour-actions' }, this.skip, this.counter, this.back, this.next),
    );
    // A camada de fundo segura os cliques: durante o tutorial a página não reage.
    return h('div', { className: 'tour' }, h('div', { className: 'tour-blocker' }), this.mask, this.card);
  }

  /** Avança ou volta, pulando passos cujo controle está escondido agora. */
  go(direction) {
    let i = this.index;
    for (;;) {
      i += direction;
      if (i < 0) return;
      if (i >= this.steps.length) return this.finish();
      const step = this.steps[i];
      if (step.mode && this.store.getState().mode !== step.mode) this.controller.setMode(step.mode);
      if (!step.target || this.targets(step).length) break;
    }
    this.index = i;
    this.render();
  }

  targets(step) {
    const selectors = [step.target].flat().filter(Boolean);
    return selectors
      .map((sel) => document.querySelector(sel))
      .filter(Boolean)
      .map((el) => (el instanceof HTMLInputElement && el.type === 'file' ? el.closest('label') ?? el : el))
      .filter((el) => !el.closest('[hidden]') && el.getClientRects().length > 0);
  }

  render() {
    const step = this.steps[this.index];
    // Passos com aba própria contam sempre (o alvo só aparece quando a aba abre).
    const available = this.steps.map((s) => !s.target || Boolean(s.mode) || this.targets(s).length > 0);
    const visible = available.filter((ok, i) => ok && i <= this.index).length;
    const total = available.filter(Boolean).length;
    this.title.textContent = step.title;
    this.text.textContent = step.text;
    this.counter.textContent = this.index === 0 ? '' : `${visible - 1} de ${total - 1}`;
    this.back.hidden = this.index === 0;
    const last = !this.steps.slice(this.index + 1).some((s) => !s.target || this.targets(s).length || s.mode);
    this.next.textContent = this.index === 0 ? 'Começar' : last ? 'Concluir' : 'Próximo';
    this.skip.textContent = this.index === 0 ? 'Agora não' : 'Pular tutorial';
    const els = this.targets(step);
    els[0]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    requestAnimationFrame(() => {
      this.position();
      this.next.focus({ preventScroll: true });
    });
  }

  /** Desenha o destaque sobre os controles do passo e põe o balão onde couber. */
  position() {
    if (!this.root) return;
    const step = this.steps[this.index];
    const vw = innerWidth;
    const vh = innerHeight;
    const els = step.target ? this.targets(step) : [];
    this.root.classList.toggle('centered', !els.length);
    const boxes = els.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        left: Math.max(4, r.left - PADDING),
        top: Math.max(4, r.top - PADDING),
        right: Math.min(vw - 4, r.right + PADDING),
        bottom: Math.min(vh - 4, r.bottom + PADDING),
      };
    }).filter((b) => b.right > b.left && b.bottom > b.top);
    this.drawMask(boxes, vw, vh);
    if (!boxes.length) return Object.assign(this.card.style, { left: '', top: '' });

    // O balão fica junto do primeiro controle do passo (o principal).
    const box = boxes[0];

    const card = this.card.getBoundingClientRect();
    const fit = (x, y) => [Math.min(Math.max(GAP, x), vw - card.width - GAP), Math.min(Math.max(GAP, y), vh - card.height - GAP)];
    const covers = ([x, y]) => boxes.some((b) => x < b.right && x + card.width > b.left && y < b.bottom && y + card.height > b.top);
    const all = {
      left: Math.min(...boxes.map((b) => b.left)),
      top: Math.min(...boxes.map((b) => b.top)),
      right: Math.max(...boxes.map((b) => b.right)),
      bottom: Math.max(...boxes.map((b) => b.bottom)),
    };
    // Tenta junto do controle principal; depois em volta de todos os destaques; por fim, o canto
    // da tela que não cubra nenhum deles.
    const candidates = [
      [box.left, box.bottom + GAP],
      [box.left, box.top - GAP - card.height],
      [box.left - GAP - card.width, box.top],
      [box.right + GAP, box.top],
      [all.left, all.bottom + GAP],
      [all.left, all.top - GAP - card.height],
      [(vw - card.width) / 2, GAP],
      [(vw - card.width) / 2, vh - card.height - GAP],
    ].map(([cx, cy]) => fit(cx, cy));
    const [x, y] = candidates.find((c) => !covers(c)) ?? candidates[candidates.length - 1];
    Object.assign(this.card.style, { left: `${x}px`, top: `${y}px` });
  }

  drawMask(boxes, vw, vh) {
    const hole = (b, attrs) => {
      const r = document.createElementNS(SVG, 'rect');
      const values = { x: b.left, y: b.top, width: b.right - b.left, height: b.bottom - b.top, rx: 10, ...attrs };
      for (const [k, v] of Object.entries(values)) r.setAttribute(k, String(v));
      return r;
    };
    const mask = document.createElementNS(SVG, 'mask');
    mask.id = 'tour-holes';
    mask.append(hole({ left: 0, top: 0, right: vw, bottom: vh }, { rx: 0, fill: 'white' }), ...boxes.map((b) => hole(b, { fill: 'black' })));
    const shade = hole({ left: 0, top: 0, right: vw, bottom: vh }, { rx: 0, class: 'tour-shade', mask: 'url(#tour-holes)' });
    const rings = boxes.map((b) => hole(b, { class: 'tour-ring' }));
    this.mask.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    this.mask.replaceChildren(mask, shade, ...rings);
  }

  key(e) {
    if (!this.root) return;
    if (e.key === 'Escape') this.finish();
    else if (e.key === 'ArrowRight') this.go(1);
    else if (e.key === 'ArrowLeft') this.go(-1);
    else if (e.key === 'Tab') {
      // mantém o foco dentro do balão
      const buttons = [...this.card.querySelectorAll('button:not([hidden])')];
      const i = buttons.indexOf(/** @type {HTMLElement} */ (document.activeElement));
      buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
}
