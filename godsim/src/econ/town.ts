import { monthOf } from '../core/calendar';
import { elder, RECIPES } from '../economy/jobs';
import { free } from '../economy/storage';
import { foodYears } from '../economy/labor';
import { BASE_PRICE } from '../economy/planning';
import { has, rate, under } from '../law/legal';
import { regimeOf } from '../law/property';
import { payrollOf } from '../law/taxes';
import type { Sim } from '../sim/sim';
import { NRES, R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { leakage } from './capacity';
import { ALPHA, DELTA, KN, capitalGain, effort, giniOf, hiring, wageCurve, wantedCapital } from './models';
import { priceLevel } from './market';

/**
 * Economía de un pueblo, mes a mes: capital que se gasta y se repone, empleo, jornales y producto.
 * No crea bienes: mide lo que la gente hizo y decide cuánto material se vuelve capital.
 */
type Stock = 'kf' | 'kt' | 'pub';
const FARM = new Set(['agricultor', 'pastor', 'pescador']), SHOP = new Set(['herrero', 'carpintero', 'artesano', 'cocinero']);
/** Con qué se hace cada capital: bien y proporción máxima, en orden. Si falta uno, lo reemplaza el que sigue. */
const MADE_OF: Record<Stock, [number, number][]> = { kf: [[R.TOOLS, 0.4], [R.WOOD, 1]], kt: [[R.PLANKS, 0.4], [R.TOOLS, 0.2], [R.STONE, 0.4], [R.WOOD, 0.4]], pub: [[R.STONE, 0.7], [R.WOOD, 0.6]] };
const DECAY = 0.917;
/** Cosecha que va derecho a manos privadas o al fisco: se produjo, aunque no pase por la despensa común. */
export const harvested = (s: Settlement, r: number, n: number): void => { s.eco.priv += n * BASE_PRICE[r]; };
/** Tasa de interés corriente: impaciencia y riesgo, crédito organizado y lo que el Estado se lleva del ahorro (efecto desplazamiento). */
export const marketRate = (k: Kingdom): number => { const debt = k.eco.bonds.reduce((a, b) => a + b.sum, 0); return Math.max(0.05, 0.12 - (has(k, 'banca') ? 0.035 : 0) + (has(k, 'int_prohib') ? 0.04 : 0) + Math.min(0.08, 0.25 * (debt / Math.max(20, k.eco.y)))); };
/** Certeza de conservar lo invertido: justicia, honestidad, orden y qué dice la ley sobre la propiedad (economía institucional). */
export const certaintyOf = (k: Kingdom): number => Math.max(0, Math.min(1, (k.legal.trust * 0.4 + (100 - k.legal.corr) * 0.25 + k.legal.stab * 0.35) / 100 + (has(k, 'prop_privada') ? 0.08 : 0) + (has(k, 'contr_escritos') || has(k, 'resp_contr') ? 0.05 : 0) - (has(k, 'expropiacion') || has(k, 'confisc_estatal') ? 0.08 : 0) - (has(k, 'reforma_agr') ? 0.04 : 0)));

/** Convierte materiales del depósito en capital, hasta `value` de grano a precios fijos. Devuelve lo invertido. */
function sink(sim: Sim, s: Settlement, what: Stock, value: number, floor = 0.5): number {
  // Mantener lo que hay (piso bajo) va primero; para ampliar, una obra empezada tiene prioridad sobre los mismos materiales.
  const open = floor < 0.4 ? [] : s.bld.flatMap((id) => sim.buildings.get(id)?.mat ?? []); let got = 0; for (const [r, w] of MADE_OF[what]) { if (open.some(([q, n]) => q === r && n > 0)) floor = Math.max(floor, 0.6); const n = Math.min(Math.min(value * w, value - got) / BASE_PRICE[r], Math.max(0, Math.min(free(sim, s, r), s.stock[r] - s.goal[r] * floor))); if (n <= 0.001) continue; s.stock[r] -= n; s.cons[r] += n; got += n * BASE_PRICE[r]; }
  s.eco[what] += got; s.eco.inv += got; return got;
}
/** El Estado compra materiales con su grano y los vuelve capital. Devuelve lo gastado. */
export function publicInvest(sim: Sim, s: Settlement, k: Kingdom, what: Stock, budget: number): number {
  const purse = Math.min(budget, Math.max(0, s.fisc[R.FOOD] - s.pop * 0.05)); if (purse < 0.1) return 0; const lvl = Math.max(0.5, priceLevel(s)), got = sink(sim, s, what, (purse * (1 - leakage(k))) / lvl, 0.25), cost = Math.min(purse, got * lvl), lost = Math.min(purse - cost, cost * leakage(k));
  s.fisc[R.FOOD] -= cost + lost; s.stock[R.FOOD] += cost; pocket(sim, s, k, lost); return cost + lost;
}
/** Lo que se pierde en el camino queda en casa de alguien: un funcionario o quien gobierna el pueblo. */
export function pocket(sim: Sim, s: Settlement, k: Kingdom, n: number): void { if (n <= 0) return; const l = sim.mem(s.id).filter((p) => !p.dead && p.job === 'funcionario'), p = l.length ? sim.rng.pick(l) : sim.person(s.mayor); if (p) { p.grain += n; p.loot += n; k.legal.fy.stolen += n; } else s.stock[R.FOOD] += n; }

function investor(sim: Sim, id: number): Person | undefined { const p = sim.person(id); if (p && !p.dead) return p; const q = sim.anyone(id); if (!q) return undefined; for (const h of [q.spouse, ...q.children]) { const r = h ? sim.person(h) : undefined; if (r && !r.dead) return r; } return undefined; }
/** Reposición y ampliación de un capital. En tierra y talleres privados paga quien ahorró y después cobra renta; si no, invierte el pueblo entero. */
function accumulate(sim: Sim, s: Settlement, k: Kingdom, what: 'kf' | 'kt', workers: number, adults: Person[]): void {
  const e = s.eco, farm = what === 'kf', a = farm ? ALPHA.field : ALPHA.craft, d = farm ? DELTA.field : DELTA.craft, norm = Math.max(1, workers) * (farm ? KN.field : KN.craft), wear = (e[what] * d) / 12; e[what] = Math.max(0, e[what] - wear);
  if (s.hungry < 25) sink(sim, s, what, wear * 0.9, 0.2); // Quien usa la herramienta la mantiene.
  const goal = norm * wantedCapital(marketRate(k) + Math.max(0, k.legal.burden - 0.1) * 0.3, d, certaintyOf(k), 0.6 + 0.4 * s.work.spend, a); if (goal <= e[what] || s.hungry > 25) return;
  let want = Math.min(norm * 0.05, wear * 0.5 + (goal - e[what]) / 18); if (regimeOf(sim, s) === 'comunal' || regimeOf(sim, s) === 'estatal') { sink(sim, s, what, want); return; }
  const lvl = Math.max(0.5, priceLevel(s)), rich = adults.filter((p) => !p.master && !p.exp && p.grain > 7).sort((x, y) => y.grain - x.grain || x.id - y.id).slice(0, 10), purse = rich.reduce((q, p) => q + (p.grain - 7) * 0.2, 0); want = Math.min(want, purse / lvl); if (want < 0.05) return;
  const got = sink(sim, s, what, want), f = purse ? (got * lvl) / purse : 0; for (const p of rich) { const n = (p.grain - 7) * 0.2 * f; if (n <= 0) continue; p.grain -= n; s.stock[R.FOOD] += n; const o = e.own.find((q) => q[0] === p.id); if (o) o[1] += n / lvl; else e.own.push([p.id, n / lvl]); }
}
/** Renta del capital privado: su rendimiento marginal, α·Y/K, con un techo del 25 % anual. Sale de lo que el pueblo guardó. */
function dividends(sim: Sim, s: Settlement): void {
  const e = s.eco; if (!e.own.length) return; const K = Math.max(1, e.kf + e.kt), mpk = Math.min(0.25, ((ALPHA.field * (e.sec[0] ?? 0) + ALPHA.craft * (e.sec[2] ?? 0)) / K) * 0.5), ok = foodYears(s) > 0.4; let left = s.stock[R.FOOD] * 0.004;
  for (const o of e.own) { o[1] *= 1 - 0.09 / 12; const p = investor(sim, o[0]); if (!p) { o[1] = 0; continue; } o[0] = p.id; const n = Math.min(left, (o[1] * mpk) / 12); if (!ok || n <= 0) continue; left -= n; s.stock[R.FOOD] -= n; p.grain += n; p.inc += n; e.rent += n; }
  if (e.own.some((o) => o[1] < 0.2)) e.own = e.own.filter((o) => o[1] >= 0.2);
}
let inputs: number[] | null = null;
/** Costo de los insumos de una unidad de cada bien elaborado, a precios fijos. El producto es valor agregado: no cuenta dos veces la madera de una tabla. */
export const inputCost = (r: number): number => { if (!inputs) { inputs = new Array<number>(NRES).fill(0); for (const q of RECIPES) if (!inputs[q.out[0]]) inputs[q.out[0]] = (q.in.reduce((a, [i, n]) => a + n * BASE_PRICE[i], 0) + q.fuel * BASE_PRICE[R.COAL]) / q.out[1]; } return inputs[r]; };
export const SECTORS = ['Campo, pesca y rebaños', 'Minas y bosque', 'Talleres', 'Servicios del Estado', 'Comercio exterior'];
const FIELD = new Set<number>([R.FOOD, R.WOOL, R.LEATHER]), SHOPS = new Set<number>([R.TOOLS, R.WEAPONS, R.MATS, R.PLANKS, R.INGOTS, R.ARMOR, R.CLOTH, R.BREAD]);
/** Producto del último año, por sectores. A precios fijos para comparar años, y a precios de hoy. */
function product(sim: Sim, s: Settlement): void {
  const e = s.eco, sec = [e.priv, 0, 0, payrollOf(sim, s) * 12, (e.x + e.m) * 0.1]; let now = e.priv * (s.price[R.FOOD] / BASE_PRICE[R.FOOD]) + sec[3] + sec[4];
  for (let r = 0; r < NRES; r++) { if (r === R.WATER || !s.prod[r]) continue; const add = Math.max(0, BASE_PRICE[r] - inputCost(r)), i = FIELD.has(r) ? 0 : SHOPS.has(r) ? 2 : 1; sec[i] += s.prod[r] * add; now += s.prod[r] * add * (s.price[r] / BASE_PRICE[r]); }
  e.sec = sec; e.y = sec.reduce((a, b) => a + b, 0); e.yn = now;
}
export const townRow = (s: Settlement, t: number): number[] => { const e = s.eco, q = (v: number) => Math.round(v * 1000) / 1000; return [t, q(e.y / Math.max(1, s.pop)), q(e.un), q(s.work.wage), q(priceLevel(s)), q((e.kf + e.kt) / Math.max(1, s.adults)), q(s.work.spend)]; };

export function econMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const e = s.eco, law = under(sim, s), month = monthOf(sim.tick); let farm = 0, shop = 0, idle = 0, force = 0; for (const f of ['priv', 'pay', 'inv', 'rent', 'x', 'm'] as const) e[f] *= DECAY;
  for (const p of adults) { if (p.master || p.exp || p.army || p.jail > sim.tick || p.job === 'gobernante' || elder(sim, p)) { if (FARM.has(p.job)) farm++; else if (SHOP.has(p.job)) shop++; continue; } force++; if (p.job === 'ninguno') idle++; else if (FARM.has(p.job)) farm++; else if (SHOP.has(p.job)) shop++; }
  if (e.kf < 0) { e.kf = Math.max(1, farm) * KN.field; e.kt = Math.max(shop, adults.length * 0.03, 1) * KN.craft; e.pub = s.pop * KN.pub * 0.9; e.un = force ? idle / force : 0; }
  accumulate(sim, s, k, 'kf', farm, adults); accumulate(sim, s, k, 'kt', shop, adults); dividends(sim, s);
  // La obra pública no tiene dueño que la cuide: por sí solo el pueblo la mantiene a medias (bien público); lo demás depende del Estado.
  e.pub *= 1 - DELTA.pub / 12; const lack = s.pop * KN.pub * (has(law, 'mant_caminos') || has(law, 'trab_comun') ? 1 : 0.8) - e.pub; if (lack > 0) sink(sim, s, 'pub', Math.min(s.pop * 0.02, lack * 0.08), 0.3);
  // Trabajo: desocupación, jornal nominal que sigue de atrás a precios y escasez de gente, y puestos que ofrecen los talleres.
  e.un += ((force ? idle / force : 0) - e.un) * 0.3; e.nom += (k.legal.infl * wageCurve(e.un) - e.nom) * 0.05;
  const real = (e.nom / k.legal.infl) * e.push, tau = Math.max(0, k.legal.burden), dull = has(law, 'ec_plan') ? 0.96 : 1; e.hire += (hiring(real, e.eff[1], Math.min(1.1, s.work.spend)) - e.hire) * 0.25;
  // Rendimiento: capital por trabajador, obra pública y ganas de trabajar.
  const pub = capitalGain(e.pub, s.pop, KN.pub, ALPHA.pub), crop = rate(law, 't_cosechas') + rate(law, 't_diezmo') + (has(law, 'prop_estatal') ? 1 / 3 : 0); e.will = effort(tau) * dull;
  e.eff = [capitalGain(e.kf, farm, KN.field, ALPHA.field) * pub * effort(Math.max(tau, crop)) * dull, capitalGain(e.kt, Math.max(shop, adults.length * 0.03), KN.craft, ALPHA.craft) * pub * e.will, pub * e.will];
  product(sim, s); if (month % 3 === 2) { e.gini = giniOf(adults.map((p) => p.grain + p.gold * 20)); e.hist.push(townRow(s, sim.tick)); if (e.hist.length > 100) e.hist.splice(0, 20); }
  if (month % 6 === 1) { e.ph.push([sim.tick, ...s.price.map((v) => Math.round(v * 100) / 100)]); if (e.ph.length > 48) e.ph.splice(0, 8); }
}

