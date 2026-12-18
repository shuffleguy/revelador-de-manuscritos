/**
 * Liga cada linha da transcrição a uma altura na imagem, para que a régua
 * volte ao lugar certo quando a pessoa toca numa linha já escrita.
 * Funções puras sobre listas imutáveis.
 */

/** Índice da linha (0…) em que está o cursor. */
export function lineIndexAt(text, caret) {
  let n = 0;
  for (let i = 0; i < caret && i < text.length; i++) if (text[i] === '\n') n++;
  return n;
}

export function lineCount(text) {
  return text.split('\n').length;
}

/**
 * Ajusta as âncoras depois de uma edição que mudou o número de linhas.
 * Linhas inseridas recebem âncora vazia; linhas apagadas perdem a sua.
 * @param {(number|null)[]} anchors
 * @param {number} previousCount
 * @param {number} currentCount
 * @param {number} caretLine linha do cursor depois da edição
 */
export function adjustAnchors(anchors, previousCount, currentCount, caretLine) {
  const delta = currentCount - previousCount;
  const next = anchors.slice();
  if (delta > 0) next.splice(Math.max(0, caretLine - delta + 1), 0, ...Array(delta).fill(null));
  else if (delta < 0) next.splice(caretLine + 1, -delta);
  return next;
}

export function setAnchor(anchors, line, y) {
  const next = anchors.slice();
  while (next.length <= line) next.push(null);
  next[line] = y;
  return next;
}
