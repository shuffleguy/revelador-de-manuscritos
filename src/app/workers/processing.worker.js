import { ProcessingSession } from '../services/ProcessingSession.js';

/**
 * Web Worker: mantém o processamento pesado fora da linha da interface.
 * Recebe comandos {id, command, payload} e responde {id, ok, result | error} (padrão Command).
 */
const session = new ProcessingSession();

const handlers = {
  loadDocument: ({ width, height, rgba }) => session.loadDocument(width, height, rgba),
  loadBacking: ({ side, gray }) => session.loadBacking(side, gray),
  removeBacking: ({ side }) => session.removeBacking(side),
  process: (request) => session.process(request),
  renderOriginal: ({ geometry }) => session.renderOriginal(geometry),
  detectPages: () => session.detectPages(),
  estimateDeskew: ({ corners }) => session.estimateDeskew(corners),
};

self.onmessage = ({ data: { id, command, payload } }) => {
  try {
    const handler = handlers[command];
    if (!handler) throw new Error(`Comando desconhecido: ${command}`);
    const result = handler(payload);
    const transfer = [result?.rgba, result?.ghost?.rgba].filter(Boolean).map((a) => a.buffer);
    self.postMessage({ id, ok: true, result }, transfer);
  } catch (error) {
    self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
