import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';

/** Parentesco: todo se deduce de quién es hijo de quién, vivos o muertos, vivan donde vivan. */
const some = (sim: Sim, ids: number[]): Person[] => [...new Set(ids)].map((id) => (id ? sim.anyone(id) : undefined)).filter((q): q is Person => !!q);
export const parentsOf = (sim: Sim, p: Person): Person[] => some(sim, [p.mother, p.father]);
export const kidsOf = (sim: Sim, p: Person): Person[] => some(sim, p.children);
export const siblingsOf = (sim: Sim, p: Person): Person[] => some(sim, parentsOf(sim, p).flatMap((q) => q.children)).filter((q) => q !== p);
export type Tie = 'abuelos' | 'nietos' | 'tios' | 'sobrinos' | 'primos' | 'suegros' | 'cunados' | 'yernos';
export function kindred(sim: Sim, p: Person): Record<Tie, Person[]> {
  const up = parentsOf(sim, p), sib = siblingsOf(sim, p), kids = kidsOf(sim, p), uncles = [...new Set(up.flatMap((q) => siblingsOf(sim, q)))], mates = some(sim, [p.spouse, ...p.wives]), wed = (l: Person[]) => some(sim, l.map((q) => q.spouse)).filter((q) => q !== p);
  return { abuelos: [...new Set(up.flatMap((q) => parentsOf(sim, q)))], nietos: [...new Set(kids.flatMap((q) => kidsOf(sim, q)))], tios: uncles, sobrinos: [...new Set(sib.flatMap((q) => kidsOf(sim, q)))], primos: [...new Set(uncles.flatMap((q) => kidsOf(sim, q)))],
    suegros: [...new Set(mates.flatMap((q) => parentsOf(sim, q)))], cunados: [...new Set([...mates.flatMap((q) => siblingsOf(sim, q)), ...wed(sib)])], yernos: wed(kids) };
}
/** Grado de sangre entre dos personas: pasos hasta el antepasado común, sumados. 0 si no hay lazo en cuatro generaciones. */
export function degree(sim: Sim, a: Person, b: Person): number {
  if (a === b) return 0; const reach = (p: Person) => { const m = new Map<number, number>([[p.id, 0]]); let l = [p]; for (let d = 1; d <= 4; d++) { l = l.flatMap((q) => parentsOf(sim, q)); for (const q of l) if (!m.has(q.id)) m.set(q.id, d); } return m; };
  const A = reach(a), Z = reach(b); let best = 0; for (const [id, d] of A) { const e = Z.get(id); if (e !== undefined && (!best || d + e < best)) best = d + e; } return best;
}
/** Parientes de alguien en el orden en que la sangre los acerca a su herencia. */
export function bloodLine(sim: Sim, p: Person): [Person, string, number][] {
  const out: [Person, string, number][] = [], seen = new Set<number>([p.id]), g = (q: Person, m: string, f: string) => (q.sex ? m : f), put = (l: Person[], m: string, f: string, v: number) => { for (const q of [...l].sort((a, b) => a.born - b.born || a.id - b.id)) if (!q.dead && !seen.has(q.id)) { seen.add(q.id); out.push([q, g(q, m, f), v]); } }, k = kindred(sim, p);
  put(kidsOf(sim, p), 'hijo', 'hija', 100); put(k.nietos, 'nieto', 'nieta', 72); put(siblingsOf(sim, p), 'hermano', 'hermana', 80); put(k.sobrinos, 'sobrino', 'sobrina', 60); put(parentsOf(sim, p), 'padre', 'madre', 50); put(k.tios, 'tío', 'tía', 48); put(k.primos, 'primo', 'prima', 42); return out;
}
