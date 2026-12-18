import { byId, rangeField } from '../dom.js';

/** Botões e ajuste de inclinação do recorte. */
export class CropPanel {
  constructor(store, controller) {
    const c = controller;
    const on = (id, fn) => byId(id).addEventListener('click', () => c.run(fn));
    on('crop-detect', () => c.detectPage());
    on('crop-left', () => c.selectHalf(0));
    on('crop-right', () => c.selectHalf(1));
    on('crop-rotate', () => c.rotateCrop());
    on('crop-deskew', () => c.autoDeskew());
    on('crop-apply', () => c.applyCrop());
    on('crop-edit', () => c.editCrop());
    on('crop-reset', () => c.resetCrop());
    const angle = rangeField({ id: 'crop-angle', label: 'Inclinação das linhas', min: -8, max: 8, step: 0.1, value: 0, wide: true, onInput: (v) => c.setAngle(v) });
    byId('crop-angle-box').append(angle.field);
    store.select(
      (s) => ({ editing: s.crop.editing, applied: s.crop.applied, draft: s.crop.draft }),
      ({ editing, applied, draft }) => {
        byId('crop-apply').hidden = !editing;
        byId('crop-edit').hidden = editing || !applied;
        const g = editing ? draft : applied;
        const value = String(g?.angle ?? 0);
        if (angle.input.value !== value) angle.input.value = value;
        angle.output.textContent = value;
      },
    );
  }
}
