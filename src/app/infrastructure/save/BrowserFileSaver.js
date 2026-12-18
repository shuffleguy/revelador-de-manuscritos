import { FileSaver } from './FileSaver.js';

/** Navegador comum: baixa o arquivo para a pasta de downloads. */
export class BrowserFileSaver extends FileSaver {
  static isAvailable() {
    return typeof document !== 'undefined';
  }

  async save(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  }
}
