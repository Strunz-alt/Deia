import { mkTask } from '../ai/people';
import { MONTH_TEMP, TPY, monthOf } from '../core/calendar';
import { PEOPLE } from '../culture/peoples';
import { foodYears } from '../economy/labor';
import { hasBuilding } from '../economy/buildings';
import { W } from '../economy/jobs';
import { sk } from '../entities/practice';
import { SPECIES } from '../entities/species';
import { has, rate } from '../law/legal';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { WAYS } from './tables';
import { cosmosOf, docOf } from './units';

/**
 * El servicio de armas: quién puede pelear, a cuántos se puede llamar sin fundir al pueblo y cómo se instruyen los vecinos.
 * Nadie aparece de la nada: cada combatiente es alguien que deja su oficio y, si vuelve, lo retoma.
 */
export type Society = 'clan' | 'ciudadana' | 'senorial' | 'estatal';
/** Qué parte de los aptos responde como mucho a un llamado, según de quién es la guerra. Donde toda persona libre es guerrera van muchos por poco tiempo; donde pelean por un señor o por un Estado lejano, menos. */
export const SOCIETY: Record<Society, { name: string; desc: string; call: number }> = {
  clan: { name: 'Guerreros del clan', desc: 'Toda persona libre y sana es guerrera. Pelean con sus parientes y siguen a su jefe; no hay sueldo ni cuartel.', call: 0.36 },
  ciudadana: { name: 'Milicia ciudadana', desc: 'Pelear por la ciudad es parte de ser vecino. Se arman, practican y vuelven a su trabajo.', call: 0.3 },
  senorial: { name: 'Hueste de los señores', desc: 'Cada señor trae a los suyos y a parte de los vecinos de sus tierras.', call: 0.21 },
  estatal: { name: 'Levas del Estado', desc: 'El gobierno anota, llama y manda. Los llamados preferirían estar en otro lado.', call: 0.23 },
};
export function society(sim: Sim, k: Kingdom): Society {
  const way = PEOPLE[cosmosOf(sim, k)]?.way; if (has(k, 'privilegios') || has(k, 'prop_noble') || has(k, 'timar') || way === 'feudal' || way === 'casas' || docOf(k).id === 'feudal') return 'senorial';
  if (k.gov === 'tribu' || k.gov === 'confederacion' || way === 'clan' || way === 'nomada') return 'clan'; return k.gov === 'republica' || k.gov === 'democracia' || k.gov === 'ciudad-estado' ? 'ciudadana' : 'estatal';
}

/** ¿Está en condiciones de pelear hoy? Edad, salud, embarazo, prisión, esclavitud y cargos que no pueden quedar vacíos. */
export const fit = (sim: Sim, p: Person): boolean => !p.dead && p.hp > 55 && !p.sick && !p.preg && sim.adult(p) && sim.age(p) < SPECIES[p.sp].life * 0.7 && !p.master && !p.exp && p.jail <= sim.tick && p.held <= sim.tick && p.office !== 'juez' && p.job !== 'gobernante' && p.id !== sim.kingOf(p)?.ruler;
/** Instrucción militar de alguien, 0 a 100: la que dio la práctica, los años de cuartel y las batallas. */
export const drilled = (p: Person): number => Math.max(sk(p, 'instruccion'), Math.min(80, (p.xp.soldado ?? 0) / 14), Math.min(60, p.kills * 9));
/** Reservista: vecino que ya sabe formar porque sirvió o porque practica con la milicia. */
export const RESERVE = 22;
const small = (sim: Sim, p: Person): boolean => p.children.some((id) => { const c = sim.person(id); return !!c && !c.dead && sim.age(c) < SPECIES[c.sp].adult * 0.6; });
/** Oficios que no pueden vaciarse: de ellos come el pueblo entero. */
const KEEP: Record<string, number> = { agricultor: 0.6, pescador: 0.6, pastor: 0.5, cazador: 0.8, 'médico': 0.34, herrero: 0.5 };

/** Enganche de campaña: oro para cada uno al salir, qué parte más de los aptos puede atraer y desde qué riqueza deja de interesar, en grano. */
export const SOLDADA = { gold: 0.08, share: 0.14, poor: 12 };
export interface Ban { /** A cuántos se puede llamar hoy y la gente, en el orden en que iría. */ n: number; list: Person[]; /** De ellos, quienes van por la soldada y no por deber. */ paid: Person[]; share: number; parts: [string, number][] }
/** Llamado a las armas de un pueblo. `home`: la guerra está en su propia tierra. Cada freno sale de algo medido: despensa, cosecha, ánimo y cansancio. */
export function ban(sim: Sim, k: Kingdom, s: Settlement, home = false, /** Cuántas soldadas puede pagar el arca además de quienes van por deber. */ hire = 0): Ban {
  const soc = society(sim, k), fy = foodYears(s), month = monthOf(sim.tick), reap = month >= 6 && month <= 8 && fy < 1.2, law = rate(k, 'serv_militar'), parts: [string, number][] = [[SOCIETY[soc].name, SOCIETY[soc].call]]; let share = SOCIETY[soc].call;
  const add = (t: string, v: number) => { if (v) { parts.push([t, v]); share += v; } }, times = (t: string, f: number) => { if (Math.abs(f - 1) < 0.015) return; parts.push([t, share * (f - 1)]); share *= f; };
  add('Servicio obligatorio', law ? 0.05 + law * 0.4 : 0); add('Leva extraordinaria', has(k, 'leva_extra') ? 0.12 : 0); add('Cultura guerrera', sim.culture(s.culture)?.values.some((v) => v === 'guerrera' || v === 'belicosa') ? 0.05 : 0);
  times('Despensa', Math.max(0.35, Math.min(1, 0.35 + fy))); times('Tiempo de cosecha', reap ? 0.7 : 1); times('Lealtad y gobierno', Math.max(0.4, Math.min(1.1, 0.45 + (s.loyalty + k.legit) / 200))); times('Cansancio de la guerra', Math.max(0.3, 1 - k.exhaustion / 150)); times('La guerra está en casa', home ? 1.35 : 1); times('Estrategia', k.mil.war ? WAYS[k.mil.war.way].out : 1); share = Math.min(0.62, share);
  const able = sim.mem(s.id).filter((p) => p.job !== 'soldado' && p.job !== 'guardia' && !p.army && !p.band && fit(sim, p)), must = !!law || has(k, 'leva_extra'), size: Record<string, number> = {}, gone: Record<string, number> = {}; for (const p of able) size[p.job] = (size[p.job] ?? 0) + 1;
  // Van primero quienes saben formar y quienes se animan. Sin ley que obligue, el que no quiere se queda.
  const val = (p: Person) => (p.res ? 40 : 0) + drilled(p) * 1.2 + p.pers[P.COU] * 0.6 + p.skills[S.COMBAT] * 0.6 + p.loyal * 0.25 - (small(sim, p) ? 14 : 0) - (p.sex ? 0 : 6), will = (p: Person) => must || !!p.res || soc === 'clan' || home || p.pers[P.COU] + (p.loyal - 50) * 0.4 + drilled(p) * 0.3 > 38, n = Math.floor(able.length * share), out: Person[] = [], took = new Set<number>(), V = new Map(able.map((p) => [p.id, val(p)]));
  for (const p of able.sort((a, b) => V.get(b.id)! - V.get(a.id)! || a.id - b.id)) {
    if (out.length >= n) break; if (!will(p)) continue; if (small(sim, p)) { const q = p.spouse ? sim.person(p.spouse) : undefined; if (!q || q.dead || q.army || took.has(q.id)) continue; } // Nadie deja solos a sus hijos chicos.
    const cap = KEEP[p.job]; if (cap !== undefined && (gone[p.job] ?? 0) + 1 > Math.max(size[p.job] > 1 ? 1 : 0, Math.floor(size[p.job] * (1 - cap) + (home ? size[p.job] * 0.25 : 0)))) continue; gone[p.job] = (gone[p.job] ?? 0) + 1; took.add(p.id); out.push(p);
  }
  // Soldada: después de los que van por deber, el arca tienta a los que tienen poco. Valen los mismos cuidados: nadie deja chicos solos ni vacía un oficio, y con la despensa corta no se paga a nadie para irse.
  const paid: Person[] = [], room = hire > 0 && fy > 0.5 && !reap ? Math.min(hire, Math.floor(able.length * Math.min(SOLDADA.share, 0.62 - share))) : 0;
  if (room > 0) for (const p of able.filter((q) => !took.has(q.id) && q.grain + q.gold * 20 < SOLDADA.poor && !small(sim, q) && q.pers[P.COU] > 22).sort((a, b) => a.grain + a.gold * 20 - b.grain - b.gold * 20 || a.id - b.id)) { if (paid.length >= room) break; const cap = KEEP[p.job]; if (cap !== undefined && (gone[p.job] ?? 0) + 1 > Math.floor(size[p.job] * (1 - cap))) continue; gone[p.job] = (gone[p.job] ?? 0) + 1; took.add(p.id); paid.push(p); }
  if (paid.length) parts.push(['Soldada', paid.length / Math.max(1, able.length)]); out.push(...paid); return { n: out.length, list: out, paid, share, parts };
}

export interface Roll { pop: number; adults: number; fit: number; soldiers: number; guards: number; /** Aptos que ya saben formar. */ reserve: number; /** Anotados como reservistas. */ listed: number; /** A cuántos llamaría hoy. */ call: number; away: number; hired: number }
/** Quién es quién en un pueblo cuando se habla de guerra. */
export function roll(sim: Sim, s: Settlement): Roll {
  const r: Roll = { pop: 0, adults: 0, fit: 0, soldiers: 0, guards: 0, reserve: 0, listed: 0, call: 0, away: 0, hired: 0 }, k = sim.king(s.kingdom); for (const p of sim.mem(s.id)) { if (p.dead) continue; r.pop++; if (!sim.adult(p)) continue; r.adults++; if (p.army) { if (sim.st.armies.find((a) => a.id === p.army)?.kingdom === s.kingdom) r.away++; else r.hired++; } if (p.job === 'soldado') r.soldiers++; else if (p.job === 'guardia') r.guards++; else if (p.res) r.listed++; if (!p.army && fit(sim, p)) { r.fit++; if (p.job !== 'soldado' && p.job !== 'guardia' && drilled(p) >= RESERVE) r.reserve++; } }
  if (k) r.call = ban(sim, k, s).n; return r;
}
export function rollOf(sim: Sim, k: Kingdom): Roll { const t: Roll = { pop: 0, adults: 0, fit: 0, soldiers: 0, guards: 0, reserve: 0, listed: 0, call: 0, away: 0, hired: 0 }; for (const s of sim.livingSetts(k.id)) { const r = roll(sim, s); for (const q of Object.keys(t) as (keyof Roll)[]) t[q] += r[q]; } return t; }

/** Parte de los vecinos aptos que cada mes hace práctica de armas: depende de quién pelea en esa sociedad, de lo que manda la ley y del peligro. */
export function drillShare(sim: Sim, k: Kingdom, s: Settlement): number {
  const soc = society(sim, k), war = sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))), base = soc === 'clan' ? 0.1 : soc === 'ciudadana' ? 0.12 : 0.03;
  return (base + (has(k, 'serv_militar') ? 0.08 : 0) + (has(k, 'instruccion') ? 0.05 : 0) + (s.city.ord.some((o) => o.id === 'milicia') ? 0.08 : 0) + (docOf(k).id === 'hoplita' ? 0.05 : 0) + (sim.tick - s.alarm < TPY * 3 ? 0.06 : 0)) * (war ? 1.4 : 1);
}
/** Mensual: alarde de la milicia. Los citados dejan lo que hacían durante tres días: es trabajo que ese mes no se hace. En la cosecha o con hambre no se practica. */
export function musterDays(sim: Sim, k: Kingdom, s: Settlement): void {
  const m = monthOf(sim.tick); if (foodYears(s) < 0.25 || sim.tick - s.alarm < 15 || (m >= 6 && m <= 8 && foodYears(s) < 1.2) || MONTH_TEMP[m] < -9) return; const l = sim.mem(s.id).filter((p) => p.job !== 'soldado' && p.job !== 'guardia' && !p.army && fit(sim, p) && !p.party && p.pers[P.COU] > 28 && !(sim.st.player?.id === p.id)); if (l.length < 12) return; // En un caserío nadie sobra: ahí se trabaja.
  const n = Math.min(l.length, Math.round(l.length * drillShare(sim, k, s))); if (!n) return; const from = (sim.tick / 10 + s.id) | 0, yard = hasBuilding(sim, s, 'cuartel') ?? undefined; l.sort((a, b) => a.id - b.id); const own = l.filter((p) => p.res), rest = l.filter((p) => !p.res); // Primero practican los reservistas, por turno; después, quien quiera del vecindario.
  for (let i = 0; i < n; i++) { const p = i < own.length ? own[(from * n + i) % own.length] : rest[(from * 3 + i) % rest.length]; if (p.task && p.task.k !== 'trabajar' && p.task.k !== 'pasear' && p.task.k !== 'socializar') continue; if (p.task?.k === 'trabajar' && p.task.ph >= 2) continue; p.path = null; p.task = mkTask('trabajar', yard?.x ?? s.x, yard?.y ?? s.y, 3, 0, W.DRILL); }
}

/**
 * Cuántos soldados de oficio quiere cada pueblo. La cuenta es del reino: lo que un pueblo chico no llega a sostener solo se junta
 * en la capital, así un reino de aldeas también tiene una guardia. `own` es la parte que le toca por su tamaño y su peligro.
 */
export function standingFor(sim: Sim, k: Kingdom, s: Settlement, A: number, own: number, common: number): number {
  // Un reino de pocas familias no mantiene a nadie que no trabaje.
  const all = sim.livingSetts(k.id); if (A <= 18 && all.reduce((n, q) => n + q.adults, 0) <= 18) return 0; if (s.id !== k.capital) return Math.floor(A * own); let rest = A * own; for (const q of all) if (q !== s) { const v = q.adults * common; rest += v - Math.floor(v); } return Math.min(Math.round(rest), Math.max(1, Math.floor(A * 0.22)));
}
