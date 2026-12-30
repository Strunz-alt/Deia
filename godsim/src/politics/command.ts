import { reveal } from '../news/events';
import { manual } from '../player/me';
import { force } from '../entities/gear';
import { prose } from '../history/prose';
import { TPY } from '../core/calendar';
import { setJob } from '../economy/labor';
import { elder } from '../economy/jobs';
import { fullName, hurt, relate } from '../entities/life';
import { openCase, watch } from '../law/crime';
import { fact, has } from '../law/legal';
import type { Sim } from '../sim/sim';
import { P, S, type Army, type Kingdom, type Mil, type Person, type Settlement } from '../sim/state';
import { disburse, purse } from '../military/chest';
import { above, unitsMonth } from '../military/units';
import { seek } from '../military/bands';
import { corpsMonth, oathSide } from '../military/corps';
import { policyMonth } from '../military/policy';
import { reserveMonth } from '../military/reserve';
import { musterDays } from '../military/service';
import { reformMonth } from '../military/reform';
import { civilWar, seize } from './kingdom';

/**
 * Cadena de mando y golpes militares. El grado vive en cada persona (`rank`, `boss`) y lo que es del reino,
 * en `Kingdom.mil`. Quien gobierna manda al general, el general a los comandantes de plaza, y así hasta la tropa.
 * Un golpe no se sortea: cada eslabón decide si sigue a su superior o al gobierno, y pelean los que hay.
 */
export const RANKS = ['soldado', 'sargento', 'capitán', 'comandante de plaza', 'general'];
export const rankName = (p: Person): string => (p.sex ? RANKS[p.rank] : ['soldado', 'sargenta', 'capitana', 'comandante de plaza', 'general'][p.rank]);
const clamp = (v: number) => Math.max(0, Math.min(100, v));
export const blankMil = (): Mil => ({ doc: '', mix: '', docT: 0, reform: null, bent: 'equilibrio', sys: '', lore: [], gen: 0, arts: [], book: {}, war: null, plot: null, last: 0, relief: 0, hist: [] });
const act = (sim: Sim, k: Kingdom, s: string): void => { k.mil.hist.push({ t: sim.tick, s: prose(s) }); if (k.mil.hist.length > 60) k.mil.hist.shift(); };

// ------------------------------------------------------------------ quiénes son
const serves = (sim: Sim, k: Kingdom, p: Person): boolean => !p.dead && p.job === 'soldado' && !p.master && !p.exp && p.jail <= sim.tick && p.id !== k.ruler;
export const garrison = (sim: Sim, k: Kingdom, s: Settlement): Person[] => sim.mem(s.id).filter((p) => serves(sim, k, p));
export const troops = (sim: Sim, k: Kingdom): Person[] => sim.livingSetts(k.id).flatMap((s) => garrison(sim, k, s));
/** Quien manda la plaza: su comandante o, si no lo hay, el general que vive ahí. */
export const placeHead = (l: Person[]): Person | undefined => l.find((p) => p.rank === 3) ?? l.find((p) => p.rank === 4);
export const general = (sim: Sim, k: Kingdom): Person | undefined => { const p = sim.person(k.mil.gen); return p && p.rank === 4 && sim.kingOf(p) === k ? p : undefined; };
/** Puestos por grado según el tamaño de la guarnición. */
export const posts = (n: number): [number, number, number] => [n >= 6 ? Math.ceil(n / 8) : 0, n >= 12 ? Math.max(1, Math.floor(n / 20)) : 0, n >= 3 ? 1 : 0];

/** De dónde sale la lealtad de alguien de armas hacia quien gobierna, renglón por renglón. */
export function fealtyParts(sim: Sim, k: Kingdom, p: Person): [string, number][] {
  const r = sim.person(k.ruler), f = k.legal.fac.find((q) => q.k === 'militares'), tie = p.rel.find((q) => q.id === k.ruler)?.v ?? 0, l: [string, number][] = [
    ['Costumbre de obedecer', 18], ['Lealtad al reino', p.loyal * 0.55], ['Carácter leal', (p.pers[P.LOY] - 50) * 0.25], [`Trato con ${r ? fullName(r) : 'el gobierno'}`, tie * 0.3], ['Legitimidad del gobierno', (k.legit - 50) * 0.25],
    ['Ánimo de la tropa', f ? (f.support - 50) * 0.15 : 0], ['Meses sin cobrar', -Math.min(20, p.unpaid * 1.5)], ['Ambición de mando', -Math.max(0, p.pers[P.AMB] - 55) * 0.1 * p.rank], ['Parentesco', r && (p.fam === r.fam || p.spouse === r.id) ? 14 : 0], ['Cansancio de la guerra', -k.exhaustion * 0.1],
  ]; return l.map(([t, v]) => [t, Math.round(v)] as [string, number]).filter(([, v]) => v);
}
export const fealty = (sim: Sim, k: Kingdom, p: Person): number => clamp(fealtyParts(sim, k, p).reduce((a, [, v]) => a + v, 0));
/** Apego personal de un subordinado a su superior. */
export const bond = (p: Person, b: Person): number => 10 + (p.rel.find((q) => q.id === b.id)?.v ?? 0) * 0.4 + b.skills[S.LEAD] * 0.3 + p.pers[P.LOY] * 0.12 + (p.army && p.army === b.army ? 12 : 0) + (p.fam === b.fam ? 12 : 0);
/** Cuánto pesa la confianza frente al mérito cuando quien gobierna reparte mandos: crece si se siente débil. */
export const distrust = (sim: Sim, k: Kingdom): number => { const r = sim.person(k.ruler); return Math.max(0, Math.min(1, (62 - k.legit) / 60 + ((r?.pers[P.AGR] ?? 50) - 50) / 160 + (sim.tick - k.mil.last < TPY * 5 && k.mil.last ? 0.3 : 0))); };
const merit = (sim: Sim, k: Kingdom, p: Person, fear: number): number => p.skills[S.LEAD] + p.skills[S.COMBAT] * 0.6 + Math.min(30, (p.xp.soldado ?? 0) / 60) + p.fame * 0.15 + p.rank * 14 + (p.civ === 2 && has(k, 'privilegios') ? 18 : 0) + fear * fealty(sim, k, p) * 0.8;

// ------------------------------------------------------------------ escalafón
export function setRank(sim: Sim, k: Kingdom, p: Person, r: number, why = ''): void {
  if (p.rank === r) return; const up = r > p.rank, old = p.rank; p.rank = r; if (old === 4 && k.mil.gen === p.id) k.mil.gen = 0; if (r === 4) k.mil.gen = p.id;
  if (r >= 2 || old >= 2) { const s = sim.sett(p.set), t = `${up ? (p.sex ? 'Ascendido' : 'Ascendida') : r ? 'Baja' : 'Deja su grado y vuelve'} a ${rankName(p)}${s && r === 3 ? ` en ${s.name}` : ''}${why ? `, ${why}` : ''}.`; sim.bio(p, t); if (r >= 3 || old >= 3) act(sim, k, `${fullName(p)}: ${t[0].toLowerCase()}${t.slice(1)}`); }
  if (up && r >= 2) { p.fame += r * 2; if (!why) { p.loyal = clamp(p.loyal + 4); relate(p, k.ruler, 8); } }
}
/** Cubre vacantes, retira a quien ya no sirve y ordena quién responde a quién. */
export function musterRoll(sim: Sim, k: Kingdom): void {
  const setts = sim.livingSetts(k.id), all: Person[] = [], roll: Person[][] = [], fear = distrust(sim, k);
  for (const s of setts) { const l: Person[] = []; for (const p of sim.mem(s.id)) { if (serves(sim, k, p)) l.push(p); else if (p.rank) { setRank(sim, k, p, 0, p.dead ? '' : 'al dejar las armas'); p.boss = 0; } else p.boss = 0; } roll.push(l); all.push(...l); }
  const M = new Map<Person, number>(), m = (p: Person) => { let v = M.get(p); if (v === undefined) M.set(p, (v = merit(sim, k, p, fear))); return v; }, top = (l: Person[]) => l.reduce<Person | undefined>((a, b) => (!a || m(b) > m(a) ? b : a), undefined), free = (p: Person) => p.rankFix >= 0 && !elder(sim, p);
  let gen: Person | undefined; for (const p of all) if (p.rank === 4) { if (!gen || p.rankFix > gen.rankFix || (p.rankFix === gen.rankFix && p.id === k.mil.gen)) { if (gen) setRank(sim, k, gen, 3); gen = p; } else setRank(sim, k, p, 3); }
  if (gen && all.length < 4 && !gen.rankFix) { setRank(sim, k, gen, 0, 'porque el reino casi no tiene tropa'); gen = undefined; }
  if (!gen && all.length >= 6) { const can = all.filter(free), c3 = can.filter((p) => p.rank === 3); gen = top(c3.length ? c3 : can); if (gen) { snub(k, can.filter((p) => p !== gen && p.rank >= 2), gen, m); setRank(sim, k, gen, 4); if (all.length >= 12) sim.log('guerra', `${fullName(gen)} queda al frente de las armas de ${k.name}.`, 1, { k: [k.id], who: [gen.id], set: gen.set }); } }
  k.mil.gen = gen?.id ?? 0;
  roll.forEach((l) => {
    const want = posts(l.length), L = l.filter((p) => p.rank !== 4);
    for (const r of [3, 2, 1]) {
      const now = L.filter((p) => p.rank === r).sort((a, b) => b.rankFix - a.rankFix || m(b) - m(a) || a.id - b.id); let n = now.length;
      while (n > want[r - 1] && !now[n - 1].rankFix) setRank(sim, k, now[--n], r - 1);
      while (n < want[r - 1]) { const p = top(L.filter((q) => q.rank < r && free(q))); if (!p) break; if (r === 3) snub(k, L.filter((q) => q !== p && q.rank === 2), p, m); setRank(sim, k, p, r); n++; }
    }
    const head = L.find((p) => p.rank === 3), caps = L.filter((p) => p.rank === 2), sgts = L.filter((p) => p.rank === 1), up = head?.id ?? gen?.id ?? 0, load = new Map<number, number>();
    for (const p of l) { const over = p.rank === 1 ? caps : p.rank === 0 ? (sgts.length ? sgts : caps) : []; if (p.rank === 4) p.boss = k.ruler; else if (p.rank === 3) p.boss = gen?.id ?? k.ruler; else if (!over.length) p.boss = up; else { const max = Math.ceil((p.rank ? sgts.length : L.length) / over.length); if (!over.some((q) => q.id === p.boss) || (load.get(p.boss) ?? 0) >= max) p.boss = over.reduce((a, b) => ((load.get(b.id) ?? 0) < (load.get(a.id) ?? 0) ? b : a)).id; load.set(p.boss, (load.get(p.boss) ?? 0) + 1); } if (p.boss === p.id) p.boss = k.ruler; }
  });
}
/** Al ambicioso que se creía con más derecho, un ascenso ajeno le queda atravesado. */
function snub(k: Kingdom, l: Person[], got: Person, m: (p: Person) => number): void { for (const p of l) if (p.pers[P.AMB] > 60 && m(p) > m(got) - 18) { relate(p, k.ruler, -14); relate(p, got.id, -8); } }

// ------------------------------------------------------------------ quién sigue a quién
export type Side = 1 | 0 | -1;
/** Qué haría cada persona de la tropa si `head` se alzara: 1 lo sigue, -1 defiende al gobierno, 0 se queda al margen. */
export function sides(sim: Sim, k: Kingdom, head: Person, sworn: number[], l = troops(sim, k)): Map<number, Side> {
  const out = new Map<number, Side>([[head.id, 1]]), by = new Map(l.map((p) => [p.id, p])), order = [...l].sort((a, b) => b.rank - a.rank || a.id - b.id);
  for (const p of order) {
    if (p === head) continue; if (sworn.includes(p.id)) { out.set(p.id, 1); continue; } { const o = oathSide(sim, k, p, head); if (o) { out.set(p.id, o); continue; } }
    const f = fealty(sim, k, p); let b = by.get(p.boss), bs = b && out.get(b.id); if (!b || (p.rank >= 3 && b.id !== head.id)) { b = head; bs = 1; }
    // Si el superior se alza, pesa el apego contra la lealtad. Si defiende al gobierno, sólo desobedece quien ya no le debe nada.
    const v = bs === 1 ? bond(p, b) - f * 0.8 : bs === 0 ? 8 - f * 0.45 : 14 - f - bond(p, b) * 0.25; out.set(p.id, v > 0 ? 1 : v > -9 ? 0 : -1);
  }
  return out;
}
/** Guardias de la capital: responden al alguacil y, salvo que ya no crean en nada, defienden el orden. */
const guards = (sim: Sim, k: Kingdom, s: Settlement): Person[] => { const c = sim.person(s.city.chief), low = c && c.loyal < 25; return sim.mem(s.id).filter((p) => !p.dead && p.job === 'guardia' && !p.army && p.jail <= sim.tick && p.id !== k.ruler && p.loyal >= (low ? 60 : 30)); };
/** Dónde se decide: en la capital si hay alguien de la conjura ahí; si no, en la plaza de quien la encabeza. */
export function stage(sim: Sim, k: Kingdom, head: Person, sworn: number[]): Settlement | undefined { return [head.id, ...sworn].some((id) => { const p = sim.person(id); return p && p.set === k.capital && !p.army; }) ? sim.sett(k.capital) : sim.sett(head.set); }
export interface Odds { reb: Person[]; def: Person[]; idle: number; A: number; D: number; /** Parte de la fuerza que tendría el alzamiento, 0-1. */ share: number; at?: Settlement }
export function odds(sim: Sim, k: Kingdom, head: Person, sworn: number[]): Odds {
  const cap = sim.sett(k.capital), hot = sim.st.armies.find((a) => a.id === head.army), at = hot ? cap : stage(sim, k, head, sworn), l = troops(sim, k), m = sides(sim, k, head, sworn, l), reb: Person[] = [], def: Person[] = []; let idle = 0;
  for (const p of l) { const here = hot && p.army === hot.id ? true : !p.army && p.set === at?.id; if (!here) continue; const v = m.get(p.id); if (v === 1) reb.push(p); else if (v === -1) def.push(p); else idle++; }
  if (at && at === cap) for (const p of guards(sim, k, at)) if (p !== head && !sworn.includes(p.id)) def.push(p);
  const r = sim.person(k.ruler), sum = (q: Person[]) => q.reduce((a, p) => a + force(p), 0), A = sum(reb), D = sum(def) + (at === cap ? 8 + k.legit * 0.35 + (r && r.set === cap?.id && !r.army ? force(r) : 0) : 0); return { reb, def, idle, A, D, share: A / Math.max(1, A + D), at };
}

// ------------------------------------------------------------------ vida mensual
export function militaryMonth(sim: Sim, k: Kingdom): void {
  const m = k.mil, { rng } = sim; musterRoll(sim, k); reformMonth(sim, k); corpsMonth(sim, k); seek(sim, k); unitsMonth(sim, k); policyMonth(sim, k); for (const s of sim.livingSetts(k.id)) { reserveMonth(sim, k, s); musterDays(sim, k, s); } const r = sim.person(k.ruler), fac = k.legal.fac.find((f) => f.k === 'militares'); if (!r) { m.plot = null; return; }
  const off = troops(sim, k).filter((p) => p.rank >= 2), all = off.map((p) => [p, fealty(sim, k, p)] as [Person, number]), mean = all.length ? all.reduce((a, [p, f]) => a + f * p.rank, 0) / all.reduce((a, [p]) => a + p.rank, 0) : 60;
  if (mean < 38 && purse(sim, k) > 3 && sim.tick - m.relief > TPY / 2) bonus(sim, k);
  if (sim.st.off.includes('rebeliones')) { m.plot = null; return; }
  if (m.plot) { conspire(sim, k, r); if (fac) fac.plot = m.plot ? Math.max(fac.plot, m.plot.heat) : 0; return; }
  if (fac && m.gen) fac.plot = Math.min(fac.plot, 30);
  // Relevar a quien no inspira confianza evita un golpe, pero deja un agraviado con amigos adentro.
  const bad = all.filter(([p, f]) => p.rank >= 3 && f < 27 && !p.rankFix && !p.army).sort((a, b) => a[1] - b[1])[0];
  if (bad && rng.chance(0.03 + r.skills[S.LORE] / 1500 + distrust(sim, k) * 0.05)) { dismiss(sim, k, bad[0]); return; }
  if (m.last && sim.tick - m.last < TPY * 2) return;
  const min = off.some((p) => p.rank >= 3) ? 3 : 2, c = all.filter(([p]) => !manual(sim, p.id) && (p.rank >= min || p.pers[P.AMB] > 75)).map(([p, f]) => [p, 31 - f + (p.pers[P.AMB] - 55) * 0.3 + p.rank] as [Person, number]).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)[0];
  if (c && c[1] > 4 && rng.chance(Math.min(0.2, 0.01 + c[1] * 0.006) * (has(k, 'limite_const') ? 0.6 : 1))) m.plot = { head: c[0].id, in: [], t: sim.tick, heat: 10, why: motive(sim, k, c[0]), ev: brew(sim, k, r, c[0]) };
}
/** El motivo que más le pesa. */
export const brew = (sim: Sim, k: Kingdom, r: Person, p: Person): number => sim.log('rebelion', `${fullName(p)}, ${rankName(p)}, empieza a conjurar contra ${r.title || 'quien gobierna'} ${fullName(r)}. Lo mueve ${motive(sim, k, p)}.`, 3, { k: [k.id], who: [p.id, r.id], set: p.set, th: `c${p.id}`, hid: true }).id;
export function motive(sim: Sim, k: Kingdom, p: Person): string {
  const parts = fealtyParts(sim, k, p), of = (s: string) => parts.find(([t]) => t.startsWith(s))?.[1] ?? 0, l: [number, string][] = [[-of('Meses'), 'la tropa no cobra'], [-of('Trato'), 'un agravio personal con quien gobierna'], [-of('Ambición') * 1.2, 'la ambición de mandar'], [-of('Legitimidad'), 'un gobierno que ya nadie respeta'], [-of('Cansancio') * 1.3, 'una guerra que no termina'], [Math.max(0, 28 - p.loyal) * 0.55, 'el desencanto con el reino']]; return l.sort((a, b) => b[0] - a[0])[0][1];
}
function bonus(sim: Sim, k: Kingdom): boolean {
  const l = troops(sim, k), n = Math.min(purse(sim, k) * 0.5, l.length * 0.25); if (!l.length || n < 0.5 || !disburse(sim, k, l, n / l.length, 'paga extraordinaria')) return false; k.mil.relief = sim.tick; const each = n / l.length, lift = Math.min(10, 3 + each * 28);
  for (const p of l) { p.loyal = clamp(p.loyal + lift); p.unpaid = Math.max(0, p.unpaid - 3); relate(p, k.ruler, 5); } const t = `Paga extraordinaria a la tropa: ${n.toFixed(1).replace('.', ',')} de oro, o su valor en grano, para ${l.length} soldados.`; act(sim, k, t); fact(sim, k, 'gobierno', t); return true;
}
function dismiss(sim: Sim, k: Kingdom, p: Person): void {
  const was = rankName(p), ruler = sim.person(k.ruler)!; setRank(sim, k, p, 0, 'por orden de quien gobierna'); p.rankFix = -1; relate(p, ruler.id, -30); for (const q of troops(sim, k)) if (q.boss === p.id && bond(q, p) > 40) q.loyal = clamp(q.loyal - 5);
  const e = sim.log('rebelion', `${fullName(ruler)} releva a ${fullName(p)}, ${was}: ya no confía en su lealtad.`, 2, { k: [k.id], who: [ruler.id, p.id], set: p.set }); fact(sim, k, 'gobierno', e.s); act(sim, k, e.s);
}
function conspire(sim: Sim, k: Kingdom, ruler: Person): void {
  const m = k.mil, o = m.plot!, { rng } = sim, head = sim.person(o.head), l = troops(sim, k); o.in = o.in.filter((id) => l.some((p) => p.id === id));
  if (!head || !serves(sim, k, head) || head.rank < 1) { m.plot = null; return; } if (!o.sure && fealty(sim, k, head) > 45) { act(sim, k, `${fullName(head)} abandona la conjura.`); m.plot = null; return; }
  if (head.army && sim.st.armies.find((a) => a.id === head.army)?.state === 'golpe') return;
  // Sondea a los de más grado que le parecen descontentos. Puede equivocarse de persona.
  const near = l.filter((p) => p !== head && p.rank >= 1 && !o.in.includes(p.id)); let q: Person | undefined, bs = -1e9; for (const p of near) { const v = p.rank * 8 + (p.set === k.capital ? 6 : 0) + bond(p, head) * 0.4 - fealty(sim, k, p) + rng.bell() * 34; if (v > bs) { bs = v; q = p; } }
  if (q) { const f = fealty(sim, k, q), b = bond(q, head); if (b * 0.55 + 42 - f > 14) { o.in.push(q.id); relate(q, head.id, 8); } else if (f > 56 && rng.chance(0.3 + f / 250)) { exposed(sim, k, ruler, q); return; } }
  const cap = sim.sett(k.capital), eyes = cap ? watch(sim, cap) : 0; o.heat = Math.min(100, 10 + o.in.length * 7 + ((sim.tick - o.t) / TPY) * 12); if (rng.chance(0.008 * o.in.length * (0.6 + eyes) * (has(k, 'del_estado') ? 1.5 : 1))) { exposed(sim, k, ruler); return; }
  const w = odds(sim, k, head, o.in), age = (sim.tick - o.t) / TPY, need = 0.58 - (head.pers[P.COU] - 50) * 0.002 - Math.min(0.1, age * 0.05); if (w.share > need && age > 0.2) launch(sim, k, ruler, head); else if (age > 2.5) { act(sim, k, `La conjura de ${fullName(head)} se apaga sin apoyos.`); m.plot = null; m.last = sim.tick - TPY; }
}
/** Se descubre la conjura. Si la cabeza se cree con fuerza, se adelanta. */
export function exposed(sim: Sim, k: Kingdom, ruler: Person, by?: Person): void {
  const o = k.mil.plot!, head = sim.person(o.head)!; if (by) { by.loyal = clamp(by.loyal + 8); relate(by, ruler.id, 20); relate(head, by.id, -60); }
  if (odds(sim, k, head, o.in).share > 0.42 && head.pers[P.COU] > 35) { launch(sim, k, ruler, head); return; }
  const e = sim.log('rebelion', `Se descubre una conjura militar contra ${ruler.title || 'quien gobierna'} ${fullName(ruler)}${by ? `: la denuncia ${fullName(by)}, ${rankName(by)}` : ''}. La encabezaba ${fullName(head)}, ${rankName(head)}. El motivo: ${o.why}.`, 3, { k: [k.id], who: [ruler.id, head.id], set: head.set, th: `c${head.id}`, why: [o.ev ?? 0] }); fact(sim, k, 'revuelta', e.s); act(sim, k, e.s); punish(sim, k, ruler, [head, ...o.in.map((id) => sim.person(id)).filter((p): p is Person => !!p)], 58);
  reveal(sim, o.ev ?? 0); if (by && by.rankFix >= 0 && by.rank < 3) by.fame += 12; k.mil.plot = null; k.mil.last = sim.tick;
}
function punish(sim: Sim, k: Kingdom, ruler: Person, l: Person[], ev: number): void { l.forEach((p, i) => { if (p.dead) return; setRank(sim, k, p, 0, 'por conspirar'); p.rankFix = -1; relate(p, ruler.id, -25); const s = sim.sett(p.set); if (s && i < 6) openCase(sim, s, k, { crime: 'rebelion', author: p.id, suspect: p.id, victim: ruler.id, ev: ev - i * 5, x: p.x, y: p.y, note: i ? 'participó en una conjura militar' : 'encabezó una conjura militar' }); }); }

// ------------------------------------------------------------------ el golpe
/** Pasa a la acción: en la capital, desde una plaza o volviendo con el ejército. */
export function launch(sim: Sim, k: Kingdom, ruler: Person, head: Person): void {
  const o = k.mil.plot ?? (k.mil.plot = { head: head.id, in: [], t: sim.tick, heat: 60, why: motive(sim, k, head) }), a = sim.st.armies.find((q) => q.id === head.army), cap = sim.sett(k.capital); if (!cap) return;
  if (a) { if (a.general === head.id && a.state !== 'golpe') turn(sim, k, ruler, head, a, cap); return; }
  const w = odds(sim, k, head, o.in); if (w.at !== cap) { provincial(sim, k, ruler, head, w); return; } clash(sim, k, ruler, head, w.reb, w.def, cap, w.D);
}
/** El general da media vuelta: lo sigue quien elige seguirlo, el resto deserta hacia su casa. */
function turn(sim: Sim, k: Kingdom, ruler: Person, head: Person, a: Army, cap: Settlement): void {
  const men = a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead), m = sides(sim, k, head, k.mil.plot!.in, men), go = men.filter((p) => p !== ruler && (m.get(p.id) ?? 0) >= 0);
  if (go.length < 4) { act(sim, k, `La tropa no sigue a ${fullName(head)}: la columna continúa la campaña.`); k.mil.plot!.sure = false; return; } const ids = new Set(go.map((p) => p.id)); for (const p of men) if (!ids.has(p.id)) { p.army = 0; p.unit = 0; p.path = null; p.task = null; }
  for (const h of sim.st.animals) if (h.rider && a.men.includes(h.rider) && !ids.has(h.rider)) h.rider = 0; a.men = go.map((p) => p.id); a.state = 'golpe'; a.since = sim.tick; a.target = cap.id; for (const p of go) p.path = null; k.legit = clamp(k.legit - 6);
  const e = sim.log('rebelion', `${fullName(head)} desobedece a ${ruler.title || ''} ${fullName(ruler)} y marcha sobre ${cap.name} con ${go.length} combatientes.${men.length > go.length ? ` ${men.length - go.length} se niegan a seguirlo.`.replace('seguirlo', head.sex ? 'seguirlo' : 'seguirla') : ''}`.replace('  ', ' '), 4, { k: [k.id], who: [head.id, ruler.id], x: head.x, y: head.y, th: `c${head.id}`, why: [k.mil.plot!.ev ?? 0] }); reveal(sim, k.mil.plot!.ev ?? 0); fact(sim, k, 'revuelta', e.s); act(sim, k, e.s);
}
/** El ejército alzado llegó a la capital. */
export function arrive(sim: Sim, k: Kingdom, a: Army): void {
  const head = sim.person(a.general), ruler = sim.person(k.ruler), cap = sim.sett(k.capital); a.state = 'retirada'; a.since = sim.tick; a.from = k.capital; if (!head || !ruler || !cap || head === ruler) { k.mil.plot = null; return; }
  const w = odds(sim, k, head, k.mil.plot?.in ?? []), men = a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead), ids = new Set(a.men); clash(sim, k, ruler, head, [...men, ...w.reb.filter((p) => !ids.has(p.id))], w.def.filter((p) => !ids.has(p.id)), cap, w.D);
}
/** Alzamiento lejos de la capital: la plaza se separa y arrastra a las que mandan los suyos. */
function provincial(sim: Sim, k: Kingdom, ruler: Person, head: Person, w: Odds): void {
  const s = sim.sett(head.set)!; if (w.share < 0.5) { clash(sim, k, ruler, head, w.reb, w.def, s, w.D); return; } const m = sides(sim, k, head, k.mil.plot!.in), join = sim.livingSetts(k.id).filter((q) => q !== s && q.id !== k.capital && (m.get(placeHead(garrison(sim, k, q))?.id ?? 0) ?? 0) === 1);
  const why = k.mil.plot!.why; k.mil.plot = null; k.mil.last = sim.tick; const e = `La guarnición de ${s.name} se pronuncia contra ${ruler.title || ''} ${fullName(ruler)}: la encabeza ${fullName(head)}. El motivo: ${why}.`.replace('  ', ' '); fact(sim, k, 'revuelta', prose(e)); act(sim, k, e); setRank(sim, k, head, 0, 'al alzarse contra el gobierno'); civilWar(sim, k, head, [s], join);
}
/** Combate de verdad entre quienes se alzan y quienes defienden. Lo que quede en pie decide. */
function clash(sim: Sim, k: Kingdom, ruler: Person, head: Person, reb: Person[], def: Person[], at: Settlement, D0: number): void {
  const { rng } = sim, src = k.mil.plot?.ev ?? 0, sworn = k.mil.plot?.in ?? [], why = k.mil.plot?.why ?? motive(sim, k, head), was = rankName(head), base = Math.max(0, D0 - def.reduce((a, p) => a + force(p), 0)); let fell = 0; k.mil.plot = null; k.mil.last = k.legal.lastPlot = sim.tick;
  for (let i = 0; i < Math.min(160, Math.max(reb.length, def.length)) && def.length && reb.length; i++) { const p = reb[i % reb.length], q = def[i % def.length]; if (p.dead || q.dead) continue; const [x, y] = rng.chance(force(p) / (force(p) + force(q))) ? [p, q] : [q, p]; if (rng.chance(0.3)) { hurt(sim, y, 26 + rng.int(48), 'un golpe militar', x.id); if (y.dead) fell++; } }
  const sum = (l: Person[]) => l.reduce((a, p) => a + (p.dead || p.hp < 15 ? 0 : force(p)), 0), A = sum(reb), D = sum(def) + base, win = !head.dead && !ruler.dead && rng.chance(Math.max(0.04, Math.min(0.96, 0.5 + (A / Math.max(1, A + D) - 0.5) * 1.7))), cnt = `${reb.length} contra ${def.length}, ${fell} ${fell === 1 ? 'muerto' : 'muertos'}`;
  reveal(sim, src); if (ruler.dead || k.dead || k.ruler !== ruler.id) return;
  if (!win) {
    const e = sim.log('rebelion', `Fracasa el golpe de ${fullName(head)}, ${was}, contra ${ruler.title || ''} ${fullName(ruler)} en ${at.name}: ${cnt}. El motivo: ${why}.`.replace('  ', ' '), 4, { who: [head.id, ruler.id], k: [k.id], set: at.id, th: `c${head.id}`, why: [src] }); fact(sim, k, 'revuelta', e.s); act(sim, k, e.s); punish(sim, k, ruler, [head, ...reb.filter((p) => p !== head && sworn.includes(p.id))], 86); for (const p of def) if (!p.dead) { p.loyal = clamp(p.loyal + 5); relate(p, ruler.id, 10); } k.legit = clamp(k.legit + 5); return;
  }
  const loyal = sim.livingSetts(k.id).filter((s) => s.id !== k.capital).map((s) => placeHead(garrison(sim, k, s))).filter((p): p is Person => !!p && p !== head && !sworn.includes(p.id) && fealty(sim, k, p) > 58).sort((a, b) => b.pers[P.COU] - a.pers[P.COU])[0], tale = `Golpe militar en ${k.name}: ${fullName(head)}, ${was}, derroca a ${ruler.title || ''} ${fullName(ruler)} (${cnt}). El motivo: ${why}`.replace('  ', ' ');
  if (at.id !== k.capital) k.legit = clamp(k.legit - 8); setRank(sim, k, head, 0, 'al tomar el gobierno'); head.rankFix = 0; seize(sim, k, ruler, head, 'militares', rng.chance(0.4), tale, src); act(sim, k, `${tale}.`);
  if (head.set !== k.capital) { head.set = k.capital; head.home = 0; } for (const p of reb) if (!p.dead && p !== head) { p.loyal = clamp(p.loyal + (sworn.includes(p.id) ? 28 : 16)); relate(p, head.id, sworn.includes(p.id) ? 35 : 14); p.unpaid = 0; } for (const p of def) if (!p.dead) { p.loyal = clamp(p.loyal - 18); relate(p, head.id, -25); if (p.rank >= 2 && !p.rankFix) setRank(sim, k, p, 0, 'por defender al gobierno caído'); }
  // El nuevo gobierno reparte los mandos entre los suyos.
  const heir = reb.filter((p) => !p.dead && p !== head && p.job === 'soldado').sort((a, b) => +sworn.includes(b.id) - +sworn.includes(a.id) || b.rank - a.rank || b.skills[S.LEAD] - a.skills[S.LEAD])[0], g = general(sim, k); if (heir) { if (g && g !== heir) { g.rankFix = 0; setRank(sim, k, g, 0, 'por orden del nuevo gobierno'); } setRank(sim, k, heir, 4); }
  if (loyal && !loyal.dead && !k.dead && loyal.set !== k.capital && loyal.pers[P.COU] > 45 && rng.chance(0.55)) { const s = sim.sett(loyal.set)!; fact(sim, k, 'revuelta', `${fullName(loyal)}, al mando de ${s.name}, no reconoce al gobierno surgido del golpe.`); setRank(sim, k, loyal, 0, 'al resistir el golpe'); civilWar(sim, k, loyal, [s]); }
}

// ------------------------------------------------------------------ en campaña
/** Superior inmediato en la marcha: jefe de escuadra (10), de compañía (30) o general. Manda el de más grado. */
export function superior(sim: Sim, a: Army, id: number): number {
  if (sim.squad.get(id)?.army === a.id) return above(sim, a, id);
  const n = a.men.indexOf(id), lead = (from: number, to: number) => { let b = a.men[from], bv = -1; for (let i = from; i < Math.min(to, a.men.length); i++) { const p = sim.person(a.men[i]); if (!p) continue; const v = p.id === a.general ? 1e6 : p.rank * 1000 + p.skills[S.LEAD]; if (v > bv) { bv = v; b = p.id; } } return b; };
  const sq = n - (n % 10), s = lead(sq, sq + 10); if (s !== id) return s; const co = n - (n % 30), c = lead(co, co + 30); return c !== id ? c : a.general;
}
/** Ordena una columna para que cada escuadra tenga su mando. */
export function column(men: Person[]): Person[] { const l = [...men].sort((a, b) => b.rank - a.rank || b.skills[S.LEAD] - a.skills[S.LEAD] || a.id - b.id), n = Math.ceil(l.length / 10), out: Person[] = []; const heads = l.slice(0, n), rest = l.slice(n); heads.forEach((h, i) => out.push(h, ...rest.slice(i * 9, i * 9 + 9))); return out; }
/** Cuánto sostiene a la tropa tener mandos de carrera, 0-8 de moral. */
export const cohesion = (men: Person[]): number => Math.min(8, (men.filter((p) => p.rank).length / Math.max(1, men.length / 10)) * 8);

// ------------------------------------------------------------------ órdenes del jugador
export type MilOp = 'golpe' | 'desbaratar' | 'paga' | 'ascender' | 'degradar';
/** Por qué una orden no se puede dar; '' si se puede. */
export function milLock(sim: Sim, k: Kingdom, op: MilOp, p?: Person): string {
  if (op === 'desbaratar') return k.mil.plot ? '' : 'no hay ninguna conjura en marcha'; if (op === 'paga') return purse(sim, k) < 1 ? 'no hay oro en el tesoro ni grano libre en la capital' : troops(sim, k).length ? '' : 'no hay tropa';
  if (!p || p.dead || sim.kingOf(p) !== k) return 'no es del reino'; if (!serves(sim, k, p)) return p.id === k.ruler ? 'ya gobierna' : 'no presta servicio de armas';
  if (op === 'golpe') { const a = sim.st.armies.find((q) => q.id === p.army); return p.rank < 1 ? 'no manda a nadie' : a && a.general !== p.id ? 'está en campaña a las órdenes de otro' : a?.men.includes(k.ruler) ? 'quien gobierna marcha con el ejército' : a?.state === 'golpe' ? 'ya está en eso' : ''; }
  return op === 'ascender' ? (p.rank >= 3 ? 'el paso a general se da nombrándolo en el reino' : '') : p.rank ? '' : 'no tiene grado';
}
export function military(sim: Sim, k: Kingdom, op: MilOp, id = 0): void {
  const p = sim.person(id), r = sim.person(k.ruler); if (milLock(sim, k, op, p) || !r) return;
  if (op === 'paga') { bonus(sim, k); return; } if (op === 'desbaratar') { const o = k.mil.plot!, h = sim.person(o.head); if (h) { const l = [h, ...o.in.map((q) => sim.person(q)).filter((q): q is Person => !!q)]; const e = sim.log('rebelion', `Cae la conjura de ${fullName(h)} antes de empezar.`, 3, { k: [k.id], who: [h.id], set: h.set, th: `c${h.id}`, why: [k.mil.plot?.ev ?? 0] }); fact(sim, k, 'revuelta', e.s); act(sim, k, e.s); punish(sim, k, r, l, 58); } const a = sim.st.armies.find((q) => q.kingdom === k.id && q.state === 'golpe'); if (a) { a.state = 'retirada'; a.since = sim.tick; } k.mil.plot = null; k.mil.last = sim.tick; return; }
  if (op === 'golpe') { if (k.mil.plot?.head !== p!.id) k.mil.plot = null; launch(sim, k, r, p!); if (k.mil.plot) (k.mil.plot as NonNullable<Mil['plot']>).sure = true; return; }
  if (op === 'ascender') { const s = p!.rank + 1; if (s === 3) for (const q of troops(sim, k)) if (q.set === p!.set && q.rank === 3) { q.rankFix = 0; setRank(sim, k, q, 2); } setRank(sim, k, p!, s, 'por una voluntad superior'); p!.rankFix = 1; } else { setRank(sim, k, p!, p!.rank - 1, 'por una voluntad superior'); p!.rankFix = p!.rank ? 1 : -1; } musterRoll(sim, k);
}
/** Pone a alguien al frente de las armas del reino o de una plaza, aunque no fuera soldado. */
export function enlist(sim: Sim, k: Kingdom, p: Person, r: 3 | 4, why = 'por una voluntad superior'): void {
  if (p.job !== 'soldado') { setJob(sim, p, 'soldado'); p.fix = 'soldado'; } for (const q of troops(sim, k)) if (q !== p && q.rank === r && (r === 4 || q.set === p.set)) { q.rankFix = 0; setRank(sim, k, q, r - 1); } setRank(sim, k, p, r, why); p.rankFix = 1; musterRoll(sim, k);
}
export function discharge(sim: Sim, k: Kingdom, p: Person): void { setRank(sim, k, p, 0, 'por una voluntad superior'); p.rankFix = -1; if (p.fix === 'soldado') p.fix = ''; musterRoll(sim, k); }
