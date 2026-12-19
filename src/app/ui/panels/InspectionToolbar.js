import { byId } from '../dom.js';

/** Botões "Pincel" e "Variantes" da barra do visor, e os controles do pincel. */
export class InspectionToolbar {
  /** @param {import('../components/BrushLayer.js').BrushLayer} brushLayer */
  constructor(store, controller, brushLayer) {
    const brush = byId('toggle-brush');
    const variants = byId('toggle-variants');
    const bar = byId('brush-bar');
    const size = /** @type {HTMLInputElement} */ (byId('brush-size'));
    const erase = byId('brush-erase');
    brush.addEventListener('click', () => controller.setTool('brush'));
    variants.addEventListener('click', () => controller.setTool('variants'));
    size.value = String(store.getState().brush.size);
    size.addEventListener('input', () => controller.setBrush({ size: Number(size.value) }));
    erase.addEventListener('click', () => controller.setBrush({ erase: !store.getState().brush.erase }));
    byId('brush-clear').addEventListener('click', () => brushLayer.clear());

    store.select((s) => s.view.tool, (tool) => {
      brush.setAttribute('aria-pressed', String(tool === 'brush'));
      variants.setAttribute('aria-pressed', String(tool === 'variants'));
      bar.hidden = tool !== 'brush';
    });
    store.select((s) => s.brush.erase, (on) => erase.setAttribute('aria-pressed', String(on)));
  }
}
