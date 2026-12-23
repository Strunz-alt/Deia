import type { Renderer } from '../render/renderer';
import { kcol } from '../render/palette';
import { TS } from '../render/terrain';

/** Mapa reducido: terreno, asentamientos y encuadre actual. */
export class Minimap {
  private cx: CanvasRenderingContext2D; private at = -1e9; private base = document.createElement('canvas');
  constructor(public canvas: HTMLCanvasElement) { this.cx = canvas.getContext('2d')!; }
  reset(): void { this.at = -1e9; }
  draw(r: Renderer, now: number): void {
    const { w, h } = r.sim.w, c = this.canvas; if (c.width !== w || c.height !== h) { c.width = this.base.width = w; c.height = this.base.height = h; this.at = -1e9; }
    if (now - this.at > 1500) { this.at = now; const b = this.base.getContext('2d')!; b.imageSmoothingEnabled = true; b.drawImage(r.terrain.canvas, 0, 0, w, h); b.drawImage(r.terrain.wood, 0, 0, w, h); }
    const { cx } = this; cx.drawImage(this.base, 0, 0);
    for (const s of r.sim.livingSetts()) { cx.fillStyle = '#1c1420'; cx.fillRect(s.x - 2, s.y - 2, 5, 5); cx.fillStyle = kcol(r.sim.king(s.kingdom)?.color ?? 7); cx.fillRect(s.x - 1, s.y - 1, 3, 3); }
    const k = r.cam, vw = k.vw / k.z / TS, vh = k.vh / k.z / TS; cx.strokeStyle = '#fff'; cx.lineWidth = 1; cx.strokeRect(Math.round(k.x / TS - vw / 2) + 0.5, Math.round(k.y / TS - vh / 2) + 0.5, Math.round(vw), Math.round(vh));
  }
}
