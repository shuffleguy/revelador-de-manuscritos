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
