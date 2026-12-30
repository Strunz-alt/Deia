import { expect, test } from 'vitest';
import { A } from '../src/entities/gear';
import { clash, slips } from '../src/military/clash';
import { cost } from '../src/military/classes';
import { ROLE } from '../src/military/tables';
import { fromText, toText } from '../src/persistence/serialize';
import type { Person, Unit } from '../src/sim/state';
import { arena, fight, type Host } from './arena';

const host = (r: string): Host => ({ doc: r === 'lanceros' ? 'falange' : 'legion', roles: [r], n: Math.round(24 / cost(ROLE[r])), kit: true, disc: 62, coh: 60, xp: 35 });
/** De cuántos encuentros a igual gasto sale con el campo la primera, cambiando de lado cada vez. */
const wins = (x: string, y: string, n = 6, o: Parameters<typeof arena>[3] = {}): number => { let v = 0; for (let i = 0; i < n; i++) { const sw = i % 2 === 1, w = fight(arena(300 + i, host(sw ? y : x), host(sw ? x : y), o)) * (sw ? -1 : 1); v += w > 0 ? 1 : w < 0 ? 0 : 0.5; } return v / n; };
const man = (role: string, o: Partial<Person> = {}): Person => ({ unit: ROLE[role].unit, arm: A[ROLE[role].arms[0]], armor: 1, army: 1, traits: [], ...o }) as unknown as Person;
const unit = (role: string, ord = 70): Unit => ({ role, ord, fat: 0, mor: 60, cmd: { k: 'hostigar' } }) as unknown as Unit;
const hit = (p: string, f: string, o: Partial<Parameters<typeof clash>[0]> = {}, pf: Partial<Person> = {}) => clash({ p: man(p), f: man(f, pf), gap: 1, rough: 0, V: unit(f), role: ROLE[p], foe: ROLE[f], front: true, first: false, charging: false, ...o });

test('la fila de lanzas en orden frena a los jinetes de frente, no de costado ni deshecha', () => {
  const wall = hit('cab_ligera', 'lanceros').dmg;
  expect(hit('cab_ligera', 'lanceros', { front: false }).dmg).toBeGreaterThan(wall * 1.5);
  expect(hit('cab_ligera', 'lanceros', { V: unit('lanceros', 20) }).dmg).toBeGreaterThan(wall * 1.3);
  expect(hit('cab_ligera', 'arqueros').dmg).toBeGreaterThan(wall * 1.5);
  expect(hit('cab_ligera', 'lanceros', { rough: 1, front: false }).dmg).toBeLessThan(hit('cab_ligera', 'lanceros', { front: false }).dmg);
});

test('la armadura aguanta flechas y piedras, y la ballesta la atraviesa', () => {
  const far = { gap: 5 }, soak = (r: string) => hit(r, 'pesada', far, { armor: 3 }).dmg / hit(r, 'pesada', far, { armor: 0 }).dmg;
  expect(soak('arqueros')).toBeLessThan(0.85); expect(soak('honderos')).toBeLessThan(soak('arqueros')); expect(soak('ballesteros')).toBeGreaterThan(soak('arqueros'));
});

test('quien hostiga cansa y desordena más de lo que mata, y se corre mientras le quede aire', () => {
  const van = hit('hostigadores', 'pesada', { gap: 4 }), rear = hit('arqueros', 'pesada', { gap: 4 });
  expect(van.ord).toBeGreaterThan(rear.ord); expect(van.fat).toBeGreaterThan(rear.fat); expect(van.dmg).toBeLessThan(rear.dmg);
  const u = unit('hostigadores'); expect(slips(ROLE.hostigadores, u)).toBe(true); u.fat = 80; expect(slips(ROLE.hostigadores, u)).toBe(false); expect(slips(ROLE.arqueros, unit('arqueros'))).toBe(false);
});

test('a igual gasto en el llano, las lanzas les ganan a los jinetes y los jinetes a los tiradores', () => {
  expect(wins('lanceros', 'cab_ligera')).toBeGreaterThan(0.6); expect(wins('cab_ligera', 'arqueros')).toBeGreaterThan(0.6);
}, 120000);

test('la ventaja es una ventaja: con más gente se da vuelta', () => {
  const x = host('cab_ligera'), y = host('arqueros'); y.n = Math.round(y.n! * 1.8); x.n = Math.round(x.n! * 0.6); let v = 0; for (let i = 0; i < 4; i++) v += fight(arena(300 + i, x, y)) < 0 ? 1 : 0; expect(v).toBeGreaterThanOrEqual(2);
}, 120000);

test('una batalla guardada a la mitad sigue igual al abrirla', () => {
  const { sim } = arena(305, host('cab_pesada'), host('arqueros')); for (let i = 0; i < 9; i++) sim.step(); const two = fromText(toText(sim));
  for (let i = 0; i < 25; i++) { sim.step(); two.step(); } expect(toText(two)).toBe(toText(sim));
}, 60000);

/** Una hueste combinada: el mismo gasto repartido en partes iguales. */
const mix = (...r: string[]): Host => ({ ...host(r[0]), roles: r, n: Math.max(4, Math.round(24 / r.reduce((v, q) => v + cost(ROLE[q]), 0))) });
const mixWins = (x: Host, y: Host, n: number): number => { let v = 0; for (let i = 0; i < n; i++) { const sw = i % 2 === 1; if (fight(arena(300 + i, sw ? y : x, sw ? x : y)) * (sw ? -1 : 1) > 0) v++; } return v / n; };

test('en el llano, sumar arcos o jinetes a la infantería pesada le sirve', () => {
  expect(mixWins(mix('pesada', 'arqueros'), host('pesada'), 6)).toBeGreaterThanOrEqual(0.5); expect(mixWins(mix('pesada', 'cab_pesada'), host('pesada'), 6)).toBeGreaterThanOrEqual(0.5);
}, 120000);

test('el puesto de una compañía a caballo va con su gente: no se queda clavado mientras los demás pelean', () => {
  const { sim, a } = arena(300, mix('pesada', 'cab_pesada'), host('pesada')); let far = 0;
  for (let i = 0; i < 60 && a.state !== 'retirada'; i++) { sim.step(); for (const u of sim.st.units) { if (u.army !== a.id || u.role !== 'cab_pesada' || u.cmd?.k !== 'cargar') continue; const l = u.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead); if (l.length) far = Math.max(far, Math.hypot(l.reduce((v, p) => v + p.x, 0) / l.length - u.x, l.reduce((v, p) => v + p.y, 0) / l.length - u.y)); } }
  expect(far).toBeLessThan(9);
}, 60000);
