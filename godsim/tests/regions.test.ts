import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { formParty, members, setOut } from '../src/myth/parties';
import { M, MYTHS } from '../src/myth/bestiary';
import { fromText, toText } from '../src/persistence/serialize';
import { RDEF, REGIONS } from '../src/regions/data';
import { chances, discover, lordOf, lure, nature, perilOf, regionAt, regionsMonth, spares, tie, visit } from '../src/regions/life';
import { regionLock } from '../src/regions/place';
import { legalCase } from '../src/sim/cases';
import { runCommand } from '../src/sim/commands';
import type { Sim } from '../src/sim/sim';
import { P, R, S, type Party } from '../src/sim/state';
import { B, BIOMES } from '../src/world/biomes';
import { post } from '../src/orgs/contracts';
import { make, run, settle } from './helpers';

const month = (sim: Sim, n = 1) => { for (let k = 0; k < n; k++) { sim.st.tick += 10; regionsMonth(sim); } };
/** Una región hecha a mano en un pueblo conocido. */
function wild(kind: keyof typeof RDEF): { sim: Sim; g: Sim['st']['regions'][number] } {
  const sim = legalCase('aldea', 7), s = sim.livingSetts()[0]; let at: [number, number] | null = null;
  if (kind === 'abismo') for (let i = 0; i < sim.w.biome.length; i++) { const x = i % sim.w.w, y = (i / sim.w.w) | 0; if (Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) > 20) sim.setBiome(i, B.SEA); }
  for (let y = 0; y < sim.w.h && !at; y++) for (let x = 0; x < sim.w.w && !at; x++) if (!regionLock(sim, kind, x, y)) at = [x, y]; expect(at, `sitio para ${kind}`).toBeTruthy(); runCommand(sim, { k: 'region', kind, x: at![0], y: at![1] }); return { sim, g: sim.st.regions[0] };
}

describe('regiones únicas y criaturas legendarias', () => {
  it('los mundos nuevos traen algunas, distintas entre sí y distintas de un mapa a otro', () => {
    const sets = ['uno', 'dos', 'tres', 'cuatro'].map((q) => make(q, 192, 144).st.regions.map((g) => g.kind)); for (const l of sets) { expect(l.length).toBeGreaterThan(1); expect(l.length).toBeLessThan(REGIONS.length); expect(new Set(l).size).toBe(l.length); } expect(new Set(sets.map((l) => [...l].sort().join())).size).toBeGreaterThan(1);
  });
  it.each(REGIONS.map((r) => r.id))('%s se reconoce: nombre, leyenda, terreno propio, recurso y criatura con historia', (kind) => {
    const { sim, g } = wild(kind), d = RDEF[kind], c = lordOf(sim, g)!; expect(d.names).toContain(g.name); expect(g.legend.length).toBeGreaterThan(20); expect(g.t.length).toBeGreaterThan(30); expect(nature(sim, g)).toBeGreaterThan(0.85); expect(regionAt(sim, g.t[3])).toBe(g);
    if (kind !== 'grifos' && kind !== 'dragon') expect(g.t.filter((i) => sim.w.biome[i] === d.main).length, BIOMES[d.main].name).toBeGreaterThan(g.t.length * 0.3);
    expect(c.sp).toBe(M[d.lord]); expect(c.name).not.toBe(''); expect(c.saga!.age).toBeGreaterThan(50); expect(d.pasts).toContain(c.saga!.past); expect(d.moods).toContain(c.saga!.mood); expect(perilOf(sim, g)).toBeGreaterThan(2);
  });
  it('dormida deja pasar; si le dañan la tierra despierta y va contra ese reino', () => {
    const { sim, g } = wild('titanes'), c = lordOf(sim, g)!, s = sim.livingSetts()[0], p = sim.mem(s.id)[0]; expect(spares(sim, c, p)).toBe(true); discover(sim, g, sim.king(s.kingdom), 'Un pastor'); g.harm[s.kingdom] = 120; month(sim); expect(c.saga!.awake).toBe(true); for (let k = 0; k < 40 && c.goal !== 'ataque'; k++) { g.harm[s.kingdom] = 90; month(sim); } expect(c.goal).toBe('ataque'); expect(c.aim).toBe(s.id); expect(sim.st.events.some((e) => e.s.includes('cobrarse el daño'))).toBe(true); expect(spares(sim, c, p)).toBe(false);
  });
  it('si la respetan puede pactar, y el pacto se rompe cuando le dañan la tierra', () => {
    const { sim, g } = wild('ancestral'), c = lordOf(sim, g)!, s = sim.livingSetts()[0], k = s.kingdom; g.known.push(k); c.saga!.mood = 'noble'; tie(c, k).v = 60; const keep = s.x; g.x = s.x + g.r + 8; g.y = s.y; for (let n = 0; n < 500 && tie(c, k).deal !== 'pacto'; n++) { tie(c, k).deal = ''; tie(c, k).v = 60; month(sim); } expect(tie(c, k).deal).toBe('pacto'); expect(keep).toBe(s.x); const calm = perilOf(sim, g, k); expect(calm).toBeLessThan(perilOf(sim, g, 999)); g.harm[k] = 80; month(sim); expect(tie(c, k).deal).toBe('');
  });
  it('comerciar cambia comida real por una pieza de la región', () => {
    const { sim, g } = wild('grifos'), c = lordOf(sim, g)!, s = sim.livingSetts()[0], k = sim.king(s.kingdom)!; g.known.push(k.id); g.x = s.x + g.r + 6; g.y = s.y; tie(c, k.id).deal = 'comercio'; tie(c, k.id).v = 5; g.stock = 3; s.stock[R.FOOD] = 5000; const ruler = sim.person(k.ruler)!, had = ruler.items?.length ?? 0; for (let n = 0; n < 12 && !g.taken; n++) month(sim); expect(g.taken).toBe(1); expect(s.stock[R.FOOD]).toBeLessThan(5000); expect(ruler.items!.length).toBe(had + 1); expect(ruler.items!.at(-1)!.from).toContain(g.name);
  });
  it('la muerte de su criatura deja un territorio sin dueña que un reino puede reclamar', () => {
    const { sim, g } = wild('dragon'), c = lordOf(sim, g)!, s = sim.livingSetts()[0]; c.hp = 0; sim.st.creatures = sim.st.creatures.filter((q) => q.hp > 0); month(sim); expect(g.state).toBe('huerfana'); expect(perilOf(sim, g)).toBeLessThan(5); expect(sim.st.events.some((e) => /queda sin/.test(e.s))).toBe(true); for (const i of g.t) sim.w.owner[i] = s.id; month(sim, 12); expect(g.claim).toBe(s.kingdom);
  });
  it('una región arrasada pierde su naturaleza, deja de dar su recurso y puede renacer', () => {
    const { sim, g } = wild('ancestral'), kept = [...g.t]; for (const i of kept) sim.setBiome(i, B.WASTE); month(sim, 16); expect(g.state).toBe('perdida'); expect(g.stock).toBe(0); for (const i of kept) sim.setBiome(i, B.MAGIC); month(sim, 70); expect(['viva', 'huerfana']).toContain(g.state); expect(g.stock).toBeGreaterThan(0);
  });
  it('el bosque ancestral avanza y el oasis de los espejismos cambia de lugar', () => {
    const a = wild('ancestral'), n = a.g.t.length; month(a.sim, 60); expect(a.g.t.length).toBeGreaterThan(n); const e = wild('espejismos'), seen = new Set<number>([e.g.spot]); for (let y = 0; y < 5; y++) { month(e.sim, 12); seen.add(e.g.spot); } expect(seen.size).toBeGreaterThan(1); expect(e.g.t.filter((i) => e.sim.w.biome[i] === B.OASIS).length).toBeLessThan(26);
  });
  it('las expediciones dependen de quién va, no siempre traen algo y quedan en la crónica', () => {
    let win = 0, empty = 0, hurtN = 0; for (let q = 0; q < 24; q++) { const sim = legalCase('aldea', 7 + q), s = sim.livingSetts()[0]; let at = [0, 0]; for (let y = 0; y < sim.w.h && !at[0]; y++) for (let x = 0; x < sim.w.w && !at[0]; x++) if (!regionLock(sim, 'espejismos', x, y)) at = [x, y]; runCommand(sim, { k: 'region', kind: 'espejismos', x: at[0], y: at[1] }); const g = sim.st.regions[0]; g.stock = 2; for (const p of sim.mem(s.id).slice(0, 30)) { p.pers[P.COU] = 95; p.pers[P.CUR] = 90; } const a = formParty(sim, s); if (!a) continue; const men = members(sim, a), low = chances(sim, men, g); for (const p of men) { p.skills[S.LORE] = 90; p.skills[S.COMBAT] = 80; } expect(chances(sim, men, g)).toBeGreaterThan(low); if (q % 2) for (const p of men) { p.skills[S.LORE] = p.skills[S.COMBAT] = 5; } setOut(sim, a, men, ['region', g.id, g.x, g.y]); visit(sim, a, men, sim.person(a.leader)!); expect(g.visits).toBe(1); if (g.taken) { win++; expect(a.stash!.some((i) => i.from.includes(g.name))).toBe(true); } else empty++; if (men.some((p) => p.dead || p.hp < 60)) hurtN++; expect(sim.st.events.some((e) => e.s.includes(g.name) && e.s.includes(a.name.replace('Los ', '')))).toBe(true); } expect(win).toBeGreaterThan(3); expect(empty).toBeGreaterThan(1); expect(hurtN).toBeGreaterThan(0);
  });
  it('volver sin nada no llena la crónica, y lo agotado deja de atraer', () => {
    const sim = legalCase('aldea', 7), s = sim.livingSetts()[0]; let at = [0, 0]; for (let y = 0; y < sim.w.h && !at[0]; y++) for (let x = 0; x < sim.w.w && !at[0]; x++) if (!regionLock(sim, 'espejismos', x, y)) at = [x, y]; runCommand(sim, { k: 'region', kind: 'espejismos', x: at[0], y: at[1] }); const g = sim.st.regions[0]; g.stock = 0;
    const men = sim.mem(s.id).filter((p) => sim.adult(p)).slice(0, 5); const a: Party = { id: sim.id(), name: 'Los Faroles', leader: men[0].id, men: men.map((p) => p.id), from: s.id, goal: 'region', aim: g.id, x: g.x, y: g.y, since: 0, food: 9, gold: 0, fame: 0, slain: 0, dug: 0 }; expect(lure(sim, g, a)).toBe(1);
    const from = sim.st.events.length; for (let i = 0; i < 30; i++) { for (const p of men) { p.hp = 100; p.skills[S.COMBAT] = 95; p.skills[S.LORE] = 95; } a.aim = g.id; a.plan = { food: 9, prep: 1, risk: 0, potions: 0 }; visit(sim, a, men.filter((p) => !p.dead), men[0]); }
    const l = sim.st.events.slice(from).filter((e) => /mapas y relatos|manos vacías/.test(e.s)); expect(l.filter((e) => e.imp >= 3).length).toBeLessThanOrEqual(1); expect(l.length).toBeLessThanOrEqual(2); expect(g.idle!.n).toBeGreaterThan(10); expect(l.some((e) => /^\d+ partidas vuelven/.test(e.s))).toBe(true);
    expect(lure(sim, g, a)).toBe(0); sim.st.tick += TPY * 9; expect(lure(sim, g, a)).toBeLessThan(0.1); expect(lure(sim, g, { ...a, been: undefined })).toBe(1);
  });
  it('un pueblo puede encargar una expedición con su propio oro', () => {
    const { sim, g } = wild('titanes'), s = sim.livingSetts()[0]; s.fisc[R.GOLD] = 20; const k = post(sim, s, { kind: 'region', aim: g.id, x: g.x, y: g.y, why: 'x' }, 8, 7); expect(k).toBeTruthy(); expect(s.fisc[R.GOLD]).toBe(12);
  });
  it('las noticias nombran sólo lo que existe, y el mundo guardado sigue igual', () => {
    const sim = make('uno', 160, 120); settle(sim, [0, 1]); run(sim, TPY * 8); const names = new Set(REGIONS.flatMap((r) => r.names)), real = new Set(sim.st.regions.map((g) => g.name)); for (const e of sim.st.events) for (const n of names) if (e.s.includes(n)) expect(real.has(n), n).toBe(true);
    const b = fromText(toText(sim)); run(sim, 150); run(b, 150); expect(toText(b)).toBe(toText(sim));
  });
  it('las especies nuevas tienen hábitat, botín o función, y las legendarias no aparecen sueltas', () => { for (const id of ['titan', 'leviatan', 'igneo', 'esfinge']) expect(MYTHS[M[id]].weight).toBe(0); for (const id of ['gusano', 'manticora', 'yeti', 'lagarto', 'driade', 'salamandra']) expect(MYTHS[M[id]].home.length).toBeGreaterThan(0); });
});
