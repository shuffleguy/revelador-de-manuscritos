import { byId, h } from '../dom.js';

const PADDING = 6;
const GAP = 12;

/**
 * Tutorial guiado: escurece a tela, recorta um "buraco" sobre cada controle e mostra um balão
 * explicando o uso. Abre sozinho na primeira visita; o botão "?" do topo abre de novo.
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
    this.spot = h('div', { className: 'tour-spot' });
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
    return h('div', { className: 'tour' }, h('div', { className: 'tour-blocker' }), this.spot, this.card);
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
    if (!els.length) return Object.assign(this.card.style, { left: '', top: '' });

    const rects = els.map((el) => el.getBoundingClientRect());
    const box = {
      left: Math.max(4, Math.min(...rects.map((r) => r.left)) - PADDING),
      top: Math.max(4, Math.min(...rects.map((r) => r.top)) - PADDING),
      right: Math.min(vw - 4, Math.max(...rects.map((r) => r.right)) + PADDING),
      bottom: Math.min(vh - 4, Math.max(...rects.map((r) => r.bottom)) + PADDING),
    };
    Object.assign(this.spot.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.right - box.left}px`,
      height: `${box.bottom - box.top}px`,
    });

    const card = this.card.getBoundingClientRect();
    const below = vh - box.bottom - GAP;
    const above = box.top - GAP;
    const left = vw - box.right - GAP;
    const right = box.left - GAP;
    let x;
    let y;
    if (below >= card.height) [x, y] = [box.left, box.bottom + GAP];
    else if (above >= card.height) [x, y] = [box.left, box.top - GAP - card.height];
    else if (right >= card.width) [x, y] = [box.left - GAP - card.width, box.top];
    else if (left >= card.width) [x, y] = [box.right + GAP, box.top];
    else [x, y] = [(vw - card.width) / 2, vh - card.height - GAP]; // alvo enorme: balão no rodapé
    x = Math.min(Math.max(GAP, x), vw - card.width - GAP);
    y = Math.min(Math.max(GAP, y), vh - card.height - GAP);
    Object.assign(this.card.style, { left: `${x}px`, top: `${y}px` });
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
