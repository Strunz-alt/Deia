import { expect, test } from 'vitest';
import { S } from '../src/sim/state';
import { MAGIC, SCHOOL, awaken, battleCast } from '../src/magic/spells';
import { M, MYTHS } from '../src/myth/bestiary';
import { fightBeast, spawnCreature } from '../src/myth/creatures';
import { formParty, members } from '../src/myth/parties';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { mythSprite } from '../src/render/art/myths';
import { run, sound } from './helpers';

const open = () => { const sim = legalCase('republica'); run(sim, 10); return [sim, sim.livingSetts().sort((a, b) => b.pop - a.pop)[0]] as const; };
const adult = (sim: Sim, set: number, n = 0) => sim.mem(set).filter((p) => !p.dead && !p.army && sim.adult(p))[n];

test('cada criatura tiene bando, dibujo y peligro', () => {
  expect(MYTHS.filter((d) => d.good).length).toBeGreaterThan(4); expect(MYTHS.filter((d) => !d.good).length).toBeGreaterThan(6);
  for (const d of MYTHS) { expect(d.rank).toBeGreaterThan(0); expect(d.does.length).toBeGreaterThan(10); if (typeof document !== 'undefined') expect(mythSprite(d.id, 0).width).toBeGreaterThan(5); }
});
test('un hechicero lanza conjuros mientras le queda maná', () => {
  const [sim, s] = open(), p = adult(sim, s.id), f = adult(sim, s.id, 1); awaken(sim, p, 'cielo'); expect(p.magic).toBe('cielo'); expect(SCHOOL.cielo).toBeTruthy(); p.mana = 30; p.gift = 60; const hp = f.hp;
  expect(battleCast(sim, p, f, (q) => q === f)).not.toBeNull(); expect(f.hp).toBeLessThan(hp); battleCast(sim, p, f, (q) => q === f); expect(battleCast(sim, p, f, (q) => q === f)).toBeNull(); expect(MAGIC.length).toBe(6);
});
test('un dragón que ataca hace daño, y el vecino común no lo enfrenta', () => {
  const [sim, s] = open(), c = spawnCreature(sim, M.dragon, s.x + 3, s.y), v = adult(sim, s.id); c.goal = 'ataque'; c.aim = s.id; c.until = sim.tick + 80; v.skills[S.COMBAT] = 0; v.job = 'agricultor'; v.party = 0; v.x = c.x; v.y = c.y; expect(fightBeast(sim, v, 5)).toBe(false);
  const burnt = () => sim.graves.size; const g = burnt(), n = sim.st.buildings.length; run(sim, 60); expect(burnt() > g || sim.st.buildings.length < n || sim.st.fires.length > 0 || c.kills > 0 || c.gold > 0).toBe(true); sound(sim);
});
test('un unicornio que visita cura a los heridos', () => {
  const [sim, s] = open(); for (const p of sim.mem(s.id)) p.hp = Math.min(p.hp, 20); const saved = toText(sim);
  const health = (u: boolean) => { const y = fromText(saved); if (u) { const c = spawnCreature(y, M.unicornio, s.x, s.y); c.goal = 'visita'; c.until = y.tick + 60; } let n = 0; for (let i = 0; i < 12; i++) { y.fx.length = 0; y.step(); n += y.fx.filter((f) => f.k === 'cura').length; } return n; };
  expect(health(true)).toBeGreaterThan(health(false));
});
test('una partida de aventureros caza a un trol', () => {
  const [sim, s] = open(), a = formParty(sim, s)!; expect(a.men.length).toBeGreaterThan(2); for (const p of members(sim, a)) { expect(p.job).toBe('aventurero'); p.skills[S.COMBAT] = 80; p.weapon = 3; }
  const c = spawnCreature(sim, M.trol, s.x + 14, s.y); for (let i = 0; i < 240 && sim.st.creatures.some((q) => q.id === c.id); i++) sim.step(); expect(sim.st.creatures.some((q) => q.id === c.id)).toBe(false);
});
test('con la regla apagada no aparece ninguna criatura', () => { const [sim] = open(); sim.st.creatures.length = 0; sim.send({ k: 'norma', id: 'criaturas', on: false }); sim.send({ k: 'norma', id: 'magia', on: false }); run(sim, 240); expect(sim.st.creatures.length).toBe(0); });
test('el jugador suelta, enfurece, cura y fulmina criaturas, y despierta dones', () => {
  const [sim, s] = open(), p = adult(sim, s.id), n = sim.st.creatures.length; sim.send({ k: 'criatura', x: s.x + 6, y: s.y, sp: M.dragon }); sim.send({ k: 'arcano', id: p.id }); sim.flush(); expect(sim.st.creatures.length).toBe(n + 1); expect(p.magic).not.toBe('');
  const c = sim.st.creatures[n]; c.hp = 10; sim.send({ k: 'bestia', id: c.id, op: 'curar' }); sim.send({ k: 'bestia', id: c.id, op: 'azuzar' }); sim.flush(); expect(c.hp).toBe(MYTHS[M.dragon].hp); expect(c.goal).toBe('ataque'); sim.send({ k: 'bestia', id: c.id, op: 'abatir' }); sim.flush(); sim.step(); expect(sim.st.creatures.includes(c)).toBe(false);
});
test('guardar con criaturas, partidas y hechiceros no cambia lo que sigue', () => {
  const [x, s] = open(); formParty(x, s); awaken(x, adult(x, s.id), 'sombra'); for (const sp of [M.dragon, M.hidra, M.fenix, M.trasgo]) { const c = spawnCreature(x, sp, s.x + 5, s.y + sp); if (!MYTHS[sp].good) { c.goal = 'ataque'; c.aim = s.id; c.until = x.tick + 50; } }
  const y = fromText(toText(x)); run(x, 60); run(y, 60); expect(toText(y)).toBe(toText(x)); sound(x);
});
