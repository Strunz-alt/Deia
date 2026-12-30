import { A, ARMS, wantCls } from '../src/entities/gear';
import { blankMil } from '../src/politics/command';
import { startWar } from '../src/politics/war';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { P, S, type Army, type Kingdom, type Person, type Unit } from '../src/sim/state';
import { B } from '../src/world/biomes';
import { settleTile } from '../src/world/world';
import { raise, enrol } from '../src/military/units';
import { ROLE } from '../src/military/tables';

export interface Host { doc: string; roles: string[]; n?: number; /** Capacidad de mando del general, 0 a 100. */ gen?: number; xp?: number; disc?: number; coh?: number; food?: number; temper?: Partial<Record<'COU' | 'AGR' | 'AMB' | 'LOY', number>>; /** Cada quien con la armadura de su puesto, en vez de todos iguales. */ kit?: boolean }
/** Dos huestes frente a frente en un campo despejado (o con `wood`, en el monte), sin nadie más en guerra. */
export function arena(seed: number, one: Host, two: Host, o: { wood?: number; gap?: number; /** Un desfiladero: roca a los dos lados y siete casillas de paso. */ pass?: boolean } = {}): { sim: Sim; a: Army; b: Army; ka: Kingdom; kb: Kingdom } {
  const sim = legalCase('antiguo', seed), [ka, kb] = sim.livingKings(), w = startWar(sim, ka, kb, 'divina')!, gap = o.gap ?? 14; sim.st.off = ['rebeliones', 'plagas'];
  // Un claro lejos de los pueblos: suelo parejo, sin árboles ni animales que molesten.
  let bx = 0, by = 0, bd = -1; for (let y = 12; y < sim.w.h - 12; y += 2) for (let x = 20; x < sim.w.w - 20; x += 2) { const d = Math.min(...sim.livingSetts().map((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)))); if (d > bd) { bd = d; bx = x; by = y; } }
  for (let y = by - 12; y <= by + 12; y++) for (let x = bx - 20; x <= bx + 20; x++) { const i = sim.idx(x, y); if (!sim.w.owner[i]) { sim.w.biome[i] = B.PLAINS; sim.w.elev[i] = 120; settleTile(sim.w, i); sim.w.trees[i] = o.wood ?? 0; sim.w.bld[i] = 0; if (o.pass && Math.abs(y - by) > 3 && Math.abs(x - bx) < 5) { sim.w.biome[i] = B.SEA; sim.w.elev[i] = 60; } } } sim.invalidateRegions(); sim.st.animals.length = 0; sim.st.creatures.length = 0;
  const pool = sim.st.people.filter((p) => !p.dead && sim.adult(p) && sim.age(p) < 45 && ![ka.ruler, kb.ruler].includes(p.id) && !p.preg && !p.master); let c = 0;
  const host = (k: Kingdom, h: Host, x: number, side: number): Army => {
    k.mil = { ...blankMil(), doc: h.doc, docT: 0 }; for (const t of ['metalurgia', 'arqueria', 'equitacion', 'estrategia', 'construccion', 'domesticacion']) k.techs[t] ??= 0; const s = sim.sett(k.capital)!, units: Unit[] = [], men: Person[] = [], n = h.n ?? 16; for (const u of sim.st.units) if (u.kingdom === k.id) u.dead = 1;
    const a: Army = { id: sim.id(), kingdom: k.id, war: w.id, general: 0, from: s.id, target: 0, state: 'marcha', men: [], start: sim.tick, since: sim.tick, morale: 65, food: h.food ?? 400, battle: 0, lastFight: 0, size0: 0, ambushed: true, engine: 0, mark: -1, form: 0, duel: 1, goal: 'campal', why: '', eyes: null, ammo: 600, med: 0, dry: 0, camp: 0, bat: null, orderly: false, log: [], post: { x: bx, y: by } };
    const enter = (role: string, u?: Unit): Person => { const p = pool[c++], r = ROLE[role]; p.set = s.id; p.job = 'soldado'; p.army = a.id; p.unit = r.unit; p.weapon = 1; p.armor = h.kit ? wantCls(p, r.mail) : 1; p.arm = A[r.arms.find((q) => !ARMS[A[q]].cult) ?? r.arms[0]]; p.shield = ARMS[p.arm].two ? 0 : 1; p.hp = 100; p.hunger = 0; p.sick = 0; p.task = null; p.path = null; p.magic = ''; p.rank = 0; p.loyal = 80; p.unpaid = 0; p.skills[S.COMBAT] = 32; p.skills[S.LEAD] = 25; p.gen = Array(9).fill(50); p.traits = []; p.items = undefined; p.sk = undefined; p.rel = []; p.kills = 0; p.pers[P.AMB] = 45; p.pers[P.COU] = 60; p.x = x; p.y = by + (c % 7) - 3; if (u) enrol(sim, u, p); men.push(p); return p; };
    for (const role of h.roles) { const u = raise(sim, k, 0, s, role); u.army = a.id; for (let i = 0; i < n; i++) enter(role, u); u.lead = u.men[0]; u.aide = u.men[1]; u.sign = u.men[2]; u.n0 = n; u.xp = h.xp ?? 25; u.disc = h.disc ?? 60; u.coh = h.coh ?? 55; u.mor = 65; u.ord = 70; u.x = x; u.y = by; u.fx = -side; u.fy = 0; units.push(u); }
    const g = enter('pesada'), v = h.gen ?? 50; g.rank = 4; g.skills[S.LEAD] = v; g.skills[S.LORE] = v; g.skills[S.COMBAT] = Math.max(20, v * 0.6); g.gen = [50, 50, 50, v, v, v, v, 50, 50]; g.pers[P.CUR] = v; g.xp.soldado = v * 12; g.fame = v; g.bent = { impulsividad: (50 - v) * 0.8, prudencia: (v - 50) * 0.6, paciencia: (v - 50) * 0.6, disciplina: 0 }; g.pers[P.COU] = h.temper?.COU ?? 60; g.pers[P.AGR] = h.temper?.AGR ?? 50; g.pers[P.AMB] = h.temper?.AMB ?? 50; g.pers[P.LOY] = h.temper?.LOY ?? 60; a.general = g.id; k.mil.gen = g.id;
    a.men = men.map((p) => p.id); a.size0 = men.length; sim.st.armies.push(a); return a;
  };
  sim.st.armies.length = 0; const a = host(ka, one, bx - (gap >> 1), -1), b = host(kb, two, bx + (gap >> 1), 1); a.target = kb.capital; b.target = ka.capital; sim.st.rng = sim.rng.s; sim.reindex(); return { sim, a, b, ka, kb };
}
/** Corre hasta que una de las dos deje el campo. Devuelve 1 si aguanta la primera, -1 si aguanta la segunda, 0 si ninguna cedió. */
export function fight(q: ReturnType<typeof arena>, days = 90, each?: (day: number) => void): number {
  const { sim, a, b } = q; const out = (x: Army) => !sim.st.armies.includes(x) || x.state === 'retirada' || !x.men.length; for (let i = 0; i < days; i++) { sim.step(); each?.(i); const A0 = out(a), B0 = out(b); if (A0 !== B0) return A0 ? -1 : 1; if (A0) return 0; } return 0;
}
