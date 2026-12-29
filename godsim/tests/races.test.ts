import { describe, expect, it } from 'vitest';
import { goTo } from '../src/ai/move';
import { COSMO, PEOPLES_OF, RITES } from '../src/culture/cosmos';
import { landAt, pickCosmos } from '../src/culture/culture';
import { PEOPLE, PEOPLES, WAYS_OF_LIFE } from '../src/culture/peoples';
import { BODY } from '../src/render/art/bodies';
import { buildingsOf, findSite, planBuilding } from '../src/economy/buildings';
import { brawn } from '../src/economy/jobs';
import { AT_HOME, fitness, rations, toll } from '../src/entities/adapt';
import { A, ARMS, SUITS, armsOf, suitsOf } from '../src/entities/arsenal';
import { broodMonth } from '../src/entities/brood';
import { chooseArm, chooseSuit } from '../src/entities/gear';
import { CLANS, RACE, SPECIES, childAge, kindred } from '../src/entities/races';
import { personName } from '../src/entities/names';
import { LAW } from '../src/law/catalog';
import { fromText, toText } from '../src/persistence/serialize';
import { genesis } from '../src/sim/genesis';
import { relOf } from '../src/politics/diplomacy';
import { roster, uncanny } from '../src/sim/peopling';
import { JOBS, R, type Person } from '../src/sim/state';
import { B, isDeepWater } from '../src/world/biomes';
import { hashSeed } from '../src/core/rng';
import { make, run, sound } from './helpers';

const opts = (seed: string, w = 96, h = 72) => ({ seed: hashSeed(seed), w, h, shape: 'continentes' as const, land: 0.5, warmth: 0, name: 'x', popCap: 1200 }), ALL = SPECIES.map((_, i) => i), sp = (k: string) => RACE[k];
const live = (sim: ReturnType<typeof make>) => sim.st.people.filter((p) => !p.dead);

describe('datos de las razas', () => {
  it('las 45 están completas: cuerpo, nombres, culturas, armas y armaduras', () => {
    expect(SPECIES.length).toBe(45); for (const c of Object.keys(CLANS)) expect(SPECIES.some((d) => d.clan === c)).toBe(true); const sim = make('datos', 32, 32);
    for (const i of ALL) {
      const d = SPECIES[i]; if (i > 3) expect(BODY[i], d.key).toBeDefined(); expect(personName(sim.rng, i, 1).length, d.key).toBeGreaterThan(1); expect(PEOPLES_OF(i).length, d.key).toBeGreaterThanOrEqual(3);
      const arms = ARMS.filter((a) => a.race === d.key), suits = SUITS.filter((s) => s.race === d.key); expect(arms.length, d.key).toBeGreaterThanOrEqual(5); expect([...new Set(suits.map((s) => s.cls))].sort(), d.key).toEqual([1, 2, 3]); expect(new Set(arms.map((a) => a.fam)).size, d.key).toBeGreaterThanOrEqual(4);
    }
  });
  it('ninguna es otra con distinta piel: todas difieren en el cuerpo y en lo que cambia la simulación', () => {
    const body = (i: number) => { const b = BODY[i]!; return [b.dim, b.head, b.legs, b.ears, b.horns, b.tail, b.wings, b.mark, b.beard, b.shell, b.halo, b.tusk].join('|'); }, bio = (i: number) => { const d = SPECIES[i]; return [d.life, d.adult, d.fertility, d.speed, d.hp, d.str, d.tmin, d.tmax, d.eat, d.food, d.breed, d.climb, d.size].join('|'); };
    expect(new Set(ALL.slice(4).map(body)).size).toBe(41); expect(new Set(ALL.map(bio)).size).toBe(45);
  });
  it('las culturas citan leyes, oficios y armas que existen, y dentro de una raza no son iguales', () => {
    for (const p of PEOPLES) { for (const l of [...p.laws, ...Object.keys(p.lean)]) expect(LAW[l], `${p.id} ${l}`).toBeDefined(); for (const j in p.gift) expect(JOBS).toContain(j); expect(A[p.arm], p.id).toBeDefined(); expect(armsOf(p.id)[0]).toBe(A[p.arm]); expect(suitsOf(p.id).length).toBe(3); expect(RITES[p.id], p.id).toBeDefined(); expect(WAYS_OF_LIFE[p.way]).toBeDefined(); expect(COSMO[p.id]).toBe(p); }
    for (const d of SPECIES) { const l = PEOPLES.filter((p) => p.race === d.key); expect(new Set(l.map((p) => p.way)).size, d.key).toBe(l.length); expect(new Set(l.map((p) => p.arm)).size, d.key).toBe(l.length); expect(new Set(l.map((p) => `${p.style.form}${p.style.wall}${p.style.roof}`)).size, d.key).toBe(l.length); }
  });
  it('la tierra decide qué cultura nace', () => { const sim = make('tierras'); const seen = new Set<string>(); for (let y = 8; y < 76; y += 6) for (let x = 8; x < 104; x += 6) if (!isDeepWater(sim.w.biome[sim.idx(x, y)])) { const c = pickCosmos(sim, sp('drow'), x, y); expect(PEOPLE[c]?.race).toBe('drow'); seen.add(c); void landAt; } expect(seen.size).toBeGreaterThanOrEqual(3); });
});

describe('vida de cada raza', () => {
  // En tandas: cada una funda su pueblo sola, en un mundo suyo.
  for (let t = 0; t < 9; t++) it(`fundan, comen, trabajan y edifican (tanda ${t + 1})`, () => {
    for (const i of ALL.slice(t * 5, t * 5 + 5)) {
      const d = SPECIES[i], sim = genesis(opts('fundar' + (i % 3)), [i]); run(sim, 120 * 4); const s = sim.livingSetts()[0]; expect(s, d.key).toBeDefined(); expect(s.sp).toBe(i); expect(PEOPLES_OF(i).some((q) => q.id === sim.culture(s.culture)!.cosmos) || i < 4, d.key).toBe(true);
      expect(s.bld.length, d.key).toBeGreaterThan(0); // Cada casa aloja a catorce: a esta altura con una alcanza.
       expect(s.fit[i]).toBeGreaterThan(0.2); expect(live(sim).length, d.key).toBeGreaterThan(6); expect(live(sim).every((p) => p.sp === i)).toBe(true); expect(live(sim).some((p) => p.job !== 'ninguno'), d.key).toBe(true); sound(sim);
      if (d.eat === 0) expect(live(sim).every((p) => p.hunger < 1), d.key).toBe(true);
    }
  }, 60000);
  it('cada una nace a su manera: taller con piedra, rito que levanta muertos, colmena con reinas', () => {
    const go = (k: string, prep: (sim: ReturnType<typeof make>) => void) => { const sim = genesis(opts('nacer'), [sp(k)]); run(sim, 120 * 3); const s = sim.livingSetts()[0]; prep(sim); s.housing = 400; const before = sim.st.counters.births; for (let m = 0; m < 80; m++) broodMonth(sim, s, sim.mem(s.id).filter((p) => !p.dead)); return { sim, s, n: sim.st.counters.births - before }; };
    const g = go('golem', (sim) => { sim.livingSetts()[0].stock[R.STONE] = 5000; for (const p of live(sim)) if (sim.adult(p)) p.job = 'artesano'; }); expect(g.n).toBeGreaterThan(0); expect(g.s.stock[R.STONE]).toBeLessThan(5000);
    const none = go('golem', (sim) => { sim.livingSetts()[0].stock[R.STONE] = 0; }); expect(none.n).toBe(0);
    const h = go('insectoide', (sim) => { sim.livingSetts()[0].stock[R.FOOD] = 9000; }); const moms = new Set(live(h.sim).filter((p) => p.mother && h.sim.tick === p.born).map((p) => p.mother)); expect(h.n).toBeGreaterThan(4); expect(moms.size).toBeLessThanOrEqual(3);
    const sk = go('esqueleto', (sim) => { const s = sim.livingSetts()[0]; for (const p of live(sim)) if (sim.adult(p)) p.job = 'sacerdote'; const dead = live(sim)[0]; sim.st.graves.push({ ...structuredClone(dead), id: 9e6, sp: 0, name: 'Aurelio', dead: sim.tick, cause: 'vejez', set: s.id } as Person); }); expect(sk.n).toBeGreaterThan(0); expect(live(sk.sim).some((p) => p.name === 'Aurelio' && p.sp === sp('esqueleto'))).toBe(true);
  });
  it('la comida, la fuerza y el lugar pesan distinto', () => {
    const sim = genesis(opts('cuerpos'), [sp('humano')]); run(sim, 60); const p = live(sim)[0], as = (k: string) => ({ ...p, sp: sp(k) }) as Person; expect(rations(as('vampiro'), R.BREAD)).toBeLessThan(rations(as('humano'), R.BREAD)); expect(brawn({ ...as('ogro'), job: 'minero' } as Person)).toBeGreaterThan(brawn({ ...as('hada'), job: 'minero' } as Person));
    const s = sim.livingSetts()[0]; s.fit[0] = 0.2; expect(toll(s, 0)).toBeLessThan(0.85); s.fit[0] = 0.9; expect(toll(s, 0)).toBe(1);
    const best = (k: string, b: number) => { let hi = 0; for (let y = 4; y < 68; y += 4) for (let x = 4; x < 92; x += 4) if (sim.w.biome[sim.idx(x, y)] === b) hi = Math.max(hi, fitness(sim, sp(k), x, y)); return hi; }; expect(best('elfo_silvano', B.FOREST)).toBeGreaterThanOrEqual(AT_HOME); expect(childAge(sp('titan'))).toBeGreaterThan(childAge(sp('rata')));
  });
  it('quien nada o vuela cruza el agua sin barco; quien no, no', () => {
    const sim = make('cruce', 40, 24), w = sim.w; for (let y = 0; y < 24; y++) for (let x = 0; x < 40; x++) { w.biome[sim.idx(x, y)] = x > 14 && x < 25 ? B.SEA : B.PLAINS; sim.touch(sim.idx(x, y)); } sim.regions();
    for (const [k, ok] of [['triton', true], ['arpia', true], ['espectro', true], ['enano', false], ['centauro', false]] as [string, boolean][]) { sim.send({ k: 'gente', x: 8, y: 12, sp: sp(k), n: 1 }); sim.flush(); const p = sim.st.people.at(-1)!; expect(goTo(sim, p, 32, 12), k).toBe(ok); p.army = 5; p.path = null; expect(goTo(sim, p, 32, 12), k).toBe(false); if (ok) { p.ford = 1; expect(goTo(sim, p, 32, 12), k).toBe(true); } }
  });
  it('un pueblo de nadadores edifica casas en el agua y ninguno más lo hace', () => {
    const sim = genesis(opts('agua'), [sp('sirenido')]); run(sim, 120 * 2); const s = sim.livingSetts()[0]; let wet = 0; for (let y = s.y - 6; y <= s.y + 6; y++) for (let x = s.x - 6; x <= s.x + 6; x++) { const i = sim.idx(x, y); if (sim.w.bld[i] || (x === s.x && y === s.y)) continue; sim.w.owner[i] = s.id; sim.w.biome[i] = x !== s.x ? B.SEA : B.PLAINS; }
    const tries = (): number => { let n = 0; for (let k = 0; k < 60; k++) { const i = findSite(sim, s, 'casa'); if (i >= 0 && isDeepWater(sim.w.biome[i])) n++; } return n; }; wet = tries(); expect(wet).toBeGreaterThan(0); s.fit[0] = 0.8; expect(tries()).toBe(0);
  });
});

describe('convivencia, armas y guardado', () => {
  it('las tropas llevan el arsenal de su raza', () => {
    for (const k of ['drow', 'minotauro', 'sahuagin']) { const sim = genesis(opts('armas'), [sp(k)]); run(sim, 120 * 2); const s = sim.livingSetts()[0], kd = sim.king(s.kingdom)!, c = sim.culture(s.culture)!; c.ripe = 90; for (const t of ['metalurgia', 'acero', 'arqueria', 'ingenieria']) kd.techs[t] = 1; const got = new Set<string | undefined>(), wear = new Set<string | undefined>();
      for (const p of sim.mem(s.id).filter((q) => sim.adult(q) && !q.dead)) { p.job = 'soldado'; for (const u of [0, 1, 3] as const) { p.unit = u; got.add(ARMS[chooseArm(sim, p, kd)].race); } p.armor = 0; const [cls, i] = chooseSuit(sim, p, kd, () => true); if (cls) wear.add(SUITS[i].race); } expect(got.has(k), k).toBe(true); expect(wear, k).toEqual(new Set([k])); }
  });
  it('dos razas fundan una ciudad y conviven; sólo se casan las que son del mismo linaje', () => {
    const sim = genesis(opts('mezcla'), [sp('humano'), sp('enano'), sp('mediano')], { civs: 2, spread: 'mezcladas' }); run(sim, 120 * 8); const s = sim.livingSetts().find((q) => Object.keys(q.fit).length > 1); expect(s).toBeDefined(); expect(new Set(sim.mem(s!.id).filter((p) => !p.dead).map((p) => p.sp)).size).toBeGreaterThan(1); for (const p of live(sim)) { const q = p.spouse && sim.person(p.spouse); if (q) expect(kindred(p.sp, q.sp)).toBe(true); }
    expect(kindred(sp('drow'), sp('alto_elfo'))).toBe(true); expect(kindred(sp('enano'), sp('orco'))).toBe(false);
  }, 30000);
  it('la configuración reparte civilizaciones por frecuencia y cercanía', () => {
    const l = roster(7, [0, 1, 2], { civs: 9, weight: { 0: 0.4, 1: 1, 2: 2.5 } }); expect(l.length).toBe(9); expect(new Set(l).size).toBe(3); expect(roster(7, [0, 1, 2, 3], { civs: 2, weight: {} }).length).toBe(2); expect(roster(7, [5], { civs: 4 })).toEqual([5, 5, 5, 5]); expect(roster(7, [0, 1], {})).toEqual([0, 1]); expect(uncanny(sp('liche')) && uncanny(sp('golem')) && !uncanny(sp('felino'))).toBe(true);
    const gap = (spread: 'vecinas' | 'apartadas') => { const sim = genesis(opts('reparto', 160, 120), [0, 1, 3], { civs: 3, spread }), c = [0, 1, 3].map((q) => live(sim).find((p) => p.sp === q)!); return Math.max(...c.flatMap((a) => c.map((b) => Math.hypot(a.x - b.x, a.y - b.y)))); }; expect(gap('vecinas')).toBeLessThan(gap('apartadas'));
  });
  it('ninguna enemistad es fija: dos razas cualesquiera comercian y se amigan', () => {
    const sim = genesis(opts('trato'), [sp('elfo'), sp('orco')]); run(sim, 120 * 5); const [a, b] = sim.livingKings(); expect(a && b).toBeTruthy(); const q = relOf(a, b.id); q.op = relOf(b, a.id).op = 70; q.grudge = 0; q.met = sim.tick; run(sim, 120); expect(q.op).toBeGreaterThan(20); expect(q.war).toBe(0); // Un aprecio ganado no se borra por la raza.
  }, 20000);
  it('un mundo con razas de las cinco familias se guarda y sigue igual', () => {
    const sim = genesis(opts('guardar', 128, 96), ['goblin', 'draconido', 'esqueleto', 'insectoide', 'triton'].map(sp)); run(sim, 120 * 6); const two = fromText(toText(sim)); run(sim, 200); run(two, 200); expect(JSON.stringify(two.st.people.map((p) => [p.id, p.x, p.y, p.sp, p.hp]))).toBe(JSON.stringify(sim.st.people.map((p) => [p.id, p.x, p.y, p.sp, p.hp]))); sound(sim);
    const s = sim.livingSetts()[0]; s.stock.fill(400); expect(planBuilding(sim, s, 'casa') || buildingsOf(sim, s, 'casa').length).toBeTruthy();
  }, 40000);
});
