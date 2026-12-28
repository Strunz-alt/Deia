import { P } from '../src/sim/state';
import { expect, test } from 'vitest';
import { CATALOG, LAW } from '../src/law/catalog';
import { CITY_LAW, CITY_LAWS } from '../src/law/city';
import { allowed, enact, has, load, possible, repeal } from '../src/law/legal';
import { THOUGHTS, schoolMonth } from '../src/law/schools';
import { cityRoom, cityUsed, lawSchool, realmRoom, tierOf } from '../src/law/tiers';
import { legalCase } from '../src/sim/cases';
import { readFileSync } from 'node:fs';
import { run, sound } from './helpers';

test('cada ley y ordenanza tiene una dificultad y las listas no nombran leyes que no existen', () => {
  const ids = [...readFileSync('src/law/tiers.ts', 'utf8').matchAll(/new Set\(\(([\s\S]*?)\)\.split/g)].flatMap((m) => m[1].replace(/['+\n]/g, ' ').split(/\s+/)).filter(Boolean);
  expect(ids.filter((i) => !LAW[i] && !CITY_LAW[i])).toEqual([]); const n = [0, 0, 0, 0]; for (const d of [...CATALOG, ...CITY_LAWS]) n[tierOf(d.id)]++; expect(n[1]).toBeGreaterThan(30); expect(n[2]).toBeGreaterThan(30); expect(n[3]).toBeGreaterThan(20);
});
test('sin escuela de derecho no hay leyes complejas; con ella, sí, y la ciudad sostiene más normas', () => {
  const sim = legalCase('republica'), k = sim.livingKings().sort((a, b) => b.pop - a.pop)[0], s = sim.sett(k.capital)!, o = sim.livingKings().find((q) => q !== k)!, t = sim.sett(o.capital)!;
  run(sim, 40); for (const id of ['escritura', 'matematicas', 'filosofia']) o.techs[id] ??= 0; expect(lawSchool(sim, s)).toBeGreaterThan(0); expect(lawSchool(sim, t)).toBe(0); expect(cityRoom(sim, s)[3]).toBeGreaterThan(0); expect(cityRoom(sim, t)[3]).toBe(0); expect(cityRoom(sim, s)[1]).toBeGreaterThan(cityRoom(sim, t)[1]);
  expect(realmRoom(sim, k)[3]).toBeGreaterThan(0); expect(allowed(sim, o, LAW.tutela)).toBe(false); expect(possible(sim, o, LAW.tutela)).toBe(true); for (const l of [...k.legal.laws]) if (tierOf(l.id) === 3) repeal(sim, k, l.id, 'prueba'); expect(allowed(sim, k, LAW.tutela)).toBe(true);
  sim.send({ k: 'ley', r: o.id, op: 'sancion', law: 'tutela', now: true }); sim.flush(); expect(has(o, 'tutela')).toBe(true); // El jugador puede imponerla igual.
  run(sim, 120 * 4); for (const q of sim.livingSetts()) { const u = cityUsed(q); if (!lawSchool(sim, q)) expect(u[3]).toBe(0); } expect(s.city.ord.some((q) => tierOf(q.id) === 3) || Object.keys(s.city.fuero).some((q) => tierOf(q) === 3)).toBe(true); sound(sim);
});
test('el código de leyes alivia la administración', () => { const sim = legalCase('republica'), k = sim.livingKings()[0]; const a = load(sim, k); enact(sim, k, 'codificacion'); const b = load(sim, k); expect(b).toBeLessThan(a); repeal(sim, k, 'codificacion', 'prueba'); expect(load(sim, k)).toBeCloseTo(a); });
test('la academia adopta una corriente y cada una cambia a la gente', () => {
  const sim = legalCase('republica'), k = sim.livingKings().sort((a, b) => b.pop - a.pop)[0], s = sim.sett(k.capital)!; run(sim, 300); expect(THOUGHTS.some((t) => t.id === s.thought)).toBe(true);
  const ad = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)); for (const p of ad) { p.happy = 20; p.pers[P.COU] = p.pers[P.LOY] = 95; p.pers[P.AGR] = 5; } // Gente de temple estoico: la academia no cambia de escuela.
  s.thought = 'estoica'; for (let i = 0; i < 5 && s.thought === 'estoica'; i++) schoolMonth(sim, s, k, ad); expect(ad.reduce((a, p) => a + p.happy, 0) / ad.length).toBeGreaterThan(20.5);
});
