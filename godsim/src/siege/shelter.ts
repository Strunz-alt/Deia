import { TPY } from '../core/calendar';
import { resettle } from '../divine/realm';
import { buildingsOf, HOUSE_CAP } from '../economy/buildings';
import { fullName } from '../entities/life';
import { SPECIES } from '../entities/species';
import { cash } from '../law/legal';
import { remember } from '../mind/memory';
import { manual } from '../player/me';
import { threat } from '../politics/defense';
import { enclosed } from '../politics/ring';
import type { Sim } from '../sim/sim';
import { P, type Building, type Kingdom, type Person, type Settlement } from '../sim/state';
import { KINDS, made } from './forts';
import { cultFort } from './fortify';
import { fullHp, hpAt, kindAt } from './walls';

/**
 * Lo que los muros le hacen a la gente: el miedo cuando faltan, los reclamos, quién se va, quién se muda a la parte
 * segura y quién queda contra las ruinas, los guardias que paga cada uno y lo que se recuerda de ellos.
 */
const W = 8, cheb = (a: { x: number; y: number }, x: number, y: number) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y));
/** Parte de los adultos que recuerda en persona los muros en pie. */
export function pride(sim: Sim, s: Settlement): number { let n = 0, all = 0; for (const p of sim.mem(s.id)) if (!p.dead && sim.adult(p)) { all++; if (p.mem.some((m) => m.k === 'muralla')) n++; } return all ? n / all : 0; }
/** Cuánto miedo da vivir así: el peligro que hay por lo que falta para estar a cubierto. */
export function fearGoal(sim: Sim, s: Settlement, k: Kingdom): number {
  const d = s.def, f = cultFort(sim, s), t = threat(sim, s, k), had = d.st !== 'ninguna' || d.old.length > 0, safe = s.walls > 0 ? (s.walls / Math.max(1, s.wallsMax)) * (0.45 + (s.wallsMax / 1700) * 0.55) : 0, arms = Math.min(0.5, (sim.mem(s.id).filter((p) => !p.dead && !p.army && (p.job === 'soldado' || p.job === 'guardia')).length / Math.max(1, s.adults)) * 3.2);
  // Quien nunca tuvo muros ni los espera no los extraña: mira a sus soldados.
  return Math.max(0, Math.min(100, t * 105 * (1 - safe) * (1 - arms) * (had ? 1 : 0.35 + f.v / 160) + (d.st === 'abandonada' && t > 0.15 ? 14 : 0) + (sim.tick - s.alarm < TPY ? 12 : 0) - 8));
}
/** Sectores de la ciudad por rumbo: qué los cubre, quién vive y con cuánto. */
export interface Sector { name: string; folk: number; wealth: number; parts: number; up: number; kind: number; out: number }
const NAMES = ['este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste', 'norte', 'noreste'];
const wedge = (s: Settlement, x: number, y: number) => (Math.round((Math.atan2(y - s.y, x - s.x) / Math.PI) * 4) + W) % W;
export function sectors(sim: Sim, s: Settlement): Sector[] {
  const l: Sector[] = NAMES.map((name) => ({ name, folk: 0, wealth: 0, parts: 0, up: 0, kind: 0, out: 0 })), w = sim.w.w; for (const i of s.ring.t) { const q = l[wedge(s, i % w, (i / w) | 0)], k = kindAt(s, i); q.parts++; if (k) { q.up += hpAt(s, i) / fullHp(s, i); q.kind = Math.max(q.kind, made(k) ? k : 0); } }
  for (const p of sim.mem(s.id)) { if (p.dead || !p.home || !sim.adult(p)) continue; const b = sim.buildings.get(p.home); if (!b) continue; const q = l[wedge(s, b.x, b.y)]; q.folk++; q.wealth += cash(p); if (s.ring.t.length && !enclosed(sim, s, sim.idx(b.x, b.y))) q.out++; } for (const q of l) q.wealth /= Math.max(1, q.folk); return l;
}
/** ¿Esa casa queda expuesta? Contra un tramo caído o sin levantar, o fuera del recinto. */
function exposed(sim: Sim, s: Settlement, b: Building, gaps: number[]): boolean { const w = sim.w.w; return !enclosed(sim, s, sim.idx(b.x, b.y)) || gaps.some((i) => cheb(b, i % w, (i / w) | 0) <= 4); }
const familyOf = (sim: Sim, p: Person): Person[] => { const q = p.spouse ? sim.person(p.spouse) : undefined, kids = [...new Set([...p.children, ...(q?.children ?? [])])].map((id) => sim.person(id)); return [p, q, ...kids].filter((o): o is Person => !!o && !o.dead && o.set === p.set && !o.army && !o.exp && (o === p || o === q || sim.age(o) < SPECIES[o.sp].adult)); };

/** Un mes de vida con los muros que hay. */
export function fearMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const d = s.def, { rng } = sim; d.fear += (fearGoal(sim, s, k) - d.fear) * 0.12; const had = d.st !== 'ninguna' || d.old.length > 0, ruler = sim.person(k.ruler), l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p));
  if (d.fear > 40) { const n = (d.fear - 40) / 60; if (d.st === 'abandonada' || s.breached) { s.loyalty = Math.max(0, s.loyalty - n * 0.8); k.legit = Math.max(0, k.legit - n * (s.id === k.capital ? 0.5 : 0.2)); } for (const p of l) if ((p.id + sim.tick) % 3 === 0) p.happy = Math.max(0, p.happy - n * 1.5); }
  // Reclamo: junta firmas quien más teme. Pesa en la decisión durante dos años.
  if (d.fear > 45 && had && d.st !== 'obra' && !d.order && sim.tick - d.plea > TPY * 3 && s.pop > 30 && rng.chance(0.15)) { const p = l.filter((q) => q.id !== k.ruler && !q.master).sort((a, b) => b.pers[P.SOC] + b.fame - a.pers[P.SOC] - a.fame || a.id - b.id)[0]; d.plea = sim.tick; if (p) { p.fame += 1; sim.log('reino', `${fullName(p)} encabeza un reclamo de los vecinos de ${s.name}: piden a ${ruler ? fullName(ruler) : 'quien gobierna'} que ${d.st === 'pausada' ? 'termine' : 'restaure'} las murallas.`, 2, { set: s.id, th: `m${s.id}`, who: [p.id, k.ruler].filter(Boolean) }); } }
  guardsFor(sim, s, k, l); if (d.fear > 42 && had && rng.chance(0.12)) flee(sim, s, l); if ((sim.tick / 10 | 0) % 12 === s.id % 12 && s.ring.t.length) shuffle(sim, s);
}
/** Quien tiene dinero paga guardias propios y con eso se siente mejor; si nadie puede, los vecinos patrullan por turnos y dejan su oficio. */
function guardsFor(sim: Sim, s: Settlement, k: Kingdom, l: Person[]): void {
  const d = s.def, was = d.priv, rich = l.filter((p) => p.gold > 6 && !p.master && p.id !== k.ruler).sort((a, b) => b.gold - a.gold || a.id - b.id).slice(0, 8); d.priv = d.fear > 38 && s.pop > MIN_WATCH ? Math.min(4, Math.floor(rich.length / 2)) : d.fear < 25 ? 0 : Math.min(d.priv, Math.floor(rich.length / 2)); if (!d.priv) { if (was) sim.log('economia', `Las familias ricas de ${s.name} despiden a sus guardias.`, 1, { set: s.id }); return; }
  if (!was) sim.log('economia', `Las murallas ya no alcanzan: ${rich[0].job === 'comerciante' ? 'los comerciantes' : 'las familias ricas'} de ${s.name} pagan ${d.priv === 1 ? 'un guardia propio' : `${d.priv} guardias propios`}.`, 2, { set: s.id, th: `m${s.id}`, who: [rich[0].id] });
  const men = l.filter((p) => p.job === 'guardia').slice(-d.priv); if (!men.length) return; const pay = 0.06 * men.length, each = pay / rich.length; for (const p of rich) p.gold -= each; for (const p of men) p.gold += pay / men.length;
}
const MIN_WATCH = 30;
/** Guardias que la ciudad suma por miedo: los que pagan los ricos o, si no hay quien pague, las patrullas de vecinos. */
export const patrols = (s: Settlement): number => s.def.priv || (s.def.fear > 45 && s.pop > MIN_WATCH ? 1 + Math.floor(s.adults / 60) : 0);
/** Las familias con dinero y los comerciantes se van a una ciudad mejor guardada de su reino. */
function flee(sim: Sim, s: Settlement, l: Person[]): void {
  const to = sim.livingSetts(s.kingdom).filter((q) => q !== s && q.pop > 20 && q.def.fear < s.def.fear - 15 && q.hungry < 15 && sim.tick - q.alarm > 60).sort((a, b) => b.walls - b.def.fear * 10 - a.walls + a.def.fear * 10 || a.id - b.id)[0], k = sim.king(s.kingdom); if (!to || !k) return;
  const p = l.filter((q) => (q.civ === 2 || q.job === 'comerciante' || q.gold > 12) && !q.army && !q.exp && !q.party && !q.master && !q.office && q.id !== k.ruler && q.id !== s.mayor && !s.city.council.includes(q.id) && q.jail <= sim.tick && q.held <= sim.tick && !manual(sim, q.id) && q.task?.k !== 'migrar').sort((a, b) => cash(b) - cash(a) || a.id - b.id)[0]; if (!p || p.pers[P.LOY] > 85) return;
  const all = familyOf(sim, p), job = p.job; if (all.some((q) => manual(sim, q.id))) return; for (const q of all) { resettle(sim, q, to); remember(sim, q, 'partida', { s: `porque ${s.name} ya no era segura` }); s.left++; } sim.log('migracion', `${fullName(p)}, ${job === 'comerciante' ? 'comerciante' : 'de familia rica'}, deja ${s.name} con los suyos: con las murallas así se siente más a salvo en ${to.name}.`, 2, { set: s.id, who: [p.id], th: `m${s.id}` });
}
/** Mudanzas dentro de la ciudad: quien puede pagar deja la zona de las ruinas y ahí queda quien no tiene con qué. */
function shuffle(sim: Sim, s: Settlement): void {
  if (s.def.fear < 25) return; const gaps = s.ring.t.filter((i) => !kindAt(s, i) || hpAt(s, i) <= 0), in_ = new Map<number, Person[]>(); for (const p of sim.mem(s.id)) if (!p.dead && p.home) { const q = in_.get(p.home); if (q) q.push(p); else in_.set(p.home, [p]); }
  const homes = buildingsOf(sim, s, 'casa').filter((b) => b.lvl && in_.has(b.id)).map((b) => ({ b, l: in_.get(b.id)!, bad: exposed(sim, s, b, gaps), gold: Math.max(...in_.get(b.id)!.map((p) => p.gold)) })), bad = homes.filter((h) => h.bad && h.gold > 5).sort((a, b) => b.gold - a.gold || a.b.id - b.b.id), good = homes.filter((h) => !h.bad).sort((a, b) => a.gold - b.gold || a.b.id - b.b.id); let n = 0;
  for (const h of bad) { const g = good.find((q) => q.gold < h.gold * 0.4 && h.l.length <= HOUSE_CAP[Math.min(3, q.b.lvl)] + 2 && q.l.length <= HOUSE_CAP[Math.min(3, h.b.lvl)] + 2); if (!g || n >= 3) break; good.splice(good.indexOf(g), 1); const a = h.l.reduce((x, y) => (y.gold > x.gold ? y : x)), c = g.l.find((p) => sim.adult(p)) ?? g.l[0], pay = Math.min(a.gold * 0.3, 3); a.gold -= pay; c.gold += pay; for (const p of h.l) p.home = g.b.id; for (const p of g.l) p.home = h.b.id; const o = h.b.own; h.b.own = g.b.own; g.b.own = o; n++; }
  if (n && sim.rng.chance(0.4)) sim.log('economia', `En ${s.name}, quien puede pagarlo se muda lejos de los tramos caídos; contra las ruinas quedan los más pobres.`, 1, { set: s.id, th: `m${s.id}` });
}
export const kindName = (k: number): string => KINDS[k].name;
