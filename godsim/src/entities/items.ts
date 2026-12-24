import { autoFit } from './kit';
import { maxLife } from './body';
import { MYTHS, type Drop } from '../myth/bestiary';
import { mythName } from '../myth/creatures';
import { fullName } from './life';
import type { Sim } from '../sim/sim';
import { S, type Creature, type Item, type Person } from '../sim/state';

/** Objetos con historia. Salen de un cuerpo, de una guarida o de una ruina, pasan de mano en mano y se gastan. */
export type Eff = 'atk' | 'def' | 'arc' | 'vida' | 'saber';
export const QUALITY = ['', 'pobre', 'común', 'buena', 'excelente', 'legendaria'];
export const rarity = (i: Item): string => (i.val >= 28 ? 'legendario' : i.val >= 12 ? 'raro' : i.val >= 4 ? 'poco común' : 'común');
const MAX = 12;

export function make(sim: Sim, d: Drop, from: string, luck = 0): Item {
  const q = Math.max(1, Math.min(5, 1 + Math.floor(sim.rng.float(0, 3.2) + luck))), k = 0.6 + q * 0.16;
  const eff = d.eff && (Object.fromEntries(Object.entries(d.eff).map(([a, v]) => [a, +(v * k).toFixed(3)])) as Item['eff']);
  return { id: sim.id(), n: d.n, mat: d.mat, ...(d.fem ? { fem: true } : {}), val: +(d.val * k).toFixed(1), w: d.w, q, dur: 100, ...(d.slot ? { slot: d.slot } : {}), ...(eff ? { eff } : {}), ...(d.g ? { g: { ...d.g } } : {}), from, t: sim.tick, hist: [] };
}
/** Lo que deja una criatura al morir. Un jefe deja más y mejor. */
export function rollLoot(sim: Sim, c: Creature): Item[] {
  const from = `De ${mythName(c)}`, out: Item[] = []; for (const d of MYTHS[c.sp].loot ?? []) if (sim.rng.chance(Math.min(1, d.p * (c.lord ? 1.4 : 1)))) out.push(make(sim, d, from, c.lord ? 1.6 : 0)); return out;
}
/** Tesoros de guarida que no salen de ningún cuerpo. */
const HOARD: Drop[] = [
  { n: 'Copa de plata', mat: 'plata', val: 4, w: 0.6, p: 1, fem: true }, { n: 'Corona abollada', mat: 'oro', val: 14, w: 1, p: 0.35, fem: true }, { n: 'Collar de ámbar', mat: 'ámbar', val: 6, w: 0.2, p: 0.8, slot: 'amuleto', eff: { vida: 8 } },
  { n: 'Anillo del centinela', mat: 'hierro negro', val: 11, w: 0.1, p: 0.4, slot: 'anillo', eff: { def: 0.08 } }, { n: 'Anillo del duelista', mat: 'oro', val: 12, w: 0.1, p: 0.4, slot: 'anillo', eff: { atk: 0.09 } },
  { n: 'Amuleto de luna', mat: 'plata', val: 10, w: 0.1, p: 0.35, slot: 'amuleto', eff: { arc: 12 } }, { n: 'Tratado de bestias', mat: 'pergamino', val: 7, w: 1, p: 0.5, slot: 'libro', eff: { saber: 25 } }, { n: 'Poción curativa', mat: 'hierbas', val: 3, w: 0.4, p: 0.9, fem: true, slot: 'poción', eff: { vida: 35 } },
  { n: 'Tablillas de leyes', mat: 'barro cocido', val: 8, w: 3, p: 0.35, fem: true, slot: 'libro', eff: { saber: 45 } },
  { n: 'Espada de brasas', mat: 'acero rojo', val: 19, w: 2, p: 0.16, fem: true, slot: 'arma', g: { arm: 2, lvl: 2, ench: 'fuego' } }, { n: 'Hacha del deshielo', mat: 'acero azul', val: 18, w: 2.4, p: 0.16, fem: true, slot: 'arma', g: { arm: 3, lvl: 2, ench: 'hielo' } }, { n: 'Lanza del trueno', mat: 'bronce vivo', val: 19, w: 2.2, p: 0.14, fem: true, slot: 'arma', g: { arm: 1, lvl: 2, ench: 'rayo' } }, { n: 'Daga de víbora', mat: 'acero verde', val: 15, w: 0.8, p: 0.2, fem: true, slot: 'arma', g: { arm: 5, lvl: 2, ench: 'veneno' } }, { n: 'Maza sedienta', mat: 'hierro negro', val: 20, w: 3, p: 0.12, fem: true, slot: 'arma', g: { arm: 4, lvl: 2, ench: 'sangre' } }, { n: 'Casco antiguo', mat: 'bronce', val: 5, w: 2, p: 0.4, slot: 'casco', g: { arm: 0, lvl: 1 } }, { n: 'Estandarte perdido', mat: 'tela', val: 5, w: 1.5, p: 0.5 },
];
export function hoard(sim: Sim, rank: number, from: string): Item[] { const out: Item[] = []; for (let i = 0; i < rank; i++) { const d = sim.rng.pick(HOARD); if (sim.rng.chance(d.p)) out.push(make(sim, d, from, rank / 5)); } return out; }

/** Suma de lo que lleva puesto: un amuleto y un anillo a la vez, los que más valen. */
export function bonus(p: Person, k: Eff): number {
  if (!p.items?.length) return 0; let v = 0; for (const slot of ['amuleto', 'anillo'] as const) { let b: Item | undefined; for (const i of p.items) if (i.slot === slot && i.dur > 0 && (!b || i.val > b.val)) b = i; v += b?.eff?.[k] ?? 0; } return v;
}
export { maxLife };
/** Alguien malherido se toma lo que tenga. */
export function quaff(sim: Sim, p: Person): boolean {
  const i = p.items?.findIndex((q) => q.slot === 'poción') ?? -1; if (i < 0) return false; const [q] = p.items!.splice(i, 1); p.hp = Math.min(maxLife(p), Math.max(1, p.hp) + (q.eff?.vida ?? 20)); p.bleed = 0; for (const w of p.body?.w ?? []) if (w.sev > 0) w.sev = Math.max(1, w.sev - 15); if (p.body?.fx) p.body.fx = p.body.fx.filter((f) => f.k !== 'veneno'); sim.fx.push({ k: 'cura', x: p.x, y: p.y }); return true;
}
/** Se queda con un objeto y anota por qué manos pasó. Los libros se leen al recibirlos. */
export function give(sim: Sim, p: Person, i: Item, how: string): void {
  i.hist.push(`${how} ${fullName(p)}`); if (i.hist.length > 8) i.hist.splice(1, 1);
  if (i.slot === 'libro' && i.eff?.saber && !i.hist.some((h) => h.startsWith('Leído'))) { p.skills[S.LORE] = Math.min(100, p.skills[S.LORE] + 6); const k = sim.kingOf(p); if (k) { k.know += i.eff.saber; k.knowTotal += i.eff.saber; } i.hist.push(`Leído por ${fullName(p)}`); }
  (p.items ??= []).push(i); if (p.items.length > MAX) p.items.splice(p.items.reduce((b, q, n) => (q.val < p.items![b].val ? n : b), 0), 1); if (i.g) autoFit(sim, p);
}
/** Botín recién hallado: va a la mochila de la partida o a quien lo encontró. */
export function stow(sim: Sim, p: Person, l: Item[]): void { if (!l.length) return; const g = p.party > 0 ? sim.st.parties.find((q) => q.id === p.party) : undefined; if (g) (g.stash ??= []).push(...l); else for (const i of l) give(sim, p, i, 'Lo halló'); }
/** Muere quien los tenía: pasan a sus compañeros de viaje, a sus herederos o se pierden con el cuerpo. */
export function bequeath(sim: Sim, p: Person, heirs: Person[]): void {
  const l = p.items; if (!l?.length) return; p.items = undefined; const g = p.party > 0 ? sim.st.parties.find((q) => q.id === p.party && q.men.some((id) => id !== p.id && !sim.person(id)?.dead)) : undefined; if (g) { for (const i of l) i.hist.push(`Lo recogió la partida al caer ${fullName(p)}`); (g.stash ??= []).push(...l); return; }
  const to = heirs.filter((q) => !q.dead); if (to.length) l.forEach((i, n) => give(sim, to[n % to.length], i, 'Lo heredó'));
}
/** Desgaste de lo que se lleva puesto en una pelea. */
export function wear(p: Person): void { if (!p.items) return; for (const i of p.items) if (i.slot === 'amuleto' || i.slot === 'anillo') i.dur = Math.max(0, i.dur - 0.15); }
/** Busca comprador en un pueblo. Devuelve el oro cobrado, que sale de su bolsillo; 0 si nadie puede pagarlo. */
export function sell(sim: Sim, set: number, i: Item, not: Set<number>): number {
  let b: Person | undefined; const v = i.val * (0.5 + i.dur / 200); for (const p of sim.mem(set)) if (!p.dead && !not.has(p.id) && p.gold >= v * 1.6 && sim.adult(p) && (!b || p.gold > b.gold)) b = p; if (!b) return 0; b.gold -= v; give(sim, b, i, 'Lo compró'); return v;
}
