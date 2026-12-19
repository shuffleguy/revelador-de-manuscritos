import { adjustAnchors, lineCount, lineIndexAt, setAnchor } from '../../domain/transcription/LineAnchors.js';
import { byId } from '../dom.js';

/**
 * Transcrição ao lado da imagem: Enter leva a régua à próxima linha,
 * e tocar numa linha já escrita leva a imagem até ela.
 */
export class TranscriptionPanel {
  /**
   * @param {import('../../infrastructure/storage/TranscriptionRepository.js').TranscriptionRepository} repository
   */
  constructor(store, controller, repository) {
    this.store = store;
    this.controller = controller;
    this.repository = repository;
    this.source = byId('tx-source');
    this.text = byId('tx-text');
    this.anchors = [];
    this.previousLines = 1;
    this.bind();
    // Recarrega a cada foto aberta, mesmo que outra foto tenha o mesmo nome de arquivo.
    store.select((s) => ({ id: s.document.id, name: s.document.name }), ({ name }) => name && this.load(name));
  }

  bind() {
    const c = this.controller;
    this.source.addEventListener('input', () => this.save());
    this.text.addEventListener('input', (e) => this.onEdit(e));
    this.text.addEventListener('click', () => this.focusLine());
    this.text.addEventListener('keyup', (e) => /Arrow|Page|Home|End/.test(e.key) && this.focusLine());
    byId('tx-next').addEventListener('click', () => this.nextLine());
    byId('tx-copy').addEventListener('click', () => this.copy());
    byId('tx-pdf').addEventListener('click', () => c.run(() => c.exportPdf({ source: this.source.value, text: this.text.value })));
  }

  load(name) {
    const t = this.repository.load(name);
    this.source.value = t.source;
    this.text.value = t.text;
    this.anchors = t.lineAnchors;
    this.previousLines = lineCount(t.text);
  }

  save() {
    this.repository.save(this.store.getState().document.name, { source: this.source.value, text: this.text.value, lineAnchors: this.anchors });
  }

  currentLine() {
    return lineIndexAt(this.text.value, this.text.selectionStart);
  }

  onEdit(e) {
    const count = lineCount(this.text.value);
    const line = this.currentLine();
    this.anchors = adjustAnchors(this.anchors, this.previousLines, count, line);
    if (count > this.previousLines && e.inputType === 'insertLineBreak') {
      this.controller.stepLine(1);
      this.anchors = setAnchor(this.anchors, line, this.store.getState().reading.rulerY);
    }
    this.previousLines = count;
    this.save();
  }

  /** Leva a régua à linha do cursor, ou guarda a posição atual como dela. */
  focusLine() {
    const line = this.currentLine();
    const y = this.anchors[line];
    if (y != null) this.controller.moveRulerTo(y);
    else {
      this.anchors = setAnchor(this.anchors, line, this.store.getState().reading.rulerY);
      this.save();
    }
  }

  nextLine() {
    const t = this.text;
    const v = t.value;
    const end = v.indexOf('\n', t.selectionStart);
    t.focus();
    if (end < 0) {
      t.value = `${v}\n`;
      t.setSelectionRange(t.value.length, t.value.length);
      this.previousLines = lineCount(t.value);
    } else t.setSelectionRange(end + 1, end + 1);
    const line = this.currentLine();
    if (this.anchors[line] == null) {
      this.controller.stepLine(1);
      this.anchors = setAnchor(this.anchors, line, this.store.getState().reading.rulerY);
    } else this.controller.moveRulerTo(this.anchors[line]);
    this.save();
  }

  async copy() {
    const text = (this.source.value ? `Fonte: ${this.source.value}\n\n` : '') + this.text.value;
    try {
      await navigator.clipboard.writeText(text);
      this.controller.setStatus({ message: 'Texto copiado.' });
    } catch {
      this.text.select();
      this.controller.setStatus({ message: 'Selecionei o texto: use Copiar do teclado.' });
    }
  }
}
