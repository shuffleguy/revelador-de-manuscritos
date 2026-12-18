/**
 * @typedef {{source: string, text: string, lineAnchors: (number|null)[]}} Transcription
 */

const EMPTY = Object.freeze({ source: '', text: '', lineAnchors: [] });

/**
 * Guarda transcrições por nome de arquivo (padrão Repository).
 * O armazenamento é injetado: localStorage no app, um Map nos testes.
 */
export class TranscriptionRepository {
  /**
   * @param {{getItem(k:string):string|null, setItem(k:string,v:string):void}|null} storage
   * @param {string} prefix
   */
  constructor(storage, prefix = 'revelador:') {
    this.storage = storage;
    this.prefix = prefix;
  }

  static fromBrowser(prefix) {
    try {
      const s = globalThis.localStorage;
      s.getItem('__teste__');
      return new TranscriptionRepository(s, prefix);
    } catch {
      return new TranscriptionRepository(null, prefix);
    }
  }

  /** @returns {Transcription} */
  load(documentName) {
    if (!this.storage) return { ...EMPTY, lineAnchors: [] };
    try {
      const raw = JSON.parse(this.storage.getItem(this.prefix + documentName) || 'null');
      if (!raw) return { ...EMPTY, lineAnchors: [] };
      return {
        source: String(raw.source ?? raw.f ?? ''),
        text: String(raw.text ?? raw.t ?? ''),
        lineAnchors: Array.isArray(raw.lineAnchors ?? raw.ly) ? (raw.lineAnchors ?? raw.ly) : [],
      };
    } catch {
      return { ...EMPTY, lineAnchors: [] };
    }
  }

  /** @param {Transcription} transcription */
  save(documentName, transcription) {
    if (!this.storage) return false;
    try {
      this.storage.setItem(this.prefix + documentName, JSON.stringify(transcription));
      return true;
    } catch {
      return false;
    }
  }
}
