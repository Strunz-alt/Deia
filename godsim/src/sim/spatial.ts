/** Partición espacial en celdas de 8x8 tiles: consultas de vecindad en O(vecinos). */
export const CELL = 8;
export class Grid<T extends { x: number; y: number }> {
  cw: number; ch: number; cells: T[][];
  constructor(w: number, h: number) {
    this.cw = Math.ceil(w / CELL); this.ch = Math.ceil(h / CELL);
    this.cells = Array.from({ length: this.cw * this.ch }, () => []);
  }
  rebuild(items: readonly T[]): void {
    for (const c of this.cells) c.length = 0;
    for (const it of items) this.cells[((it.y / CELL) | 0) * this.cw + ((it.x / CELL) | 0)].push(it);
  }
  /** Recorre lo que está a distancia de Chebyshev <= r. `fn` devuelve true para cortar. */
  near(x: number, y: number, r: number, fn: (it: T, d: number) => boolean | void): void {
    const x0 = Math.max(0, ((x - r) / CELL) | 0), x1 = Math.min(this.cw - 1, ((x + r) / CELL) | 0);
    const y0 = Math.max(0, ((y - r) / CELL) | 0), y1 = Math.min(this.ch - 1, ((y + r) / CELL) | 0);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = this.cells[cy * this.cw + cx];
      for (let k = 0; k < c.length; k++) {
        const it = c[k], d = Math.max(Math.abs(it.x - x), Math.abs(it.y - y));
        if (d <= r && fn(it, d)) return;
      }
    }
  }
}
