/**
 * Manchas de tinta pequenas e soltas (poeira, restos do verso): grupos de pixels de tinta
 * ligados entre si (vizinhança de 8) com área menor que `minArea`. As letras, maiores e
 * ligadas, ficam.
 * @param {Uint8Array} ink 1 onde há tinta
 * @returns {Uint8Array} 1 nos pixels que pertencem a uma mancha pequena
 */
export function smallSpecks(ink, width, height, minArea) {
  const removed = new Uint8Array(width * height);
  if (minArea <= 1) return removed;
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  const members = new Int32Array(minArea);
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start] || seen[start]) continue;
    let top = 0;
    let area = 0;
    stack[top++] = start;
    seen[start] = 1;
    while (top) {
      const i = stack[--top];
      if (area < minArea) members[area] = i;
      area++;
      const x = i % width;
      const y = (i - x) / width;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if ((dx || dy) && nx >= 0 && nx < width) {
            const j = ny * width + nx;
            if (ink[j] && !seen[j]) {
              seen[j] = 1;
              stack[top++] = j;
            }
          }
        }
      }
    }
    if (area < minArea) for (let m = 0; m < area; m++) removed[members[m]] = 1;
  }
  return removed;
}

/**
 * Histerese: dos pixels candidatos (`weak`), fica só o que está ligado (vizinhança de 8),
 * direta ou indiretamente, a algum pixel seguro (`strong`). A parte fraca de uma letra é
 * mantida porque está presa à parte forte; uma mancha fraca solta é descartada.
 * @param {Uint8Array} weak 1 nos candidatos (inclui os seguros)
 * @param {Uint8Array} strong 1 nos pixels seguros
 * @returns {Uint8Array} 1 nos candidatos aceitos
 */
export function connectedToStrong(weak, strong, width, height) {
  const accepted = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let top = 0;
  for (let i = 0; i < strong.length; i++) {
    if (strong[i] && weak[i]) {
      accepted[i] = 1;
      stack[top++] = i;
    }
  }
  while (top) {
    const i = stack[--top];
    const x = i % width;
    const y = (i - x) / width;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = y + dy;
      if (ny < 0 || ny >= height) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        if ((dx || dy) && nx >= 0 && nx < width) {
          const j = ny * width + nx;
          if (weak[j] && !accepted[j]) {
            accepted[j] = 1;
            stack[top++] = j;
          }
        }
      }
    }
  }
  return accepted;
}
