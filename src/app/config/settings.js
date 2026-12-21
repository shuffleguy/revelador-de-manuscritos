/** Configurações gerais do aplicativo. */
export const SETTINGS = Object.freeze({
  /** Lado maior da imagem de trabalho, por qualidade. 0 = tamanho original da foto. */
  resolutions: Object.freeze([
    { value: 1400, label: 'Rápida' },
    { value: 2400, label: 'Normal' },
    { value: 3400, label: 'Alta' },
    { value: 0, label: 'Original (mais lenta)' },
  ]),
  defaultResolution: 2400,
  /** Tempo de espera depois de mexer num controle antes de reprocessar. */
  processDebounceMs: 40,
  /**
   * Prévia rápida enquanto se mexe nos controles: a mesma receita numa cópia reduzida da foto.
   * Só entra quando o tamanho cheio demorou mais que `slowerThanMs`; o tamanho cheio começa
   * depois de `settleMs` sem mexer.
   */
  preview: Object.freeze({ maxSide: 900, slowerThanMs: 250, settleMs: 350, jpegQuality: 0.85 }),
  /** Prefixo das chaves gravadas no armazenamento local. */
  storagePrefix: 'revelador:',
  jpegQuality: 0.92,
  /** Ampliação usada no preto e branco do mosaico e das áreas vistas com zoom. */
  refineScale: 2,
  /** Maior pedaço (em pixels da imagem de trabalho) refeito em alta definição de uma vez. */
  refineMaxPixels: 3_000_000,
  reading: Object.freeze({ rulerHeight: 2.2, rulerShade: 0.55, loupeZoom: 3, loupeSize: 190 }),
  /**
   * Apoio ao projeto ("Pague-me um café"). Sem chave Pix e sem link, o botão não aparece.
   * preview: true mostra uma faixa "em teste" na janela, para conferir antes de divulgar.
   */
  donation: Object.freeze({
    /** Chave aleatória: não expõe e-mail, telefone nem CPF. */
    pixKey: '6f4dc1bf-b344-4534-8d77-29891a5788d3',
    /** Nome no código Pix (até 25 letras); o banco de quem doa mostra o nome completo do cadastro. */
    receiverName: 'Lucas V de Oliveira',
    /** Nome completo do recebedor, citado no aviso de doação. */
    receiverLegalName: 'Lucas Vinicius de Oliveira',
    /** Onde pedir ajuda em caso de doação por engano. Vazio omite o link. */
    contactUrl: 'https://github.com/shuffleguy/revelador-de-manuscritos/issues',
    city: 'Florianopolis',
    /** Link opcional para quem está fora do Brasil (Ko-fi, Buy Me a Coffee). Vazio esconde o botão. */
    internationalUrl: '',
    preview: false,
  }),
});
