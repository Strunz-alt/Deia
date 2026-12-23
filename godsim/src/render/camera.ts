import { TS } from './terrain';

/** Cámara en píxeles de mundo. `z` = píxeles de pantalla por píxel de mundo. */
export class Camera {
  x = 0; y = 0; z = 2; tz = 2; vw = 1; vh = 1; shake = 0; private ax = 0; private ay = 0;
  constructor(public ww: number, public wh: number) { this.x = ww / 2; this.y = wh / 2; }
  get minZ() { return Math.max(0.12, Math.min(this.vw / this.ww, this.vh / this.wh) * 0.92); }
  resize(w: number, h: number) { this.vw = w; this.vh = h; this.clamp(); }
  toWorld(sx: number, sy: number): [number, number] { return [(sx - this.vw / 2) / this.z + this.x, (sy - this.vh / 2) / this.z + this.y]; }
  toTile(sx: number, sy: number): [number, number] { const [a, b] = this.toWorld(sx, sy); return [Math.floor(a / TS), Math.floor(b / TS)]; }
  toScreen(wx: number, wy: number): [number, number] { return [(wx - this.x) * this.z + this.vw / 2, (wy - this.y) * this.z + this.vh / 2]; }
  /** Acerca o aleja manteniendo fijo el punto bajo el cursor. */
  zoomAt(f: number, sx = this.vw / 2, sy = this.vh / 2) { this.tz = Math.max(this.minZ, Math.min(9, this.tz * f)); this.ax = sx; this.ay = sy; }
  pan(dx: number, dy: number) { this.x -= dx / this.z; this.y -= dy / this.z; this.clamp(); }
  centerTile(tx: number, ty: number, z?: number) { this.x = (tx + 0.5) * TS; this.y = (ty + 0.5) * TS; if (z) { this.z = this.tz = z; } this.clamp(); }
  update(dt: number) {
    if (Math.abs(this.tz - this.z) > 0.001) { const [a, b] = this.toWorld(this.ax, this.ay); this.z += (this.tz - this.z) * Math.min(1, dt * 14); const [c, d] = this.toWorld(this.ax, this.ay); this.x += a - c; this.y += b - d; this.clamp(); }
    this.shake = Math.max(0, this.shake - dt * 9);
  }
  clamp() { const mx = Math.min(this.ww / 2, this.vw / this.z / 2 - 60 / this.z), my = Math.min(this.wh / 2, this.vh / this.z / 2 - 90 / this.z); this.x = Math.max(mx, Math.min(this.ww - mx, this.x)); this.y = Math.max(my, Math.min(this.wh - my, this.y)); }
}
