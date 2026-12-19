import { Raster } from '../domain/imaging/Raster.js';
import { isEffectivelyGray, toGrayRaster } from '../domain/imaging/color.js';
import { rasterToRGBA } from '../domain/imaging/encode.js';
import { clampRect, cropRaster } from '../domain/imaging/crop.js';
import { Quad } from '../domain/geometry/Quad.js';
import { warpPerspective } from '../domain/geometry/PerspectiveWarp.js';
import { PageDetector } from '../domain/geometry/PageDetector.js';
import { DeskewEstimator } from '../domain/geometry/DeskewEstimator.js';
import { LineDetector } from '../domain/reading/LineDetector.js';
import { BackingPageAligner } from '../domain/alignment/BackingPageAligner.js';
import { FilterPipeline, createDefaultRegistry } from '../domain/filters/index.js';

/**
 * @typedef {{corners: number[][], angle?: number}} GeometryDTO
 * @typedef {{width:number,height:number,rgba:Uint8ClampedArray}} Frame
 * @typedef {'previous'|'next'} Side página anterior (atrás do lado esquerdo) ou seguinte (atrás do lado direito)
 */

export const SIDES = Object.freeze(['previous', 'next']);

/** Margem de contexto em volta da área do mosaico: os filtros olham a vizinhança de cada pixel. */
const REGION_MARGIN = 160;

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
    /** @type {Record<Side, BackingPageAligner|null>} */
    this.backings = { previous: null, next: null };
    /** Posição da dobra entre as duas páginas da foto principal. */
    this.split = 0;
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
    this.backings = { previous: null, next: null };
    this.split = this.findFold();
    this.warpCache = null;
    return { width, height, isColor: this.source.isColor, split: this.split };
  }

  /** Dobra do livro: entre as duas páginas detectadas, ou o meio da foto. */
  findFold() {
    const { width, height } = this.source;
    const pages = this.pageDetector.detectPages(this.gray, width, height);
    if (pages.length < 2) return Math.round(width / 2);
    const [left, right] = [pages[0].corners, pages[pages.length - 1].corners];
    const leftEdge = Math.max(left[1][0], left[2][0]);
    const rightEdge = Math.min(right[0][0], right[3][0]);
    return Math.round((leftEdge + rightEdge) / 2);
  }

  /**
   * @param {Side} side
   * @param {Float32Array} mirroredGray foto vizinha já espelhada, no mesmo tamanho
   */
  loadBacking(side, mirroredGray) {
    this.requireDocument();
    if (!SIDES.includes(side)) throw new RangeError(`Lado desconhecido: ${side}`);
    if (mirroredGray.length !== this.gray.length) throw new RangeError('Página vizinha com tamanho diferente');
    const { width, height } = this.source;
    const range = side === 'previous' ? { xFrom: 0, xTo: this.split } : { xFrom: this.split, xTo: width };
    this.backings[side] = new BackingPageAligner(this.gray, mirroredGray, width, height, range);
    return { side, split: this.split };
  }

  /** @param {Side} side */
  removeBacking(side) {
    this.backings[side] = null;
    return { side };
  }

  /**
   * @param {object} request
   * @param {string[]} request.filters
   * @param {Record<string, Record<string, number|string>>} request.params
   * @param {GeometryDTO|null} request.geometry
   * @param {Partial<Record<Side, object>>} [request.backing] ajuste de cada vizinha
   * @param {boolean} [request.ghost] devolver também a sombra das vizinhas
   * @returns {Frame & {lines:number[], diagnostics:Record<string,unknown>, ghost: Frame|null}}
   */
  process({ filters, params, geometry, backing = {}, ghost = false }) {
    this.requireDocument();
    const needsBackings = filters.includes('verso') || ghost;
    const resolved = needsBackings ? this.resolveBackings(backing) : [];
    const { raster, diagnostics } = this.pipeline.run(this.source, filters, params, { backings: resolved.map((r) => r.result) });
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
      ghost: ghost && resolved.length ? this.renderGhost(resolved, geo) : null,
    };
  }

  /** Alinha (ou reaproveita o alinhamento de) cada vizinha carregada. */
  resolveBackings(adjustments) {
    return SIDES.filter((side) => this.backings[side]).map((side) => ({
      side,
      result: this.backings[side].resolve(adjustments[side] || {}),
    }));
  }

  /** Sombra das vizinhas: branco onde não há tinta, vermelho (anterior) e azul (seguinte). */
  renderGhost(resolved, geometry) {
    const { width, height } = this.source;
    const channels = [0, 1, 2].map(() => new Float32Array(width * height).fill(255));
    for (const { side, result } of resolved) {
      const tint = GHOST_TINT[side];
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
  processRegion({ geometry, rect, params, variants }) {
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
    const frame = (raster) => ({ width: area.width, height: area.height, rgba: rasterToRGBA(cropRaster(raster, inner)) });
    return {
      rect: area,
      original: frame(piece),
      variants: variants.map(({ id, filters }) => {
        const usable = filters.filter((f) => f !== 'verso');
        return { id, ...frame(this.pipeline.run(piece, usable, params, { backings: [] }).raster) };
      }),
    };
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

function toGeometry(dto) {
  return { quad: new Quad(dto.corners), angle: dto.angle || 0 };
}
