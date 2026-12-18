import { byId } from '../dom.js';

/** Abertura de arquivos por botão ou arrastando para o visor. */
export class FileControls {
  constructor(controller) {
    const c = controller;
    const front = byId('open-front');
    const verso = byId('open-verso');
    front.addEventListener('change', () => {
      const f = front.files?.[0];
      front.value = '';
      if (f) c.run(() => c.openDocument(f));
    });
    verso.addEventListener('change', () => {
      const f = verso.files?.[0];
      verso.value = '';
      if (f) c.run(() => c.openVerso(f));
    });
    const zone = byId('stage');
    for (const t of ['dragenter', 'dragover']) zone.addEventListener(t, (e) => (e.preventDefault(), zone.classList.add('drop')));
    for (const t of ['dragleave', 'drop']) zone.addEventListener(t, (e) => (e.preventDefault(), zone.classList.remove('drop')));
    zone.addEventListener('drop', (e) => {
      const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'));
      if (f) c.run(() => c.openDocument(f));
    });
  }
}
