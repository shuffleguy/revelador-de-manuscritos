import { Raster } from '../domain/imaging/Raster.js';
import { isEffectivelyGray, toGrayRaster } from '../domain/imaging/color.js';
import { rasterToRGBA } from '../domain/imaging/encode.js';
import { Quad } from '../domain/geometry/Quad.js';
import { warpPerspective } from '../domain/geometry/PerspectiveWarp.js';
import { PageDetector } from '../domain/geometry/PageDetector.js';
import { DeskewEstimator } from '../domain/geometry/DeskewEstimator.js';
import { LineDetector } from '../domain/reading/LineDetector.js';
import { VersoAligner } from '../domain/alignment/VersoAligner.js';
import { FilterPipeline, createDefaultRegistry } from '../domain/filters/index.js';

/**
 * @typedef {{corners: number[][], angle?: number}} GeometryDTO
 * @typedef {{width:number,height:number,rgba:Uint8ClampedArray}} Frame
 */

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
    /** @type {VersoAligner|null} */
    this.verso = null;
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
    this.verso = null;
    return { width, height, isColor: this.source.isColor };
  }

  /** @param {Float32Array} mirroredGray página anterior já espelhada, no mesmo tamanho */
  loadVerso(mirroredGray) {
    this.requireDocument();
    if (mirroredGray.length !== this.gray.length) throw new RangeError('Página anterior com tamanho diferente');
    this.verso = new VersoAligner(this.gray, mirroredGray, this.source.width, this.source.height);
    return { hasVerso: true };
  }

  /**
   * @param {{filters: string[], params: Record<string, Record<string, number|string>>, geometry: GeometryDTO|null}} request
   * @returns {Frame & {lines:number[], diagnostics:Record<string,unknown>}}
   */
  process({ filters, params, geometry }) {
    this.requireDocument();
    const { raster, diagnostics } = this.pipeline.run(this.source, filters, params, { verso: this.verso });
    const output = geometry ? warpPerspective(raster, toGeometry(geometry)) : raster;
    const lines = this.lineDetector.detect(toGrayRaster(output).gray, output.width, output.height, {
      inverted: filters.includes('negativo'),
    });
    return { width: output.width, height: output.height, rgba: rasterToRGBA(output), lines, diagnostics };
  }

  /** @param {GeometryDTO|null} geometry */
  renderOriginal(geometry) {
    this.requireDocument();
    const out = geometry ? warpPerspective(this.source, toGeometry(geometry)) : this.source;
    return { width: out.width, height: out.height, rgba: rasterToRGBA(out) };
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
