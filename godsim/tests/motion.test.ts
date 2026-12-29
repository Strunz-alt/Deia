import { expect, it } from 'vitest';
import { Clock, LAG, flow, glide, place, still, trek, type Move, type Trek } from '../src/render/motion';

/** Una figura de prueba que camina como en la simulación: junta puntos de paso y entra a la casilla cuando le alcanzan. */
const W = 100, at = (x: number, y: number) => y * W + x, all = () => true;
class Walker {
  x: number; y: number; pi = 0; mp = 0; done = 0; m: Move; path: number[] | null; open = all as (x: number, y: number) => boolean;
  constructor(path: number[], public gain = 1, public cost: (i: number) => number = () => 1) { this.x = path[0] % W; this.y = (path[0] / W) | 0; this.path = path.slice(1); this.m = still(this.x, this.y, -1); this.m.tx = this.x; this.m.ty = this.y; }
  get trek(): Trek { const p = this.path; return p && this.pi < p.length ? { path: p, pi: this.pi, into: Math.min(0.98, this.mp / this.cost(p[this.pi])), pace: this.gain } : { path: null, pi: 0, into: 0, pace: this.gain }; }
  day(): void {
    this.done++; if (this.path) { this.mp += this.gain; while (this.path && this.pi < this.path.length) { const i = this.path[this.pi], c = this.cost(i); if (this.mp < c) break; this.mp -= c; this.pi++; this.x = i % W; this.y = (i / W) | 0; } if (this.pi >= this.path.length) { this.path = null; this.pi = 0; this.mp = 0; } }
    trek(this.m, this.x, this.y, 0, 0, this.trek, W, this.done, this.open);
  }
}
interface Shot { x: number; y: number; v: number; t: number }
/** Corre el dibujo a `fps` y `rate` días por segundo. `meddle` puede cambiar cosas antes de un día. */
function film(w: Walker, secs: number, fps = 60, rate = 3, meddle?: (w: Walker, day: number) => void): Shot[] {
  const c = new Clock(), out: Shot[] = []; let acc = 0; for (let i = 0; i < secs * fps; i++) { const days = rate / fps; acc += days; while (acc >= 1 - 1e-9) { meddle?.(w, w.done + 1); w.day(); acc--; } const { x, y } = w.m; flow(w.m, c.tick(1 / fps, days, w.done, acc)); out.push({ x: w.m.x, y: w.m.y, v: Math.hypot(w.m.x - x, w.m.y - y) * fps, t: i / fps }); } return out;
}
const line = (n: number, x = 5, y = 5) => Array.from({ length: n }, (_, i) => at(x + i, y));
/** Variación de la velocidad entre cuadros en el medio del viaje. */
const wobble = (l: Shot[], a: number, b: number) => { const s = l.filter((q) => q.t > a && q.t < b).map((q) => q.v), m = s.reduce((p, q) => p + q, 0) / s.length; return Math.max(...s.map((v) => Math.abs(v - m))) / m; };

it('un paso por día avanza a velocidad pareja y llega', () => { const w = new Walker(line(16)), l = film(w, 7); expect(wobble(l, 1, 4.5)).toBeLessThan(0.02); expect(w.m.x).toBeCloseTo(20, 5); expect(l.at(-1)!.v).toBe(0); });
it('una casilla que cuesta varios días se camina todo ese tiempo, sin parar', () => {
  const w = new Walker(line(9), 1, () => 2.7), l = film(w, 9); expect(wobble(l, 1, 6)).toBeLessThan(0.02); expect(Math.min(...l.filter((q) => q.t > 1 && q.t < 6).map((q) => q.v))).toBeGreaterThan(1);
});
it('arranca y frena de a poco, y sólo ahí', () => { const w = new Walker(line(12)), l = film(w, 6), go = l.filter((q) => q.v > 1e-6); expect(go[0].v).toBeLessThan(1); expect(go.at(-1)!.v).toBeLessThan(1); let up = 0; for (let i = 1; i < l.length; i++) up = Math.max(up, Math.abs(l[i].v - l[i - 1].v)); expect(up).toBeLessThan(0.9); });
it('una esquina se redondea sin salir de su casilla y sin frenar de golpe', () => {
  const path = [...line(6), ...Array.from({ length: 6 }, (_, i) => at(10, 6 + i))], w = new Walker(path), l = film(w, 6); let turn = 0; for (let i = 2; i < l.length; i++) { const a = Math.atan2(l[i - 1].y - l[i - 2].y, l[i - 1].x - l[i - 2].x), b = Math.atan2(l[i].y - l[i - 1].y, l[i].x - l[i - 1].x); if (l[i].v > 0.1 && l[i - 1].v > 0.1) turn = Math.max(turn, Math.abs(b - a)); }
  expect(turn).toBeLessThan(0.45); for (const q of l) expect(path).toContain(at(Math.round(q.x), Math.round(q.y))); expect(w.m.y).toBeCloseTo(11, 5);
});
it('si le cortan el camino no salta; si le dan otro, sigue desde donde se la ve', () => {
  const far = (l: Shot[]) => Math.max(...l.slice(1).map((q, i) => Math.hypot(q.x - l[i].x, q.y - l[i].y)));
  expect(far(film(new Walker(line(20)), 5, 60, 3, (w, d) => { if (d === 5) { w.path = null; w.mp = 0; } }))).toBeLessThan(0.12);
  const w = new Walker(line(20)), l = film(w, 6, 60, 3, (w, d) => { if (d === 5) { w.path = Array.from({ length: 6 }, (_, i) => at(w.x, w.y + 1 + i)); w.pi = 0; } }); expect(far(l)).toBeLessThan(0.12); expect(w.m.y).toBeCloseTo(11, 5);
});
it('al cambiar de rumbo a mitad de un paso no corta por un muro', () => {
  const wall = at(9, 6); const w = new Walker([at(5, 5), at(6, 5), at(7, 5), at(8, 5), at(9, 5), at(10, 5)], 1, () => 1.3); w.open = (x, y) => at(x, y) !== wall;
  const l = film(w, 6, 60, 3, (w, d) => { if (d === 5 && w.path) { w.path = [at(w.x + 1, w.y + 1) === wall ? at(w.x, w.y + 1) : at(w.x + 1, w.y + 1), at(8, 7), at(9, 7)]; w.pi = 0; } }); for (const q of l) expect(at(Math.round(q.x), Math.round(q.y))).not.toBe(wall);
});
it('un traslado de verdad no se camina', () => { const w = new Walker(line(20)), l = film(w, 4, 60, 3, (w, d) => { if (d === 6) { w.path = null; w.x = 60; w.y = 40; } }); expect(l.some((q) => q.x > 25 && q.x < 59)).toBe(false); expect(l.at(-1)!.x).toBe(60); place(w.m, 1, 1); flow(w.m, 99); expect([w.m.x, w.m.y]).toEqual([1, 1]); });
it('en pausa nadie se mueve y al seguir no hay salto; cambiar de velocidad tampoco mueve a nadie', () => {
  const w = new Walker(line(60)), c = new Clock(); let acc = 0; const step = (rate: number) => { const { x } = w.m; acc += rate / 60; while (acc >= 1 - 1e-9) { w.day(); acc--; } flow(w.m, c.tick(1 / 60, rate / 60, w.done, acc)); return w.m.x - x; };
  for (let i = 0; i < 90; i++) step(3); for (let i = 0; i < 60; i++) expect(step(0)).toBe(0); for (let i = 0; i < 30; i++) { const d = step(3); expect(d).toBeGreaterThan(0.04); expect(d).toBeLessThan(0.06); }
  for (const rate of [6, 30, 3]) for (let i = 0; i < 30; i++) expect(step(rate)).toBeLessThan((rate / 60) * 1.3);
});
it('a 30, 60 y 144 cuadros por segundo se ve lo mismo', () => {
  const run = (fps: number) => film(new Walker([...line(9), ...Array.from({ length: 6 }, (_, i) => at(14 + i, 6 + i))], 1, (i) => (i % 3 ? 1 : 1.6)), 5, fps).filter((_, i) => (i + 1) % (fps / 6) === 0); const a = run(30), b = run(60), c = run(144); expect(a.length).toBe(30);
  a.forEach((q, i) => { expect(Math.hypot(q.x - c[i].x, q.y - c[i].y)).toBeLessThan(0.07); expect(Math.hypot(q.x - b[i].x, q.y - b[i].y)).toBeLessThan(0.05); });
});
it('sin ruta también anda parejo: un animal que da un paso cada tres días no se clava entre uno y otro', () => {
  const m = still(0, 0, -1), c = new Clock(), v: number[] = []; let acc = 0, done = 0; for (let i = 0; i < 60 * 10; i++) { acc += 0.05; while (acc >= 1 - 1e-9) { done++; acc--; if (done < 26) glide(m, Math.floor(done / 3), 0, done, 3); } const x = m.x; flow(m, c.tick(1 / 60, 0.05, done, acc)); if (i > 120 && i < 420) v.push(m.x - x); }
  expect(Math.min(...v)).toBeGreaterThan(0.012); expect(Math.max(...v) / Math.min(...v)).toBeLessThan(1.15); expect(m.x).toBeCloseTo(8, 5);
});
it('una fila marcha sin deformarse', () => {
  const l = [0, 1, 2, 3].map((k) => still(-k, 0, -1)), c = new Clock(); let acc = 0, done = 0; for (let i = 0; i < 400; i++) { acc += 0.05; while (acc >= 1 - 1e-9) { done++; acc--; const x = Math.floor(done * 0.7); l.forEach((m, k) => glide(m, x - k, 0, done, 1, 0.7)); } const t = c.tick(1 / 60, 0.05, done, acc); for (const m of l) flow(m, t); for (let k = 1; k < 4; k++) expect(l[0].x - l[k].x).toBeCloseTo(k, 5); }
});
it('cuando los días cuestan más de lo que duran, el movimiento se atrasa pero no salta ni retrocede', () => {
  const w = new Walker(line(90)), c = new Clock(); let acc = 0, owe = 0, top = 0; for (let i = 0; i < 900; i++) { acc = Math.min(acc + 0.05, 2.5); if (acc >= 1 && ++owe >= 12) { owe = 0; w.day(); acc--; } const x = w.m.x; flow(w.m, c.tick(1 / 60, 0.05, w.done, acc)); const d = w.m.x - x; expect(d).toBeGreaterThanOrEqual(0); if (i > 300) top = Math.max(top, d); }
  expect(top).toBeLessThan(0.07); expect(LAG).toBeLessThan(0.5);
});
