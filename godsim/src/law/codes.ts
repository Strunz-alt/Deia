import { onCode } from '../juris/spread';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import { S, type Kingdom } from '../sim/state';
import { LAW } from './catalog';
import { codeOf, fact } from './legal';
import { doctrine } from './thought';
import { lawSchool } from './tiers';
import type { Branch } from './types';

/**
 * Codificación. Sancionar un código no lo escribe: abre una comisión que trabaja mes a mes según cuántos
 * juristas haya. Terminado, sus leyes pesan menos, los juicios son más rápidos y parejos, y cuesta más
 * tocarlas. Cada cambio posterior lo gasta, hasta que conviene rehacerlo.
 */
const CODES: Partial<Record<Branch, string>> = { constitucional: 'cod_constitucional', administrativa: 'cod_administrativa', penal: 'cod_penal', procesal: 'cod_procesal', civil: 'cod_civil', laboral: 'cod_laboral', mercantil: 'cod_mercantil', agraria: 'cod_agraria', tributaria: 'cod_tributaria' };
const BACK = new Map(Object.entries(CODES).map(([b, id]) => [id, b as Branch]));
export const CODE_LAWS = CODES;
/** Una rama con menos leyes que éstas no se puede codificar. */
export const CODE_MIN = 3;
export const codeBranch = (id: string): Branch | undefined => BACK.get(id);
const inside = (k: Kingdom, b: Branch): string[] => k.legal.laws.filter((l) => LAW[l.id].branch === b && !codeBranch(l.id)).map((l) => l.id);
/** Leyes de la rama que el código no reúne. */
export const looseLaws = (k: Kingdom, b: Branch): string[] => { const c = codeOf(k, b); return inside(k, b).filter((id) => !c?.arts.includes(id)); };
const head = (sim: Sim, k: Kingdom) => { let b, bs = -1; for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead && p.job === 'jurista') { const v = p.skills[S.LORE] + p.fame * 0.5; if (v > bs) { bs = v; b = p; } } return b; };

export function openCode(sim: Sim, k: Kingdom, b: Branch, now: boolean): void {
  if (k.legal.codes.some((c) => c.b === b)) return; const r = sim.person(k.ruler), first = r ? fullName(r).split(' ')[0] : k.base;
  k.legal.codes = [...k.legal.codes, { b, name: b === 'constitucional' ? `Constitución de ${k.base}` : `${LAW[CODES[b]!].name} de ${first}`, t: sim.tick, by: head(sim, k)?.id ?? 0, done: now ? 1 : 0, arts: now ? inside(k, b) : [], coh: 100, ed: 1 }];
}
export const dropCode = (k: Kingdom, b: Branch): void => { k.legal.codes = k.legal.codes.filter((c) => c.b !== b); };
/** Una ley suelta, una reforma o una derogación le quitan coherencia al código de su rama. */
export function loosen(k: Kingdom, id: string, n: number): void {
  if (codeBranch(id) || !LAW[id]) return; const c = codeOf(k, LAW[id].branch); if (!c) return;
  k.legal.codes = k.legal.codes.map((q) => (q === c ? { ...q, coh: Math.max(0, q.coh - n), arts: q.arts.filter((a) => a !== id || k.legal.laws.some((l) => l.id === a)) } : q));
}
/** Manda rehacer un código gastado: la comisión vuelve a reunirse. `now` lo deja listo en el acto. */
export function recode(sim: Sim, k: Kingdom, b: Branch, now: boolean): boolean {
  const c = k.legal.codes.find((q) => q.b === b); if (!c) return false; const j = head(sim, k)?.id ?? c.by;
  k.legal.codes = k.legal.codes.map((q) => (q === c ? { ...q, t: sim.tick, by: j, done: now ? 1 : 0.4, arts: now ? inside(k, b) : q.arts, coh: now ? 100 : q.coh, ed: q.ed + (c.done >= 1 ? 1 : 0) } : q)); if (now) tell(sim, k, b); return true;
}
function tell(sim: Sim, k: Kingdom, b: Branch): void {
  const c = k.legal.codes.find((q) => q.b === b)!, p = sim.person(c.by), e = sim.log('ley', `${k.name} promulga ${b === 'constitucional' ? 'la' : 'el'} «${c.name}»${c.ed > 1 ? `, ${c.ed}.ª edición` : ''}: ${c.arts.length} leyes en un solo cuerpo${p ? `, obra de ${fullName(p)}` : ''}.`, 3, { k: [k.id], set: k.capital, who: p ? [p.id] : [] }); fact(sim, k, 'ley', e.s);
  if (p) { p.fame += 12; sim.bio(p, `Dirigió la redacción de «${c.name}».`); } k.legal.trust = Math.min(100, k.legal.trust + 5); k.legit = Math.min(100, k.legit + 3); onCode(sim, k, c);
}
/** Lo que avanza por mes la redacción de un código, entre 0 y 1. */
export const codePace = (sim: Sim, k: Kingdom): number => { let n = 0; for (const s of sim.livingSetts(k.id)) n += lawSchool(sim, s); return (0.02 + Math.min(0.14, n * 0.022)) * (1 + doctrine(k, 'code') * 0.5); };
export function codesMonth(sim: Sim, k: Kingdom): void {
  if (!k.legal.codes.length) return; const v = codePace(sim, k);
  for (const c of k.legal.codes) {
    if (c.done < 1) { const done = Math.min(1, c.done + v), full = done >= 1, arts = full ? inside(k, c.b) : c.arts; k.legal.codes = k.legal.codes.map((q) => (q === c ? { ...q, done, arts, coh: full ? 100 : q.coh, by: sim.person(q.by) ? q.by : head(sim, k)?.id ?? 0 } : q)); if (full) tell(sim, k, c.b); }
    else if (c.coh < 45 && sim.rng.chance(0.03 * (1 + doctrine(k, 'code')))) recode(sim, k, c.b, false);
  }
}
/** Cuánta certeza da el código de una rama, 0-1. */
export const certainty = (k: Kingdom, b: Branch): number => { const c = codeOf(k, b); return c ? c.coh / 100 : 0; };
