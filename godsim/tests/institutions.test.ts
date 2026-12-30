import { expect, test } from 'vitest';
import { BUILDINGS, buildingsOf, hasBuilding, prebuilt } from '../src/economy/buildings';
import { marketFee } from '../src/law/city';
import { trialDays } from '../src/law/justice';
import { cityRoom } from '../src/law/tiers';
import { membersOf } from '../src/law/institutions';
import { garrison } from '../src/politics/command';
import { legalCase } from '../src/sim/cases';
import { Sim } from '../src/sim/sim';
import { R } from '../src/sim/state';
import { cityArmy, institutionsTab } from '../src/ui/institutions';
import { make, run, settle } from './helpers';

const capital = (sim: Sim) => sim.sett(sim.livingKings().sort((a, b) => b.pop - a.pop)[0].capital)!;

test('la vista de instituciones muestra cada cuerpo con sede e integrantes', () => {
  const sim = legalCase('republica'); run(sim, 30); const s = capital(sim), k = sim.king(s.kingdom)!, html = institutionsTab(sim, s);
  for (const id of ['alcaldia', 'concejo', 'tesoro', 'alguacil', 'justicia', 'derecho', 'academia']) expect(html).toContain(`data-key="in-${id}"`);
  for (const q of k.legal.inst.filter((i) => ['senado', 'magistrados', 'tribunado'].includes(i.k))) { expect(html).toContain(`data-key="in-r-${q.k}"`); for (const p of membersOf(sim, k, q.k).slice(0, 5)) expect(html).toContain(`data-go="persona:${p.id}"`); }
  expect(k.legal.inst.some((i) => i.k === 'tribunado')).toBe(true); expect(html).not.toMatch(/undefined|NaN/);
  const other = sim.livingSetts(k.id).find((q) => q !== s)!; expect(institutionsTab(sim, other)).toContain('Representación en el reino'); expect(institutionsTab(sim, other)).not.toMatch(/undefined|NaN/);
});

test('la vista de ejército sigue la cadena de mando de la plaza', () => {
  const sim = legalCase('militar'); run(sim, 30);
  for (const s of sim.livingSetts()) { const k = sim.king(s.kingdom)!, html = Object.values(cityArmy(sim, s)!).join(''), l = garrison(sim, k, s); expect(html).not.toMatch(/undefined|NaN/); for (const p of l) if (p.rank) expect(html).toContain(`data-go="persona:${p.id}"`); }
  const s = capital(sim); expect(garrison(sim, sim.king(s.kingdom)!, s).some((p) => p.rank)).toBe(true); expect(Object.values(cityArmy(sim, s)!).join('')).toContain('Cadena de mando');
});

test('las sedes nuevas cambian lo que la ciudad puede hacer', () => {
  const sim = legalCase('politica'), s = capital(sim), k = sim.king(s.kingdom)!; for (const t of ['concejo', 'juzgado', 'senado', 'aduana'] as const) expect(hasBuilding(sim, s, t)).toBeUndefined();
  const before = cityRoom(sim, s), slow = trialDays(sim, s, k); prebuilt(sim, s, 'concejo', 1); prebuilt(sim, s, 'juzgado', 1);
  expect(cityRoom(sim, s)[1]).toBeGreaterThan(before[1]); expect(trialDays(sim, s, k)).toBeLessThan(slow);
  marketFee(sim, s, R.FOOD, 100); const paid = s.city.inc.aduana ?? 0; expect(paid).toBe(0); prebuilt(sim, s, 'aduana', 1); marketFee(sim, s, R.FOOD, 100); expect(s.city.inc.aduana).toBeCloseTo(5);
});

test('cada edificio nuevo tiene costo, trabajo y explicación', () => {
  for (const t of ['concejo', 'juzgado', 'senado', 'esc_magia', 'esc_militar', 'gremio', 'banos', 'teatro', 'aduana'] as const) { const d = BUILDINGS[t]; expect(d.cost.length).toBeGreaterThan(1); expect(d.need).toBeGreaterThan(0); expect(d.desc.length).toBeGreaterThan(20); }
});

test('hay calles: las casas de un pueblo no se tocan', () => {
  const sim = legalCase('aldea'), s = capital(sim), h = buildingsOf(sim, s, 'casa'); expect(h.length).toBeGreaterThan(5);
  for (const a of h) for (const b of h) if (a !== b) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThan(1);
});

test('un mundo nuevo tiene bosques abiertos y poca fauna, y se mantiene así', () => {
  const sim = make('fauna'), land = sim.w.biome.filter((b) => b > 3).length, trees = () => sim.w.trees.filter((v) => v > 0).length; expect(trees() / land).toBeLessThan(0.3); expect(trees()).toBeGreaterThan(150);
  const n = sim.st.animals.length; expect(n).toBeGreaterThan(18); expect(n).toBeLessThan(60); run(sim, 600); expect(sim.st.animals.length).toBeLessThan(90); expect(sim.st.animals.length).toBeGreaterThan(18);
});

test('un pueblo asediado sale igual a buscar agua y comida', () => {
  // Esta semilla se quedaba encerrada por dos esqueletos hasta casi extinguirse: 67 muertes. El asedio puede costar vidas, no el pueblo entero.
  const sim = make('uno'); settle(sim); run(sim, 900); const lost = sim.st.graves.filter((p) => /hambre|sed/.test(p.cause)).length; expect(lost).toBeLessThan(25); expect(sim.st.people.length).toBeGreaterThan(50);
}, 60000);
