/**
 * Gera o PDF da transcrição com o jsPDF (Adapter sobre a biblioteca).
 * A biblioteca é carregada sob demanda, do próprio aplicativo (funciona offline).
 */
export class PdfExporter {
  /** @param {string} libraryUrl */
  constructor(libraryUrl) {
    this.libraryUrl = libraryUrl;
  }

  async loadLibrary() {
    if (globalThis.jspdf) return globalThis.jspdf;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = this.libraryUrl;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Biblioteca de PDF não carregou'));
      document.head.appendChild(s);
    });
    return globalThis.jspdf;
  }

  /**
   * @param {{image: Blob, imageWidth: number, imageHeight: number, source: string, text: string, documentName: string, date: Date}} input
   * @returns {Promise<Blob>}
   */
  async export({ image, imageWidth, imageHeight, source, text, documentName, date }) {
    const { jsPDF } = await this.loadLibrary();
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const M = 15;
    const pageW = 210;
    const pageH = 297;
    const contentW = pageW - 2 * M;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Transcrição', M, M + 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const sourceLines = doc.splitTextToSize(`Fonte: ${source || '(não informada)'}`, contentW);
    doc.text(sourceLines, M, M + 11);
    let y = M + 11 + sourceLines.length * 5;
    doc.text(`Arquivo: ${documentName} · ${date.toLocaleDateString('pt-BR')}`, M, y);
    y += 6;
    const h = Math.min(pageH - M - y, (contentW * imageHeight) / imageWidth);
    const w = (h * imageWidth) / imageHeight;
    doc.addImage(await blobToDataURL(image), image.type === 'image/png' ? 'PNG' : 'JPEG', M + (contentW - w) / 2, y, w, h);
    doc.addPage();
    doc.setFontSize(11);
    y = M + 4;
    for (const line of doc.splitTextToSize(text || '(sem transcrição)', contentW)) {
      if (y > pageH - M) {
        doc.addPage();
        y = M + 4;
      }
      doc.text(line, M, y);
      y += 5.5;
    }
    return doc.output('blob');
  }
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
