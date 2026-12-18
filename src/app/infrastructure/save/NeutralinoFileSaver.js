import { FileSaver } from './FileSaver.js';

/** Aplicativo de computador (Neutralino): abre a janela "Salvar como" do sistema. */
export class NeutralinoFileSaver extends FileSaver {
  static isAvailable() {
    return Boolean(globalThis.Neutralino && globalThis.NL_PORT);
  }

  async save(filename, blob) {
    const ext = filename.split('.').pop() || '';
    const path = await globalThis.Neutralino.os.showSaveDialog('Salvar arquivo', {
      defaultPath: filename,
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
    });
    if (!path) return false;
    await globalThis.Neutralino.filesystem.writeBinaryFile(path, await blob.arrayBuffer());
    return true;
  }
}
