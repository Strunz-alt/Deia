import { debtOf } from '../econ/debt';
import { giniOf } from '../econ/models';
import { fineness } from '../econ/realm';
import { creedLean } from '../orgs/thinkers';
import { TPY } from '../core/calendar';
import { foodYears } from '../economy/labor';
import { atWarAny } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { P, R, S, type Job, type Kingdom, type Person, type Settlement } from '../sim/state';
import { LAW, type Ctx } from './catalog';
import { CRIMES } from './crime';
import { active, cash, has } from './legal';
import { wealth } from './property';
import { elder } from '../economy/jobs';
import { codeBranch } from './codes';
import { WAGED } from './labour';
import { payrollOf } from './taxes';
import { doctrine, leans } from './thought';
import { lawSchool } from './tiers';
import { FACTIONS, type BillOp, type Faction, type FactionKind } from './types';

const CRAFT: Job[] = ['artesano', 'herrero', 'carpintero', 'albañil', 'cocinero', 'minero'], FIELD: Job[] = ['agricultor', 'pastor', 'pescador', 'leñador', 'cazador'];
/** Bando de una persona según su condición, su oficio y su patrimonio. Cambia cuando cambia su vida. */
export function factionOf(sim: Sim, k: Kingdom, p: Person): FactionKind {
  if (p.master) return 'esclavos'; if (p.id === k.ruler || (p.fam === k.dynasty && (has(k, 'suc_hered') || has(k, 'suc_imperial')) && (p.father === k.ruler || p.mother === k.ruler || p.spouse === k.ruler))) return 'gobernantes';
  if (p.civ === 2) return 'aristocratas'; if (p.job === 'soldado' || p.job === 'guardia' || p.army) return 'militares'; if (p.job === 'sacerdote') return 'sacerdotes'; if (p.job === 'comerciante') return 'comerciantes';
  if (cash(p) > 45 || (sim.landed.get(p.id) ?? 0) > 5) return 'aristocratas'; if (CRAFT.includes(p.job)) return 'artesanos'; if (FIELD.includes(p.job)) return 'campesinos'; return 'comunes';
}
const charm = (p: Person) => p.skills[S.LEAD] * 1.1 + p.pers[P.AMB] * 0.4 + p.pers[P.SOC] * 0.3 + p.fame * 0.4;

/**
 * Censo político mensual: recorre a todo el reino una sola vez y mide a la vez los bandos y la
 * situación con la que se juzga si conviene una ley.
 */
export function census(sim: Sim, k: Kingdom): Ctx {
  const lg = k.legal, setts = sim.livingSetts(k.id), F = new Map<FactionKind, Faction>(), c: Ctx = { pop: 0, towns: setts.length, war: atWarAny(sim, k.id), exh: k.exhaustion, crime: lg.crime, impunity: lg.impunity, hungry: 0, food: 0, gini: 0, deficit: 0, reserve: 0, corr: lg.corr, evasion: lg.evasion, trust: lg.trust, legit: k.legit, stab: lg.stab, strangers: 0, slaves: 0, conquered: 0, plural: 0, trade: 0, debts: 0, pious: 0, amb: 50, agr: 50, soldiers: 0, judges: 0, officials: 0, burden: lg.burden, suits: 0, merchants: 0, farmers: 0, priests: 0, nobles: 0, orphans: 0, tired: 0, hurt: 0, wage: 0, owing: 0, anger: 0, workers: 0, elders: 0, soil: 0, wood: 0, school: 0, gold: 0, infl: lg.infl, pi: k.eco.pi, un: k.eco.un, grow: k.eco.grow, debt: debtOf(k) / Math.max(10, k.eco.y), alloy: 1 - fineness(k), loose: {}, codify: doctrine(k, 'code') };
  for (const f of FACTIONS) F.set(f, { ...(lg.fac.find((q) => q.k === f) ?? { k: f, n: 0, wealth: 0, leader: 0, infl: 0, support: 60, want: '', hate: '', plot: 0 }), n: 0, wealth: 0, leader: 0 });
  const loyal = new Map<FactionKind, number>(), top = new Map<FactionKind, number>(), money: number[] = []; let A = 0, faith = 0, pie = 0;
  for (const s of setts) {
    c.pop += s.pop; c.hungry += s.hungry * s.pop; c.food += foodYears(s) * s.pop; c.trade += s.sold + s.bought; if (s.conquered && sim.tick - s.conquered < TPY * 40) c.conquered++; c.judges += s.judges.length; c.school += lawSchool(sim, s); toilOf(sim, s, c, s.pop);
    for (const q of sim.docket(s.id)) if (q.stage === 'juicio' && CRIMES[q.crime].cat === 'civil') c.suits++;
    for (const p of sim.mem(s.id)) {
      if (p.dead) continue; if (!sim.adult(p)) { if (!sim.people.has(p.mother) && !sim.people.has(p.father)) c.orphans++; continue; }
      A++; const f = factionOf(sim, k, p), q = F.get(f)!, v = wealth(sim, p); q.n++; q.wealth += v; money.push(v); loyal.set(f, (loyal.get(f) ?? 0) + p.loyal);
      const ch = charm(p) - (p.jail > sim.tick ? 200 : 0); if (ch > (top.get(f) ?? 0)) { top.set(f, ch); q.leader = p.id; }
      if (p.civ === 0 && !p.master) c.strangers++; if (p.master) c.slaves++; if (p.civ === 2) c.nobles++; if (k.religion && p.religion && p.religion !== k.religion) c.plural++; if (p.religion) faith++; pie += p.pers[P.PIE];
      if (p.job === 'soldado' || p.army) c.soldiers++; else if (p.job === 'comerciante') c.merchants++; else if (p.job === 'agricultor') c.farmers++; else if (p.job === 'sacerdote') c.priests++; else if (p.job === 'funcionario') c.officials++; if (WAGED.includes(p.job)) c.workers++; if (elder(sim, p)) c.elders++;
    }
  }
  const n = Math.max(1, A); c.hungry /= Math.max(1, c.pop); c.food /= Math.max(1, c.pop); for (const q of ['strangers', 'nobles', 'plural', 'soldiers', 'merchants', 'farmers', 'priests'] as const) c[q] /= n; for (const q of ['tired', 'wage', 'owing', 'anger', 'soil', 'wood', 'gold'] as const) c[q] /= Math.max(1, c.pop); c.hurt *= 100 / n; c.workers /= n; c.elders /= n; for (const l of lg.laws) { const b = LAW[l.id].branch; if (!codeBranch(l.id) && !lg.codes.some((q) => q.b === b && q.arts.includes(l.id))) c.loose[b] = (c.loose[b] ?? 0) + 1; }
  c.slaves = Math.min(1, c.slaves / n * 3); c.orphans /= Math.max(1, c.pop); c.pious = faith ? pie / n + (faith / n) * 12 : pie / n - 25;
  c.debts = Math.min(1, sim.st.debts.reduce((a, d) => a + (d.sum > 0 && setts.some((s) => s.id === d.set) ? 1 : 0), 0) / n * 6);
  const ruler = sim.person(k.ruler); if (ruler) { c.amb = ruler.pers[P.AMB]; c.agr = ruler.pers[P.AGR]; }
  lg.gini = c.gini = giniOf(money);
  // Déficit: lo que faltó pagar. Reserva: cuántos años de gasto hay guardados.
  const y = lg.last.due || Object.keys(lg.last.spent).length ? lg.last : lg.fy, spent = Object.values(y.spent).reduce((a, b) => a + b, 0), fisc = setts.reduce((a, s) => a + s.fisc[R.FOOD] + s.fisc[R.GOLD] * 20, 0) + k.treasury * 20;
  c.deficit = Math.min(1, (y.unpaid + (Object.keys(y.paid).some((i) => i !== 'multa' && i !== 'atrasos') ? 0 : c.pop * 0.04)) / Math.max(1, spent + y.unpaid + c.pop * 0.02)); c.reserve = Math.min(2, fisc / Math.max(4, spent + y.unpaid + c.pop * 0.05));
  // Influencia: número, riqueza y el peso propio de cada lugar en la sociedad.
  const W = money.reduce((a, b) => a + b, 0) || 1, extra: Partial<Record<FactionKind, number>> = { gobernantes: 0.1 + k.legit / 400, militares: c.soldiers * (c.war ? 2.4 : 1.4), sacerdotes: c.priests * (c.pious / 14) + (k.gov === 'teocracia' ? 0.25 : 0), aristocratas: has(k, 'privilegios') ? 0.1 : 0.04, comerciantes: c.merchants * 1.2 };
  let sum = 0; for (const q of F.values()) { q.infl = q.n ? (q.n / n) * (q.k === 'esclavos' ? 0.12 : has(k, 'asamblea') ? 0.55 : 0.32) + (q.wealth / W) * 0.45 + (extra[q.k] ?? 0) : 0; sum += q.infl; }
  const laws = active(k); lg.fac = [];
  for (const q of F.values()) {
    q.infl = sum ? q.infl / sum : 0; if (!q.n) { q.want = q.hate = ''; q.plot = 0; continue; } let mood = 0, worst = -0.5; q.hate = ''; for (const l of laws) { const v = (LAW[l.id].like[q.k] ?? 0) * weightOf(l.p, l.id); mood += v; if (v < worst) { worst = v; q.hate = l.id; } }
    const goal = 26 + (loyal.get(q.k)! / q.n) * 0.62 + Math.max(-26, Math.min(20, mood * 1.4)) - (q.k === 'campesinos' || q.k === 'comunes' ? lg.burden * 60 : lg.burden * 25) - c.hungry * 0.25;
    q.support += (Math.max(0, Math.min(100, goal)) - q.support) * 0.08; lg.fac.push(q);
  }
  return c;
}
/** Suma a `c` lo que se mide del trabajo y del suelo de un pueblo, con el peso `w`. */
function toilOf(sim: Sim, s: Settlement, c: Ctx, w: number): void {
  const t = s.work; c.tired += t.tired * w; c.hurt += Math.max(t.hurt, t.hurt0); c.wage += t.wage * w; c.owing += t.owe * w; c.anger += t.anger * w; c.gold += Math.min(2, s.stock[R.GOLD] / Math.max(1, s.goal[R.GOLD])) * w; c.wood += Math.min(1, s.near.trees.length / Math.max(10, s.pop * 0.4)) * w;
  let f = 0; for (const i of s.fields) f += sim.w.fert[i]; c.soil += (s.fields.length ? f / s.fields.length / 100 : 0.6) * w;
}
/** La misma foto que usa el reino, medida en una sola ciudad: con ella el concejo juzga qué norma le conviene. */
export function localCtx(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): Ctx {
  const lg = k.legal, n = Math.max(1, adults.length), share = (f: (p: Person) => boolean) => adults.reduce((a, p) => a + (f(p) ? 1 : 0), 0) / n, m = sim.person(s.mayor) ?? sim.person(k.ruler), pay = payrollOf(sim, s) * 12, docket = sim.docket(s.id);
  const c: Ctx = { pop: s.pop, towns: 1, war: atWarAny(sim, k.id), exh: k.exhaustion, crime: (docket.length / Math.max(20, s.pop)) * 50, impunity: lg.impunity, hungry: s.hungry, food: foodYears(s), gini: giniOf(adults.map((p) => cash(p))), deficit: Math.min(1, Math.max(0, 1 - (s.fisc[R.FOOD] + s.fisc[R.GOLD] * 20) / Math.max(1, pay * 0.4))), reserve: Math.min(2, (s.fisc[R.FOOD] + s.fisc[R.GOLD] * 20) / Math.max(4, pay)), corr: lg.corr, evasion: lg.evasion, trust: lg.trust, legit: k.legit, stab: lg.stab,
    strangers: share((p) => p.civ === 0 && !p.master), slaves: Math.min(1, share((p) => !!p.master) * 3), conquered: s.conquered ? 1 : 0, plural: share((p) => !!p.religion && p.religion !== k.religion), trade: s.sold + s.bought, debts: Math.min(1, (sim.st.debts.reduce((a, d) => a + (d.sum > 0 && d.set === s.id ? 1 : 0), 0) / n) * 6), pious: adults.reduce((a, p) => a + p.pers[P.PIE] + (p.religion ? 12 : -25), 0) / n, amb: m?.pers[P.AMB] ?? 50, agr: m?.pers[P.AGR] ?? 50,
    soldiers: share((p) => p.job === 'soldado'), judges: s.judges.length, officials: adults.filter((p) => p.job === 'funcionario').length, burden: lg.burden, suits: docket.filter((q) => q.stage === 'juicio' && CRIMES[q.crime].cat === 'civil').length, merchants: share((p) => p.job === 'comerciante'), farmers: share((p) => p.job === 'agricultor'), priests: share((p) => p.job === 'sacerdote'), nobles: share((p) => p.civ === 2), orphans: 0,
    tired: 0, hurt: 0, wage: 0, owing: 0, anger: 0, workers: share((p) => WAGED.includes(p.job)), elders: share((p) => elder(sim, p)), soil: 0, wood: 0, school: lawSchool(sim, s), gold: 0, infl: lg.infl, pi: k.eco.pi, un: s.eco.un, grow: k.eco.grow, debt: debtOf(k) / Math.max(10, k.eco.y), alloy: 1 - fineness(k), loose: {}, codify: 0 };
  toilOf(sim, s, c, 1); c.hurt *= 100 / n; return c;
}
/** Cuánto pesa una ley con tasa: un impuesto del 20 % molesta el doble que uno del 10 %. */
export function weightOf(p: number, id: string): number { const d = LAW[id].p; return d ? Math.max(0.5, Math.min(2.5, p / d[1])) : 1; }

/** Opinión de una persona sobre un proyecto, de -100 a 100 aproximadamente. */
export function stance(sim: Sim, k: Kingdom, p: Person, law: string, op: BillOp, np: number, c: Ctx, by: number): number {
  const d = LAW[law], f = factionOf(sim, k, p), like = d.like[f] ?? 0, cur = k.legal.laws.find((l) => l.id === law); let v = like * 17;
  // El interés propio, más allá del bando.
  if (law === 't_riqueza' || law === 't_progresivo') v += cash(p) > 18 ? -22 : 9; else if (law === 't_tierras') v -= Math.min(24, (sim.landed.get(p.id) ?? 0) * 6); else if (law === 'prop_privada') v += (sim.landed.get(p.id) ?? 0) * 3; else if (law === 'del_sacros' || law === 't_diezmo' || law === 'deberes_rel') v += (p.pers[P.PIE] - 55) * 0.5; else if (law === 'tolerancia') v += p.religion !== k.religion ? 25 : (50 - p.pers[P.PIE]) * 0.25; else if (law === 'pena_muerte' || law === 'corporales') v += (p.pers[P.AGR] - 50) * 0.4; else if (law === 'manumision' || law === 'esclav_prohib') v += (50 - p.pers[P.AGR]) * 0.3;
  if (op === 'reforma' && d.p && cur) v *= Math.max(-1.2, Math.min(1.2, (np - cur.p) / (d.p[1] * 0.5))); else if (op === 'derogacion' || op === 'suspension') v = -v;
  const good = d.need(c); v += (op === 'derogacion' || op === 'suspension' ? -good : op === 'reforma' && cur && np < cur.p ? -good : good) * (0.25 + p.skills[S.LORE] / 200 + p.pers[P.LOY] / 400);
  if (by && by !== p.id) { const r = p.rel.find((q) => q.id === by); if (r) v += r.v * 0.18; } else if (by === p.id) v += 40;
  v += leans(sim.sett(p.set)?.juris ?? '', law) * (p.job === 'jurista' || p.job === 'juez' ? 4 : 0.4 + p.skills[S.LORE] / 50) * (op === 'derogacion' || op === 'suspension' ? -1 : 1);
  v += creedLean(sim, p, law) * (op === 'derogacion' || op === 'suspension' ? -1 : 1);
  return v + (p.loyal - 50) * (by === k.ruler ? 0.25 : 0);
}
