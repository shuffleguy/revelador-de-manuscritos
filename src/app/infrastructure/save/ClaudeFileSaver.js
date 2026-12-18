import { FileSaver } from './FileSaver.js';

/** Página aberta dentro do Claude: usa o recurso de downloads da plataforma (Adapter). */
export class ClaudeFileSaver extends FileSaver {
  constructor(downloads) {
    super();
    this.downloads = downloads;
  }

  /** @returns {Promise<ClaudeFileSaver|null>} */
  static async create() {
    try {
      const downloads = await globalThis.claude?.use?.('downloads');
      return downloads ? new ClaudeFileSaver(downloads) : null;
    } catch {
      return null;
    }
  }

  async save(filename, blob) {
    await this.downloads.save({ filename, data: blob });
    return true;
  }
}
