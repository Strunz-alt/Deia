import { harvested } from '../econ/town';
import { remember } from '../mind/memory';
import { glean } from '../culture/ancient';
import { monthOf } from '../core/calendar';
import { fullName, relate } from '../entities/life';
import { buildingsOf } from '../economy/buildings';
import { foodYears } from '../economy/labor';
import type { Sim } from '../sim/sim';
import { P, R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { openCase } from './crime';
import { GOLD, cash, citizen, enforcement, has, hasIn, isSlave, rateIn, transfer } from './legal';
import type { Parcel } from './types';

/**
 * Propiedad. El territorio se divide en bloques de 4×4 casillas; cada bloque con campos, vetas o
 * bosque puede tener un dueño. Los títulos se hacen y rehacen de a poco, según la administración.
 */
export const blocksWide = (sim: Sim): number => Math.ceil(sim.w.w / 4);
export const blockOf = (sim: Sim, i: number): number => (((i / sim.w.w) | 0) >> 2) * blocksWide(sim) + ((i % sim.w.w) >> 2);
export const parcelAt = (sim: Sim, s: Settlement, i: number): Parcel | undefined => sim.plots.get(s.id * 100000 + blockOf(sim, i));
export type Regime = 'comunal' | 'privada' | 'estatal' | 'noble';
export const regimeOf = (sim: Sim, s: Settlement): Regime => (hasIn(sim, s, 'prop_privada') ? 'privada' : hasIn(sim, s, 'prop_estatal') ? 'estatal' : hasIn(sim, s, 'prop_noble') ? 'noble' : 'comunal');
/** Parcelas de una persona en su pueblo. */
export const landOf = (sim: Sim, p: Person): number => sim.landed.get(p.id) ?? 0;
export const housesOf = (sim: Sim, p: Person): number => { const s = sim.sett(p.set); let n = 0; if (s) for (const b of sim.ofType(s, 'casa')) if (b.own === p.id) n += Math.max(1, b.lvl); return n; };
/** Patrimonio en medidas de grano. */
export const wealth = (sim: Sim, p: Person): number => cash(p) + landOf(sim, p) * 12;

const officials = (sim: Sim, s: Settlement) => { let n = 0; for (const p of sim.mem(s.id)) if (p.job === 'funcionario' && !p.dead) n++; return n; };
export function parcelMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const reg = regimeOf(sim, s), pace = Math.ceil((2 + s.pop / 60 + officials(sim, s) * 3) * enforcement(k));
  if (reg === 'comunal' && !s.parcels.length) return;
  const use = new Map<number, Parcel['k']>();
  if (reg !== 'comunal') for (const i of s.near.trees) if (sim.w.owner[i] === s.id) use.set(blockOf(sim, i), 'bosque');
  for (const i of s.ores) if (sim.w.owner[i] === s.id && sim.w.oreN[i]) use.set(blockOf(sim, i), 'mina');
  for (const i of s.fields) use.set(blockOf(sim, i), 'campo');
  const have = new Map<number, Parcel>(); s.parcels = s.parcels.filter((q) => { const u = use.get(q.b); if (!u) return false; q.k = u; have.set(q.b, q); if (q.o > 0 && !sim.person(q.o)) q.o = 0; return true; });
  const held = new Map<number, number>(); for (const q of s.parcels) if (q.o > 0) held.set(q.o, (held.get(q.o) ?? 0) + 1);
  let n = pace; const title = (q: Parcel, o: number, by: string) => { q.o = o; q.t = sim.tick; q.by = by; if (o > 0) { held.set(o, (held.get(o) ?? 0) + 1); } n--; };
  // Reforma: los títulos del régimen anterior vuelven a la comunidad o al Estado.
  for (const q of s.parcels) { if (n <= 0) break; if (reg === 'comunal' && q.o !== 0) title(q, 0, 'reforma agraria'); else if (reg === 'estatal' && q.o !== -1) title(q, -1, 'patrimonio del Estado'); else if (reg === 'noble' && (q.o === 0 || (q.o > 0 && sim.person(q.o)!.civ !== 2 && q.k === 'campo'))) q.o = 0; else if (reg === 'privada' && q.o === -1 && q.k !== 'mina') q.o = 0; }
  if (reg === 'comunal') { s.parcels = s.parcels.filter((q) => q.o !== 0); return; }
  const restr = has(k, 'ciud_restr'), who = adults.filter((p) => !isSlave(p) && !p.exp && (reg === 'noble' ? p.civ === 2 : (!restr || citizen(p)) && (p.job === 'agricultor' || p.job === 'pastor' || !p.spouse || p.sex === 1)));
  const next = (kind: Parcel['k']): Person | undefined => { let b: Person | undefined, bs = -1e9; for (const p of who) { const v = -(held.get(p.id) ?? 0) * 40 - (p.spouse ? (held.get(p.spouse) ?? 0) * 40 : 0) + (reg === 'noble' ? p.fame + cash(p) * 0.2 : kind === 'campo' ? (p.job === 'agricultor' ? 25 : 0) : p.job === 'minero' || p.job === 'leñador' ? 25 : cash(p) * 0.3) + (p.id % 7); if (v > bs) { bs = v; b = p; } } return b; };
  for (const [b, kind] of use) { if (n <= 0) break; let q = have.get(b); if (q && q.o !== 0) continue; if (!q) { q = { b, k: kind, o: 0, t: sim.tick, by: '' }; s.parcels.push(q); } if (reg === 'estatal' || (kind === 'mina' && has(k, 'monopolio'))) { title(q, -1, 'patrimonio del Estado'); continue; } const p = next(kind); if (!p) continue; title(q, p.id, reg === 'noble' ? 'merced a la nobleza' : 'adjudicación'); if (held.get(p.id) === 1 && p.bio.length < 40) sim.bio(p, `Recibió su primera parcela en ${s.name}.`); }
  if (reg === 'privada') { landMarket(sim, s, k, adults); for (const b of buildingsOf(sim, s, 'casa')) if (!b.own || !sim.person(b.own)) { const h = adults.find((p) => p.home === b.id && !isSlave(p)); if (h) b.own = h.id; } }
  borders(sim, s, k); if (monthOf(sim.tick) === 5) redistribute(sim, s, k, adults);
}
/** Una vez por año: la reforma agraria parte los latifundios y el Estado compra minas y bosques si la ley se lo permite. */
function redistribute(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  if (hasIn(sim, s, 'reforma_agr')) {
    const n = new Map<number, number>(); for (const q of s.parcels) if (q.o > 0) n.set(q.o, (n.get(q.o) ?? 0) + 1); let top = 0, max = 4; for (const [o, m] of n) if (m > max || (m === max && top && o < top)) { max = m; top = o; }
    const q = top ? s.parcels.find((e) => e.o === top && e.k === 'campo') : undefined, p = adults.filter((e) => !isSlave(e) && !e.army && !e.exp && !n.has(e.id) && (!e.spouse || !n.has(e.spouse))).sort((a, b) => (b.job === 'agricultor' ? 1 : 0) - (a.job === 'agricultor' ? 1 : 0) || cash(a) - cash(b) || a.id - b.id)[0];
    if (q && p) { const o = sim.person(top); if (o) { o.loyal = Math.max(0, o.loyal - 10); relate(o, p.id, -8); } q.o = p.id; q.t = sim.tick; q.by = 'reforma agraria'; p.loyal = Math.min(100, p.loyal + 10); if (p.bio.length < 45) sim.bio(p, `Recibió tierra por la reforma agraria en ${s.name}.`); }
  }
  if (has(k, 'expropiacion') && s.fisc[R.FOOD] > 30 + s.pop * 0.4) { const q = s.parcels.find((e) => e.o > 0 && e.k !== 'campo'), o = q && sim.person(q.o); if (q && o) { s.fisc[R.FOOD] -= 12; o.grain += 12; q.o = -1; q.t = sim.tick; q.by = `expropiada a ${fullName(o)} por utilidad pública`; k.legal.fy.spent.expropiaciones = (k.legal.fy.spent.expropiaciones ?? 0) + 12; } }
}
/** Quien debe y no tiene con qué vende su tierra al vecino con más recursos. Así se concentra la riqueza. */
function landMarket(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const rich = adults.filter((p) => !isSlave(p) && cash(p) > 22).sort((a, b) => cash(b) - cash(a) || a.id - b.id); if (!rich.length) return; let n = 2;
  for (const q of s.parcels) { if (!n || q.o <= 0) continue; const a = sim.person(q.o); if (!a || cash(a) > 1 || (a.due < 2 && s.hungry < 20)) continue; const b = rich.find((r) => r !== a && cash(r) > 16); if (!b) return; const paid = transfer(b, a, 12); levy(sim, s, k, a, paid); q.o = b.id; q.t = sim.tick; q.by = `compra a ${fullName(a)}`; sim.bio(a, `Vendió su tierra a ${fullName(b)} para pagar lo que debía.`); remember(sim, a, 'despojo', { a: b, s: 'su tierra' }); n--; }
}
/** Impuesto sobre transacciones: lo paga quien recibe. */
export function levy(sim: Sim, s: Settlement, k: Kingdom, p: Person, n: number): void { const t = n * rateIn(sim, s, 't_transac'); if (t > 0) { const got = transferToState(s, p, t); k.legal.fy.due += t; k.legal.fy.paid.t_transac = (k.legal.fy.paid.t_transac ?? 0) + got; } }
export function transferToState(s: Settlement, p: Person, n: number, floor = 0): number { const g = Math.min(n, Math.max(0, p.grain - floor)); p.grain -= g; s.fisc[R.FOOD] += g; const o = Math.min((n - g) / GOLD, p.gold); p.gold -= o; s.fisc[R.GOLD] += o; return g + o * GOLD; }

/** Vecinos de parcelas linderas que se llevan mal terminan en pleito. */
function borders(sim: Sim, s: Settlement, k: Kingdom): void {
  const L = s.parcels.length, W = blocksWide(sim); if (L < 4) return; const marks = hasIn(sim, s, 'limites'), way = hasIn(sim, s, 'servidumbre');
  if (sim.st.cases.some((c) => c.set === s.id && c.crime === 'linderos' && c.stage === 'juicio')) return;
  for (let t = 0; t < 1 + L / 60; t++) {
    const q = s.parcels[sim.rng.int(L)]; if (q.o <= 0) continue; const o = sim.plots.get(s.id * 100000 + q.b + (sim.rng.chance(0.5) ? 1 : W)); if (!o || o.o <= 0 || o.o === q.o) continue;
    const a = sim.person(q.o), b = sim.person(o.o); if (!a || !b || a.spouse === b.id || isSlave(a)) continue; const v = a.rel.find((r) => r.id === b.id)?.v ?? 0;
    if (!sim.rng.chance((0.05 + a.pers[P.AGR] / 1200 + (v < -20 ? 0.1 : 0)) * (marks ? 0.33 : 1) * (way ? 0.6 : 1))) continue;
    const right = sim.rng.chance(0.55), road = !way && sim.rng.chance(0.4); relate(a, b.id, -12); relate(b, a.id, -12);
    openCase(sim, s, k, { crime: 'linderos', author: right ? b.id : a.id, victim: a.id, suspect: b.id, accuser: a.id, ev: right ? (marks ? 80 : 58) : marks ? 20 : 42, x: (o.b % W) * 4 + 1, y: Math.floor(o.b / W) * 4 + 1, ref: o.b, note: road ? 'por el paso entre sus tierras' : 'por el límite entre sus tierras' }); return;
  }
}

/** Anota de quién es la tierra donde se cosechó. */
export function reap(sim: Sim, p: Person, s: Settlement, i: number, n: number): void { const g = glean(sim, p, s, n); n -= g; if (p.carryN > 0) p.carryN = Math.max(0, p.carryN - g); const q = parcelAt(sim, s, i), o = q ? q.o : 0, l = p.lots.find((e) => e[0] === o); if (l) l[1] += n; else p.lots.push([o, n]); }
const store = (p: Person, n: number) => { const room = Math.max(0, 60 - p.grain), m = Math.min(room, n); p.grain += m; return n - m; };
/**
 * Reparto de una cosecha al llegar al depósito: la parte del dueño y la de quien trabajó van a sus
 * despensas y el resto a la común. Devuelve lo que queda para el pueblo.
 */
export function shareOut(sim: Sim, p: Person, s: Settlement, n: number): number {
  const lots = p.lots; if (!lots.length) return n; p.lots = []; const sum = lots.reduce((a, l) => a + l[1], 0), use = hasIn(sim, s, 'usufructo'), hide = s.eco.gap[R.FOOD] * 0.25, cheap = hasIn(sim, s, 'arrend_tope'); let left = n;
  for (const [o, m0] of lots) {
    const m = (m0 / Math.max(sum, n)) * n; let mine = 0, his = 0;
    if (o === p.id) mine = 0.35 + hide; else if (o > 0) { mine = 0.15; his = (0.2 + hide) * (cheap ? 0.5 : 1); if (cheap) mine += 0.08; } else if (use) mine = 0.18;
    if (his) { const q = sim.person(o); if (q) left -= m * his - store(q, m * his); }
    if (mine) { const boss = p.master > 0 ? sim.person(p.master) : undefined, me = boss ?? p; if (p.master < 0) s.fisc[R.FOOD] += m * mine; else { const over = store(me, m * mine); left -= m * mine - over; continue; } left -= m * mine; }
  }
  harvested(s, R.FOOD, Math.max(0, n - left)); if (hasIn(sim, s, 'aut_paterna') && !p.spouse && p.father && p.grain > 4) { const f = sim.person(p.father); if (f && f.set === p.set) transfer(p, f, (p.grain - 4) * 0.2); }
  // Quien guarda más de lo que necesita vende al pueblo, si hay oro para pagarle.
  if (p.grain > 40 && s.stock[R.GOLD] > 0.5) { const m = Math.min(p.grain - 40, s.stock[R.GOLD] * GOLD * 0.3); p.grain -= m; left += m; p.gold += m / GOLD; s.stock[R.GOLD] -= m / GOLD; }
  return Math.max(0, left);
}
/** Renta de minas y bosques ajenos: el pueblo la paga en grano al dueño; el Estado toma su tercio en especie. */
export function rent(sim: Sim, p: Person, s: Settlement, i: number, r: number, n: number): void {
  const q = parcelAt(sim, s, i); if (!q || !q.o || q.o === p.id) return; if (q.o === -1) { owe(p, r, n / 3); return; }
  const o = sim.person(q.o), v = Math.min(n * (hasIn(sim, s, 'arrend_tope') ? 0.06 : 0.12), s.stock[R.FOOD] * 0.02); if (o && foodYears(s) > 0.5) { s.stock[R.FOOD] -= v; o.grain += v; }
}
export function owe(p: Person, r: number, n: number): void { if (n <= 0) return; const e = p.owe.find((q) => q[0] === r); if (e) e[1] += n; else p.owe.push([r, n]); }
