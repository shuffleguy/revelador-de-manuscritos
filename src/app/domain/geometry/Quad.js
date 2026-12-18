/**
 * Quadrilátero de recorte: quatro cantos [x, y] na ordem
 * superior-esquerdo, superior-direito, inferior-direito, inferior-esquerdo.
 * Objeto de valor imutável.
 */
export class Quad {
  /** @param {[number,number][]} corners */
  constructor(corners) {
    if (corners.length !== 4) throw new RangeError('Um recorte precisa de quatro cantos');
    this.corners = Object.freeze(corners.map(([x, y]) => Object.freeze([x, y])));
    Object.freeze(this);
  }

  static fullImage(width, height) {
    return new Quad([
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ]);
  }

  /** Tamanho do retângulo de saída: média dos lados opostos. */
  get outputSize() {
    const [tl, tr, br, bl] = this.corners;
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    return {
      width: Math.max(8, Math.round((d(tl, tr) + d(bl, br)) / 2)),
      height: Math.max(8, Math.round((d(tl, bl) + d(tr, br)) / 2)),
    };
  }

  withCorner(index, point) {
    const c = this.corners.map((p) => p.slice());
    c[index] = point;
    return new Quad(c);
  }

  /** Gira a saída em 90° trocando a ordem dos cantos. */
  rotated() {
    const [tl, tr, br, bl] = this.corners;
    return new Quad([bl, tl, tr, br]);
  }

  scaled(factor) {
    return new Quad(this.corners.map(([x, y]) => [x * factor, y * factor]));
  }

  /** Metade esquerda (0) ou direita (1), cortando no meio das bordas de cima e de baixo. */
  half(side) {
    const [tl, tr, br, bl] = this.corners;
    const mt = [(tl[0] + tr[0]) / 2, (tl[1] + tr[1]) / 2];
    const mb = [(bl[0] + br[0]) / 2, (bl[1] + br[1]) / 2];
    return side === 0 ? new Quad([tl, mt, mb, bl]) : new Quad([mt, tr, br, mb]);
  }

  toJSON() {
    return this.corners.map((p) => [p[0], p[1]]);
  }
}
