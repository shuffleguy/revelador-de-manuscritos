/**
 * Variantes do mosaico: quatro tratamentos bem diferentes entre si, porque
 * uma letra apagada costuma reaparecer em só um deles.
 * `fallback` substitui a variante quando a imagem é cinza e ela depende de cor.
 * O filtro do verso fica de fora: ele precisa da página inteira alinhada.
 * @type {readonly {id:string,label:string,filters:string[],colorOnly?:boolean,fallback?:{id:string,label:string,filters:string[]}}[]}
 */
export const VARIANTS = Object.freeze([
  { id: 'contraste', label: 'Contraste', filters: ['fundo', 'clahe', 'niveis'] },
  {
    id: 'corfalsa',
    label: 'Cor falsa',
    filters: ['corfalsa'],
    colorOnly: true,
    fallback: { id: 'nitidez', label: 'Nitidez', filters: ['fundo', 'nitidez', 'niveis'] },
  },
  { id: 'pb', label: 'Preto e branco', filters: ['fundo', 'pb'] },
  { id: 'negativo', label: 'Negativo', filters: ['fundo', 'clahe', 'negativo'] },
]);

/** Variantes que valem para esta imagem (troca as de cor quando ela é cinza). */
export function variantsFor(isColor) {
  return VARIANTS.map((v) => (v.colorOnly && !isColor ? v.fallback : v)).map(({ id, label, filters }) => ({ id, label, filters }));
}

/**
 * Área do mosaico em volta do ponto tocado: uma faixa larga, do tamanho de
 * algumas palavras, proporcional à imagem.
 */
export function regionAround([x, y], imageWidth, imageHeight) {
  const width = Math.min(imageWidth, Math.max(240, Math.round(imageWidth * 0.28)));
  const height = Math.min(imageHeight, Math.max(90, Math.round(width * 0.38)));
  const left = Math.min(Math.max(0, Math.round(x - width / 2)), imageWidth - width);
  const top = Math.min(Math.max(0, Math.round(y - height / 2)), imageHeight - height);
  return { x: left, y: top, width, height };
}
