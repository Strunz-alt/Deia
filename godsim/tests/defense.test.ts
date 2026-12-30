import { complete, fortMonth } from '../src/siege/fortify';
import { EMPALIZADA, PIEDRA, TORREADA } from '../src/siege/forts';
import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { defenses, holdDays, holdMen, siegeDay, stands, threat } from '../src/politics/defense';
import { startWar } from '../src/politics/war';
import { restore, snapshot } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, type Army, type Unit } from '../src/sim/state';
import { cityArmy } from '../src/ui/institutions';

const run = (sim: Sim, d: number) => { for (let i = 0; i < d; i++) sim.step(); };
const capOf = (sim: Sim) => sim.sett(sim.livingKings().sort((a, b) => b.pop - a.pop)[0].capital)!;

test('una ciudad grande y amenazada empieza su muralla por su cuenta, y una chica no', () => {
  const start = (pop: number) => { const sim = legalCase('militar', 3)!, s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0], k = sim.king(s.kingdom)!, c = sim.culture(s.culture)!; c.fort = { v: 85, way: 'murallas' }; for (const r of [R.WOOD, R.STONE, R.MATS, R.FOOD]) s.stock[r] = 900; s.hungry = 0; for (let i = 0; i < 48 && s.def.st === 'ninguna'; i++) { s.pop = pop; s.def.hits = 3; fortMonth(sim, s, k); } return s.def.st; };
  expect(start(200)).toBe('obra'); expect(start(50)).toBe('ninguna');
});

test('la piedra resiste a las manos; los zapadores ayudan y con defensores dura más', () => {
  const sim = legalCase('militar', 3); run(sim, 5); const t = capOf(sim), men = sim.mem(t.id).filter((p) => sim.adult(p)).slice(0, 40), a = { id: 1, engine: 0, since: sim.tick, war: 0 } as Army, hit = (max: number) => { complete(sim, t, max > 1000 ? TORREADA : max > 500 ? PIEDRA : EMPALIZADA); a.since = sim.tick; siegeDay(sim, a, t, men); return max - t.walls; };
  const wood = hit(350), stone = hit(900), strong = hit(1700); expect(wood).toBeGreaterThan(stone * 3); expect(strong).toBeLessThan(stone); expect(900 / stone).toBeGreaterThan(TPY); // Las máquinas se prueban en siege.test.ts.
  for (const p of men.slice(0, 10)) sim.squad.set(p.id, { role: 'zapadores' } as Unit); expect(hit(900)).toBeGreaterThan(stone * 2); sim.squad.clear();
  for (const p of sim.mem(t.id).slice(40, 80)) { p.task = { k: 'defender', x: t.x, y: t.y, ph: 0, t: 0, id: 0, a: 0, b: 0 } as NonNullable<typeof p.task>; p.x = t.x; p.y = t.y; } expect(hit(900)).toBeLessThan(stone);
});

test('una ciudad grande no se toma en dos semanas ni con tres hombres', () => { const sim = legalCase('imperio', 3), t = capOf(sim); expect(holdDays(t)).toBeGreaterThan(30); expect(holdMen(t)).toBeGreaterThan(8); });

test('reforzar sube la guarnición, y la orden sobrevive al guardado', () => {
  const a = legalCase('republica', 9), b = legalCase('republica', 9), n = (s: Sim) => sum(s); const k = a.king(capOf(a).kingdom)!; a.send({ k: 'defensa', s: 0, r: k.id, on: true }); a.flush(); for (const s of a.livingSetts(k.id)) expect(s.fort).toBe(true);
  let x = 0, y = 0; for (let m = 0; m < 24; m++) { run(a, TPY / 12); run(b, TPY / 12); x += n(a); y += n(b); } expect(x).toBeGreaterThan(y * 1.1); /* Se mira la guarnición de dos años, no la de un día. */ expect(restore(snapshot(a)).sett(capOf(a).id)!.fort).toBe(true);
  function sum(s: Sim): number { return s.livingSetts(k.id).reduce((t, q) => t + s.mem(q.id).filter((p) => !p.dead && p.job === 'soldado').length, 0); }
}, 60000);

test('el peligro crece con la guerra, los soldados siempre defienden y la ficha se lee', () => {
  const sim = legalCase('antiguo', 3); run(sim, 20); const [x, y] = sim.livingKings(), s = sim.sett(x.capital)!, was = threat(sim, s, x); startWar(sim, y, x, 'divina'); expect(threat(sim, s, x)).toBeGreaterThanOrEqual(was); expect(threat(sim, s, x)).toBeGreaterThan(0.4);
  for (const p of sim.mem(s.id)) if (p.job === 'soldado' && !p.dead && sim.adult(p) && p.hp > 40) expect(stands(sim, p)).toBe(true); const d = defenses(sim, s, x); expect(d.foe).toBeGreaterThan(0); expect(Object.values(cityArmy(sim, s)!).join('')).toContain('Defensa de la plaza'); expect(Object.values(cityArmy(sim, s)!).join('')).not.toMatch(/undefined|NaN/);
});
