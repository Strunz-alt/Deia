import { expect, test } from 'vitest';
import { buildingsOf } from '../src/economy/buildings';
import { TPY } from '../src/core/calendar';
import { defenses, holdDays, holdMen, siegeDay, stands, threat, wallHp } from '../src/politics/defense';
import { startWar } from '../src/politics/war';
import { restore, snapshot } from '../src/persistence/serialize';
import { genesis } from '../src/sim/genesis';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import type { Army, Unit } from '../src/sim/state';
import { cityArmy } from '../src/ui/institutions';

const run = (sim: Sim, d: number) => { for (let i = 0; i < d; i++) sim.step(); };
const capOf = (sim: Sim) => sim.sett(sim.livingKings().sort((a, b) => b.pop - a.pop)[0].capital)!;

test('los pueblos levantan muralla y guarnición por su cuenta', () => {
  // Dos mundos: con tres o cuatro pueblos por mundo, uno solo que priorice otra obra ya torcía la cuenta.
  const l = [23, 24].flatMap((seed) => { const sim = genesis({ seed, w: 96, h: 72, shape: 'continentes', land: 0.5, warmth: 0, name: 'x', popCap: 400 } as Parameters<typeof genesis>[0], [0, 1, 2, 3]); run(sim, TPY * 25);
    return sim.livingSetts().filter((s) => s.pop > 30 && sim.tick - s.founded > TPY * 12).map((s) => ({ s, sim })); }); expect(l.length).toBeGreaterThan(0); expect(l.filter(({ s }) => s.wallsMax > 0).length).toBeGreaterThanOrEqual(Math.ceil(l.length * 0.7)); for (const { s, sim } of l) if (s.wallsMax) expect(s.wallsMax).toBe(wallHp(buildingsOf(sim, s, 'muralla')[0].lvl));
}, 150000);

test('la piedra resiste a las manos; los zapadores ayudan y con defensores dura más', () => {
  const sim = legalCase('militar', 3); run(sim, 5); const t = capOf(sim), men = sim.mem(t.id).filter((p) => sim.adult(p)).slice(0, 40), a = { id: 1, engine: 0, since: sim.tick, war: 0 } as Army, hit = (max: number) => { t.walls = t.wallsMax = max; t.holes = []; a.since = sim.tick; siegeDay(sim, a, t, men); return max - t.walls; };
  const wood = hit(350), stone = hit(900), strong = hit(1700); expect(wood).toBeGreaterThan(stone * 3); expect(strong).toBeLessThan(stone); expect(900 / stone).toBeGreaterThan(TPY); // Las máquinas se prueban en siege.test.ts.
  for (const p of men.slice(0, 10)) sim.squad.set(p.id, { role: 'zapadores' } as Unit); expect(hit(900)).toBeGreaterThan(stone * 2); sim.squad.clear();
  for (const p of sim.mem(t.id).slice(40, 80)) { p.task = { k: 'defender', x: t.x, y: t.y, ph: 0, t: 0, id: 0, a: 0, b: 0 } as NonNullable<typeof p.task>; p.x = t.x; p.y = t.y; } expect(hit(900)).toBeLessThan(stone);
});

test('una ciudad grande no se toma en dos semanas ni con tres hombres', () => { const sim = legalCase('imperio', 3), t = capOf(sim); expect(holdDays(t)).toBeGreaterThan(30); expect(holdMen(t)).toBeGreaterThan(8); });

test('reforzar sube la guarnición, y la orden sobrevive al guardado', () => {
  const a = legalCase('republica', 9), b = legalCase('republica', 9), n = (s: Sim) => sum(s); const k = a.king(capOf(a).kingdom)!; a.send({ k: 'defensa', s: 0, r: k.id, on: true }); a.flush(); for (const s of a.livingSetts(k.id)) expect(s.fort).toBe(true);
  run(a, TPY); run(b, TPY); expect(n(a)).toBeGreaterThan(n(b)); expect(restore(snapshot(a)).sett(capOf(a).id)!.fort).toBe(true);
  function sum(s: Sim): number { return s.livingSetts(k.id).reduce((t, q) => t + s.mem(q.id).filter((p) => !p.dead && p.job === 'soldado').length, 0); }
}, 60000);

test('el peligro crece con la guerra, los soldados siempre defienden y la ficha se lee', () => {
  const sim = legalCase('antiguo', 3); run(sim, 20); const [x, y] = sim.livingKings(), s = sim.sett(x.capital)!, was = threat(sim, s, x); startWar(sim, y, x, 'divina'); expect(threat(sim, s, x)).toBeGreaterThanOrEqual(was); expect(threat(sim, s, x)).toBeGreaterThan(0.4);
  for (const p of sim.mem(s.id)) if (p.job === 'soldado' && !p.dead && sim.adult(p) && p.hp > 40) expect(stands(sim, p, s)).toBe(true); const d = defenses(sim, s, x); expect(d.foe).toBeGreaterThan(0); expect(cityArmy(sim, s)).toContain('Defensa de la plaza'); expect(cityArmy(sim, s)).not.toMatch(/undefined|NaN/);
});
