import { describe, expect, it } from 'vitest';
import { SCARCE, wildCap } from '../src/ai/animals';
import { COSMOS } from '../src/culture/cosmos';
import { TPY } from '../src/core/calendar';
import { ARMS, armsOf, SUITS, suitsOf } from '../src/entities/gear';
import { arm } from '../src/entities/gear';
import { ANIMALS } from '../src/entities/species';
import { recovery } from '../src/entities/life';
import { snapshot } from '../src/persistence/serialize';
import { migrate } from '../src/persistence/migrate';
import { legalCase } from '../src/sim/cases';
import { valley } from '../src/sim/scenario';
import { R } from '../src/sim/state';
import { muster, startWar } from '../src/politics/war';
import { ARIETE, make } from '../src/siege/engines';
import { batter, markOf } from '../src/siege/machines';
import { hpAt, hitPart } from '../src/siege/walls';
import { openings, rim, sealed, trace } from '../src/politics/ring';
import { newsPanel } from '../src/ui/news';
import { walkable } from '../src/world/biomes';
import { make as world, run } from './helpers';

describe('arsenal', () => {
  it('cada cultura tiene cinco armas y tres armaduras distintas, con cifras propias', () => {
    const seen = new Set<string>(); for (const c of COSMOS) {
      const l = armsOf(c.id), u = suitsOf(c.id); expect(l.length, c.id).toBeGreaterThanOrEqual(5); expect(u.length, c.id).toBeGreaterThanOrEqual(3); expect(new Set(l.map((i) => ARMS[i].fam)).size, c.id).toBeGreaterThanOrEqual(4); expect(new Set(u.map((i) => SUITS[i].cls)).size, c.id).toBe(3);
      for (const i of l) { const a = ARMS[i], k = [a.dmg, a.reach, a.slow, a.acc, a.pierce, a.wt, a.dur, a.kind].join(); expect(seen.has(k), a.name).toBe(false); seen.add(k); expect(a.cost.length, a.name).toBeGreaterThan(0); }
      for (const i of u) expect(SUITS[i].cost.length).toBeGreaterThan(0); expect(new Set(u.map((i) => JSON.stringify(SUITS[i].look))).size).toBe(u.length);
    }
  });
  it('armar a alguien gasta los materiales de la ciudad, y sin materiales no hay arma', () => {
    const sim = legalCase('militar', 3), s = sim.livingSetts()[0], p = sim.mem(s.id).find((q) => !q.dead && sim.adult(q) && !q.army)!; const bare = () => { p.arm = p.weapon = p.armor = p.suit = p.shield = 0; p.alt = undefined; }; for (let r = 0; r < s.stock.length; r++) s.stock[r] = 60;
    p.job = 'soldado'; bare(); const sum = () => s.stock.reduce((a, b) => a + b, 0), had = sum(); arm(sim, p, s, 'todo', s.stock); expect(p.weapon).toBeGreaterThan(0); expect(sum()).toBeLessThan(had); bare(); s.stock.fill(0); arm(sim, p, s, 'todo', s.stock); expect(p.weapon).toBe(0);
  });
});

describe('noticias', () => {
  it('apagarlas no cambia el mundo: sólo deja de contarlo', () => {
    const go = (mute: boolean) => { const sim = legalCase('politica', 5); if (mute) { sim.send({ k: 'aviso', f: 'todo', v: 0 }); sim.flush(); } run(sim, 240); return sim; }, a = go(false), b = go(true), bare = (s: typeof a) => { const o = JSON.parse(JSON.stringify(s.st)); delete o.press; return JSON.stringify(o); };
    expect(a.st.press.news.length).toBeGreaterThan(b.st.press.news.length); expect(b.st.press.hush).toBe(true); expect(b.st.events.length).toBeGreaterThan(0); expect(bare(b) === bare(a)).toBe(true);
    expect(newsPanel(b, {} as never, () => '')).toContain('apagadas'); const n = b.st.press.news.length; b.send({ k: 'aviso', f: 'todo', v: 1 }); b.flush(); expect(b.st.press.hush).toBe(false); run(b, 360); expect(b.st.press.news.length).toBeGreaterThan(n);
  });
});

describe('fauna', () => {
  it('hay pocos animales, no se disparan y las especies no desaparecen todas', () => {
    const sim = world('fauna2'); const kinds = () => { const c = ANIMALS.map(() => 0); for (const a of sim.st.animals) if (a.hp > 0) c[a.sp]++; return c; }, k0 = kinds().filter((n) => n).length; expect(k0).toBeGreaterThan(5); let top = 0; for (let i = 0; i < 12; i++) { run(sim, 60); top = Math.max(top, sim.st.animals.filter((a) => !a.owner).length); }
    expect(top).toBeLessThanOrEqual(Math.max(wildCap(sim) * 1.3, ANIMALS.length * (SCARCE + 1)) + 4); expect(kinds().filter((n) => n).length).toBeGreaterThanOrEqual(k0 - 2); expect(SCARCE).toBeGreaterThan(2);
  });
});

describe('demografía', () => {
  it('una ciudad sana crece y edifica; con hambre, casi no', () => {
    const a = valley(100, { seed: 3, room: 2, popCap: 1500 }), s = a.livingSetts()[0]; const n = a.st.people.length, h = a.st.buildings.length; run(a, TPY * 5); expect(a.st.people.length).toBeGreaterThan(n * 1.25); expect(a.st.buildings.length).toBeGreaterThan(h);
    s.hungry = 0; s.plague = 0; s.alarm = -999; s.peak = s.pop; const calm = recovery(a, s); s.peak = s.pop * 2; expect(recovery(a, s)).toBeGreaterThan(calm); s.hungry = 60; expect(recovery(a, s)).toBeLessThanOrEqual(calm); s.plague = 1; expect(recovery(a, s)).toBeLessThan(calm);
  });
});

describe('murallas por tramos', () => {
  const field = (seed: number) => { const sim = legalCase('republica', seed), [x, y] = sim.livingKings(); sim.send({ k: 'norma', id: 'pactos', on: false }); sim.flush(); const w = startWar(sim, x, y, 'divina')!, a = muster(sim, x, w, w.d)!, t = sim.sett(a.target)!; t.walls = t.wallsMax = 900; t.holes = []; trace(sim, t); a.state = 'asedio'; a.goal = 'asalto'; sim.st.machines.length = 0; return { sim, a, t, x }; };
  it('se cae sólo el tramo golpeado y los de al lado siguen enteros', () => {
    const { sim, t } = field(5), i = t.ring.t.find((q) => !t.ring.g.includes(q))!, full = t.ring.t.map((q) => hpAt(t, q)); hitPart(sim, t, i, 100); expect(hpAt(t, i)).toBeLessThan(full[t.ring.t.indexOf(i)]); expect(sealed(sim, t)).toBe(true); hitPart(sim, t, i, 1e6); expect(openings(sim, t)).toEqual([i]); for (const q of t.ring.t) if (q !== i) expect(hpAt(t, q)).toBe(full[t.ring.t.indexOf(q)]); expect(t.walls).toBeGreaterThan(800); expect(t.walls).toBeLessThan(900);
  });
  it('la tropa concentra los golpes en el sector elegido, y a mano rinde mucho menos que con ariete', () => {
    const { sim, a, t, x } = field(6), W = sim.w.w, dir = 1; let cx = t.x + rim(sim, t, dir, 0) + 1; while (!walkable(sim.w.biome[sim.idx(cx, t.y)])) cx++; const men = a.men.map((id) => sim.person(id)!); men.forEach((p, i) => { p.x = cx; p.y = t.y - 2 + (i % 5); p.hp = 100; p.weapon = 2; }); sim.reindex(); sim.pgrid.rebuild(sim.st.people); const m = markOf(sim, a, t); expect(t.ring.t).toContain(m);
    for (let d = 0; d < 6; d++) batter(sim, a, t, men, 1); const hurt = t.holes.length; expect(hurt).toBeGreaterThan(0); expect(hurt).toBeLessThan(t.ring.t.length / 3); for (const h of t.holes) expect(Math.hypot((h.i % W) - (m % W), ((h.i / W) | 0) - ((m / W) | 0))).toBeLessThan(9); expect(sealed(sim, t)).toBe(true); expect(make(sim, ARIETE, x.id, cx, t.y, { army: a.id }).hp).toBeGreaterThan(0);
  });
});

it('una partida de la versión anterior gana arsenal, tramos y noticias sin perder nada', () => {
  const sim = legalCase('militar', 3), o = JSON.parse(JSON.stringify(sim.st)); o.version = 19; for (const p of [...o.people, ...o.graves]) delete p.suit; for (const c of o.cultures) delete c.know; for (const a of o.armies) delete a.mark; for (const s of o.settlements) delete s.yard; delete o.press.hush; for (const m of o.press.media) delete m.told;
  const n = migrate(o); expect(n.version).toBe(sim.st.version); expect(n.people.every((p) => p.suit === 0)).toBe(true); expect(n.cultures.every((c) => Array.isArray(c.know))).toBe(true); expect(n.settlements.every((s) => Array.isArray(s.yard))).toBe(true); expect(n.press.hush).toBe(false); expect(snapshot(sim)).toBeTruthy(); expect(R.WEAPONS).toBe(7);
});
