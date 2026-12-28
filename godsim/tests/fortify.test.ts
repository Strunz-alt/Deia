import { describe, expect, test } from 'vitest';
import { WAYS, doctrineOf } from '../src/culture/defense';
import { legalCase } from '../src/sim/cases';
import { Sim } from '../src/sim/sim';
import { R, type Settlement } from '../src/sim/state';
import { EMPALIZADA, KINDS, PIEDRA, TERRAPLEN, TORREADA, made, segCost } from '../src/siege/forts';
import { MIN_FOLK, begin, clear, complete, cultFort, forsake, fortLock, fortMonth, neglect, pending, quarryAt, rotOf, startLock, want } from '../src/siege/fortify';
import { fearGoal, pride, sectors } from '../src/siege/shelter';
import { fullHp, hitPart, hpAt, tally } from '../src/siege/walls';
import { enclosed, openings, sealed, walledTile } from '../src/politics/ring';
import { fortBox } from '../src/ui/fort';
import { remember } from '../src/mind/memory';
import { fromText, toText } from '../src/persistence/serialize';
import { make, run, settle, sound } from './helpers';

const town = (seed = 5): { sim: Sim; s: Settlement } => { const sim = legalCase('republica', seed)!, s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0]; cultFort(sim, s).way = 'murallas'; return { sim, s }; };
const stock = (s: Settlement, n = 200) => { for (const r of [R.WOOD, R.STONE, R.MATS, R.INGOTS, R.FOOD]) s.stock[r] = r === R.FOOD ? 2000 : n; };

describe('decidir', () => {
  test('sólo una ciudad con más de 50 habitantes puede empezar, y si baja conserva lo que tiene', () => {
    const { sim, s } = town(); s.pop = MIN_FOLK; expect(startLock(sim, s)).toContain('50'); expect(fortLock(sim, s, 'levantar')).toContain('50'); sim.send({ k: 'muro', s: s.id, op: 'levantar' }); sim.flush(); expect(s.def.st).toBe('ninguna');
    s.pop = MIN_FOLK + 1; expect(fortLock(sim, s, 'levantar')).toBe(''); complete(sim, s, PIEDRA); const walls = s.walls; s.pop = 30; fortMonth(sim, s, sim.king(s.kingdom)!); expect(s.walls).toBeGreaterThan(walls * 0.95); expect(s.def.plan).toBeNull();
  });
  test('con la población por debajo del mínimo no se abre ningún tramo nuevo', () => { const { sim, s } = town(); stock(s); s.pop = 80; begin(sim, s, EMPALIZADA, 'prueba'); s.pop = 40; for (let i = 0; i < 5; i++) fortMonth(sim, s, sim.king(s.kingdom)!); expect(s.def.works.length).toBe(0); });
  test('cada cultura tiene su forma de defenderse, y varía entre culturas de una misma raza', () => { const seen = new Set<string>(), kin = new Set<string>(); for (let id = 1; id < 60; id++) { const f = doctrineOf({ id, lang: id * 31, cosmos: ['roma', 'esparta', 'andina', 'germania', 'china'][id % 5] }); if (id % 5 === 2) kin.add(`${f.way}${f.v}`); expect(WAYS[f.way]).toBeTruthy(); expect(f.v).toBeGreaterThanOrEqual(0); expect(f.v).toBeLessThanOrEqual(100); seen.add(f.way); } expect(seen.size).toBeGreaterThan(4); expect(kin.size).toBeGreaterThan(2); });
  test('una cultura de ciudades abiertas no se encierra sola, pero sí con miedo o por orden', () => { const { sim, s } = town(); s.pop = 90; cultFort(sim, s).way = 'abierta'; expect(startLock(sim, s)).not.toBe(''); s.def.fear = 70; expect(startLock(sim, s)).toBe(''); });
  test('el puntaje suma lo que muestra', () => { const { sim, s } = town(), w = want(sim, s, sim.king(s.kingdom)!); expect(Math.abs(w.parts.reduce((a, q) => a + q[1], 0) - w.total)).toBeLessThan(1); });
});

describe('la obra', () => {
  test('nada aparece de golpe: cada tramo pide material, brazos y tiempo', () => {
    const { sim, s } = town(); stock(s, 300); sim.send({ k: 'muro', s: s.id, op: 'levantar' }); sim.flush(); expect(s.def.st).toBe('obra'); expect(s.ring.k.some(made)).toBe(false); expect(s.walls).toBe(0); const all = pending(sim, s).length; expect(all).toBeGreaterThan(10);
    s.def.k = EMPALIZADA; run(sim, 90); const up = s.ring.k.filter(made).length; expect(up).toBeGreaterThan(0); expect(up).toBeLessThan(all); expect(openings(sim, s).length).toBeGreaterThan(0); expect(sealed(sim, s)).toBe(false); sound(sim);
  });
  test('el material sale del depósito', () => { const { sim, s } = town(); stock(s, 300); begin(sim, s, PIEDRA, 'prueba'); fortMonth(sim, s, sim.king(s.kingdom)!); expect(s.def.works.length).toBeGreaterThan(0); for (const [r] of KINDS[PIEDRA].mat) expect(sim.owes(s.id, r)).toBeGreaterThan(0); });
  test('sin materiales la obra se detiene y después sigue', () => {
    const { sim, s } = town(), k = sim.king(s.kingdom)!; s.pop = 80; s.hungry = 0; begin(sim, s, PIEDRA, 'prueba'); s.stock[R.STONE] = 0; for (let i = 0; i < 25; i++) fortMonth(sim, s, k); expect(s.def.st).toBe('pausada'); expect(s.def.why).toContain('piedra'); stock(s); for (let i = 0; i < 3; i++) fortMonth(sim, s, k); expect(s.def.st).toBe('obra');
  });
  test('reconstruir sobre cimientos y mejorar cuestan menos que empezar de cero', () => { const sum = (c: { mat: [number, number][] }) => c.mat.reduce((a, q) => a + q[1], 0); expect(sum(segCost(PIEDRA, PIEDRA, true))).toBeLessThan(sum(segCost(PIEDRA))); expect(sum(segCost(TORREADA, PIEDRA))).toBeLessThan(sum(segCost(TORREADA))); expect(segCost(PIEDRA, PIEDRA, true).need).toBeLessThan(segCost(PIEDRA).need); });
  test('lo que se construye afuera queda afuera, y donde va el muro no se edifica', () => { const { sim, s } = town(); complete(sim, s, PIEDRA); expect(enclosed(sim, s, sim.idx(s.x, s.y))).toBe(true); for (const i of s.ring.t) expect(walledTile(sim, i)).toBe(true); s.radius += 6; expect(s.ring.t.length).toBeGreaterThan(0); const n = s.ring.a.length; run(sim, 3); expect(s.ring.a.length).toBe(n); });
});

describe('abandono', () => {
  test('sin cuidado se cae con los años, la madera antes que la piedra', () => {
    const left = (kind: number, years: number) => { const { sim, s } = town(); complete(sim, s, kind); forsake(sim, s, 'crisis'); const j = s.ring.k.findIndex(made), full = fullHp(s, s.ring.t[j]); let hp = full; for (let y = 0; y < years; y++) { sim.st.tick += 120; hp -= full * rotOf(sim, s, j); } return Math.max(0, hp / full); };
    expect(left(EMPALIZADA, 10)).toBe(0); expect(left(PIEDRA, 10)).toBeGreaterThan(0.6); expect(left(PIEDRA, 90)).toBe(0); expect(left(TERRAPLEN, 5)).toBeGreaterThan(left(EMPALIZADA, 5));
  });
  test('abandonar tiene motivo y se cuenta', () => { const { sim, s } = town(), k = sim.king(s.kingdom)!, was = sim.owes(s.id, R.STONE); stock(s); begin(sim, s, PIEDRA, 'prueba'); fortMonth(sim, s, k); expect(sim.owes(s.id, R.STONE)).toBeGreaterThan(was); s.hungry = 60; expect(neglect(sim, s, k, 30)).toBe('crisis'); forsake(sim, s, 'crisis'); expect(s.def.st).toBe('abandonada'); expect(sim.st.events.at(-1)!.s).toContain('suspende el mantenimiento'); expect(sim.owes(s.id, R.STONE)).toBeCloseTo(was); });
  test('de las ruinas sale piedra y el lugar queda libre', () => {
    const { sim, s } = town(); complete(sim, s, PIEDRA); forsake(sim, s, 'paz'); const i = s.ring.t.find((_, j) => made(s.ring.k[j]))!; expect(clear(sim, s, i)).toBe(0); hitPart(sim, s, i, 1e9); expect(quarryAt(sim, s)).toBe(-1); s.def.quarry = true; expect(quarryAt(sim, s)).toBe(i); expect(clear(sim, s, i)).toBeCloseTo(KINDS[PIEDRA].stone); expect(s.ring.k[s.ring.t.indexOf(i)]).toBe(0);
  });
  test('conservar las ruinas impide sacarles piedra', () => { const { sim, s } = town(); complete(sim, s, PIEDRA); forsake(sim, s, 'paz'); hitPart(sim, s, s.ring.t.find((_, j) => made(s.ring.k[j]))!, 1e9); sim.send({ k: 'muro', s: s.id, op: 'desarmar' }); sim.flush(); expect(s.def.quarry).toBe(true); sim.send({ k: 'muro', s: s.id, op: 'conservar' }); sim.flush(); expect(s.def.quarry).toBe(false); expect(quarryAt(sim, s)).toBe(-1); });
  test('reconstruir vuelve a abrir la obra sobre lo caído', () => { const { sim, s } = town(), k = sim.king(s.kingdom)!; stock(s); s.hungry = 0; s.pop = 80; complete(sim, s, EMPALIZADA); forsake(sim, s, 'paz'); for (const i of s.ring.t.slice(0, 6)) hitPart(sim, s, i, 1e9); sim.send({ k: 'muro', s: s.id, op: 'reconstruir' }); sim.flush(); fortMonth(sim, s, k); expect(s.def.st).toBe('obra'); expect(pending(sim, s).length + s.def.works.length).toBeGreaterThan(3); });
});

describe('la gente', () => {
  test('los muros en ruinas dan más miedo que los sanos', () => { const { sim, s } = town(), k = sim.king(s.kingdom)!; s.alarm = sim.tick; complete(sim, s, PIEDRA); const safe = fearGoal(sim, s, k); s.holes = s.ring.t.map((i) => ({ i, hp: 0 })); tally(s); s.def.st = 'abandonada'; expect(fearGoal(sim, s, k)).toBeGreaterThan(safe); });
  test('haber visto los muros en pie se recuerda', () => { const { sim, s } = town(); expect(pride(sim, s)).toBe(0); for (const p of sim.mem(s.id).filter((q) => sim.adult(q)).slice(0, 8)) remember(sim, p, 'muralla', { set: s }); expect(pride(sim, s)).toBeGreaterThan(0); });
  test('los barrios cuentan a todos los que tienen casa', () => { const { sim, s } = town(); complete(sim, s, PIEDRA); const l = sectors(sim, s); expect(l.reduce((a, q) => a + q.parts, 0)).toBe(s.ring.t.length); expect(l.reduce((a, q) => a + q.folk, 0)).toBe(sim.mem(s.id).filter((p) => !p.dead && p.home && sim.adult(p)).length); });
  test('la ficha se dibuja en cualquier estado', () => { const { sim, s } = town(), k = sim.king(s.kingdom)!, ok = () => expect(fortBox(sim, s, k)).not.toMatch(/undefined|NaN|\[object/); ok(); stock(s); begin(sim, s, TORREADA, 'prueba'); fortMonth(sim, s, k); ok(); complete(sim, s, PIEDRA); ok(); forsake(sim, s, 'guerra'); hitPart(sim, s, s.ring.t[0], 1e9); ok(); expect(hpAt(s, s.ring.t[0])).toBeLessThanOrEqual(fullHp(s, s.ring.t[0])); });
});

test('una partida de la versión 22 conserva su muralla en pie y pierde el edificio de la puerta', () => {
  const { sim, s } = town(); complete(sim, s, PIEDRA); const o = JSON.parse(toText(sim)), st = o.st ?? o, q = st.settlements.find((x: { id: number }) => x.id === s.id), b = st.buildings.find((x: { set: number }) => x.set === s.id); st.version = 22; b.type = 'muralla'; b.lvl = 2; for (const x of st.settlements) { delete x.def; x.ring = { t: x.ring.t, g: x.ring.g }; } for (const c of st.cultures) delete c.fort; q.wallsMax = 900; q.walls = 700;
  const m = fromText(JSON.stringify(o)), z = m.sett(s.id)!; expect(m.st.version).toBe(26); expect(m.st.buildings.some((x) => x.type === 'muralla')).toBe(false); expect(z.def.st).toBe('sostenida'); expect(z.ring.k.length).toBe(z.ring.t.length); expect(z.walls).toBeGreaterThan(0); expect(z.ring.a.length).toBeGreaterThan(0); expect(m.culture(z.culture)!.fort.way).toBeTruthy(); run(m, 60); sound(m);
});

test('un mundo entero avanza igual dos veces y sus murallas cuadran', () => {
  const go = () => { const sim = make('muros'); settle(sim); const s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0]; complete(sim, s, EMPALIZADA); forsake(sim, s, 'paz'); run(sim, 1500); sound(sim); return sim; }, a = go(), b = go(); expect(JSON.stringify(a.st)).toBe(JSON.stringify(b.st));
  for (const s of a.livingSetts()) { expect(s.ring.k.length).toBe(s.ring.t.length); expect(s.ring.y.length).toBe(s.ring.t.length); expect(s.walls).toBeLessThanOrEqual(s.wallsMax + 0.01); for (const h of s.holes) expect(s.ring.t).toContain(h.i); }
});
