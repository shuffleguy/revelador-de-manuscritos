import { SETTINGS } from '../config/settings.js';
import { PRESETS } from '../config/presets.js';
import { debounce } from '../core/debounce.js';
import { FilterSelection } from '../domain/filters/FilterSelection.js';
import { Quad } from '../domain/geometry/Quad.js';
import { neighborLine, typicalLineSpacing } from '../domain/reading/LineDetector.js';
import { ImageLoader, frameToBlob } from '../services/ImageLoader.js';

/**
 * Coordena casos de uso da interface (padrão Mediator / Controller).
 * Os componentes chamam métodos daqui; o controlador fala com o processamento,
 * grava o resultado no Store e os componentes reagem.
 */
export class AppController {
  /**
   * @param {object} deps
   * @param {import('../core/Store.js').Store} deps.store
   * @param {import('../services/ProcessingClient.js').ProcessingClient} deps.processing
   * @param {import('../domain/filters/FilterRegistry.js').FilterRegistry} deps.registry
   * @param {import('../infrastructure/save/FileSaver.js').FileSaver} deps.fileSaver
   * @param {import('../infrastructure/pdf/PdfExporter.js').PdfExporter} deps.pdfExporter
   */
  constructor({ store, processing, registry, fileSaver, pdfExporter }) {
    Object.assign(this, { store, processing, registry, fileSaver, pdfExporter });
    this.sourceImage = null;
    this.versoImage = null;
    this.lastResult = null;
    this.sequence = 0;
    this.originalKey = '';
    this.scheduleProcess = debounce(() => this.process(), SETTINGS.processDebounceMs);
    this.watchProcessingInputs();
  }

  get state() {
    return this.store.getState();
  }

  /** Reprocessa quando muda algo que afeta a imagem. */
  watchProcessingInputs() {
    this.store.select(
      (s) => ({ f: s.filters, p: s.params, a: s.crop.applied, e: s.crop.editing, d: s.document, v: s.hasVerso }),
      () => this.scheduleProcess(),
      { immediate: false },
    );
  }

  // ---------- documentos ----------

  /** @param {File} file */
  async openDocument(file) {
    const image = await ImageLoader.fromFile(file);
    await this.loadImage(image, file.name, false);
  }

  /** @param {CanvasImageSource & {width:number,height:number}} image */
  async loadImage(image, name, isSample, keepVerso = false) {
    this.setStatus({ busy: true, message: 'Carregando imagem…', tip: isSample ? this.state.status.tip : '' });
    this.sourceImage = image;
    this.alignedOnce = false;
    if (!keepVerso) this.versoImage = null;
    const { width, height, rgba } = ImageLoader.toRGBA(image, this.state.resolution);
    const info = await this.processing.loadDocument(width, height, rgba);
    if (this.versoImage) await this.processing.loadVerso(ImageLoader.toMirroredGray(this.versoImage, width, height));
    const selection = new FilterSelection(this.registry, this.state.filters).without((f) => f.colorOnly && !info.isColor);
    this.originalKey = '';
    this.store.setState({
      document: { name, width, height, isColor: info.isColor, loaded: true, isSample },
      hasVerso: Boolean(this.versoImage),
      filters: selection.toArray(),
      crop: { applied: null, draft: null, editing: false },
      output: { width: 0, height: 0, lines: [], url: this.state.output.url },
    });
    if (this.state.mode === 'recorte') await this.startCropEditing();
  }

  /** @param {File} file */
  async openVerso(file) {
    if (!this.state.document.loaded) return;
    this.versoImage = await ImageLoader.fromFile(file);
    this.alignedOnce = false;
    const { width, height } = this.state.document;
    this.setStatus({ busy: true, message: 'Preparando a página anterior…' });
    await this.processing.loadVerso(ImageLoader.toMirroredGray(this.versoImage, width, height));
    const filters = new FilterSelection(this.registry, this.state.filters);
    this.store.setState({
      hasVerso: true,
      filters: (filters.has('verso') ? filters : filters.toggle('verso')).toArray(),
    });
    this.setTip(this.registry.get('verso').description);
  }

  async setResolution(value) {
    const factor = value / this.state.resolution;
    this.store.setState({ resolution: value });
    if (!this.sourceImage) return;
    const { crop } = this.state;
    await this.loadImage(this.sourceImage, this.state.document.name, this.state.document.isSample, true);
    const scale = (g) => g && { ...g, corners: new Quad(g.corners).scaled(factor).toJSON() };
    this.store.setState({ crop: { ...crop, applied: scale(crop.applied), draft: scale(crop.draft) } });
  }

  // ---------- filtros ----------

  toggleFilter(id) {
    const next = new FilterSelection(this.registry, this.state.filters).toggle(id);
    this.store.setState({ filters: next.toArray() });
    this.setTip(this.registry.get(id).description);
  }

  setParam(filterId, paramId, value) {
    const params = { ...this.state.params, [filterId]: { ...this.state.params[filterId], [paramId]: value } };
    this.store.setState({ params });
  }

  applyPreset(id) {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    const filters = preset.filters.filter((f) => f !== 'verso' || this.state.hasVerso);
    this.store.setState({ filters });
    this.setTip(preset.filters.includes('verso') && !this.state.hasVerso ? 'Abra a página anterior para incluir a remoção do verso.' : '');
  }

  // ---------- processamento ----------

  async process() {
    const s = this.state;
    if (!s.document.loaded) return;
    const seq = ++this.sequence;
    const geometry = s.crop.editing ? null : s.crop.applied;
    const needsAlignment = s.filters.includes('verso') && s.hasVerso && !this.alignedOnce;
    this.setStatus({ busy: true, message: needsAlignment ? 'Alinhando a página anterior…' : 'Processando…' });
    const t0 = performance.now();
    try {
      const result = await this.processing.process({ filters: s.filters, params: s.params, geometry });
      if (seq !== this.sequence) return;
      if (s.filters.includes('verso') && s.hasVerso) this.alignedOnce = true;
      const blob = await frameToBlob(result, SETTINGS.jpegQuality);
      this.lastResult = { blob, width: result.width, height: result.height };
      const prevUrl = this.state.output.url;
      const sizeChanged = result.width !== this.state.output.width || result.height !== this.state.output.height;
      this.store.setState({
        output: { width: result.width, height: result.height, lines: result.lines, url: URL.createObjectURL(blob) },
        reading: sizeChanged ? { rulerY: result.lines[0] ?? result.height * 0.1 } : {},
      });
      this.store.replace('diagnostics', result.diagnostics);
      if (prevUrl) setTimeout(() => URL.revokeObjectURL(prevUrl), 1000);
      await this.refreshOriginal(geometry);
      const ms = performance.now() - t0;
      const extra = result.diagnostics.needsVerso ? ' · abra a página anterior para tirar o verso' : '';
      this.setStatus({ busy: false, message: `${result.width} × ${result.height} px · ${formatMs(ms)}${extra}` });
    } catch (e) {
      if (seq === this.sequence) this.setStatus({ busy: false, message: `Não foi possível processar: ${e.message}` });
    }
  }

  async refreshOriginal(geometry) {
    const key = JSON.stringify(geometry) + this.state.document.name + this.state.resolution;
    if (key === this.originalKey) return;
    this.originalKey = key;
    const frame = await this.processing.renderOriginal(geometry);
    const blob = await frameToBlob(frame, SETTINGS.jpegQuality);
    const prev = this.state.original.url;
    this.store.setState({ original: { url: URL.createObjectURL(blob) } });
    if (prev) setTimeout(() => URL.revokeObjectURL(prev), 1000);
  }

  // ---------- modos ----------

  async setMode(mode) {
    this.store.setState({ mode });
    if (mode === 'recorte') {
      if (!this.state.crop.applied) await this.startCropEditing();
    } else if (this.state.crop.editing) {
      this.store.setState({ crop: { editing: false } });
    }
    if ((mode === 'leitura' || mode === 'transcricao') && !this.state.reading.rulerOn) this.store.setState({ reading: { rulerOn: true } });
  }

  // ---------- recorte ----------

  async startCropEditing() {
    if (!this.state.document.loaded) return;
    let draft = this.state.crop.draft;
    if (!draft) draft = { corners: (await this.processing.detectPages()).spread, angle: 0 };
    this.store.setState({ crop: { editing: true, draft } });
  }

  async detectPage() {
    const { spread } = await this.processing.detectPages();
    this.store.setState({ crop: { editing: true, draft: { corners: spread, angle: 0 } } });
  }

  /** @param {0|1} side esquerda ou direita */
  async selectHalf(side) {
    const { pages, spread } = await this.processing.detectPages();
    const corners = pages.length >= 2 ? pages[side ? pages.length - 1 : 0] : new Quad(this.state.crop.draft?.corners || spread).half(side).toJSON();
    this.store.setState({ crop: { editing: true, draft: { corners, angle: 0 } } });
  }

  moveCorner(index, point) {
    const { draft } = this.state.crop;
    if (!draft) return;
    const { width, height } = this.state.document;
    const clamped = [Math.max(0, Math.min(width, point[0])), Math.max(0, Math.min(height, point[1]))];
    this.store.setState({ crop: { draft: { ...draft, corners: new Quad(draft.corners).withCorner(index, clamped).toJSON() } } });
  }

  rotateCrop() {
    this.updateGeometry((g) => ({ ...g, corners: new Quad(g.corners).rotated().toJSON() }));
  }

  setAngle(angle) {
    this.updateGeometry((g) => ({ ...g, angle }));
  }

  async autoDeskew() {
    const { crop } = this.state;
    const g = crop.editing ? crop.draft : crop.applied;
    if (!g) return;
    this.setStatus({ busy: true, message: 'Medindo a inclinação…' });
    const { angle } = await this.processing.estimateDeskew(g.corners);
    this.setAngle(angle);
    this.setStatus({ busy: false, message: `Inclinação: ${angle}°${crop.editing ? '. Toque em "Aplicar recorte".' : ''}` });
  }

  applyCrop() {
    const { draft } = this.state.crop;
    if (draft) this.store.setState({ crop: { applied: draft, editing: false } });
  }

  editCrop() {
    const { applied } = this.state.crop;
    if (applied) this.store.setState({ crop: { draft: applied, editing: true } });
  }

  resetCrop() {
    const { width, height } = this.state.document;
    const editing = this.state.mode === 'recorte';
    this.store.setState({ crop: { applied: null, editing, draft: editing ? { corners: [[0, 0], [width, 0], [width, height], [0, height]], angle: 0 } : null } });
  }

  updateGeometry(fn) {
    const { crop } = this.state;
    if (crop.editing && crop.draft) this.store.setState({ crop: { draft: fn(crop.draft) } });
    else if (crop.applied) this.store.setState({ crop: { applied: fn(crop.applied) } });
  }

  // ---------- leitura ----------

  setReading(patch) {
    this.store.setState({ reading: patch });
  }

  moveRulerTo(y) {
    const { height } = this.state.output;
    this.setReading({ rulerY: Math.max(0, Math.min(height, y)) });
  }

  /** Para a régua na linha detectada mais próxima, se estiver perto. */
  snapRuler() {
    const { lines, height } = this.state.output;
    const y = this.state.reading.rulerY;
    const spacing = typicalLineSpacing(lines, height);
    const nearest = lines.reduce((best, l) => (Math.abs(l - y) < Math.abs(best - y) ? l : best), y);
    if (Math.abs(nearest - y) < spacing * 0.5) this.moveRulerTo(nearest);
  }

  stepLine(direction) {
    const { lines, height } = this.state.output;
    if (!height) return;
    this.moveRulerTo(neighborLine(lines, this.state.reading.rulerY, direction, typicalLineSpacing(lines, height)));
  }

  rulerBandHeight() {
    const { lines, height } = this.state.output;
    return (typicalLineSpacing(lines, height) * this.state.reading.rulerHeight) / SETTINGS.reading.rulerHeight;
  }

  // ---------- arquivos de saída ----------

  baseName() {
    return this.state.document.name.replace(/\.[^.]+$/, '') || 'imagem';
  }

  async saveImage() {
    if (!this.lastResult) return;
    await this.saveWith(`${this.baseName()}-revelado.jpg`, this.lastResult.blob, 'Imagem salva.');
  }

  /** @param {{source:string,text:string}} transcription */
  async exportPdf(transcription) {
    if (!this.lastResult) return;
    this.setStatus({ busy: true, message: 'Gerando PDF…' });
    try {
      const blob = await this.pdfExporter.export({
        image: this.lastResult.blob,
        imageWidth: this.lastResult.width,
        imageHeight: this.lastResult.height,
        source: transcription.source,
        text: transcription.text,
        documentName: this.state.document.name,
        date: new Date(),
      });
      await this.saveWith(`${this.baseName()}-transcricao.pdf`, blob, 'PDF salvo.');
    } catch (e) {
      this.setStatus({ busy: false, message: `Não foi possível gerar o PDF: ${e.message}` });
    }
  }

  async saveWith(name, blob, done) {
    try {
      const saved = await this.fileSaver.save(name, blob);
      this.setStatus({ busy: false, message: saved ? done : 'Salvamento cancelado.' });
    } catch (e) {
      this.setStatus({ busy: false, message: `Não foi possível salvar: ${e.message}` });
    }
  }

  // ---------- mensagens ----------

  setStatus(patch) {
    this.store.setState({ status: patch });
  }

  setTip(tip) {
    this.store.setState({ status: { tip } });
  }

  /** Executa uma ação da interface mostrando falhas na barra de status. */
  run(action) {
    return Promise.resolve()
      .then(action)
      .catch((e) => this.setStatus({ busy: false, message: e.message }));
  }
}

function formatMs(ms) {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}
