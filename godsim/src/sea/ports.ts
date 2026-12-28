import type { Cost } from '../economy/buildings';
import { put } from '../economy/storage';
import { PORTS } from './tiers';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Building, type Kingdom, type Settlement, type Ship, type ShipKind } from '../sim/state';

/**
 * Puertos. El nivel del edificio fija cuántos barcos de cada clase puede tener una ciudad: son topes, no regalos.
 * Todo barco que entra al registro de una ciudad (botado, apresado o mudado) pasa por `room`.
 */
export { PORTS };
/** Nivel mínimo para embarcar tropa. */
export const LEVY = 2;
export const portOf = (sim: Sim, s: Settlement): Building | undefined => { let b: Building | undefined; for (const q of sim.ofType(s, 'puerto')) if (q.lvl > (b?.lvl ?? 0)) b = q; return b; };
export const portLevel = (sim: Sim, s: Settlement | undefined): number => (s ? Math.min(3, portOf(sim, s)?.lvl ?? 0) : 0);
export const capOf = (sim: Sim, s: Settlement, kind: ShipKind): number => PORTS[portLevel(sim, s)].cap[kind];
export const countOf = (sim: Sim, s: Settlement, kind: ShipKind): number => { let n = 0; for (const q of sim.st.ships) if (q.set === s.id && q.kind === kind) n++; return n; };
/** Amarras libres para esa clase, contando el barco que está en la grada. */
export const room = (sim: Sim, s: Settlement, kind: ShipKind): number => capOf(sim, s, kind) - countOf(sim, s, kind) - (s.sea.slip === kind ? 1 : 0);
/** Anota el barco en el puerto del reino con amarra libre más cercano a donde está. Falso si no entra en ninguno. */
export function adopt(sim: Sim, q: Ship, kid: number): boolean {
  let b: Settlement | null = null, bd = 1e9; for (const s of sim.livingSetts(kid)) { if (s.id !== q.set && room(sim, s, q.kind) <= 0) continue; if (s.id === q.set && !portLevel(sim, s)) continue; const d = Math.hypot(s.x - q.x, s.y - q.y); if (d < bd) { bd = d; b = s; } }
  if (!b) return false; q.set = b.id; return true;
}
/** Se desguaza: la mitad de la madera vuelve al depósito. */
export function scrap(sim: Sim, q: Ship, cost: Cost, s: Settlement | undefined): void { sim.st.ships = sim.st.ships.filter((o) => o !== q); if (s) for (const [r, n] of cost) if (r === R.WOOD || r === R.PLANKS) put(sim, s, r, n * 0.5, s.x, s.y, false); }

/** Por qué no se puede ampliar el puerto, o ''. */
export function portLock(sim: Sim, s: Settlement, k: Kingdom | undefined): string {
  const b = portOf(sim, s); if (!b) return 'Todavía no hay puerto.'; if (b.lvl >= 3) return 'Ya es un puerto avanzado.'; if (b.mat.length || b.prog < b.need) return 'Ya hay una obra en el puerto.'; const d = PORTS[b.lvl + 1];
  return !hasTech(k, d.tech) ? `Hace falta ${d.tech === 'armada' ? 'la guerra naval' : 'la navegación'}.` : s.pop < d.pop ? `Hacen falta ${d.pop} habitantes: no alcanzan los brazos.` : '';
}
/** El oro que falte lo pone la caja de la ciudad y después el tesoro del reino. */
export function fund(s: Settlement, k: Kingdom, n: number): void { let lack = n - s.stock[R.GOLD]; if (lack <= 0) return; const a = Math.min(lack, s.city.coin); s.city.coin -= a; s.stock[R.GOLD] += a; lack -= a; const b = Math.min(lack, k.treasury * 0.5); if (b > 0) { k.treasury -= b; s.stock[R.GOLD] += b; } }
export const goldOf = (cost: Cost): number => cost.find(([r]) => r === R.GOLD)?.[1] ?? 0;
