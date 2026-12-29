import { dodgeOdds } from '../econ/models';
import { tariffOf } from '../econ/tariff';
import { harvested } from '../econ/town';
import { remember } from '../mind/memory';
import { knows } from '../juris/concepts';
import { arm } from '../entities/gear';
import { TPY, monthOf } from '../core/calendar';
import { goTo } from '../ai/move';
import { mkTask } from '../ai/people';
import { fullName, relate } from '../entities/life';
import { SPECIES } from '../entities/species';
import { CART, load, put, unload } from '../economy/storage';
import { WAGE, foodYears } from '../economy/labor';
import { TR } from '../economy/trade';
import { nearestBuilding } from '../economy/buildings';
import type { Sim } from '../sim/sim';
import { NRES, P, R, type Job, type Kingdom, type Person, type Settlement } from '../sim/state';
import { chestMonth, chestOf, earmarked, grainSale } from '../military/chest';
import { openCase } from './crime';
import { GOLD, active, cash, charge, exempt, fact, has, hasIn, isSlave, rate, rateIn, under, type Lawful } from './legal';
import { holds } from './principles';
import { seatOf } from './seats';
import { factionOf } from './factions';
import { LEAN_ORDER, brokeBy, squeeze, trimmed } from './reserves';
import { housesOf, owe } from './property';
import { blankFiscal, type Fiscal } from './types';

/**
 * Hacienda. Unidad de cuenta: la medida de grano. Nada se crea: cada ingreso sale de la despensa, la
 * carga o el bolsillo de alguien, viaja a pie hasta el depósito público y recién ahí se puede gastar.
 */
/** Impuestos que se liquidan por persona: los únicos que admiten exceptuar a un bando. */
export const PERSONAL = ['t_capita', 't_progresivo', 't_proporcional', 't_riqueza', 't_hogar', 't_tierras', 't_viviendas', 'licencias'];
const memo = new WeakMap<object, { any: boolean; personal: boolean }>();
const levied = (k: Lawful) => { let m = memo.get(k.legal.laws); if (!m) { const l = active(k); m = { personal: l.some((q) => PERSONAL.includes(q.id)), any: l.some((q) => q.id.startsWith('t_') || q.id === 'licencias' || q.id === 'monopolio' || q.id === 'prop_estatal') }; memo.set(k.legal.laws, m); } return m; };
export const hasTaxes = (k: Lawful | undefined): boolean => !!k && levied(k).any;
const add = (o: Record<string, number>, id: string, n: number) => { o[id] = (o[id] ?? 0) + n; };
export const total = (o: Record<string, number>): number => Object.values(o).reduce((a, b) => a + b, 0);
/** Valor de un bien en medidas de grano, según el mercado local. */
export const worth = (s: Settlement, r: number, n: number): number => (r === R.FOOD ? n : r === R.GOLD ? n * GOLD : (n * s.price[r]) / Math.max(0.3, s.price[R.FOOD]));
export const taxPoint = (sim: Sim, s: Settlement, p: { x: number; y: number }): [number, number] => { const b = nearestBuilding(sim, s, 'tesoreria', p.x, p.y) ?? nearestBuilding(sim, s, 'ayuntamiento', p.x, p.y) ?? nearestBuilding(sim, s, 'palacio', p.x, p.y); return b ? [b.x, b.y] : [s.x, s.y]; };
/** Lleva bienes del Estado, no propios. */
export const collector = (p: Person): boolean => p.job === 'funcionario' || p.job === 'gobernante' || p.office === 'recaudador';

// ------------------------------------------------------------------ en especie
/** ¿Esconde parte de lo que debe? Depende de su lealtad, de la carga y de cuánto alcanza a vigilar el Estado. */
const dodges = (sim: Sim, p: Person, k: Kingdom): boolean => sim.rng.chance(dodgeOdds(p.loyal, p.pers[P.LOY], k.legal.burden, k.eco.able * 1.15, knows(k, 'consentimiento')));
/** Donde rige el tributo según la crecida, la tasa sigue a lo que hay en el granero. */
export const flood = (sim: Sim, s: Settlement): number => { if (!hasIn(sim, s, 'nilometro')) return 1; const y = foodYears(s); return y < 0.35 ? 0.4 : y > 0.85 ? 1.25 : 1; };
/** Al producir nace la obligación; se entrega después, llevándola a pie. */
export function accrue(sim: Sim, p: Person, s: Settlement, r: number, n: number, kind: 'cosecha' | 'mineral' | 'taller' | 'ganado'): void {
  const k = sim.king(s.kingdom); if (!k || !levied(under(sim, s)!).any && !hasIn(sim, s, 't_diezmo')) return; const by = s.conquered && has(k, 'tributo_somet') ? 1.5 : 1;
  const own = kind === 'cosecha' && hasIn(sim, s, 'prop_estatal') ? 1 / 3 : 0;
  let f = kind === 'cosecha' ? rateIn(sim, s, 't_cosechas') * by * flood(sim, s) + rateIn(sim, s, 't_diezmo') + own : kind === 'mineral' ? (r === R.GOLD && has(k, 'monopolio') ? 1 : rateIn(sim, s, 't_minero') * by) : kind === 'taller' ? rateIn(sim, s, 't_produccion') * by : rateIn(sim, s, 't_ganado') * by; if (!f) return; f = Math.min(1, f);
  const due = n * f; k.legal.fy.due += worth(s, r, due);
  if (f < 1 && dodges(sim, p, k)) { k.legal.fy.evaded += worth(s, r, due); if (r === R.FOOD) { p.grain += due * 0.5; take2(p, r, due * 0.5); } if (sim.rng.chance(0.02)) openCase(sim, s, k, { crime: 'evasion', author: p.id, x: p.x, y: p.y, loss: worth(s, r, due) * 4, ev: 10 }); return; }
  owe(p, r, due);
}
const take2 = (p: Person, r: number, n: number) => { if (p.carry === r) p.carryN = Math.max(0, p.carryN - n); };
/** Cuando lo adeudado casi llena la carga, ese viaje va entero al depósito público. */
export const owesLoad = (p: Person): boolean => p.owe.length > 0 && p.carry >= 0 && !p.bag.length && (p.owe.find((q) => q[0] === p.carry)?.[1] ?? 0) >= p.carryN * 0.7;
/** Entrega en el depósito público. Lo que no era del Estado sigue al del pueblo. */
export function handIn(sim: Sim, p: Person, s: Settlement): void {
  const k = sim.king(s.kingdom)!, fy = k.legal.fy, all = collector(p); if (!all) p.lots = [];
  for (const [r, n] of unload(p)) {
    if (all) { s.fisc[r] += n; continue; } const e = p.owe.find((q) => q[0] === r), m = Math.min(n, e?.[1] ?? 0); if (e) e[1] -= m; let own = n - m;
    const a = rateIn(sim, s, 't_cosechas') + (hasIn(sim, s, 'prop_estatal') ? 1 / 3 : 0), d = rateIn(sim, s, 't_diezmo'); let state = m;
    if (r === R.FOOD && d && p.job !== 'pastor') { const t = m * (d / Math.max(0.001, a + d)); s.tithe += t; state -= t; add(fy.paid, 't_diezmo', t); }
    s.fisc[r] += state; if (state > 0) add(fy.paid, r === R.GOLD ? (has(k, 'monopolio') ? 'monopolio' : 't_minero') : p.job === 'minero' ? (hasIn(sim, s, 't_minero') ? 't_minero' : 'prop_estatal') : p.job === 'pastor' ? 't_ganado' : r === R.FOOD ? (rateIn(sim, s, 't_cosechas') ? 't_cosechas' : 'prop_estatal') : p.job === 'leñador' ? 'prop_estatal' : 't_produccion', worth(s, r, state));
    if (m > 0) harvested(s, r, m); if (own > 0.01) put(sim, s, r, own, p.x, p.y);
  }
  p.owe = p.owe.filter((q) => q[1] > 0.05); if (p.office === 'recaudador') p.office = '';
}

// ------------------------------------------------------------------ impuestos personales
const FIELDS: Job[] = ['agricultor', 'pastor'], YARDS: Job[] = ['minero', 'leñador', 'carpintero', 'herrero', 'artesano', 'cocinero', 'albañil'];
/** Quien dejó el oficio ya no va a llevar en especie lo que quedó debiendo: pasa a su cuenta y lo cobra la recaudación. */
function settleDues(s: Settlement, p: Person): void { if (!p.owe.length || p.army || p.exp) return; const keep: [number, number][] = []; for (const [r, n] of p.owe) if ((r === R.FOOD ? FIELDS : YARDS).includes(p.job)) keep.push([r, n]); else p.due += worth(s, r, n); if (keep.length < p.owe.length) p.owe = keep; }
/** Liquidación anual: cuánto debe cada quien según las leyes vigentes ese día. */
export function assess(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const fy = k.legal.fy; for (const p of adults) { p.inc *= 0.5; settleDues(s, p); } const v0 = under(sim, s)!; if (!levied(v0).personal) return; const mean = adults.reduce((a, p) => a + cash(p), 0) / Math.max(1, adults.length), on = (id: string) => rate(v0, id), war = has(k, 'contrib_guerra') && sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))) ? 1.5 : 1, seen = new Set<number>(), fair = holds(k, 'capacidad');
  for (const p of adults) {
    if (isSlave(p) || p.exp || p.id === k.ruler || p.jail > sim.tick) continue; const f = factionOf(sim, k, p), noble = p.civ === 2 && has(k, 'ex_noble'), widow = !p.spouse && p.children.length > 0 && !p.sex && hasIn(sim, s, 'viudas'); if ((p.job === 'sacerdote' && has(k, 'ex_relig')) || widow) continue;
    const m = war * (p.civ === 0 && has(k, 'extranjeria') ? 1.25 : 1) * (s.conquered && has(k, 'tributo_somet') ? 1.5 : 1); let sum = 0; const t = (id: string, n: number) => { if (n <= 0 || exempt(v0, id, f) || (noble && id !== 'licencias')) return; n *= m; sum += n; add(fy.direct, id, n); };
    const v = cash(p), land = sim.landed.get(p.id) ?? 0; t('t_capita', on('t_capita')); if (on('t_progresivo')) t('t_progresivo', Math.min(v, mean) * on('t_progresivo') * 0.2 + Math.max(0, v - mean) * on('t_progresivo')); t('t_proporcional', p.inc * on('t_proporcional')); if (v + land * 12 > 15) t('t_riqueza', (v + land * 12) * on('t_riqueza')); t('t_tierras', land * on('t_tierras'));
    if (p.home && !seen.has(p.home) && (on('t_hogar') || on('t_viviendas'))) { seen.add(p.home); t('t_hogar', on('t_hogar')); if (on('t_viviendas')) { const b = sim.buildings.get(p.home); t('t_viviendas', on('t_viviendas') * Math.max(1, b?.lvl ?? 1) ** 1.5 + Math.max(0, housesOf(sim, p) - 1) * 0.3); } }
    if (on('licencias') && (p.job === 'comerciante' || p.job === 'artesano' || p.job === 'herrero' || p.job === 'carpintero' || p.job === 'cocinero')) t('licencias', on('licencias')); if (sum <= 0) continue;
    fy.due += sum; if (dodges(sim, p, k)) { const h = sum * 0.6; fy.evaded += h; sum -= h; if (sim.rng.chance(0.06)) openCase(sim, s, k, { crime: 'evasion', author: p.id, x: p.x, y: p.y, loss: h, ev: 12 }); } p.due += sum * (fair ? (v < 2 ? 0.5 : v > 25 ? 1.2 : 1) : 1);
  }
  // Grandes deudores del fisco: si la ley lo permite, responden con su tierra; si no, con trabajo.
  for (const p of adults) if (p.due > 6 && p.due > cash(p) * 1.5) {
    if (hasIn(sim, s, 'confisc_estatal') && (sim.landed.get(p.id) ?? 0) > 0) { const q = s.parcels.find((o) => o.o === p.id); if (q) { q.o = -1; q.by = `ejecución fiscal a ${fullName(p)}`; q.t = sim.tick; p.due = Math.max(0, p.due - 12); sim.bio(p, 'El Estado se quedó con su tierra por impuestos impagos.'); remember(sim, p, 'despojo', { k: sim.kingOf(p), s: 'su tierra por impuestos' }); p.loyal = Math.max(0, p.loyal - 15); } }
    else if (p.due > 9) { p.corvee += Math.round((p.due - 5) * 6); p.due = 5; }
  }
}
/** Un vecindario con deudas para visitar. */
export function toCollect(sim: Sim, s: Settlement, p: Person): Person | undefined { const m = sim.mem(s.id), n = Math.min(m.length, 70), off = sim.rng.int(m.length); let b: Person | undefined, bs = 0; for (let i = 0; i < n; i++) { const q = m[(off + i) % m.length]; if (q.dead || q.due < 0.25 || q.army || q.exp || sim.claimed(sim.idx(q.x, q.y))) continue; const v = 40 + Math.min(20, q.due * 4) + (cash(q) > q.due ? 15 : 0) - Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)); if (v > bs) { bs = v; b = q; } } return b; }
export function collect(sim: Sim, p: Person, s: Settlement, k: Kingdom): void {
  const fy = k.legal.fy, near: Person[] = []; sim.pgrid.near(p.x, p.y, 4, (q) => { if (!q.dead && q.set === s.id && q.due > 0.1 && !q.army) near.push(q); }); let sum = 0, gold = 0; const direct = total(fy.direct) || 1;
  for (const q of near) {
    if (sum > CART) break; const c = charge(q, q.due, q.grain > 3 ? 1 : 0.4), miss = q.due - c.sum; let got = c.sum; sum += c.grain; gold += c.gold;
    if (miss > 0.1 && has(k, 'tributo_especie') && foodYears(s) > 0.35 && s.hungry < 10) { const n = Math.min(miss, s.stock[R.FOOD] * 0.01); s.stock[R.FOOD] -= n; s.cons[R.FOOD] += n; sum += n; got += n; }
    q.due = Math.max(0, q.due - got); if (got) for (const id of Object.keys(fy.direct)) add(fy.paid, id, (got * fy.direct[id]) / direct); if (!Object.keys(fy.direct).length) add(fy.paid, 'atrasos', got);
    if (q.due > 0.3) { q.loyal = Math.max(0, q.loyal - 1.5); q.happy = Math.max(0, q.happy - 2); } if (c.sum > 3) relate(q, p.id, -4);
  }
  // Tentación del recaudador. Con auditoría roba mucho menos y casi siempre lo descubren.
  const farm = p.office === 'recaudador', shady = farm ? 0.2 : p.pers[P.LOY] < 46 ? ((46 - p.pers[P.LOY]) / 100 + 0.05) * (has(k, 'auditoria') ? 0.25 : 1) * (1 + p.unpaid * 0.1) : 0, st = sum * shady, sg = gold * shady;
  if (st + sg > 0.05) { p.grain += st; p.gold += sg; if (!farm) { const v = st + sg * GOLD; p.loot += v; fy.stolen += v; if (sim.rng.chance(has(k, 'auditoria') ? 0.3 : 0.05)) openCase(sim, s, k, { crime: 'malversacion', author: p.id, x: p.x, y: p.y, loss: v, ev: has(k, 'auditoria') ? 34 : 8, note: 'al cobrar impuestos' }); } }
  load(p, R.FOOD, sum - st); load(p, R.GOLD, gold - sg);
}

// ------------------------------------------------------------------ gasto
export const PUBLIC: Partial<Record<Job, string>> = { guardia: 'guardia', juez: 'justicia', soldado: 'ejército', funcionario: 'administración', gobernante: 'corte' };
export const wageOf = (p: Person): number => ((WAGE[p.job] ?? 0) * 5) / 12 * (1 + Math.min(0.5, (p.xp[p.job] ?? 0) / 3000));
/** Lo que el Estado gasta por mes en sueldos en un pueblo. */
export const payrollOf = (sim: Sim, s: Settlement): number => { let n = 0; for (const p of sim.mem(s.id)) if (!p.dead && PUBLIC[p.job]) n += wageOf(p); return n; };
const reserve = (k: Kingdom, s: Settlement) => (has(k, 'reserva_grano') ? Math.min(s.fisc[R.FOOD] * 0.5, s.pop * 0.4) : 0);

export function fiscMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const fy = k.legal.fy, month = monthOf(sim.tick), store = nearestBuilding(sim, s, 'tesoreria', s.x, s.y); { const f = s.fisc[R.FOOD] * (store ? 0.006 : 0.016); s.fisc[R.FOOD] -= f; } { const f = s.tithe * 0.008; s.tithe -= f; }
  s.hoard = 0; for (const p of sim.mem(s.id)) { if (p.dead) continue; if (p.grain > 20) p.grain -= (p.grain - 20) * 0.01; s.hoard += p.grain; }
  if (month === 9) assess(sim, s, k, adults);
  if (s.id === k.capital && s.fisc[R.GOLD] > 0) { k.treasury += s.fisc[R.GOLD]; s.fisc[R.GOLD] = 0; }
  sell(s, k); chestMonth(sim, s, k); if (hasTaxes(under(sim, s))) payroll(sim, s, k, adults); relief(sim, s, k); grainSale(sim, s, k); if (chestOf(sim, k).alert < 2) rations(s, k, payrollOf(sim, s)); works(sim, s, k);
  // El templo mantiene a los suyos y da de comer.
  if (s.tithe > 0.5) { for (const p of adults) if (p.job === 'sacerdote' && s.tithe > 0.2) { const n = Math.min(s.tithe, 0.17); s.tithe -= n; p.grain += n; } if (s.hungry > 8 && s.tithe > 1) { const n = s.tithe * 0.4; s.tithe -= n; s.stock[R.FOOD] += n; } }
  // Quien gobierna un pueblo tiene las llaves del granero.
  const m = sim.person(s.mayor); if (m && m.pers[P.LOY] < 40 && s.fisc[R.FOOD] > 15 && sim.rng.chance(has(k, 'auditoria') ? 0.02 : 0.08)) { const n = Math.min(6, s.fisc[R.FOOD] * 0.06); s.fisc[R.FOOD] -= n; m.grain += n; m.loot += n; fy.stolen += n; openCase(sim, s, k, { crime: 'malversacion', author: m.id, x: s.x, y: s.y, loss: n, ev: has(k, 'auditoria') ? 40 : 5, note: 'del granero público' }); }
}
/** El Estado cambia en el mercado lo que cobró en bienes que no usa. */
function sell(s: Settlement, k: Kingdom): void { for (let r = 0; r < NRES; r++) { if (r === R.FOOD || r === R.GOLD || s.fisc[r] < 1) continue; if (has(k, 'f_militar') && (r === R.WEAPONS || r === R.ARMOR)) continue; if (has(k, 'f_obras') && (r === R.WOOD || r === R.STONE || r === R.PLANKS || r === R.MATS) && s.fisc[r] < 40) continue; const n = s.fisc[r] * 0.5, pay = Math.min(worth(s, r, n), Math.max(0, s.stock[R.FOOD] - s.pop) * 0.2), m = pay / Math.max(0.01, worth(s, r, 1)); if (m <= 0.01) continue; s.fisc[r] -= m; s.stock[r] += m; s.stock[R.FOOD] -= pay; s.fisc[R.FOOD] += pay; } }
function payroll(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const fy = k.legal.fy, tight = squeeze(sim, k), first = tight ? LEAN_ORDER : has(k, 'presupuesto') ? ['guardia', 'justicia', 'ejército', 'administración', 'corte'] : ['corte', 'administración', 'guardia', 'ejército', 'justicia'], order = has(k, 'f_militar') || earmarked(k) ? ['ejército', 'guardia', ...first.filter((q) => q !== 'ejército' && q !== 'guardia')] : first;
  let food = Math.max(0, s.fisc[R.FOOD] - reserve(k, s)); const coin = has(k, 'moneda_oficial'), lean = has(k, 'ec_austero') ? 0.75 : 1, timar = has(k, 'timar');
  for (const what of order) for (const p of adults) {
    if (PUBLIC[p.job] !== what || (p.id === s.mayor && s.city.paid === sim.tick) || p.oath?.k === 'mesnada' || p.oath?.k === 'orden') continue; const w = wageOf(p) * lean * (timar && p.job === 'soldado' ? 0.55 : 1) * trimmed(what, tight); let left = w; if (lean < 1) p.loyal = Math.max(0, p.loyal - 0.25); const inGold = (n: number) => { const c = (n / GOLD) * s.eco.nom, a = Math.min(c, s.fisc[R.GOLD]); s.fisc[R.GOLD] -= a; const b = Math.min(c - a, k.treasury); k.treasury -= b; p.gold += a + b; return ((a + b) / s.eco.nom) * GOLD; };
    if (coin) left -= inGold(w * 0.4); const g = Math.min(left, food); food -= g; s.fisc[R.FOOD] -= g; p.grain += g; left -= g; if (left > 0.01) left -= inGold(left);
    p.inc += w - left; s.eco.pay += w - left; p.pay = ((w - left) * 12) / GOLD; add(fy.spent, what, w - left);
    if (left > w * 0.5) { p.unpaid = Math.min(24, p.unpaid + 1); fy.unpaid += left; if (p.unpaid > 2) { p.loyal = Math.max(0, p.loyal - 1.2); p.happy = Math.max(0, p.happy - 1.2); } } else { p.unpaid = Math.max(0, p.unpaid - 2); if (coin && p.job === 'soldado') p.loyal = Math.min(100, p.loyal + 0.3); }
  }
}
/** En el hambre se abren los graneros: por ley, o por la voluntad de quien gobierna. */
function relief(sim: Sim, s: Settlement, k: Kingdom): void {
  const bad = s.hungry > 10 || foodYears(s) < 0.08 || (s.plague > 0 && has(k, 'f_emerg')); if (!bad || s.fisc[R.FOOD] < 1) return; const r = sim.person(k.ruler), law = has(k, 'f_emerg') || has(k, 'reserva_grano'); if (!law && !(r && r.pers[P.LOY] > 58 && sim.rng.chance(0.4))) return;
  const n = Math.min(s.fisc[R.FOOD], s.pop * (law ? 0.35 : 0.15) * (holds(k, 'bien_comun') ? 1.25 : 1)); s.fisc[R.FOOD] -= n; s.stock[R.FOOD] += n; add(k.legal.fy.spent, 'auxilio', n); k.legit = Math.min(100, k.legit + 0.8); if (n > s.pop * 0.1) for (const p of sim.mem(s.id)) p.loyal = Math.min(100, p.loyal + 0.6);
  if (n > 8 && !k.legal.hist.some((h) => h.k === 'crisis' && sim.tick - h.t < TPY && h.s.includes(s.name))) { const e = sim.log('ley', `${k.name} abre los graneros públicos de ${s.name} para aliviar el hambre.`, 2, { set: s.id, k: [k.id] }); fact(sim, k, 'crisis', e.s); }
}
/** Un granero público repleto junto a una despensa vacía no dura: el excedente vuelve al pueblo como raciones. */
function rations(s: Settlement, k: Kingdom, base: number): void { const over = s.fisc[R.FOOD] - Math.max(s.pop * 0.7, base * 14), y = foodYears(s); if (over <= 0 || y > 1.2) return; const n = over * (y < 0.6 ? 0.25 : 0.1); s.fisc[R.FOOD] -= n; s.stock[R.FOOD] += n; add(k.legal.fy.spent, 'raciones', n); }
function works(sim: Sim, s: Settlement, k: Kingdom): void {
  if (has(k, 'f_militar')) for (const p of sim.mem(s.id)) { if (p.job !== 'soldado' || p.dead) continue; if (!p.weapon || !p.armor) arm(sim, p, s, 'todo', s.fisc); }
  if (has(k, 'f_obras') && !squeeze(sim, k)) { for (const r of [R.WOOD, R.STONE, R.PLANKS, R.MATS]) { const lack = Math.max(0, sim.owes(s.id, r) - s.stock[r]), n = Math.min(lack, s.fisc[r]); if (n > 0) { s.fisc[r] -= n; s.stock[r] += n; add(k.legal.fy.spent, 'obras', worth(s, r, n)); } } if (s.fisc[R.FOOD] > s.pop * 0.25) for (const p of sim.mem(s.id)) if (p.job === 'albañil' && !p.dead) { const w = wageOf(p); s.fisc[R.FOOD] -= w; p.grain += w; p.inc += w; add(k.legal.fy.spent, 'obras', w); } }
  if (hasIn(sim, s, 'viudas')) for (const p of sim.mem(s.id)) if (!p.sex && !p.spouse && p.children.length && p.grain < 0.6 && s.fisc[R.FOOD] > 3 && !p.dead && !p.master) { s.fisc[R.FOOD] -= 0.15; p.grain += 0.15; add(k.legal.fy.spent, 'auxilio', 0.15); }
}

// ------------------------------------------------------------------ transporte y tributos
/** Caravana de impuestos hacia la capital, o de tributo hacia el señor. */
export function startRemit(sim: Sim, p: Person, s: Settlement, k: Kingdom): boolean {
  let dst: Settlement | undefined, n = 0, coin = 0; const base = payrollOf(sim, s);
  if (s.id === k.capital) { const lord = sim.king(k.overlord || k.tributeTo); if (lord && !lord.dead && k.legal.trib > 6 && s.fisc[R.FOOD] > base + 8) { dst = sim.sett(lord.capital); n = Math.min(CART, k.legal.trib, s.fisc[R.FOOD] - base); } }
  else if (s.status !== 'municipio' && seatOf(k, 'tributaria') !== 'ciudad' && !sim.claimed(-s.id)) {
    const c = has(k, 'tes_central'), war = chestOf(sim, k).alert === 2, l = has(k, 'tes_local') || war, free = s.fisc[R.FOOD] - reserve(k, s) - base * (c ? 2 : 5); if ((c || l) && free > (c || war ? 10 : 24)) { dst = sim.sett(k.capital); n = Math.min(CART, c ? free : free / (war ? 1.5 : 3)); }
    // La moneda viaja aunque no sobre grano: una ciudad guarda lo que cuestan sus sueldos y manda el resto. Con tesorerías locales manda la mitad.
    const own = hasTaxes(under(sim, s)) ? (base * (c ? 1 : 3) * s.eco.nom) / GOLD : 0; coin = Math.max(0, s.fisc[R.GOLD] - own) * (has(k, 'tes_local') && !war ? 0.5 : 1); if (coin > (c || war ? 0.8 : 2)) dst = sim.sett(k.capital); else if (n < 3) coin = 0;
  }
  if (!dst || (n < 3 && coin <= 0) || sim.tick - dst.alarm < 20 || !goTo(sim, p, dst.x, dst.y)) return false; if (n >= 3) { s.fisc[R.FOOD] -= n; load(p, R.FOOD, n); } if (coin > 0) { s.fisc[R.GOLD] -= coin; load(p, R.GOLD, coin); }
  p.task = mkTask('comerciar', dst.x, dst.y, 0, dst.id); p.task.ph = TR.TAX; sim.claim(-s.id); return true;
}
export function deliverRemit(sim: Sim, p: Person, s: Settlement, dst: Settlement): void { const own = sim.king(s.kingdom), to = sim.king(dst.kingdom); let v = 0; for (const [r, n] of unload(p)) { dst.fisc[r] += n; v += worth(dst, r, n); } if (own && to && own !== to) { own.legal.trib = Math.max(0, own.legal.trib - v); add(own.legal.fy.spent, 'tributo', v); add(to.legal.fy.paid, 'tributo', v); } }
/** Tasa sobre una mercancía que entra, sale o cruza. Devuelve lo que queda. */
export function duty(sim: Sim, s: Settlement, law: string, r: number, n: number, from = 0): number { const k = sim.king(s.kingdom), f = law === 't_arancel' ? tariffOf(k, from) : rateIn(sim, s, law); if (!k || !f || n <= 0) return n; const t = n * f; s.fisc[r] += t; k.legal.fy.due += worth(s, r, t); add(k.legal.fy.paid, law, worth(s, r, t)); return n - t; }
/** Peaje en cada pueblo que una caravana cruza de camino. */
export function tolls(sim: Sim, a: Settlement, b: Settlement, r: number, n: number): number { const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 15) return n; for (const s of sim.st.settlements) { if (s.dead || s === a || s === b) continue; const t = ((s.x - a.x) * (b.x - a.x) + (s.y - a.y) * (b.y - a.y)) / (L * L); if (t <= 0 || t >= 1 || Math.hypot(a.x + (b.x - a.x) * t - s.x, a.y + (b.y - a.y) * t - s.y) > 7) continue; n = duty(sim, s, 't_peaje', r, n); } return n; }

export function fiscalMonth(sim: Sim, k: Kingdom): void {
  const lg = k.legal, y = lg.fy, part = Math.max(0.1, ((sim.tick + k.id * 7) % TPY) / TPY), run = (f: (q: Fiscal) => number) => f(y) + f(lg.last) * (1 - part), paid = run((q) => total(q.paid) - (q.paid.tributo ?? 0)), ev = run((q) => q.evaded), st = run((q) => q.stolen);
  lg.burden += (Math.min(0.6, paid / Math.max(10, k.pop * 2.9)) - lg.burden) * 0.15; lg.evasion += ((ev + paid > 1 ? ev / (ev + paid) : 0) - lg.evasion) * 0.15; lg.corr = Math.max(0, Math.min(100, lg.corr + (Math.min(100, (st / Math.max(4, paid)) * 160 + (has(k, 'recaud_priv') ? 10 : 0) - (has(k, 'resp_judicial') ? 4 : 0) - (has(k, 'carrera_adm') ? 6 : 0) - (has(k, 'examenes') ? 7 : 0) - (has(k, 'contrat_pub') ? 5 : 0)) - lg.corr) * 0.08));
  const lord = sim.king(k.overlord || k.tributeTo); if (lord && !lord.dead) lg.trib = Math.min(k.pop * 0.6, lg.trib + Math.max(k.pop * 0.004, (paid / 12) * 0.15) * (has(lord, 'tributo_guerra') ? 2 : 1)); else lg.trib = 0;
}
export function fiscalYear(sim: Sim, k: Kingdom): void {
  const lg = k.legal, y = lg.fy, spent = total(y.spent), before = lg.last.unpaid; lg.last = y; lg.fy = blankFiscal();
  if (y.unpaid > Math.max(8, spent * 1.1) && before > 4 && !lg.hist.some((h) => h.k === 'crisis' && h.s.startsWith('Crisis') && sim.tick - h.t < TPY * 12)) { const e = sim.log('ley', `Crisis fiscal en ${k.name}: el Estado dejó sin pagar ${Math.round((y.unpaid / (spent + y.unpaid)) * 100)} de cada 100 sueldos, porque ${brokeBy(sim, k, y)}.`, k.pop > 200 ? 3 : 2, { k: [k.id], set: k.capital }); fact(sim, k, 'crisis', e.s); k.legit = Math.max(0, k.legit - 5); }
  // Prestaciones personales del año.
  const d = rate(k, 'trab_comun') + rate(k, 'mant_caminos'), c = rate(k, 'corvea'); if (d || c) for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) { if (p.dead || p.master || !sim.adult(p) || sim.age(p) > SPECIES[p.sp].life * 0.7 || (p.civ === 2 && has(k, 'privilegios'))) continue; const f = factionOf(sim, k, p); p.corvee = Math.min(60, p.corvee + d + (f === 'campesinos' || f === 'comunes' ? c : 0)); }
}
/** Años de gasto que cubren las reservas del Estado en todo el reino. */
export const treasuryOf = (sim: Sim, k: Kingdom): { grain: number; gold: number; tithe: number } => { let grain = 0, gold = k.treasury, tithe = 0; for (const s of sim.livingSetts(k.id)) { grain += s.fisc[R.FOOD]; gold += s.fisc[R.GOLD]; tithe += s.tithe; } return { grain, gold, tithe }; };
