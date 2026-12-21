/**
 * Receitas: combinações prontas de filtros.
 * `verso` só entra quando a página anterior foi aberta.
 * `params` muda só os ajustes citados; os demais ajustes dos filtros da receita voltam ao padrão.
 * @type {readonly {id:string,label:string,filters:string[],params?:Record<string,Record<string,number|string>>,colorOnly?:boolean}[]}
 */
export const PRESETS = Object.freeze([
  // Livro em microfilme (batismos): o método da 1.5. A escrita da frente fica intacta e o
  // vazamento das páginas vizinhas aparece em traço branco, que o olho ignora.
  { id: 'microfilme', label: 'Microfilme', filters: ['verso'], params: { verso: { mode: 'destacar' } } },
  // Carta ou folha solta fotografada dos dois lados: separa as faces e devolve o papel.
  { id: 'carta', label: 'Carta (frente e verso)', filters: ['verso', 'fundo', 'pb'], params: { verso: { mode: 'separar' } } },
  { id: 'borroes', label: 'Borrões', filters: ['borrao', 'niveis'] },
  { id: 'transcrever', label: 'Para transcrever', filters: ['fundo', 'borrao', 'pb'] },
  { id: 'desbotada', label: 'Tinta desbotada', filters: ['fundo', 'corfalsa'], colorOnly: true },
  { id: 'limpar', label: 'Limpar', filters: [] },
]);
