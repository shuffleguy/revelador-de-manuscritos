import { SETTINGS } from './config/settings.js';

/** Estado inicial da interface. */
export function createInitialState(defaultParams) {
  return {
    /** id muda a cada foto aberta, para quem precisa saber que o documento é outro (mesmo com o mesmo nome). */
    document: { id: 0, name: '', width: 0, height: 0, isColor: false, loaded: false, isSample: false },
    backing: {
      previous: createBackingState(),
      next: createBackingState(),
      ghost: false,
    },
    /**
     * Tipo de foto. mode: 'auto' segue o detectado; 'spread' (livro aberto, duas páginas) ou
     * 'single' (página única, a outra face age na página inteira) forçam a escolha.
     */
    layout: { mode: 'auto', detected: 'spread' },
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
    /** Área à vista refeita em alta definição (preto e branco com zoom), posta sobre a imagem. */
    refine: { url: '', rect: null },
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

/** Tipo de foto em uso: o escolhido ou, no automático, o detectado. @returns {'spread'|'single'} */
export const effectiveLayout = (state) => {
  if (state.layout.mode !== 'auto') return state.layout.mode;
  // Quem abre a anterior e a seguinte está lendo um livro aberto.
  if (state.backing.previous.loaded && state.backing.next.loaded) return 'spread';
  return state.layout.detected;
};

/** Na página única, o lado que guarda a outra face: o já aberto, senão o da anterior. */
export const singleSide = (state) => (!state.backing.previous.loaded && state.backing.next.loaded ? 'next' : 'previous');

/** Há pelo menos uma página vizinha aberta? */
export const hasBacking = (state) => state.backing.previous.loaded || state.backing.next.loaded;
