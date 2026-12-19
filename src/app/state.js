import { SETTINGS } from './config/settings.js';

/** Estado inicial da interface. */
export function createInitialState(defaultParams) {
  return {
    document: { name: '', width: 0, height: 0, isColor: false, loaded: false, isSample: false },
    backing: {
      previous: createBackingState(),
      next: createBackingState(),
      ghost: false,
    },
    resolution: SETTINGS.defaultResolution,
    filters: ['fundo', 'corfalsa'],
    params: defaultParams,
    mode: 'filtros',
    crop: { applied: null, draft: null, editing: false },
    /** tool: '' (nenhuma), 'brush' (pincel de realce) ou 'variants' (mosaico). */
    view: { zoom: 1, split: 0, ghostOpacity: 0.6, tool: '' },
    brush: { size: 36, erase: false, painted: false },
    inspect: { open: false, busy: false, rect: null, originalUrl: '', tiles: [] },
    output: { width: 0, height: 0, lines: [], url: '', ghostUrl: '' },
    original: { url: '' },
    reading: {
      rulerOn: false,
      rulerY: 0,
      rulerHeight: SETTINGS.reading.rulerHeight,
      shade: SETTINGS.reading.rulerShade,
      loupeOn: false,
      loupeZoom: SETTINGS.reading.loupeZoom,
    },
    diagnostics: {},
    status: { busy: false, message: '', tip: '' },
  };
}

/** Estado de uma página vizinha (anterior ou seguinte) e do seu ajuste. */
export function createBackingState() {
  return { loaded: false, name: '', mode: 'auto', dx: 0, dy: 0, scale: 1, angle: 0 };
}

/** Há pelo menos uma página vizinha aberta? */
export const hasBacking = (state) => state.backing.previous.loaded || state.backing.next.loaded;
