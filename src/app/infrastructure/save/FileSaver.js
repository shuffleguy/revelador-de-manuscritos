/**
 * Contrato para salvar arquivos gerados (padrão Strategy).
 * Cada ambiente — Claude, aplicativo de computador, navegador — tem a sua implementação.
 * @interface
 */
export class FileSaver {
  /** @returns {boolean} se este salvador funciona no ambiente atual */
  static isAvailable() {
    return false;
  }

  /**
   * @param {string} filename
   * @param {Blob} blob
   * @returns {Promise<boolean>} false se a pessoa cancelar
   */
  // eslint-disable-next-line no-unused-vars
  async save(filename, blob) {
    throw new Error('save não implementado');
  }
}
