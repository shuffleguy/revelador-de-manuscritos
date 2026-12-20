/**
 * Fachada assíncrona do processamento (padrão Facade + Proxy).
 * Esconde se o trabalho roda num Web Worker ou na própria página.
 */
export class ProcessingClient {
  /** @param {(command:string, payload:object, transfer:Transferable[]) => Promise<any>} transport */
  constructor(transport) {
    this.transport = transport;
  }

  /**
   * Cria o cliente com Worker; se o ambiente não permitir (arquivo aberto direto do disco),
   * cai para processamento na própria página.
   */
  static async create() {
    try {
      const worker = new Worker(new URL('../workers/processing.worker.js', import.meta.url), { type: 'module' });
      const client = new ProcessingClient(workerTransport(worker));
      await client.ping();
      return client;
    } catch {
      const { ProcessingSession } = await import('./ProcessingSession.js');
      return new ProcessingClient(inlineTransport(new ProcessingSession()));
    }
  }

  /** Confirma que o transporte responde (o Worker carregou). */
  ping(timeoutMs = 4000) {
    const answer = this.transport('detectPages', {}, []).catch((e) => {
      if (!/Nenhuma imagem/.test(String(e.message))) throw e;
    });
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Sem resposta do processamento')), timeoutMs));
    return Promise.race([answer, timeout]);
  }

  loadDocument(width, height, rgba) {
    return this.transport('loadDocument', { width, height, rgba }, [rgba.buffer]);
  }

  /** @param {'previous'|'next'} side */
  loadBacking(side, gray) {
    return this.transport('loadBacking', { side, gray }, [gray.buffer]);
  }

  removeBacking(side) {
    return this.transport('removeBacking', { side }, []);
  }

  process(request) {
    return this.transport('process', request, []);
  }

  renderOriginal(geometry) {
    return this.transport('renderOriginal', { geometry }, []);
  }

  processRegion(request) {
    return this.transport('processRegion', request, []);
  }

  refineRegion(request) {
    return this.transport('refineRegion', request, []);
  }

  detectPages() {
    return this.transport('detectPages', {}, []);
  }

  estimateDeskew(corners) {
    return this.transport('estimateDeskew', { corners }, []);
  }
}

function workerTransport(worker) {
  let next = 0;
  const pending = new Map();
  worker.onmessage = ({ data }) => {
    const p = pending.get(data.id);
    if (!p) return;
    pending.delete(data.id);
    if (data.ok) p.resolve(data.result);
    else p.reject(new Error(data.error));
  };
  worker.onerror = (e) => {
    for (const p of pending.values()) p.reject(new Error(e.message || 'Falha no processamento'));
    pending.clear();
  };
  return (command, payload, transfer) =>
    new Promise((resolve, reject) => {
      const id = ++next;
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, command, payload }, transfer);
    });
}

function inlineTransport(session) {
  const call = {
    loadDocument: (p) => session.loadDocument(p.width, p.height, p.rgba),
    loadBacking: (p) => session.loadBacking(p.side, p.gray),
    removeBacking: (p) => session.removeBacking(p.side),
    process: (p) => session.process(p),
    renderOriginal: (p) => session.renderOriginal(p.geometry),
    processRegion: (p) => session.processRegion(p),
    refineRegion: (p) => session.refineRegion(p),
    detectPages: () => session.detectPages(),
    estimateDeskew: (p) => session.estimateDeskew(p.corners),
  };
  return async (command, payload) => {
    await new Promise((r) => setTimeout(r, 0));
    return call[command](payload);
  };
}
