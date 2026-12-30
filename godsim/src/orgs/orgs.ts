import { prose } from '../history/prose';
import type { Sim } from '../sim/sim';
import type { Item, Kingdom, Org, Person, Settlement } from '../sim/state';
import { fullName } from '../entities/life';
import { contractsMonth } from './contracts';
import { guildMonth } from './guilds';
import { schoolMonth } from '../juris/schools';
import { worksMonth } from '../juris/works';
import { creedMonth, regimeMonth } from './thinkers';

/** Organizaciones: grupos con nombre, sede, gente, caja, prestigio, reglas e historia propia. Cada clase agrega su módulo. */
export const orgById = (sim: Sim, id: number | undefined): Org | undefined => (id ? sim.st.orgs.find((o) => o.id === id) : undefined);
export const living = (sim: Sim, kind: Org['kind']): Org[] => sim.st.orgs.filter((o) => o.kind === kind && !o.dead);
export const folk = (sim: Sim, o: Org): Person[] => o.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead);
export const chron = (sim: Sim, o: Org, s: string): void => { o.log.push({ t: sim.tick, s: prose(s) }); if (o.log.length > 40) o.log.splice(2, 1); };
export const like = (o: Org, id: number, d: number): number => (o.rel[id] = Math.max(-100, Math.min(100, (o.rel[id] ?? 0) + d)));

export function newOrg(sim: Sim, kind: Org['kind'], name: string, set: number, head: Person, idea: string): Org {
  const o: Org = { id: sim.id(), kind, name, born: sim.tick, dead: 0, set, founder: head.id, head: head.id, men: [head.id], gold: 0, rep: 20, items: [], log: [], rel: {}, idea, branches: [], done: 0, failed: 0, lost: 0, inc: 0, out: 0, broke: 0, patron: 0, foe: 0, works: [] }; sim.st.orgs.push(o);
  // Las muertas quedan como memoria; las más viejas y sin obra se olvidan.
  if (sim.st.orgs.length > 90) { const i = sim.st.orgs.findIndex((q) => q.dead && !q.works.length && !sim.st.texts.some((w) => w.org === q.id)); if (i >= 0) sim.st.orgs.splice(i, 1); } return o;
}
/** Fin de una organización. Devuelve lo que tenía guardado. */
export function close(sim: Sim, o: Org, why: string): Item[] { o.dead = Math.max(1, sim.tick); chron(sim, o, why); const l = o.items; o.items = []; o.men = []; o.branches = []; for (const q of sim.st.orgs) delete q.rel[o.id]; return l; }
/** Elige quién sigue cuando falta la cabeza. */
export function heir(sim: Sim, o: Org, fit: (p: Person) => number, word: string): Person | undefined {
  const cur = sim.person(o.head); if (cur && !cur.dead && o.men.includes(cur.id)) return cur; const l = folk(sim, o); if (!l.length) return undefined;
  const n = l.reduce((a, b) => (fit(b) > fit(a) ? b : a)); o.head = n.id; n.fame += 5; chron(sim, o, `${fullName(n)} queda ${word}.`); sim.bio(n, `Quedó ${word} de ${o.name}.`); return n;
}
/** Manda al destierro a alguien por lo que enseña. Se instala en el reino en paz más cercano al que pueda llegar a pie. */
export function exile(sim: Sim, k: Kingdom, p: Person): Settlement | undefined {
  const to = sim.livingSetts().filter((s) => s.kingdom !== k.id && !sim.atWar(s.kingdom, k.id)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0], reg = sim.regions(); if (!to || p.army || p.office || p.exp || p.party !== 0 || sim.sett(p.set)?.kingdom !== k.id || reg[sim.idx(to.x, to.y)] !== reg[sim.idx(p.x, p.y)]) return undefined;
  p.set = to.id; p.home = 0; p.job = 'ninguno'; p.task = null; p.path = null; sim.bio(p, `${p.sex ? 'Desterrado' : 'Desterrada'} por sus ideas, se instaló en ${to.name}.`); return to;
}
export function orgMonth(sim: Sim): void {
  contractsMonth(sim); for (const o of [...sim.st.orgs]) if (!o.dead) { o.men = o.men.filter((id) => { const p = sim.person(id); return !!p && !p.dead; }); if (o.kind === 'aventureros') guildMonth(sim, o); else if (o.kind === 'derecho') schoolMonth(sim, o); else creedMonth(sim, o); } worksMonth(sim); for (const k of sim.livingKings()) regimeMonth(sim, k);
}
