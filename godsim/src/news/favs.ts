import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import { ANIMALS } from '../entities/species';
import { mythName } from '../myth/creatures';
import type { Sim } from '../sim/sim';
import type { Fav, FavKind } from '../sim/state';

/**
 * Favoritos: a quién quiere seguir de cerca quien juega. Se guardan con la partida, pero nada del mundo los mira: marcar a alguien no le cambia la suerte.
 * Cuando uno muere o cae, su renglón queda con la fecha y la causa.
 */
export const FAV_KINDS: [FavKind, string][] = [['persona', 'Personas'], ['criatura', 'Criaturas'], ['animal', 'Animales'], ['asentamiento', 'Ciudades'], ['reino', 'Reinos']];
export const canFav = (k: string): k is FavKind => FAV_KINDS.some(([q]) => q === k);
export const favOf = (sim: Sim, k: string, id: number): Fav | undefined => sim.st.favs.find((f) => f.id === id && f.k === k);

interface Now { name: string; x: number; y: number; end: number; how: string }
/** Cómo está hoy; undefined si ya no queda rastro en el mundo. */
export function favNow(sim: Sim, k: FavKind, id: number): Now | undefined {
  if (k === 'persona') { const p = sim.anyone(id); return p && { name: fullName(p), x: p.x, y: p.y, end: p.dead, how: p.cause }; }
  if (k === 'animal') { const a = sim.animals.get(id); return a && a.hp > 0 ? { name: ANIMALS[a.sp].name, x: a.x, y: a.y, end: 0, how: '' } : undefined; }
  if (k === 'criatura') { const c = sim.st.creatures.find((q) => q.id === id); return c && c.hp > 0 ? { name: mythName(c), x: c.x, y: c.y, end: 0, how: '' } : undefined; }
  if (k === 'asentamiento') { const s = sim.setts.get(id); return s && { name: s.name, x: s.x, y: s.y, end: s.dead, how: s.dead ? 'quedó abandonada' : '' }; }
  const r = sim.king(id), c = r && sim.setts.get(r.capital); return r && { name: r.name, x: c?.x ?? 0, y: c?.y ?? 0, end: r.dead, how: r.dead ? 'dejó de existir' : '' };
}
/** Marca o desmarca. */
export function setFav(sim: Sim, k: FavKind, id: number, on: boolean): void {
  const l = sim.st.favs, i = l.findIndex((f) => f.id === id && f.k === k); if (!on) { if (i >= 0) l.splice(i, 1); return; } if (i >= 0) return;
  const n = favNow(sim, k, id); if (n) l.push({ k, id, t: sim.tick, name: n.name, x: n.x, y: n.y, end: n.end, how: n.how });
}
/** Una vez por día: anota dónde andan y qué fue de los que ya no están. */
export function favDay(sim: Sim): void {
  for (const f of sim.st.favs) { if (f.end) continue; const n = favNow(sim, f.k, f.id); if (!n) { f.end = sim.tick; f.how = f.k === 'animal' ? 'murió' : 'dejó este mundo'; continue; } f.name = n.name; f.x = n.x; f.y = n.y; f.end = n.end; f.how = n.how; }
}
/** Cómo terminó, en una frase. */
export const farewell = (f: Fav): string => (f.k === 'persona' ? `${f.name} murió${f.how ? ` por ${f.how}` : ''}.` : f.k === 'animal' ? `Murió tu favorito: ${f.name.toLowerCase()}.` : `${f.name} ${f.how}.`);
export const yearsWith = (sim: Sim, f: Fav): number => Math.floor(((f.end || sim.tick) - f.t) / TPY);
