import { AT, edge } from '../entities/body';
import { SPECIES } from '../entities/species';
import { blankCivil } from '../law/types';
import { HERITAGE, HERITAGES } from './heritage';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { NRES, R, type Building, type BuildingType, type Person, type Settlement } from '../sim/state';

/** Dónde se guarda cada cosa. Lo que no tiene depósito propio va al almacén general. */
type Store = 'granero' | 'acopio' | 'general' | 'armas' | 'agua';
const KIND: Store[] = Array.from({ length: NRES }, (_, r) => (r === R.FOOD || r === R.BREAD ? 'granero' : r === R.WEAPONS || r === R.ARMOR ? 'armas' : r === R.WATER ? 'agua' : [R.WOOD, R.STONE, R.IRON, R.COAL, R.COPPER, R.TIN, R.CLAY].includes(r as never) ? 'acopio' : 'general'));
/** Capacidad, por recurso, que aporta cada edificio terminado. */
const ROOM: Partial<Record<BuildingType, Partial<Record<Store, number>>>> = {
  granero: { granero: 260 }, almacen: { acopio: 70, general: 120, armas: 10 }, deposito: { acopio: 200 }, armeria: { armas: 100 }, cuartel: { armas: 25 }, pozo: { agua: 70 },
  mercado: { general: 40, granero: 40 }, palacio: { general: 60 }, ayuntamiento: { general: 30 },
};
for (const h of HERITAGES) { const f = HERITAGE[h].fx; if (f.grano || f.agua || f.bienes) ROOM[h] = { granero: f.grano, agua: f.agua, general: f.bienes }; }
export const roomOf = (type: BuildingType, r: number): number => ROOM[type]?.[KIND[r]] ?? 0;
const plaza = (s: Settlement, r: number): number => { switch (KIND[r]) { case 'granero': return 110 + s.pop * 0.9; case 'acopio': return 80 + s.pop * 0.25; case 'armas': return 14 + s.pop * 0.08; case 'agua': return 40 + s.pop * 0.4; default: return 45 + s.pop * 0.15; } };

/** Recalcula capacidades. Se llama cada mes y cuando un depósito se termina o cae. */
export function refreshStores(sim: Sim, s: Settlement): void {
  const big = hasTech(sim.king(s.kingdom), 'almacenaje') ? 1.4 : 1;
  s.stores = []; for (let r = 0; r < NRES; r++) s.cap[r] = plaza(s, r) * big;
  for (const id of s.bld) { const b = sim.buildings.get(id); if (!b || !b.lvl || !ROOM[b.type]) continue; s.stores.push(id); for (let r = 0; r < NRES; r++) s.cap[r] += roomOf(b.type, r) * big; }
}
/** Campos económicos de un pueblo recién fundado. */
export const blankEconomy = () => ({
  mayor: 0, stage: 0, troop: 0, quota: {}, goal: new Array<number>(NRES).fill(0), cap: new Array<number>(NRES).fill(100), stores: [] as number[], ores: [] as number[], near: { trees: [] as number[], berries: [] as number[], fish: [] as number[] }, scouted: -999,
  needs: [] as [string, number][], next: [] as Settlement['next'], crises: [] as Settlement['crises'], lastCrisis: {} as Record<string, number>, deco: [] as Settlement['deco'], yard: [] as number[], fit: {} as Record<number, number>, mouths: 1, lore: [] as Settlement['lore'], escort: 0, sold: 0, bought: 0, sea: { slip: '', want: '', block: 0, built: 0, lost: 0 } as Settlement['sea'], ...blankCivil(NRES),
});
export const full = (s: Settlement, r: number): boolean => s.stock[r] >= s.cap[r] * 0.97;

/**
 * El inventario del pueblo está repartido entre sus depósitos en proporción a su capacidad:
 * si uno cae, se pierde su parte. Un poco queda desparramado y se puede rescatar.
 */
export function loseStore(sim: Sim, s: Settlement, b: Building): number {
  let lost = 0;
  if (b.lvl) for (let r = 0; r < NRES; r++) {
    const part = roomOf(b.type, r); if (!part || !s.cap[r]) continue;
    const n = s.stock[r] * Math.min(1, part * (s.cap[r] > 0 && hasTech(sim.king(s.kingdom), 'almacenaje') ? 1.4 : 1) / s.cap[r]); s.stock[r] -= n; lost += n; if (n > 4 && r !== R.WATER) drop(sim, b.x, b.y, r, n * 0.25);
  }
  return lost;
}

// ------------------------------------------------------------------ carga personal
const BULK = Array.from({ length: NRES }, (_, r) => (r === R.FOOD || r === R.BREAD || r === R.WATER ? 11 : r === R.WOOD || r === R.PLANKS ? 7 : r === R.STONE || r === R.MATS || r === R.CLAY || r === R.IRON || r === R.COAL || r === R.COPPER || r === R.TIN ? 5.5 : r === R.GOLD ? 3 : 6));
/** Lo máximo que una persona lleva a cuestas, según su fuerza y el bien. */
export const carryCap = (p: Person, r: number): number => BULK[r] * Math.sqrt(SPECIES[p.sp].str / 10) * (p.traits.includes('fortachón') ? 1.2 : 1) * (1 + edge(p, AT.FUE) * 0.5);
/** Carretilla de los campamentos: mucho volumen, paso lento. */
export const CART = 24;
export function load(p: Person, r: number, n: number): void {
  if (n <= 0) return;
  if (p.carry === r) { p.carryN += n; return; } if (p.carry < 0 || p.carryN <= 0) { p.carry = r; p.carryN = n; return; }
  const e = p.bag.find((q) => q[0] === r); if (e) e[1] += n; else p.bag.push([r, n]);
}
export const laden = (p: Person): boolean => (p.carry >= 0 && p.carryN > 0) || p.bag.length > 0;
export function unload(p: Person): [number, number][] { const out: [number, number][] = p.carry >= 0 && p.carryN > 0 ? [[p.carry, p.carryN]] : []; out.push(...p.bag); p.carry = -1; p.carryN = 0; if (p.bag.length) p.bag = []; return out; }
/** Suelta todo donde está: queda en el suelo, no desaparece. */
export function dropAll(sim: Sim, p: Person): void { for (const [r, n] of unload(p)) drop(sim, p.x, p.y, r, n); }

export function drop(sim: Sim, x: number, y: number, r: number, n: number): void {
  if (n < 0.2 || r === R.WATER) return;
  const e = sim.dropAt(x, y, r); if (e) { e.n += n; e.t = sim.tick; return; }
  if (sim.st.drops.length > 900) return; sim.addDrop({ x, y, r, n, t: sim.tick });
}

/** Guarda en el depósito; lo que no entra queda apilado afuera. */
export function put(sim: Sim, s: Settlement, r: number, n: number, x: number, y: number, made = true): void {
  const fit = Math.min(n, Math.max(0, s.cap[r] - s.stock[r])); s.stock[r] += fit; if (made) s.prod[r] += fit; if (n - fit > 0.5) drop(sim, x, y, r, n - fit);
}
export function take(s: Settlement, r: number, n: number): number { const m = Math.min(n, Math.max(0, s.stock[r])); s.stock[r] -= m; s.cons[r] += m; return m; }

/** Depósito abierto más cercano para un bien; la plaza central siempre sirve. */
export function depot(sim: Sim, s: Settlement, p: Person, r: number): [number, number] {
  let bx = s.x, by = s.y, bd = Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y));
  for (const id of s.stores) { const b = sim.buildings.get(id); if (!b || !roomOf(b.type, r)) continue; const d = Math.max(Math.abs(b.x - p.x), Math.abs(b.y - p.y)); if (d < bd) { bd = d; bx = b.x; by = b.y; } }
  return [bx, by];
}

/** Material ya comprometido en obras abiertas: nadie más debería gastarlo. */
export const committed = (sim: Sim, s: Settlement, r: number): number => sim.owes(s.id, r);
export const free = (sim: Sim, s: Settlement, r: number): number => s.stock[r] - committed(sim, s, r);
