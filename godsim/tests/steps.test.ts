import { describe, expect, it } from 'vitest';
import { FEET, facing, pose, tread, type Build } from '../src/render/steps';

const walker: Build = { reach: 1.5, tall: 7.3, run: false }, FINE = 1 / 3;
/** Camina `secs` segundos en línea recta y anota cada cuadro. */
function walk(sp: number, ux: number, uy: number, fps: number, b = walker, secs = 4) {
  const q = FEET(), out: { x: number; y: number; f: number; down: boolean; foot: number; px: number; py: number; leg: number; g: number }[] = []; let x = 0, y = 0, steps = 0;
  for (let i = 0; i < secs * fps; i++) { x += (ux * sp) / fps; y += (uy * sp) / fps; steps += tread(q, x, y, sp / fps, ux, uy, 1 / fps, b); const p = pose(q, x, y); out.push({ x, y, f: p.f, down: p.down, foot: p.foot, px: x + p.dx, py: y + p.dy, leg: q.leg, g: q.g }); }
  return { out, steps, q };
}
describe('pasos que pisan el suelo', () => {
  it('el pie apoyado no se corre mientras el cuerpo le pasa por encima', () => {
    for (const [ux, uy] of [[1, 0], [-1, 0], [0.7071, 0.7071], [0, 1], [0.7071, -0.7071]]) for (const sp of [6, 14, 28]) {
      const { out } = walk(sp, ux, uy, 60); let worst = 0, seen = 0;
      for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i]; if (a.down && b.down && a.leg === b.leg && b.g > a.g) { worst = Math.max(worst, Math.hypot(b.px - a.px, b.py - a.py)); seen++; } }
      expect(seen).toBeGreaterThan(20); expect(worst).toBeLessThan(FINE);
    }
  });
  it('sin avance no hay pasos, y con avance siempre los hay', () => {
    const q = FEET(); for (let i = 0; i < 60; i++) { expect(tread(q, 0, 0, 0, 0, 0, 1 / 60, walker)).toBe(0); expect(pose(q, 0, 0).f).toBe(0); }
    for (const sp of [2, 5, 14, 28, 140]) { const { out, steps } = walk(sp, 1, 0, 60); expect(steps).toBeGreaterThan(1); expect(new Set(out.map((o) => o.f)).size).toBe(3); }
  });
  it('los pasos dependen de la distancia: igual a 30 y a 144 cuadros', () => { for (const sp of [8, 25]) expect(Math.abs(walk(sp, 1, 0, 30).steps - walk(sp, 1, 0, 144).steps)).toBeLessThan(0.6); });
  it('quien es más grande da pasos más largos, y correr alarga el paso', () => {
    const big: Build = { reach: 3, tall: 14, run: false }; expect(walk(20, 1, 0, 60, big).steps).toBeLessThan(walk(20, 1, 0, 60).steps * 0.8); expect(walk(28, 1, 0, 60, { ...walker, run: true }).steps).toBeLessThan(walk(28, 1, 0, 60).steps * 0.9);
  });
  it('alterna los pies y no los agita más de nueve veces por segundo', () => { const { out, steps } = walk(200, 1, 0, 60); expect(steps / 4).toBeLessThan(9.6); let flips = 0; for (let i = 1; i < out.length; i++) if (out[i].leg !== out[i - 1].leg) flips++; expect(flips).toBeGreaterThan(20); });
  it('al parar junta los pies', () => { const { q, out } = walk(14, 1, 0, 60); const e = out[out.length - 1]; tread(q, e.x, e.y, 0, 0, 0, 1 / 60, walker); expect(pose(q, e.x, e.y)).toMatchObject({ f: 0, dx: 0, dy: 0, air: 0 }); });
  it('en un camino en zigzag no da vuelta el dibujo varias veces por segundo', () => {
    const q = FEET(); let face = 1, n = 0; for (let i = 0; i < 240; i++) { const f = facing(q, face, i % 10 < 5 ? 1 : -1, 1 / 60); if (f !== face) n++; face = f; } expect(n).toBeLessThanOrEqual(10);
    const s = FEET(); face = 1; for (let i = 0; i < 240; i++) { const f = facing(s, face, i % 10 < 5 ? 0.3 : -0.3, 1 / 60); expect(f).toBe(1); face = f; } expect(facing(FEET(), 1, -5, 1 / 60)).toBe(-1);
  });
});
