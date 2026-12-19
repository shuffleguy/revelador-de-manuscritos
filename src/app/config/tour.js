/**
 * Passos do tutorial. `target` é um seletor (ou lista de seletores, cujo destaque cobre todos);
 * Um campo de arquivo escondido dentro de um rótulo destaca o rótulo (o botão visível).
 * `mode` abre a aba do painel antes de mostrar o passo. Passos cujo alvo está escondido são pulados.
 * @type {readonly {target?: string|string[], mode?: string, title: string, text: string}[]}
 */
export const TOUR_STEPS = Object.freeze([
  {
    title: 'Bem-vindo ao Revelio',
    text: 'Em um minuto você conhece as ferramentas para ler assentos e microfilmes difíceis. Tudo funciona no seu aparelho: nenhuma imagem é enviada para a internet.',
  },
  {
    target: '#open-front',
    title: 'Abrir foto',
    text: 'Comece aqui: escolha a foto ou o microfilme da página que você quer ler.',
  },
  {
    target: ['#open-previous', '#open-next'],
    title: 'Páginas de trás',
    text: 'Num livro aberto, abra a página anterior e a seguinte. Numa página única, como uma carta, abra a foto da outra face da folha. O Revelio usa essas fotos para apagar a tinta que atravessou o papel.',
  },
  {
    target: '#presets',
    mode: 'filtros',
    title: 'Receitas',
    text: 'Um toque aplica uma combinação pronta de filtros, como “Microfilme” ou “Tinta desbotada”. É o jeito mais rápido de começar.',
  },
  {
    target: '#filter-list',
    mode: 'filtros',
    title: 'Filtros',
    text: 'Ligue e desligue cada técnica e ajuste a intensidade. Eles são aplicados de cima para baixo.',
  },
  {
    target: '#split',
    title: 'Antes e depois',
    text: 'Arraste para comparar a imagem tratada com a foto original, lado a lado.',
  },
  {
    target: '[data-panel="verso"]',
    mode: 'verso',
    title: 'Tirar a tinta do verso',
    text: 'O Revelio reconhece se a foto é um livro aberto ou uma página única (você pode trocar em “Tipo de foto”), alinha as fotos de trás sozinho e apaga a escrita que vazou. Se precisar, ajuste a posição à mão.',
  },
  {
    target: '[data-panel="recorte"]',
    mode: 'recorte',
    title: 'Recorte',
    text: 'Detecte a página, separe a esquerda da direita, endireite as linhas e corrija a perspectiva da foto.',
  },
  {
    target: '#toggle-loupe',
    title: 'Lupa',
    text: 'Passe o mouse ou o dedo sobre a imagem para ampliar a letra.',
  },
  {
    target: ['#toggle-ruler', '[data-panel="leitura"]'],
    mode: 'leitura',
    title: 'Régua de leitura',
    text: 'Destaca uma linha por vez e escurece o resto. Use as setas para descer linha a linha sem se perder.',
  },
  {
    target: '#toggle-brush',
    title: 'Pincel de realce',
    text: 'Pinte só a palavra borrada: o tratamento aparece ali e o resto da página fica como na foto.',
  },
  {
    target: '#toggle-variants',
    title: 'Variantes',
    text: 'Arraste sobre o trecho difícil para selecioná-lo, ou só toque numa palavra. A seleção aparece em quatro tratamentos ao mesmo tempo; segure uma das imagens para comparar com o original.',
  },
  {
    target: '[data-panel="transcricao"]',
    mode: 'transcricao',
    title: 'Transcrição',
    text: 'Digite o texto linha por linha enquanto a régua acompanha a imagem. Depois, exporte tudo num PDF com a fonte citada.',
  },
  {
    target: '#save-image',
    title: 'Salvar imagem',
    text: 'Guarda a imagem tratada (ou com o realce do pincel) no seu aparelho.',
  },
  {
    target: '#donate',
    title: 'Pague-me um café',
    text: 'O Revelio é gratuito. Se ele ajudar na sua pesquisa, você pode apoiar o projeto com uma doação espontânea.',
  },
  {
    target: '#open-tour',
    title: 'Pronto!',
    text: 'Para rever este tutorial quando quiser, toque aqui.',
  },
]);
