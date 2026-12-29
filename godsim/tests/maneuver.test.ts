import { describe, expect, it } from 'vitest';
import { FORMS, F, grasp } from '../src/military/forms';
import { forcePlan, known } from '../src/military/battle';
import { formLock, roleLock } from '../src/military/orders';
import { NEEDS, type Plan } from '../src/military/tables';
import type { Unit } from '../src/sim/state';
import { arena, fight, type Host } from './arena';

const foot = (o: Partial<Host> = {}): Host => ({ doc: 'legion', roles: ['pesada', 'pesada', 'pesada'], n: 14, ...o });
type Q = ReturnType<typeof arena>;
const own = (q: Q, id: number): Unit[] => q.sim.st.units.filter((u) => u.army === id && !u.kind);
const shape = (q: Q, id: number, f: number) => { for (const u of own(q, id)) { u.formFix = f; u.form = f; } };
/** Enfrenta dos huestes cambiando de lado; cada una con su formación o su maniobra. Da victorias menos derrotas de la primera, por combate. */
function duel(n: number, x: Host, y: Host, o: { wood?: number; fx?: number; fy?: number; px?: Plan; py?: Plan } = {}, seed = 500): number {
  let e = 0; for (let i = 0; i < n; i++) { const sw = i % 2 === 1, q = sw ? arena(seed + i, y, x, { wood: o.wood }) : arena(seed + i, x, y, { wood: o.wood }), X = sw ? q.b : q.a, Y = sw ? q.a : q.b, set = () => { if (o.fx !== undefined) shape(q, X.id, o.fx); if (o.fy !== undefined) shape(q, Y.id, o.fy); for (const [a, p] of [[X, o.px], [Y, o.py]] as const) if (p && a.bat && a.bat.plan !== p) { forcePlan(q.sim, a, p); if (a.bat) a.bat.fix = true; } }; set(); e += fight(q, 80, set) * (sw ? -1 : 1); } return e / n;
}

describe('formaciones', () => {
  it('cada una declara qué gana y qué paga, y piden instrucción distinta', () => { for (const f of FORMS) { expect(f.pro.length, f.id).toBeGreaterThan(8); expect(f.con.length, f.id).toBeGreaterThan(8); } expect(new Set(FORMS.map((f) => f.need)).size).toBeGreaterThan(5); });
  it('la tropa sin instrucción no logra ejecutar las difíciles', () => {
    expect(grasp(F.linea, 5, 0)).toBe(1); expect(grasp(F.testudo, 15, 5)).toBeLessThan(0.3); expect(grasp(F.testudo, 85, 60)).toBe(1); expect(grasp(F.picas, 20, 5)).toBeLessThan(0.4);
    expect(duel(10, foot({ disc: 85, xp: 60 }), foot({ disc: 15, xp: 60 }), { fx: F.falange, fy: F.falange })).toBeGreaterThan(0.3);
  }, 90000);
  it('la que gana en el llano pierde en el monte', () => { const plain = duel(12, foot({ disc: 70 }), foot({ disc: 70 }), { fx: F.falange, fy: F.abierto }), wood = duel(12, foot({ disc: 70 }), foot({ disc: 70 }), { fx: F.falange, fy: F.abierto, wood: 90 }); expect(plain).toBeGreaterThan(wood + 0.3); expect(wood).toBeLessThan(0); }, 90000);
  it('no hay una que le gane a todas en cualquier suelo', () => {
    const L = [F.linea, F.muro, F.abierto, F.falange, F.picas, F.cuadro]; const win = new Map(L.map((f) => [f, 0])), lose = new Map(L.map((f) => [f, 0])); for (const wood of [0, 90]) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const e = duel(2, foot({ disc: 70 }), foot({ disc: 70 }), { fx: L[i], fy: L[j], wood }, 700); const [a, b] = e > 0 ? [L[i], L[j]] : [L[j], L[i]]; if (e) { win.set(a, win.get(a)! + 1); lose.set(b, lose.get(b)! + 1); } }
    for (const f of L) expect(win.get(f)!, FORMS[f].id).toBeLessThan((L.length - 1) * 2);
  }, 120000);
  it('sólo se puede mandar la que su gente conoce y su cuerpo permite', () => { const q = arena(1, foot(), foot({ doc: 'tribal' })), u = own(q, q.a.id)[0], v = own(q, q.b.id)[0]; expect(formLock(q.sim, u, F.testudo)).toBe(''); expect(formLock(q.sim, u, F.vuelo)).toMatch(/cuerpo/); expect(formLock(q.sim, u, F.carga)).toMatch(/jinetes/); expect(known(q.kb)).not.toContain(F.testudo); expect(formLock(q.sim, v, F.testudo)).toMatch(/no la conoce/); q.sim.send({ k: 'tropa', op: 'formar', id: v.id, n: F.testudo }); q.sim.flush(); expect(v.formFix).toBe(-1); expect(roleLock(q.sim, u, 'mercenarios')).not.toBe(''); });
});

describe('maniobras', () => {
  it('una maniobra difícil le sale mal a quien no la domina y bien a quien sí', () => {
    const botch = (gen: number, disc: number) => { let n = 0, m = 0; for (let i = 0; i < 24; i++) { const q = arena(900 + i, foot({ gen, disc, roles: ['pesada', 'pesada', 'pesada', 'cab_ligera'] }), foot()); for (let d = 0; d < 25 && !q.a.bat; d++) q.sim.step(); if (!q.a.bat) continue; forcePlan(q.sim, q.a, 'doble'); m++; if (q.a.bat.botch) n++; } return n / Math.max(1, m); };
    const bad = botch(12, 20), good = botch(95, 95); expect(NEEDS.doble).toBeTruthy(); expect(bad).toBeGreaterThan(0.5); expect(good).toBeLessThan(0.2);
  }, 90000);
  it('ninguna estrategia de batalla le gana a todas las demás', () => {
    const L: Plan[] = ['frente', 'defensa', 'flanco', 'embestida', 'contraataque'], mix = (): Host => foot({ gen: 75, disc: 75, roles: ['pesada', 'pesada', 'arqueros', 'cab_ligera'], n: 12 }), win = new Map(L.map((p) => [p, 0])); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const e = duel(6, mix(), mix(), { px: L[i], py: L[j] }, 1100); if (e) { const a = e > 0 ? L[i] : L[j]; win.set(a, win.get(a)! + 1); } } 
    // Seis duelos dan un margen de azar: si una arrasó, se la mide con cuarenta contra cada una y ahí sí tiene que perder o empatar con alguna.
    for (const p of L) if (win.get(p) === L.length - 1) expect(L.some((o) => o !== p && duel(40, mix(), mix(), { px: p, py: o }, 3000) <= 0), p).toBe(true);
  }, 240000);
});
