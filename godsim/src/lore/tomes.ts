import { TPY } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import { shelf } from '../juris/works';
import type { Work } from '../juris/types';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { MASTER, nameOf } from './arts';

/**
 * Libros de oficio. Comparten estantes, incendios, ruinas y censura con las obras de derecho (juris/works.ts): son la misma clase de obra, con `art`.
 * Los escribe o los copia gente con el oficio de escriba, y cada uno gasta cuero o arcilla.
 */
export const tomes = (sim: Sim): Work[] => sim.st.texts.filter((w) => w.art);
/** Saberes que se pueden leer en la ciudad. */
export function shelfOf(sim: Sim, s: Settlement): Set<string> { const o = new Set<string>(); for (const w of sim.st.texts) if (w.art && !w.lost && w.at.includes(s.id)) o.add(w.art); return o; }
/** Trabajo de copia que lleva un libro. */
export const PAGES = 9;
/** De qué se hacen: pergamino, o tablillas donde no hay cuero. */
function sheet(s: Settlement): boolean { for (const [r, n] of [[R.LEATHER, 1], [R.CLAY, 2]]) if (s.stock[r] >= n) { s.stock[r] -= n; s.cons[r] += n; return true; } return false; }
const linked = (sim: Sim, a: Settlement, b: Settlement): boolean => a.kingdom === b.kingdom || sim.st.routes.some((r) => sim.tick - r.last < TPY && ((r.a === a.id && r.b === b.id) || (r.b === a.id && r.a === b.id)));

export function scribe(sim: Sim, s: Settlement, p: Person, art: string): Work {
  const old = sim.st.texts.some((w) => w.art === art), w: Work = { art, id: sim.id(), k: 'tecnica', t: `Tratado de ${nameOf(art).toLowerCase()}${old ? `, según ${fullName(p)}` : ''}`, by: p.id, name: fullName(p), org: 0, cur: '', con: [], y: sim.tick, king: s.kingdom, set: s.id, base: 0, at: [s.id], ban: [], lost: 0, hid: 0, found: 0, says: `Lo que ${fullName(p)} sabía hacer, contado paso por paso.` };
  sim.st.texts.push(w); p.fame += 3; sim.bio(p, `Dejó escrito lo que sabía en «${w.t}».`); return w;
}
/** Con las hojas listas, se escribe lo que nadie escribió o se copia lo que está en otra ciudad. Primero, lo que menos gente ejerce. */
export function scriptorium(sim: Sim, s: Settlement, k: Kingdom): void {
  const e = s.edu; if (e.pages < PAGES || !hasTech(k, 'escritura') || !shelf(sim, s)) return; const have = shelfOf(sim, s), f = (id: string) => (id === e.focus ? -100 : 0) + (e.n[id] ?? 0);
  const own = new Map<string, Person>(); for (const p of sim.mem(s.id)) if (!p.dead && p.know) for (const id in p.know) if (p.know[id] >= MASTER && !have.has(id) && (own.get(id)?.know![id] ?? 0) < p.know[id]) own.set(id, p);
  const copy = tomes(sim).filter((w) => !w.lost && !have.has(w.art!) && !w.ban.includes(k.id) && w.at.some((i) => { const o = sim.sett(i); return !!o && linked(sim, s, o) && (o.kingdom === s.kingdom || !sim.king(o.kingdom)?.wis.secret.includes(w.art!)); }));
  const l: [string, Person | Work][] = [...own, ...copy.map((w): [string, Work] => [w.art!, w])]; if (!l.length) { e.pages = PAGES; return; }
  l.sort((a, b) => f(a[0]) - f(b[0]) || (a[0] < b[0] ? -1 : 1)); if (!sheet(s)) { e.pages = PAGES; return; } e.pages = Math.max(0, e.pages - PAGES / (hasTech(k, 'imprenta') ? 3 : 1)); const [id, q] = l[0];
  if ('know' in q || 'fam' in q) { const w = scribe(sim, s, q as Person, id); sim.log('cultura', `${w.name} deja escrito en ${s.name} el «${w.t}».`, 1, { set: s.id, who: [w.by], k: [k.id] }); } else (q as Work).at.push(s.id);
}
/** Dónde se copia. */
export const desk = (sim: Sim, s: Settlement) => hasBuilding(sim, s, 'biblioteca') ?? hasBuilding(sim, s, 'universidad') ?? hasBuilding(sim, s, 'escuela') ?? hasBuilding(sim, s, 'esc_derecho');
