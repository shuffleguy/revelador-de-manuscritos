/** Pequenos utilitários de DOM. Textos sempre entram como texto, nunca como HTML. */

/**
 * Cria um elemento.
 * @param {string} tag
 * @param {Record<string, any>} [attrs] atributos; on* vira ouvinte de evento; dataset aceito como objeto
 * @param {...(Node|string|null|false)} children
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'className') el.className = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

/** @returns {HTMLElement} */
export function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento não encontrado: #${id}`);
  return el;
}

/** Converte a posição do ponteiro em coordenadas da imagem exibida. */
export function pointerToImage(event, element, width, height) {
  const r = element.getBoundingClientRect();
  return [((event.clientX - r.left) / r.width) * width, ((event.clientY - r.top) / r.height) * height];
}

/** Arrastar com captura de ponteiro. */
export function draggable(element, { onStart, onMove, onEnd }) {
  element.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    element.setPointerCapture(e.pointerId);
    onStart?.(e);
  });
  element.addEventListener('pointermove', (e) => {
    if (element.hasPointerCapture(e.pointerId)) onMove?.(e);
  });
  element.addEventListener('pointerup', (e) => onEnd?.(e));
}

/** Controle deslizante com rótulo e valor. */
export function rangeField({ id, label, min, max, step, value, wide = false, onInput }) {
  const out = h('span', {}, String(value));
  const input = h('input', { id, type: 'range', min, max, step, value, 'aria-label': label });
  input.addEventListener('input', () => {
    out.textContent = input.value;
    onInput(Number(input.value));
  });
  const field = h('div', { className: wide ? 'field wide' : 'field' }, h('label', { for: id }, label, out), input);
  return { field, input, output: out };
}
