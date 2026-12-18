/** Configurações gerais do aplicativo. */
export const SETTINGS = Object.freeze({
  /** Lado maior da imagem de trabalho, por qualidade. */
  resolutions: Object.freeze([
    { value: 1400, label: 'Rápida' },
    { value: 2400, label: 'Normal' },
    { value: 3400, label: 'Alta' },
  ]),
  defaultResolution: 2400,
  /** Tempo de espera depois de mexer num controle antes de reprocessar. */
  processDebounceMs: 80,
  /** Prefixo das chaves gravadas no armazenamento local. */
  storagePrefix: 'revelador:',
  jpegQuality: 0.92,
  reading: Object.freeze({ rulerHeight: 2.2, rulerShade: 0.55, loupeZoom: 3, loupeSize: 190 }),
});
