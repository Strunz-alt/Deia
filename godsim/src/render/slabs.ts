const SIDE = 512;
type Cx = CanvasRenderingContext2D;
/**
 * Un lienzo grande partido en losas. Cada vez que se toca un lienzo que ya se dibujó, el navegador lo copia entero:
 * con el mapa en una sola pieza, un árbol talado costaba copiar millones de píxeles. Así se copia sólo la losa tocada.
 */
export class Slabs {
  private list: { c: HTMLCanvasElement; x: Cx; ox: number; oy: number }[] = [];
  constructor(readonly width: number, readonly height: number) {
    for (let oy = 0; oy < height; oy += SIDE) for (let ox = 0; ox < width; ox += SIDE) { const c = document.createElement('canvas'); c.width = Math.min(SIDE, width - ox); c.height = Math.min(SIDE, height - oy); this.list.push({ c, x: c.getContext('2d')!, ox, oy }); }
  }
  /** Corre `f` en cada losa que toca el rectángulo, con las coordenadas del mapa. */
  on(x: number, y: number, w: number, h: number, f: (cx: Cx) => void): void {
    for (const s of this.list) if (x < s.ox + SIDE && x + w > s.ox && y < s.oy + SIDE && y + h > s.oy) { s.x.setTransform(1, 0, 0, 1, -s.ox, -s.oy); f(s.x); }
  }
  /** Copia un rectángulo de una imagen del tamaño del mapa. */
  put(im: ImageData, x: number, y: number, w: number, h: number): void { for (const s of this.list) if (x < s.ox + SIDE && x + w > s.ox && y < s.oy + SIDE && y + h > s.oy) s.x.putImageData(im, -s.ox, -s.oy, x, y, w, h); }
  /** Dibuja lo visible: `k` es la escala y (tx, ty) dónde cae la esquina, en píxeles de pantalla. Las losas se apoyan en píxeles enteros para que no se vean las juntas. */
  draw(cx: Cx, k: number, tx: number, ty: number): void {
    const m = cx.getTransform(), W = cx.canvas.width, H = cx.canvas.height; cx.setTransform(1, 0, 0, 1, 0, 0);
    for (const s of this.list) { const a = Math.round(tx + s.ox * k), b = Math.round(ty + s.oy * k), c = Math.round(tx + (s.ox + s.c.width) * k), d = Math.round(ty + (s.oy + s.c.height) * k); if (c > 0 && d > 0 && a < W && b < H) cx.drawImage(s.c, a, b, c - a, d - b); }
    cx.setTransform(m);
  }
}
