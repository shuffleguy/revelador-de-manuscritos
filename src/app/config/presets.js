/**
 * Receitas: combinações prontas de filtros.
 * `verso` só entra quando a página anterior foi aberta.
 * @type {readonly {id:string,label:string,filters:string[],colorOnly?:boolean}[]}
 */
export const PRESETS = Object.freeze([
  { id: 'microfilme', label: 'Microfilme', filters: ['verso', 'borrao', 'niveis'] },
  { id: 'borroes', label: 'Borrões', filters: ['borrao', 'niveis'] },
  { id: 'transcrever', label: 'Para transcrever', filters: ['fundo', 'borrao', 'pb'] },
  { id: 'desbotada', label: 'Tinta desbotada', filters: ['fundo', 'corfalsa'], colorOnly: true },
  { id: 'limpar', label: 'Limpar', filters: [] },
]);
