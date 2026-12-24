import type { Sim } from '../sim/sim';
import { isDeepWater } from '../world/biomes';
import { kcol } from './palette';

interface Land { path: Path2D; x0: number; y0: number; x1: number; y1: number }
/**
 * Fronteras como trazos, no como casilleros: cada territorio se recorre por su contorno y las esquinas se redondean.
 * Dos reinos vecinos comparten exactamente la misma curva. Se rehacen sólo cuando cambia de manos algún tile.
 */
export class Borders {
  private lands = new Map<number, Land>(); private towns: { king: number; path: Path2D; set: number }[] = []; private sig = -1; private at = -1e9;
  constructor(private sim: Sim, private TS: number) {}

  private refresh(now: number): void {
    if (now - this.at < 500) return; this.at = now; const { sim } = this, w = sim.w, n = w.w * w.h, own = w.owner, king = new Map<number, number>(); for (const s of sim.st.settlements) if (!s.dead) king.set(s.id, s.kingdom);
    let h = 7; for (let i = 0; i < n; i++) if (own[i]) h = (Math.imul(h ^ (own[i] * 31 + (king.get(own[i]) ?? 0)), 16777619) + i) | 0; if (h === this.sig) return; this.sig = h;
    const K = new Int32Array(n), T = new Int32Array(n); for (let i = 0; i < n; i++) { const o = own[i], k = o ? king.get(o) ?? 0 : 0; if (k && !isDeepWater(w.biome[i])) { K[i] = k; T[i] = o; } }
    this.lands = this.trace(K); this.towns = [...this.trace(T)].map(([set, l]) => ({ set, king: king.get(set)!, path: l.path }));
  }
  /** Contorno de cada zona de igual número, con la zona a la derecha del trazo. */
  private trace(id: Int32Array): Map<number, Land> {
    const { w: W, h: H } = this.sim.w, V = W + 1, { TS } = this, next = new Map<number, Map<number, number[]>>(), box = new Map<number, [number, number, number, number]>(), out = new Map<number, Land>();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = id[y * W + x]; if (!k) continue; const a = y * V + x, b = a + 1, c = b + V, d = a + V, add = (p: number, q: number) => { let m = next.get(k); if (!m) next.set(k, (m = new Map())); const l = m.get(p); if (l) l.push(q); else m.set(p, [q]); };
      let e = false; if (!y || id[(y - 1) * W + x] !== k) { add(a, b); e = true; } if (x === W - 1 || id[y * W + x + 1] !== k) { add(b, c); e = true; } if (y === H - 1 || id[(y + 1) * W + x] !== k) { add(c, d); e = true; } if (!x || id[y * W + x - 1] !== k) { add(d, a); e = true; }
      if (e) { const q = box.get(k); if (!q) box.set(k, [x, y, x + 1, y + 1]); else { q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); q[2] = Math.max(q[2], x + 1); q[3] = Math.max(q[3], y + 1); } }
    }
    for (const [k, m] of next) {
      const path = new Path2D(), px = (v: number) => (v % V) * TS, py = (v: number) => ((v / V) | 0) * TS;
      for (const [start, l0] of m) while (l0.length) {
        const loop = [start]; let prev = start, cur = l0.pop()!; while (cur !== start) { loop.push(cur); const l = m.get(cur)!; let j = 0; if (l.length > 1) { const dx = px(cur) - px(prev), dy = py(cur) - py(prev); j = l.findIndex((q) => dx * (py(q) - py(cur)) - dy * (px(q) - px(cur)) > 0); if (j < 0) j = 0; } prev = cur; cur = l.splice(j, 1)[0]; }
        // De punto medio a punto medio, con la esquina como imán: una escalera de casilleros se vuelve una diagonal limpia.
        const L = loop.length; let X = loop.map(px), Y = loop.map(py); const soft = (A: number[]) => A.map((v, i) => (A[(i + L - 1) % L] + v * 2 + A[(i + 1) % L]) / 4); for (let n = 0; n < 3; n++) { X = soft(X); Y = soft(Y); }
        const mx = (i: number) => (X[i % L] + X[(i + 1) % L]) / 2, my = (i: number) => (Y[i % L] + Y[(i + 1) % L]) / 2; path.moveTo(mx(L - 1), my(L - 1)); for (let i = 0; i < L; i++) path.quadraticCurveTo(X[i], Y[i], mx(i), my(i)); path.closePath();
      }
      const b = box.get(k)!; out.set(k, { path, x0: b[0], y0: b[1], x1: b[2], y1: b[3] });
    }
    return out;
  }

  /** `fill`: pinta también el territorio. `focus`: reino bajo el puntero; sus enemigos se ponen en rojo. */
  draw(cx: CanvasRenderingContext2D, z: number, now: number, calm: boolean, fill: boolean, view: [number, number, number, number], focus = 0): void {
    this.refresh(now); const { sim } = this, foes = focus ? new Set(enemies(sim, focus)) : new Set<number>(), beat = calm ? 0.5 : 0.5 + Math.sin(now / 260) * 0.5, wide = Math.max(2.4, 2.6 / z); cx.lineJoin = cx.lineCap = 'round';
    const seen: [number, Land, string][] = []; for (const [id, l] of this.lands) if (l.x0 <= view[2] && l.x1 >= view[0] && l.y0 <= view[3] && l.y1 >= view[1]) seen.push([id, l, kcol(sim.king(id)?.color ?? 7)]);
    if (fill) for (const [, l, col] of seen) { cx.globalAlpha = 0.34; cx.fillStyle = col; cx.fill(l.path, 'evenodd'); }
    for (const [id, l] of seen) if (foes.has(id)) { cx.globalAlpha = 0.34 + beat * 0.2; cx.fillStyle = '#e3201b'; cx.fill(l.path, 'evenodd'); }
    // Límites entre ciudades de un mismo reino, finos y cortados.
    if (fill || z > 0.7) { cx.globalAlpha = 0.5; cx.strokeStyle = '#1c1030'; cx.lineWidth = Math.max(0.7, 0.9 / z); cx.setLineDash([3.5, 3]); for (const t of this.towns) { const l = this.lands.get(t.king); if (l && seen.some(([id]) => id === t.king)) cx.stroke(t.path); } cx.setLineDash([]); }
    for (const [id, l, col] of seen) { // Banda del color del reino, por dentro, y un filo oscuro sobre la línea exacta.
      cx.save(); cx.clip(l.path, 'evenodd'); cx.globalAlpha = fill || foes.has(id) ? 1 : 0.9; cx.strokeStyle = foes.has(id) ? '#ff2d22' : col; cx.lineWidth = wide * (foes.has(id) ? 2.8 : 2); cx.stroke(l.path); cx.restore();
      cx.globalAlpha = 0.75; cx.strokeStyle = '#1c1030'; cx.lineWidth = Math.max(0.7, 0.9 / z); cx.stroke(l.path);
    }
    const own = focus ? this.lands.get(focus) : undefined; if (own) { cx.globalAlpha = 1; cx.strokeStyle = '#fff7da'; cx.lineWidth = 2.2 / z; cx.stroke(own.path); } cx.globalAlpha = 1; cx.lineJoin = 'miter'; cx.lineCap = 'butt';
  }
}
/** Reinos con los que hoy está en guerra. */
export const enemies = (sim: Sim, k: number): number[] => sim.livingKings().filter((o) => o.id !== k && sim.atWar(o.id, k)).map((o) => o.id);
