import { solveLinear } from '../imaging/linalg.js';

/**
 * Homografia que leva o retângulo [0,w]×[0,h] aos quatro cantos dados.
 * @param {readonly (readonly number[])[]} corners
 * @returns {number[]} coeficientes [a,b,c,d,e,f,g,h] de X=(ax+by+c)/(gx+hy+1), Y=(dx+ey+f)/(gx+hy+1)
 */
export function rectToQuadHomography(corners, width, height) {
  const src = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [X, Y] = corners[i];
    A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]);
    b.push(X);
    A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]);
    b.push(Y);
  }
  return solveLinear(A, b);
}

/** Aplica a homografia a um ponto. */
export function applyHomography(H, x, y) {
  const z = H[6] * x + H[7] * y + 1;
  return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z];
}
