import { SETTINGS } from '../config/settings.js';
import { PRESETS } from '../config/presets.js';
import { debounce } from '../core/debounce.js';
import { FilterSelection } from '../domain/filters/FilterSelection.js';
import { regionAround, variantsFor } from '../domain/inspection/variants.js';
import { Quad } from '../domain/geometry/Quad.js';
import { neighborLine, typicalLineSpacing } from '../domain/reading/LineDetector.js';
import { ImageLoader, frameToBlob } from '../services/ImageLoader.js';
import { createBackingState, effectiveLayout, hasBacking, singleSide } from '../state.js';

/** Lados das páginas vizinhas. */
const SIDES = ['previous', 'next'];
const SIDE_LABEL = { previous: 'página anterior', next: 'página seguinte' };
const SINGLE_LABEL = 'outra face da folha';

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
    /** Fotos das páginas vizinhas, guardadas para recarregar quando a resolução muda. */
    this.backingImages = { previous: null, next: null };
    /** Lados já alinhados (o primeiro alinhamento demora; os ajustes seguintes, não). */
    this.alignedSides = new Set();
    this.lastResult = null;
    this.sequence = 0;
    /** Um processamento por vez: `dirty` diz que o estado mudou enquanto ele rodava. */
    this.running = false;
    this.dirty = false;
    /** Tempo e recorte do último resultado no tamanho cheio, para decidir se vale a prévia. */
    this.lastFull = null;
    this.originalKey = '';
    this.inspectSequence = 0;
    /** Sobe a cada pedido de alta definição da área com zoom; um pedido mais antigo é descartado. */
    this.refineSequence = 0;
    /** Sobe a cada foto aberta; uma abertura mais antiga que termina depois é descartada. */
    this.documentToken = 0;
    /** Fornece a imagem com o pincel aplicado, quando houver (definido pela camada do pincel). */
    this.compositeProvider = null;
    this.scheduleProcess = debounce(() => this.process(), SETTINGS.processDebounceMs);
    this.watchProcessingInputs();
  }

  get state() {
    return this.store.getState();
  }

  /** Reprocessa quando muda algo que afeta a imagem. */
  watchProcessingInputs() {
    this.store.select(
      (s) => ({
        f: s.filters,
        p: s.params,
        a: s.crop.applied,
        e: s.crop.editing,
        d: s.document,
        bp: s.backing.previous,
        bn: s.backing.next,
        g: s.backing.ghost,
        l: effectiveLayout(s),
      }),
      () => this.scheduleProcess(),
      { immediate: false },
    );
  }

  // ---------- documentos ----------

  /**
   * Abre outra foto. Antes, limpa tudo o que pertencia à anterior, para quem vê documentos um
   * atrás do outro sem recarregar a página. Se outra foto for aberta enquanto esta ainda
   * carrega, vale a última escolhida.
   * @param {File} file
   */
  async openDocument(file) {
    const token = ++this.documentToken;
    const image = await ImageLoader.fromFile(file);
    if (token !== this.documentToken) return;
    this.resetForNewDocument();
    await this.loadImage(image, file.name, false, false, token);
  }

  /**
   * Zera o que é de cada documento: fotos de trás, tipo de foto escolhido à mão, pincel,
   * mosaico, sombra, régua, ampliação e avisos. Filtros e receitas continuam, para quem
   * lê várias páginas do mesmo livro com o mesmo tratamento.
   */
  resetForNewDocument() {
    this.closeInspect();
    this.clearRefine();
    this.sequence++; // descarta um processamento da foto anterior que ainda esteja em andamento
    this.store.setState({
      layout: { mode: 'auto' },
      backing: { ghost: false },
      view: { tool: '', split: 0, zoom: 1 },
      brush: { painted: false, erase: false },
      reading: { rulerY: 0, loupeOn: false },
      filters: this.state.filters.filter((f) => f !== 'verso'),
    });
    this.store.replace('diagnostics', {});
    this.setStatus({ tip: '' });
  }

  /** @param {CanvasImageSource & {width:number,height:number}} image */
  async loadImage(image, name, isSample, keepBackings = false, token = this.documentToken) {
    this.setStatus({ busy: true, message: 'Carregando imagem…', tip: isSample ? this.state.status.tip : '' });
    this.sourceImage = image;
    this.alignedSides.clear();
    if (!keepBackings) this.backingImages = { previous: null, next: null };
    const { width, height, rgba } = ImageLoader.toRGBA(image, this.state.resolution);
    const info = await this.processing.loadDocument(width, height, rgba);
    if (token !== this.documentToken) return;
    for (const side of SIDES) {
      const img = this.backingImages[side];
      if (img) await this.processing.loadBacking(side, ImageLoader.toMirroredGray(img, width, height));
    }
    if (token !== this.documentToken) return;
    const selection = new FilterSelection(this.registry, this.state.filters).without((f) => f.colorOnly && !info.isColor);
    this.originalKey = '';
    // A sombra pertence à foto anterior: libera a imagem dela antes de esquecer o endereço.
    const oldGhost = this.state.output.ghostUrl;
    if (oldGhost) setTimeout(() => URL.revokeObjectURL(oldGhost), 1000);
    const backing = keepBackings ? this.state.backing : { ...this.state.backing, previous: createBackingState(), next: createBackingState() };
    this.store.setState({
      document: { id: keepBackings ? this.state.document.id : this.state.document.id + 1, name, width, height, isColor: info.isColor, loaded: true, isSample },
      backing,
      layout: { detected: info.layout },
      filters: selection.toArray(),
      crop: { applied: null, draft: null, editing: false },
      output: { width: 0, height: 0, lines: [], url: this.state.output.url, ghostUrl: '' },
    });
    if (this.state.mode === 'recorte') await this.startCropEditing();
  }

  // ---------- páginas vizinhas ----------

  /**
   * Abre a foto anterior (vai atrás do lado esquerdo) ou a seguinte (atrás do lado direito).
   * @param {'previous'|'next'} side
   * @param {File} file
   */
  async openBacking(side, file) {
    if (!this.state.document.loaded) return;
    const token = this.documentToken;
    const image = await ImageLoader.fromFile(file);
    // A foto principal mudou enquanto esta carregava: ela não pertence mais ao documento aberto.
    if (token !== this.documentToken) return;
    const { width, height } = this.state.document;
    const label = effectiveLayout(this.state) === 'single' ? SINGLE_LABEL : SIDE_LABEL[side];
    this.setStatus({ busy: true, message: `Preparando a ${label}…` });
    await this.processing.loadBacking(side, ImageLoader.toMirroredGray(image, width, height));
    if (token !== this.documentToken) return;
    this.backingImages[side] = image;
    this.alignedSides.delete(side);
    const filters = new FilterSelection(this.registry, this.state.filters);
    this.store.setState({
      backing: { [side]: { ...createBackingState(), loaded: true, name: file.name } },
      filters: (filters.has('verso') ? filters : filters.toggle('verso')).toArray(),
    });
    this.setTip(
      effectiveLayout(this.state) === 'single'
        ? 'A outra face foi espelhada e posta atrás da página inteira. Confira e ajuste na aba Verso.'
        : `A ${SIDE_LABEL[side]} foi espelhada e posta atrás do lado ${side === 'previous' ? 'esquerdo' : 'direito'}. Confira e ajuste na aba Verso.`,
    );
  }

  async removeBacking(side) {
    await this.processing.removeBacking(side);
    this.backingImages[side] = null;
    this.alignedSides.delete(side);
    this.store.setState({ backing: { [side]: createBackingState() } });
  }

  /** Muda o modo ou o ajuste de uma vizinha (deslocamento, escala, giro). */
  setBacking(side, patch) {
    this.store.setState({ backing: { [side]: { ...this.state.backing[side], ...patch } } });
  }

  resetBackingAdjust(side) {
    const { loaded, name, mode } = this.state.backing[side];
    this.store.setState({ backing: { [side]: { ...createBackingState(), loaded, name, mode } } });
  }

  /**
   * Livro aberto, página única ou automático. Na página única, uma só foto (a outra face da
   * folha) age na largura inteira; no livro aberto, anterior e seguinte agem cada uma numa metade.
   * @param {'auto'|'spread'|'single'} mode
   */
  setLayout(mode) {
    this.alignedSides.clear();
    this.store.setState({ layout: { mode } });
    const single = effectiveLayout(this.state) === 'single';
    this.setTip(
      single
        ? 'Página única: a outra face da folha é espelhada e aplicada na página inteira.'
        : 'Livro aberto: a página anterior age na metade esquerda e a seguinte na direita.',
    );
  }

  /** Lado usado pela outra face na página única. */
  singleSide() {
    return singleSide(this.state);
  }

  setGhost(on) {
    this.store.setState({ backing: { ghost: on } });
  }

  /** Ajustes das vizinhas abertas, no formato que o processamento espera. */
  backingRequest() {
    const out = {};
    for (const side of SIDES) {
      const b = this.state.backing[side];
      if (b.loaded) out[side] = { mode: b.mode, dx: b.dx, dy: b.dy, scale: b.scale, angle: b.angle };
    }
    return out;
  }

  async setResolution(value) {
    this.store.setState({ resolution: value });
    if (!this.sourceImage) return;
    const { crop } = this.state;
    const before = this.state.document.width;
    await this.loadImage(this.sourceImage, this.state.document.name, this.state.document.isSample, true);
    // O recorte acompanha a mudança de tamanho (na resolução original, o tamanho vem da foto).
    const factor = this.state.document.width / before;
    if (value === 0) this.setTip('Resolução original: usa todos os pixels da foto. Fica mais nítida, mas pode ficar lenta em aparelhos simples.');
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
    const values = { ...this.state.params[filterId], [paramId]: value };
    const filter = this.registry.get(filterId);
    const params = { ...this.state.params, [filterId]: filter ? filter.constrain(values, paramId) : values };
    this.store.setState({ params });
  }

  applyPreset(id) {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    const withBacking = hasBacking(this.state);
    const filters = preset.filters.filter((f) => f !== 'verso' || withBacking);
    if (preset.params) {
      const params = { ...this.state.params };
      for (const id of preset.filters) {
        if (this.registry.has(id)) params[id] = { ...this.registry.get(id).defaults(), ...(preset.params[id] || {}) };
      }
      this.store.setState({ filters, params });
    } else {
      this.store.setState({ filters });
    }
    this.setTip(preset.filters.includes('verso') && !withBacking ? 'Abra a outra face da folha, ou as páginas vizinhas num livro aberto (aba Verso), para incluir a remoção do verso.' : '');
  }

  // ---------- processamento ----------

  /**
   * Pede um novo processamento. Só um roda por vez; pedidos que chegam no meio só marcam que
   * há algo novo, e ao terminar roda uma vez mais, com o estado mais recente (o último pedido
   * vence: nada fica para trás e nada se acumula na fila).
   */
  async process() {
    this.dirty = true;
    if (this.running) return;
    this.running = true;
    try {
      while (this.dirty) {
        this.dirty = false;
        if (this.canPreview()) {
          // Primeiro uma prévia reduzida, que sai em instantes; o tamanho cheio só começa
          // quando a pessoa para de mexer, porque não dá para interrompê-lo no meio.
          await this.processOnce({ preview: SETTINGS.preview.maxSide });
          if (this.dirty) continue;
          await new Promise((r) => setTimeout(r, SETTINGS.preview.settleMs));
          if (this.dirty) continue;
        }
        await this.processOnce({});
      }
    } finally {
      this.running = false;
    }
  }

  /** Vale fazer prévia: já há um resultado do mesmo recorte e o tamanho cheio não é instantâneo. */
  canPreview() {
    const s = this.state;
    if (!s.document.loaded || !this.lastFull || s.crop.editing) return false;
    if (this.lastFull.ms < SETTINGS.preview.slowerThanMs) return false;
    if (this.lastFull.geometry !== JSON.stringify(s.crop.applied) || this.lastFull.documentId !== s.document.id) return false;
    // A primeira vez com as vizinhas exige o alinhamento no tamanho cheio.
    const usesBacking = s.filters.includes('verso') || s.backing.ghost;
    const layout = effectiveLayout(s);
    const active = layout === 'single' ? [singleSide(s)] : SIDES;
    return !(usesBacking && active.some((side) => s.backing[side].loaded && s.backing[side].mode === 'auto' && !this.alignedSides.has(side)));
  }

  /** @param {{preview?: number}} options */
  async processOnce({ preview = 0 }) {
    const s = this.state;
    if (!s.document.loaded) return;
    const seq = ++this.sequence;
    const geometry = s.crop.editing ? null : s.crop.applied;
    const usesBacking = s.filters.includes('verso') || s.backing.ghost;
    const layout = effectiveLayout(s);
    const active = layout === 'single' ? [singleSide(s)] : SIDES;
    const pending = active.filter((side) => s.backing[side].loaded && s.backing[side].mode === 'auto' && !this.alignedSides.has(side));
    const aligning = layout === 'single' ? 'Alinhando a outra face da folha…' : 'Alinhando as páginas vizinhas…';
    this.setStatus({ busy: true, message: usesBacking && pending.length ? aligning : preview ? 'Ajustando…' : 'Processando…' });
    const t0 = performance.now();
    try {
      const result = await this.processing.process({
        filters: s.filters,
        params: s.params,
        geometry,
        backing: this.backingRequest(),
        ghost: !preview && s.backing.ghost && hasBacking(s),
        layout,
        preview,
      });
      if (seq !== this.sequence) return;
      if (preview) {
        // Prévia: troca só a imagem (o visor a estica ao mesmo tamanho); medidas e linhas ficam.
        const blob = await frameToBlob(result, SETTINGS.preview.jpegQuality);
        if (seq !== this.sequence) return;
        this.clearRefine();
        const prevUrl = this.state.output.url;
        this.store.setState({ output: { url: URL.createObjectURL(blob) } });
        if (prevUrl) setTimeout(() => URL.revokeObjectURL(prevUrl), 1000);
        this.setStatus({ busy: true, message: 'Prévia · finalizando…' });
        return;
      }
      if (usesBacking) pending.forEach((side) => this.alignedSides.add(side));
      // Codifica antes de trocar: se um processamento mais novo terminar nesse meio-tempo,
      // este é descartado sem criar endereços de imagem que ficariam sem dono.
      const ghostBlob = result.ghost ? await frameToBlob(result.ghost, SETTINGS.jpegQuality) : null;
      const blob = await frameToBlob(result, SETTINGS.jpegQuality, imageTypeFor(s.filters));
      if (seq !== this.sequence) return;
      this.clearRefine();
      const ghostUrl = ghostBlob ? URL.createObjectURL(ghostBlob) : '';
      const prevGhost = this.state.output.ghostUrl;
      if (prevGhost) setTimeout(() => URL.revokeObjectURL(prevGhost), 1000);
      this.lastResult = { blob, width: result.width, height: result.height };
      const prevUrl = this.state.output.url;
      const sizeChanged = result.width !== this.state.output.width || result.height !== this.state.output.height;
      this.store.setState({
        output: { width: result.width, height: result.height, lines: result.lines, url: URL.createObjectURL(blob), ghostUrl },
        reading: sizeChanged ? { rulerY: result.lines[0] ?? result.height * 0.1 } : {},
      });
      this.store.replace('diagnostics', result.diagnostics);
      if (prevUrl) setTimeout(() => URL.revokeObjectURL(prevUrl), 1000);
      await this.refreshOriginal(geometry);
      const ms = performance.now() - t0;
      this.lastFull = { ms, geometry: JSON.stringify(geometry), documentId: s.document.id };
      const extra = result.diagnostics.needsVerso ? ' · abra a foto de trás na aba Verso' : '';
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
    if (patch.loupeOn) this.store.setState({ view: { tool: '' } });
  }

  // ---------- ferramentas de inspeção (pincel e mosaico) ----------

  /** @param {''|'brush'|'variants'} tool liga a ferramenta; repetir a mesma desliga */
  setTool(tool) {
    const next = this.state.view.tool === tool ? '' : tool;
    this.store.setState({ view: { tool: next }, reading: next ? { loupeOn: false } : {} });
    if (next !== 'variants') this.closeInspect();
    const tips = {
      brush: 'Pincel: pinte a palavra difícil para ver só ali a imagem tratada. O resto fica como na foto.',
      variants: 'Variantes: arraste sobre o trecho difícil para selecioná-lo (ou toque numa palavra) e veja a seleção em quatro tratamentos lado a lado.',
    };
    this.setTip(tips[next] || '');
  }

  setBrush(patch) {
    this.store.setState({ brush: patch });
  }

  // ---------- alta definição da área com zoom ----------

  /** Vale refazer a área vista em alta definição? Só no preto e branco, com zoom. */
  canRefine() {
    const s = this.state;
    return s.document.loaded && s.output.width > 0 && s.filters.includes('pb') && s.view.zoom > 1 && !s.crop.editing && s.view.tool !== 'brush';
  }

  /**
   * Refaz em alta definição o preto e branco da parte da imagem que está à vista.
   * O resultado é posto por cima da imagem, só naquela área.
   * @param {{x:number,y:number,width:number,height:number}} rect em pixels da imagem processada
   */
  async refineView(rect) {
    if (!this.canRefine()) return this.clearRefine();
    const s = this.state;
    const seq = ++this.refineSequence;
    const output = this.sequence;
    const stale = () => seq !== this.refineSequence || output !== this.sequence;
    try {
      const result = await this.processing.refineRegion({
        filters: s.filters,
        params: s.params,
        geometry: s.crop.editing ? null : s.crop.applied,
        backing: this.backingRequest(),
        layout: effectiveLayout(s),
        rect,
        scale: SETTINGS.refineScale,
      });
      if (stale()) return;
      const blob = await frameToBlob(result, 1, 'image/png');
      if (stale()) return;
      const prev = this.state.refine.url;
      this.store.setState({ refine: { url: URL.createObjectURL(blob), rect: result.rect } });
      if (prev) setTimeout(() => URL.revokeObjectURL(prev), 1000);
    } catch {
      // Sem a alta definição, a imagem normal continua à vista.
    }
  }

  /** Tira a área em alta definição (a imagem mudou, o zoom saiu ou o preto e branco foi desligado). */
  clearRefine() {
    this.refineSequence++;
    const prev = this.state.refine?.url;
    if (!prev) return;
    this.store.setState({ refine: { url: '', rect: null } });
    setTimeout(() => URL.revokeObjectURL(prev), 1000);
  }

  /** Mosaico pelo toque: usa uma faixa do tamanho de algumas palavras em volta do ponto. @param {[number, number]} point */
  inspectAt(point) {
    const { output } = this.state;
    if (!output.width) return;
    return this.inspectArea(regionAround(point, output.width, output.height));
  }

  /** Mosaico de uma área selecionada: processa só ela, com cada variante. */
  async inspectArea(rect) {
    const s = this.state;
    if (!s.document.loaded || !s.output.width) return;
    const seq = ++this.inspectSequence;
    const variants = variantsFor(s.document.isColor);
    this.store.setState({ inspect: { open: true, busy: true, rect } });
    try {
      const result = await this.processing.processRegion({
        geometry: s.crop.editing ? null : s.crop.applied,
        rect,
        params: s.params,
        variants,
        scale: SETTINGS.refineScale,
      });
      if (seq !== this.inspectSequence) return;
      const toUrl = async (frame, type) => URL.createObjectURL(await frameToBlob(frame, SETTINGS.jpegQuality, type));
      const tiles = await Promise.all(
        result.variants.map(async (frame, i) => ({ ...variants[i], url: await toUrl(frame, imageTypeFor(variants[i].filters)) })),
      );
      const originalUrl = await toUrl(result.original);
      if (seq !== this.inspectSequence) {
        // O mosaico foi fechado ou trocado enquanto era montado: libera as imagens já criadas.
        for (const url of [originalUrl, ...tiles.map((t) => t.url)]) URL.revokeObjectURL(url);
        return;
      }
      this.revokeInspect();
      this.store.replace('inspect', { open: true, busy: false, rect: result.rect, originalUrl, tiles });
    } catch (e) {
      if (seq === this.inspectSequence) {
        this.store.setState({ inspect: { busy: false } });
        this.setStatus({ message: `Não foi possível montar o mosaico: ${e.message}` });
      }
    }
  }

  closeInspect() {
    this.inspectSequence++;
    this.revokeInspect();
    this.store.replace('inspect', { open: false, busy: false, rect: null, originalUrl: '', tiles: [] });
  }

  revokeInspect() {
    const { originalUrl, tiles } = this.state.inspect;
    for (const url of [originalUrl, ...tiles.map((t) => t.url)]) if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Aplica à página inteira o tratamento de uma variante do mosaico. */
  useVariant(id) {
    const tile = this.state.inspect.tiles.find((t) => t.id === id);
    if (!tile) return;
    const keepVerso = this.state.filters.includes('verso') && hasBacking(this.state);
    this.store.setState({ filters: keepVerso ? ['verso', ...tile.filters] : [...tile.filters] });
    this.setTip(`Tratamento "${tile.label}" aplicado à página inteira. Ajuste os detalhes na aba Filtros.`);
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
    const painted = await this.compositeProvider?.();
    if (painted) return this.saveWith(`${this.baseName()}-realce.jpg`, painted, 'Imagem com o realce do pincel salva.');
    const ext = this.lastResult.blob.type === 'image/png' ? 'png' : 'jpg';
    await this.saveWith(`${this.baseName()}-revelado.${ext}`, this.lastResult.blob, 'Imagem salva.');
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

/** Formato de imagem de um resultado: PNG no preto e branco (sem chuviscos no contorno), JPEG no resto. */
function imageTypeFor(filters) {
  return filters.includes('pb') ? 'image/png' : 'image/jpeg';
}

function formatMs(ms) {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}
