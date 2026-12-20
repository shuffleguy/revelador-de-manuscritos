import { FileSaver } from './FileSaver.js';

const TYPES = {
  jpg: { description: 'Imagem JPEG', mime: 'image/jpeg' },
  png: { description: 'Imagem PNG', mime: 'image/png' },
  pdf: { description: 'Documento PDF', mime: 'application/pdf' },
};

/** Edge e Chrome: janela "Salvar como" do sistema pela File System Access API. */
export class FileSystemAccessSaver extends FileSaver {
  static isAvailable() {
    try {
      return typeof globalThis.showSaveFilePicker === 'function' && globalThis.self === globalThis.top;
    } catch {
      return false;
    }
  }

  async save(filename, blob) {
    const ext = (filename.split('.').pop() || '').toLowerCase();
    const type = TYPES[ext];
    let handle;
    try {
      handle = await globalThis.showSaveFilePicker({
        suggestedName: filename,
        types: type ? [{ description: type.description, accept: { [type.mime]: [`.${ext}`] } }] : undefined,
      });
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      throw e;
    }
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return true;
  }
}
