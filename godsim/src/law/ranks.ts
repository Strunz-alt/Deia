import { knows } from '../juris/concepts';
import { TPY } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Kingdom, Settlement } from '../sim/state';
import { LAW } from './catalog';
import { CITY_LAW, dropOrdinance, note, setFuero } from './city';
import { fact, has, under } from './legal';
import { holds } from './principles';
import { politics } from './reform';
import { seatOf } from './seats';
import { lawSchool } from './tiers';
import type { Bill } from './types';

/**
 * Jerarquía de las normas. Cada escalón cede ante los de arriba:
 *   1 usos locales < 2 ordenanzas < 3 leyes propias de la ciudad < 4 leyes del reino < 5 constitución.
 * Una ley del reino sube a la constitución si es de la rama constitucional o si se la blindó (`legal.consti`).
 */
export type Rank = 1 | 2 | 3 | 4 | 5;
export const RANK_NAMES: Record<Rank, string> = { 1: 'Normas locales', 2: 'Ordenanzas de la ciudad', 3: 'Leyes propias de la ciudad', 4: 'Leyes del reino', 5: 'Constitución' };
export const RANK_NOTES: Record<Rank, string> = {
  1: 'Usos de los vecinos que arraigaron. Valen donde nadie escribió otra cosa.', 2: 'Las vota el concejo para la vida diaria. Caen si chocan con cualquier ley.',
  3: 'Fueros y estatutos que sólo rigen en esa ciudad. Donde la rama es compartida, un tribunal puede anularlos si contradicen al reino.', 4: 'Las sanciona el reino y valen para todas sus ciudades.',
  5: 'Cómo se gobierna y qué no se puede tocar. Ninguna norma puede contradecirla.',
};
export const entrenched = (k: Kingdom, id: string): boolean => k.legal.consti.includes(id);
export const rankOf = (k: Kingdom, id: string): 4 | 5 => (LAW[id].branch === 'constitucional' || entrenched(k, id) ? 5 : 4);
/** Hay constitución escrita si algo limita al poder o si ya se blindó alguna ley: entonces reformarla pide tres votos de cada cinco. */
export const written = (k: Kingdom): boolean => has(k, 'limite_const') || k.legal.consti.length > 0;
const rivals = (a: string, b: string): boolean => a !== b && ((!!LAW[a].slot && LAW[a].slot === LAW[b].slot) || !!LAW[a].vs?.includes(b) || !!LAW[b].vs?.includes(a));
/** ¿El proyecto toca la constitución? Entonces la mayoría simple no alcanza. */
export const constitutional = (k: Kingdom, b: Pick<Bill, 'law' | 'op'>): boolean => written(k) && (b.op === 'sancion' || b.op === 'restitucion' ? k.legal.laws.some((l) => !l.off && rankOf(k, l.id) === 5 && rivals(l.id, b.law)) : rankOf(k, b.law) === 5);
export const passes = (k: Kingdom, b: Pick<Bill, 'law' | 'op'>, yes: number, no: number): boolean => (yes + no > 1 && constitutional(k, b) ? yes * 2 >= no * 3 && yes > 0 : yes > no);

/** Qué leyes dejan sin lugar a cada ordenanza. */
export const CLASH: Record<string, string[]> = {
  tasa_vecinal: ['tes_central'], tasa_mercado: ['ec_libre', 'ec_laissez'], ronda: ['toque_queda'], juez_paz: ['jueces_sacer'], socorro: ['ec_austero'], pregonero: ['censura'], huertos: ['prop_noble'],
  carta: ['poderes_emerg'], arbitraje: ['monopolio'], puertas_ab: ['extranjeria', 'fronteras'], puertas_cer: ['hospitalidad', 'ciud_universal'],
};
/** Ley de rango mayor con la que choca una ordenanza en esa ciudad, o ''. */
export function clash(sim: Sim, s: Settlement, id: string): string { const v = under(sim, s); return CLASH[id]?.find((l) => has(v, l)) ?? ''; }
/** De qué escalón viene la ley que rige hoy en una ciudad. */
export function sourceOf(sim: Sim, s: Settlement, id: string): Rank | 0 { const k = sim.king(s.kingdom), l = under(sim, s)?.legal.laws.find((q) => q.id === id && !q.off); return !k || !l ? 0 : l.auth === 'costumbre' ? 1 : l.auth === 'fuero' || l.auth === 'estatuto' ? 3 : rankOf(k, id); }

const strike = (sim: Sim, k: Kingdom, s: Settlement, id: string, rank: Rank, by: string): void => { k.legal.struck = [...k.legal.struck, { t: sim.tick, set: s.id, id, rank, by }].slice(-60); };
/** Una vez por mes caen las ordenanzas que quedaron en contra de una ley. Las impuestas por voluntad divina no. */
export function ordinancesMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  for (const o of [...s.city.ord]) { if (o.how === 'divina') continue; const by = clash(sim, s, o.id); if (!by) continue; const top = sourceOf(sim, s, by) || 4; dropOrdinance(sim, s, o.id, `Por contradecir «${LAW[by].name}» (${RANK_NAMES[top as Rank].toLowerCase()}) cae`); strike(sim, k, s, o.id, 2, by); }
}
/** Control anual: un tribunal revisa si alguna ley de ciudad contradice al reino en una rama compartida. */
export function reviewYear(sim: Sim, k: Kingdom): void {
  const cap = sim.sett(k.capital); if (!cap) return; const { rng } = sim, court = hasBuilding(sim, cap, 'tribunal') ? 0.45 : cap.judges.length ? 0.25 : 0.08;
  if (rng.chance(court * (holds(k, 'jerarquia') ? 1.8 : 1) * (1 + knows(k, 'natural') * 0.5 + knows(k, 'constitucion') * 0.5))) for (const s of sim.livingSetts(k.id)) {
    const bad = Object.keys(s.city.fuero).find((id) => { const f = s.city.fuero[id]; if (f.how === 'divina' || seatOf(k, LAW[id].branch) !== 'compartida') return false; const l = k.legal.laws.find((q) => !q.off && (f.on ? rivals(q.id, id) : q.id === id)); return !!l && sim.tick - f.t > TPY; });
    if (!bad) continue; const on = s.city.fuero[bad].on, by = k.legal.laws.find((q) => !q.off && (on ? rivals(q.id, bad) : q.id === bad))!.id; setFuero(sim, s, bad, null, 'concejo'); s.loyalty = Math.max(0, s.loyalty - 4); strike(sim, k, s, bad, 3, by);
    note(sim, s, `El tribunal del reino anula la norma de la ciudad sobre «${LAW[bad].name}».`); fact(sim, k, 'juicio', sim.log('ley', `Un tribunal de ${k.name} anula una ley de ${s.name}: ${on ? `«${LAW[bad].name}» contradice «${LAW[by].name}»` : `la ciudad no puede excluir «${LAW[bad].name}»`}.`, 2, { set: s.id, k: [k.id] }).s); break;
  }
  // Lo que duró y se respeta se guarda en la constitución, fuera del alcance de una mayoría pasajera.
  if (!hasTech(k, 'escritura') || !has(k, 'limite_const') || k.legal.consti.length >= 8 || !lawSchool(sim, cap) || !rng.chance(0.22)) return;
  const l = k.legal.laws.filter((q) => !q.off && rankOf(k, q.id) === 4 && LAW[q.id].branch !== 'tributaria' && LAW[q.id].branch !== 'economica' && sim.tick - q.t > TPY * 8 && politics(k, q.id) > 3).sort((a, b) => politics(k, b.id) - politics(k, a.id) || a.t - b.t)[0]; if (l) entrench(sim, k, l.id, true, 'Tras años de respeto,');
}
export function entrench(sim: Sim, k: Kingdom, id: string, on: boolean, how: string): void {
  if (!LAW[id] || LAW[id].branch === 'constitucional' || entrenched(k, id) === on || (on && !k.legal.laws.some((l) => l.id === id))) return;
  k.legal.consti = on ? [...k.legal.consti, id] : k.legal.consti.filter((q) => q !== id); fact(sim, k, 'ley', sim.log('ley', `${how} «${LAW[id].name}» ${on ? 'entra en' : 'sale de'} la constitución de ${k.name}.`, 2, { k: [k.id], set: k.capital }).s);
}
export const ordName = (id: string): string => CITY_LAW[id]?.name ?? LAW[id]?.name ?? id;
