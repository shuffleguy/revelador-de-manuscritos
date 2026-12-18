import { SETTINGS } from './config/settings.js';

/** Estado inicial da interface. */
export function createInitialState(defaultParams) {
  return {
    document: { name: '', width: 0, height: 0, isColor: false, loaded: false, isSample: false },
    hasVerso: false,
    resolution: SETTINGS.defaultResolution,
    filters: ['fundo', 'corfalsa'],
    params: defaultParams,
    mode: 'filtros',
    crop: { applied: null, draft: null, editing: false },
    view: { zoom: 1, split: 0 },
    output: { width: 0, height: 0, lines: [], url: '' },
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
