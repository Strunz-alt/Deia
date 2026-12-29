export type Img = ImageBitmap | HTMLCanvasElement;
const BMP = new WeakMap<HTMLCanvasElement, (Img | undefined)[]>(), OFF = typeof OffscreenCanvas !== 'undefined';
/** Figura lista para estampar miles de veces: imagen inmutable (más barata que un lienzo). kind: 0 tal cual, 1 con sombra en los pies, 2 destello de golpe. */
export function stamp(s: HTMLCanvasElement, face = 1, kind = 0): Img {
  let m = BMP.get(s); if (!m) BMP.set(s, (m = [])); const k = kind * 2 + (face < 0 ? 1 : 0); let r = m[k];
  if (!r) {
    const h = s.height + (kind === 1 ? 1 : 0), c = OFF ? new OffscreenCanvas(s.width, h) : Object.assign(document.createElement('canvas'), { width: s.width, height: h }), x = c.getContext('2d') as CanvasRenderingContext2D;
    if (kind === 1) { x.fillStyle = 'rgba(20,12,30,.3)'; x.fillRect(1, s.height - 1, s.width - 2, 2); }
    if (face < 0) { x.translate(s.width, 0); x.scale(-1, 1); } x.drawImage(s, 0, 0); if (kind === 2) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,90,70,.72)'; x.fillRect(0, 0, s.width, s.height); }
    r = m[k] = 'transferToImageBitmap' in c ? c.transferToImageBitmap() : c as HTMLCanvasElement;
  }
  return r;
}
/** Estampa `s` girada y espejada con el apoyo en (x, y). Deshace cada paso a mano: guardar y restaurar el lienzo miles de veces por cuadro cuesta más que dibujar. */
export function lay(cx: CanvasRenderingContext2D, s: HTMLCanvasElement, x: number, y: number, k: number, rot: number, dx: number, dy: number, w: number, h: number): void {
  if (!rot) { cx.drawImage(stamp(s, k), k > 0 ? x + dx : x - dx - w, y + dy, w, h); return; }
  const r = rot * (k > 0 ? 1 : -1); cx.translate(x, y); cx.rotate(r); cx.drawImage(stamp(s, k), k > 0 ? dx : -dx - w, dy, w, h); cx.rotate(-r); cx.translate(-x, -y);
}
