import { Raster } from '../domain/imaging/Raster.js';
import { isEffectivelyGray, toGrayRaster } from '../domain/imaging/color.js';
import { rasterToRGBA } from '../domain/imaging/encode.js';
import { shrinkMean } from '../domain/imaging/sampling.js';
import { clampRect, cropRaster } from '../domain/imaging/crop.js';
import { Quad } from '../domain/geometry/Quad.js';
import { warpPerspective } from '../domain/geometry/PerspectiveWarp.js';
import { PageDetector } from '../domain/geometry/PageDetector.js';
import { DeskewEstimator } from '../domain/geometry/DeskewEstimator.js';
import { LineDetector } from '../domain/reading/LineDetector.js';
import { BackingPageAligner } from '../domain/alignment/BackingPageAligner.js';
import { FilterPipeline, createDefaultRegistry } from '../domain/filters/index.js';
import { pageLevels } from '../domain/filters/strategies/BinarizeFilter.js';

/**
 * @typedef {{corners: number[][], angle?: number}} GeometryDTO
 * @typedef {{width:number,height:number,rgba:Uint8ClampedArray}} Frame
 * @typedef {'previous'|'next'} Side página anterior (atrás do lado esquerdo) ou seguinte (atrás do lado direito)
 */

export const SIDES = Object.freeze(['previous', 'next']);
/**
 * Tipo de foto: 'spread' é um livro aberto (duas páginas, cada vizinha age numa metade);
 * 'single' é uma página única (a outra face da folha age na largura inteira).
 */
export const LAYOUTS = Object.freeze(['spread', 'single']);

/** Margem de contexto em volta da área do mosaico: os filtros olham a vizinhança de cada pixel. */
const REGION_MARGIN = 160;

/**
 * Sombra da dobra de um livro aberto: uma faixa vertical mais escura perto do meio da foto.
 * Compara a média de cada coluna (no miolo da altura) com a mediana das colunas em volta.
 * Devolve a posição da dobra, ou 0 se não houver.
 */
export function findGutter(gray, width, height) {
  if (width < 40 || height < 40) return 0;
  const y0 = Math.round(height * 0.2);
  const y1 = Math.round(height * 0.8);
  const cols = new Float32Array(width);
  for (let y = y0; y < y1; y++) for (let x = 0; x < width; x++) cols[x] += gray[y * width + x];
  for (let x = 0; x < width; x++) cols[x] /= y1 - y0;
  const r = Math.max(2, Math.round(width * 0.01));
  const smooth = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    let s = 0, n = 0;
    for (let k = Math.max(0, x - r); k <= Math.min(width - 1, x + r); k++) (s += cols[k]), n++;
    smooth[x] = s / n;
  }
  let best = Infinity, at = 0;
  for (let x = Math.round(width * 0.35); x <= Math.round(width * 0.65); x++) if (smooth[x] < best) (best = smooth[x]), (at = x);
  const around = [];
  for (let x = Math.round(width * 0.15); x <= Math.round(width * 0.85); x++) if (Math.abs(x - at) > width * 0.08) around.push(smooth[x]);
  around.sort((a, b) => a - b);
  const median = around[Math.floor(around.length / 2)] || 0;
  if (!median) return 0;
  const depth = best / median;
  const landscape = width > height * 1.1;
  return depth < 0.85 || (landscape && depth < 0.93) ? at : 0;
}

/** Cor da sombra de cada vizinha: quanto cada canal escurece por unidade de tinta. */
const GHOST_TINT = Object.freeze({ previous: [0, 1.7, 1.7], next: [1.7, 1.2, 0] });

/**
 * Estado e casos de uso do processamento de uma imagem (camada de aplicação).
 * Não depende de DOM: roda dentro do Web Worker e também nos testes.
 */
export class ProcessingSession {
  constructor({
    registry = createDefaultRegistry(),
    pipeline = new FilterPipeline(registry),
    pageDetector = new PageDetector(),
    deskewEstimator = new DeskewEstimator(),
    lineDetector = new LineDetector(),
  } = {}) {
    Object.assign(this, { registry, pipeline, pageDetector, deskewEstimator, lineDetector });
    /** @type {Raster|null} */
    this.source = null;
    /** @type {Float32Array|null} */
    this.gray = null;
    /** Fotos vizinhas já espelhadas, guardadas para montar o alinhador de cada tipo de foto. */
    this.backingGray = { previous: null, next: null };
    /** Alinhadores por lado e tipo de foto ("previous:spread"...), criados quando usados. */
    this.aligners = new Map();
    /** Posição da dobra entre as duas páginas da foto principal. */
    this.split = 0;
    /** Tipo de foto detectado ao abrir: livro aberto ou página única. */
    this.detectedLayout = 'spread';
    /** Muda sempre que a foto ou uma vizinha muda: invalida as etapas guardadas. */
    this.inputVersion = 0;
    /** Resultado de cada etapa do último processamento (tamanho cheio e prévia), para reaproveitar. */
    this.stages = { full: new Map(), preview: new Map() };
    /** Foto e vizinhas reduzidas para a prévia rápida, refeitas quando as entradas mudam. */
    this.previewCache = null;
  }

  /** Esquece o que foi guardado: a foto ou uma vizinha mudou. */
  invalidate() {
    this.inputVersion++;
    this.stages.full.clear();
    this.stages.preview.clear();
    this.previewCache = null;
    this.refineCache = null;
  }

  /**
   * @param {number} width
   * @param {number} height
   * @param {Uint8ClampedArray} rgba
   */
  loadDocument(width, height, rgba) {
    const rgb = Raster.fromRGBA(width, height, rgba);
    this.source = isEffectivelyGray(rgb) ? toGrayRaster(rgb) : rgb;
    this.gray = toGrayRaster(this.source).gray;
    this.backingGray = { previous: null, next: null };
    this.aligners.clear();
    const { split, layout } = this.detectLayout();
    this.split = split;
    this.detectedLayout = layout;
    this.warpCache = null;
    this.invalidate();
    return { width, height, isColor: this.source.isColor, split, layout };
  }

  /**
   * Livro aberto ou página única? Com duas páginas detectadas, a dobra fica entre elas;
   * com uma só (ou nenhuma, numa foto muito justa), é página única.
   */
  detectLayout() {
    const { width, height } = this.source;
    const pages = this.pageDetector.detectPages(this.gray, width, height);
    if (pages.length < 2) {
      // Uma página só detectada: ainda pode ser livro aberto, se houver a sombra da dobra no meio.
      const fold = findGutter(this.gray, width, height);
      return fold ? { split: fold, layout: 'spread' } : { split: Math.round(width / 2), layout: 'single' };
    }
    const [left, right] = [pages[0].corners, pages[pages.length - 1].corners];
    const leftEdge = Math.max(left[1][0], left[2][0]);
    const rightEdge = Math.min(right[0][0], right[3][0]);
    return { split: Math.round((leftEdge + rightEdge) / 2), layout: 'spread' };
  }

  /**
   * @param {Side} side
   * @param {Float32Array} mirroredGray foto vizinha já espelhada, no mesmo tamanho
   */
  loadBacking(side, mirroredGray) {
    this.requireDocument();
    if (!SIDES.includes(side)) throw new RangeError(`Lado desconhecido: ${side}`);
    if (mirroredGray.length !== this.gray.length) throw new RangeError('Página vizinha com tamanho diferente');
    this.backingGray[side] = mirroredGray;
    for (const layout of LAYOUTS) this.aligners.delete(`${side}:${layout}`);
    this.invalidate();
    return { side, split: this.split };
  }

  /** @param {Side} side */
  removeBacking(side) {
    this.backingGray[side] = null;
    for (const layout of LAYOUTS) this.aligners.delete(`${side}:${layout}`);
    this.invalidate();
    return { side };
  }

  /**
   * Vizinhas que valem para o tipo de foto. No livro aberto, cada uma na sua metade; na página
   * única, só uma (a anterior, se houver, senão a seguinte), na largura inteira.
   * @param {'spread'|'single'} layout
   */
  activeSides(layout) {
    const loaded = SIDES.filter((side) => this.backingGray[side]);
    return layout === 'single' ? loaded.slice(0, 1) : loaded;
  }

  /** Alinhador da vizinha para o tipo de foto; guardado para os ajustes seguintes serem rápidos. */
  alignerFor(side, layout) {
    const key = `${side}:${layout}`;
    if (!this.aligners.has(key)) {
      const { width, height } = this.source;
      const range =
        layout === 'single' ? { xFrom: 0, xTo: width } : side === 'previous' ? { xFrom: 0, xTo: this.split } : { xFrom: this.split, xTo: width };
      this.aligners.set(key, new BackingPageAligner(this.gray, this.backingGray[side], width, height, range));
    }
    return this.aligners.get(key);
  }

  /**
   * @param {object} request
   * @param {string[]} request.filters
   * @param {Record<string, Record<string, number|string>>} request.params
   * @param {GeometryDTO|null} request.geometry
   * @param {Partial<Record<Side, object>>} [request.backing] ajuste de cada vizinha
   * @param {boolean} [request.ghost] devolver também a sombra das vizinhas
   * @param {'spread'|'single'} [request.layout] tipo de foto (padrão: o detectado ao abrir)
   * @returns {Frame & {lines:number[], diagnostics:Record<string,unknown>, ghost: Frame|null}}
   */
  process({ filters, params, geometry, backing = {}, ghost = false, layout = this.detectedLayout, preview = 0 }) {
    this.requireDocument();
    const needsBackings = filters.includes('verso') || ghost;
    const resolved = needsBackings ? this.resolveBackings(backing, layout) : [];
    if (preview) return this.processPreview({ filters, params, geometry, resolved, backing, layout, maxSide: preview });
    const backings = resolved.map((r) => r.result);
    const pageWidth = this.source.width;
    const memo = this.memoFor('full', { backing: needsBackings ? backing : null, layout: needsBackings ? layout : '' });
    const [before, after] = this.splitAtBinarize(filters);
    let raster;
    let diagnostics;
    if (after.length) {
      // Guarda a imagem logo antes do preto e branco: as áreas vistas com zoom são refeitas
      // a partir dela, em alta definição, sem repetir o alinhamento das vizinhas.
      const pre = this.pipeline.run(this.source, before, params, { backings, pageWidth }, memo);
      const post = this.pipeline.run(pre.raster, after, params, { backings, pageWidth }, { ...memo, key: pre.key });
      raster = post.raster;
      diagnostics = { ...pre.diagnostics, ...post.diagnostics };
      const key = refineKey({ filters, params, backing, layout });
      if (this.refineCache?.key !== key) this.refineCache = { key, pre: toGrayRaster(pre.raster), warped: null };
    } else {
      ({ raster, diagnostics } = this.pipeline.run(this.source, filters, params, { backings, pageWidth }, memo));
      this.refineCache = null;
    }
    this.prune(memo);
    if (resolved.length) diagnostics.backing = Object.fromEntries(resolved.map((r) => [r.side, r.result.transform]));
    const geo = geometry ? toGeometry(geometry) : null;
    const output = geo ? warpPerspective(raster, geo) : raster;
    const lines = this.lineDetector.detect(toGrayRaster(output).gray, output.width, output.height, {
      inverted: filters.includes('negativo'),
    });
    return {
      width: output.width,
      height: output.height,
      rgba: rasterToRGBA(output),
      lines,
      diagnostics,
      ghost: ghost && resolved.length ? this.renderGhost(resolved, geo, layout) : null,
    };
  }

  /**
   * Prévia rápida enquanto a pessoa mexe nos controles: os mesmos filtros numa cópia reduzida
   * da foto (lado maior até `maxSide`), com as vizinhas já alinhadas no tamanho cheio e
   * reduzidas junto. Devolve só a imagem; o resultado final vem depois, no tamanho cheio.
   */
  processPreview({ filters, params, geometry, resolved, backing, layout, maxSide }) {
    const { width, height } = this.source;
    const factor = Math.max(1, Math.ceil(Math.max(width, height) / maxSide));
    const sides = resolved.map((r) => r.side).join(',');
    const cacheKey = `${this.inputVersion}|${factor}|${layout}|${JSON.stringify(backing)}|${sides}`;
    if (this.previewCache?.key !== cacheKey) {
      const small = (data) => (factor > 1 ? shrinkMean(data, width, height, factor).data : data);
      const channels = this.source.channels.map(small);
      const sw = Math.ceil(width / factor);
      const sh = Math.ceil(height / factor);
      this.previewCache = {
        key: cacheKey,
        source: new Raster(sw, sh, channels),
        backings: resolved.map((r) => ({ ...r.result, ink: small(r.result.ink), confidence: small(r.result.confidence) })),
      };
      this.stages.preview.clear();
    }
    const { source, backings } = this.previewCache;
    const memo = this.memoFor('preview', { factor, cacheKey });
    const context = { backings, pageWidth: source.width, fullWidth: width };
    const { raster } = this.pipeline.run(source, filters, params, context, memo);
    this.prune(memo);
    const geo = geometry ? toGeometry(scaleGeometry(geometry, 1 / factor)) : null;
    const output = geo ? warpPerspective(raster, geo) : raster;
    return { width: output.width, height: output.height, rgba: rasterToRGBA(output), preview: true };
  }

  /** Memória de etapas para um processamento; a chave inclui tudo que muda a entrada dos filtros. */
  memoFor(kind, extra) {
    return { key: `${kind}|${this.inputVersion}|${JSON.stringify(extra)}`, store: this.stages[kind], used: new Set() };
  }

  /** Guarda só as etapas do último processamento: as outras não serão pedidas de novo. */
  prune(memo) {
    for (const key of memo.store.keys()) if (!memo.used.has(key)) memo.store.delete(key);
  }

  /** Alinha (ou reaproveita o alinhamento de) cada vizinha que vale para o tipo de foto. */
  resolveBackings(adjustments, layout = this.detectedLayout) {
    return this.activeSides(layout).map((side) => ({
      side,
      result: this.alignerFor(side, layout).resolve(adjustments[side] || {}),
    }));
  }

  /** Sombra das vizinhas: branco onde não há tinta, vermelho (anterior) e azul (seguinte). */
  renderGhost(resolved, geometry, layout = this.detectedLayout) {
    const { width, height } = this.source;
    const channels = [0, 1, 2].map(() => new Float32Array(width * height).fill(255));
    for (const { side, result } of resolved) {
      // Na página única, a outra face aparece sempre em vermelho, qualquer que seja o botão usado.
      const tint = GHOST_TINT[layout === 'single' ? 'previous' : side];
      for (let i = 0; i < result.ink.length; i++) {
        const v = result.ink[i];
        if (!v) continue;
        for (let k = 0; k < 3; k++) channels[k][i] -= tint[k] * v;
      }
    }
    const raster = new Raster(width, height, channels);
    const out = geometry ? warpPerspective(raster, geometry) : raster;
    return { width: out.width, height: out.height, rgba: rasterToRGBA(out) };
  }

  /** @param {GeometryDTO|null} geometry */
  renderOriginal(geometry) {
    this.requireDocument();
    const out = this.warpedSource(geometry);
    return { width: out.width, height: out.height, rgba: rasterToRGBA(out) };
  }

  /**
   * Mosaico: aplica vários tratamentos só a um pedaço da imagem já recortada.
   * Processa a área com uma margem de contexto e devolve só a área pedida.
   * @param {{geometry: GeometryDTO|null, rect: {x:number,y:number,width:number,height:number},
   *   params: Record<string, Record<string, number|string>>, variants: {id:string, filters:string[]}[]}} request
   * @returns {{rect: object, original: Frame, variants: (Frame & {id:string})[]}}
   */
  processRegion({ geometry, rect, params, variants, scale = 1 }) {
    this.requireDocument();
    const page = this.warpedSource(geometry);
    const area = clampRect(rect, page.width, page.height);
    const padded = clampRect(
      { x: area.x - REGION_MARGIN, y: area.y - REGION_MARGIN, width: area.width + 2 * REGION_MARGIN, height: area.height + 2 * REGION_MARGIN },
      page.width,
      page.height,
    );
    const piece = cropRaster(page, padded);
    const inner = { x: area.x - padded.x, y: area.y - padded.y, width: area.width, height: area.height };
    return {
      rect: area,
      original: innerFrame(piece, piece, inner),
      variants: variants.map(({ id, filters }) => {
        const usable = filters.filter((f) => f !== 'verso');
        // O preto e branco sai em alta definição; os outros tratamentos ficam no tamanho real.
        const upscale = usable.includes('pb') ? scale : 1;
        const raster = this.pipeline.run(piece, usable, params, { backings: [], upscale, pageWidth: this.source.width }).raster;
        return { id, ...innerFrame(raster, piece, inner), scale: raster.width / piece.width };
      }),
    };
  }

  /**
   * Refaz em alta definição o preto e branco de uma área da imagem já processada (a parte
   * vista com zoom). Parte da imagem guardada logo antes do preto e branco, já com o verso
   * removido, recorta a área com margem e decide tinta ou papel numa grade mais fina.
   * @param {{filters:string[], params:object, geometry:GeometryDTO|null, backing?:object,
   *   layout?:'spread'|'single', rect:{x:number,y:number,width:number,height:number}, scale?:number}} request
   * @returns {Frame & {rect: object, scale: number}}
   */
  refineRegion({ filters, params, geometry, backing = {}, layout = this.detectedLayout, rect, scale = 2 }) {
    this.requireDocument();
    const [before, after] = this.splitAtBinarize(filters);
    if (!after.length) throw new Error('O refinamento vale só para o preto e branco');
    const key = refineKey({ filters, params, backing, layout });
    if (this.refineCache?.key !== key) {
      const resolved = filters.includes('verso') ? this.resolveBackings(backing, layout) : [];
      const needs = filters.includes('verso');
      const memo = this.memoFor('full', { backing: needs ? backing : null, layout: needs ? layout : '' });
      const pre = this.pipeline.run(this.source, before, params, { backings: resolved.map((r) => r.result), pageWidth: this.source.width }, memo).raster;
      this.refineCache = { key, pre: toGrayRaster(pre), warped: null };
    }
    const cache = this.refineCache;
    const geoKey = JSON.stringify(geometry);
    if (!cache.warped || cache.warped.key !== geoKey) {
      cache.warped = { key: geoKey, raster: geometry ? warpPerspective(cache.pre, toGeometry(geometry)) : cache.pre };
    }
    const page = cache.warped.raster;
    const area = clampRect(rect, page.width, page.height);
    const margin = REFINE_MARGIN;
    const padded = clampRect(
      { x: area.x - margin, y: area.y - margin, width: area.width + 2 * margin, height: area.height + 2 * margin },
      page.width,
      page.height,
    );
    const piece = cropRaster(page, padded);
    const inner = { x: area.x - padded.x, y: area.y - padded.y, width: area.width, height: area.height };
    cache.levels ??= pageLevels(cache.pre.gray);
    const raster = this.pipeline.run(piece, after, params, { backings: [], upscale: scale, levels: cache.levels, pageWidth: this.source.width }).raster;
    return { rect: area, scale: raster.width / piece.width, ...innerFrame(raster, piece, inner) };
  }

  /** Divide os filtros ligados em antes e a partir do preto e branco, na ordem de aplicação. */
  splitAtBinarize(filters) {
    const on = new Set(filters);
    if (!on.has('pb')) return [filters, []];
    const order = this.registry.all().map((f) => f.id);
    const at = order.indexOf('pb');
    return [order.slice(0, at).filter((id) => on.has(id)), order.slice(at).filter((id) => on.has(id))];
  }

  /** Foto principal recortada pela geometria; guarda o último resultado (o mosaico pede várias vezes). */
  warpedSource(geometry) {
    if (!geometry) return this.source;
    const key = JSON.stringify(geometry);
    if (this.warpCache?.key !== key) this.warpCache = { key, raster: warpPerspective(this.source, toGeometry(geometry)) };
    return this.warpCache.raster;
  }

  detectPages() {
    this.requireDocument();
    const { width, height } = this.source;
    return {
      pages: this.pageDetector.detectPages(this.gray, width, height).map((q) => q.toJSON()),
      spread: this.pageDetector.detectSpread(this.gray, width, height).toJSON(),
    };
  }

  /** @param {number[][]} corners */
  estimateDeskew(corners) {
    this.requireDocument();
    return { angle: this.deskewEstimator.estimate(this.gray, this.source.width, this.source.height, new Quad(corners)) };
  }

  requireDocument() {
    if (!this.source) throw new Error('Nenhuma imagem carregada');
  }
}

/** Margem de contexto do refinamento: cobre a janela do limiar e as manchas cortadas na borda. */
const REFINE_MARGIN = 72;

/** Recorta a área interna de um resultado que pode ter sido ampliado em relação ao pedaço. */
function innerFrame(raster, piece, inner) {
  const s = raster.width / piece.width;
  const rect = s === 1 ? inner : { x: inner.x * s, y: inner.y * s, width: inner.width * s, height: inner.height * s };
  return { width: rect.width, height: rect.height, rgba: rasterToRGBA(cropRaster(raster, rect)) };
}

/** O que define a imagem antes do preto e branco (e portanto o que invalida o que foi guardado). */
function refineKey({ filters, params, backing, layout }) {
  return JSON.stringify({ filters: [...filters].sort(), params, backing, layout });
}

/** Geometria (cantos do recorte) numa imagem reduzida ou ampliada. */
function scaleGeometry(dto, k) {
  return { ...dto, corners: dto.corners.map(([x, y]) => [x * k, y * k]) };
}

function toGeometry(dto) {
  return { quad: new Quad(dto.corners), angle: dto.angle || 0 };
}
