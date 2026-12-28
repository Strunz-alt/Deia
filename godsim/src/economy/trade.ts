import { mastered } from '../lore/arts';
import { gossip } from '../lore/realm';
import { bounty, crossed, tariffOf } from '../econ/tariff';
import { ruled } from '../law/types';
import { PORTS, portLevel } from '../sea/ports';
import { blockaded, freeShips, voyage } from '../sea/ships';
import { goTo, walk } from '../ai/move';
import { mkTask, refresh } from '../ai/people';
import { infect } from '../entities/life';
import { hasTech } from '../politics/tech';
import { meetKingdoms } from '../politics/diplomacy';
import { TPY, monthOf } from '../core/calendar';
import { has, rate, rateIn } from '../law/legal';
import { deliverRemit, duty, tolls } from '../law/taxes';
import { marketFee } from '../law/city';
import type { Sim } from '../sim/sim';
import { NRES, R, S, type Army, type Kingdom, type Person, type Settlement, type Task } from '../sim/state';
import { CART, depot, drop, dropAll, laden, load, put, take, unload } from './storage';

/** Lo que el pueblo se guarda para sí. Por un pueblo hermano hambriento se ajusta el cinturón. */
const reserve = (s: Settlement, r: number, kin = false) => (r === R.FOOD ? s.pop * (kin ? 0.45 : 0.9) : r === R.BREAD ? s.pop * 0.3 : s.goal[r] * 0.6);
/** Fases de una caravana. */
export const TR = { GO: 0, DEAL: 1, BACK: 2, LOAD: 5, SUPPLY: 6, TAX: 7 } as const;

/**
 * El comerciante busca la mejor diferencia de precio entre su pueblo y los demás, carga en el
 * depósito y camina (o navega) hasta el destino. No hay teletransporte de bienes.
 */
export function startTrade(sim: Sim, p: Person, s: Settlement): boolean {
  if ((sim.king(s.kingdom)?.soc.shut ?? 0) > sim.tick) return false; /* El comercio cerró en protesta (society/classes.ts). */ let b: Deal | null = null; for (const o of deals(sim, p, s, () => sim.rng.next() * 3)) if (o.sc > (b?.sc ?? 2.5)) b = o; return !!b && beginTrade(sim, p, s, b.to, b.r);
}
export interface Deal { to: number; r: number; /** Conveniencia según precios, impuestos y distancia. */ sc: number; d: number }
const loadCap = (sim: Sim, p: Person, s: Settlement, k: Kingdom): number => (hasTech(k, 'moneda') ? 20 : 12) * (1 + p.skills[S.TRADE] / 150) * (has(k, 'moneda_oficial') ? 1.2 : 1) * (has(k, 'sociedades') ? 1.25 : 1) * (fairNow(sim, k) ? 1.35 : 1) * (ruled(s, 'arbitraje') ? 1.2 : 1);
const fairNow = (sim: Sim, k: Kingdom): boolean => has(k, 'ferias') && (monthOf(sim.tick) === 4 || monthOf(sim.tick) === 9);
/** Cuánto más carga un mercante que una caravana. */
const HULL = 2.4;
/** ¿Conviene ir por mar? Entre tierras distintas no hay otra; en la misma costa, cuando los dos tienen puerto y quedan lejos. */
const bySea = (sim: Sim, s: Settlement, t: Settlement): boolean => { const reg = sim.regions(); return reg[sim.idx(t.x, t.y)] !== reg[sim.idx(s.x, s.y)] || (Math.hypot(t.x - s.x, t.y - s.y) > 24 && portLevel(sim, s) > 0 && portLevel(sim, t) > 0 && !blockaded(sim, s) && !blockaded(sim, t) && freeShips(sim, s, 'mercante').length > 0); };
export function beginTrade(sim: Sim, p: Person, s: Settlement, to: number, r: number): boolean {
  const k = sim.king(s.kingdom); if (!k) return false; const [x, y] = depot(sim, s, p, r); if (!goTo(sim, p, x, y)) return false;
  const t = sim.sett(to), sea = !!t && bySea(sim, s, t); if (sea && !freeShips(sim, s, 'mercante').length) return false;
  p.task = mkTask('comerciar', x, y, 2, to, r); p.task.ph = TR.LOAD; p.task.b = Math.round(loadCap(sim, p, s, k) * 10 * (sea ? HULL * PORTS[portLevel(sim, s)].load : 1)); if (sea) p.task.sea = true; return true;
}
/** Negocios posibles hoy desde un pueblo: adónde y con qué. */
export function deals(sim: Sim, p: Person, s: Settlement, noise: () => number): Deal[] {
  const k = sim.king(s.kingdom), list: Deal[] = []; if (!k) return list;
  const fair = fairNow(sim, k), safe = has(k, 'prot_mercad'), out = rate(k, 't_export'), cap = loadCap(sim, p, s, k), shut = has(k, 'ec_autarq'), far = has(k, 'letras') ? 0.105 : 0.16, push = has(k, 'ec_mercant') && s.fisc[R.FOOD] > s.pop * 0.05 + 4 ? 8 : 0, reg = sim.regions(), home = reg[sim.idx(s.x, s.y)], shut0 = blockaded(sim, s), hull = shut0 || !freeShips(sim, s, 'mercante').length ? 0 : HULL * PORTS[portLevel(sim, s)].load;
  for (const t of sim.st.settlements) {
    if (t === s || t.dead) continue;
    const over = reg[sim.idx(t.x, t.y)] !== home, sea = over || (hull > 0 && bySea(sim, s, t)); if (over && (!hull || blockaded(sim, t) || !portLevel(sim, t))) continue; const d = Math.hypot(t.x - s.x, t.y - s.y); if (d > (sea ? 130 : fair ? 100 : 75) * (has(k, 'ec_libre') ? 1.25 : 1)) continue;
    if (sim.tick - t.alarm < 30) continue; // Nadie entra en un pueblo sitiado.
    const kin = t.kingdom === s.kingdom; if (!kin) { if ((shut && s.hungry < 12) || (has(sim.king(t.kingdom), 'ec_autarq') && t.hungry < 12)) continue; if (sim.atWar(t.kingdom, s.kingdom)) continue; const rel = k.rel[t.kingdom]; if (rel && !rel.trade && rel.op < (safe ? -35 : -10)) continue; }
    // Lo que se llevan los fiscos de ambos lados se descuenta de la ganancia esperada.
    const k2 = sim.king(t.kingdom), tax = (kin ? rateIn(sim, t, 't_mercado') : tariffOf(k2, s.kingdom) + out) + (rateIn(sim, t, 't_puerto') && sim.ofType(t, 'puerto').length ? rateIn(sim, t, 't_puerto') : 0);
    let want = 0; for (let q = 0; q < NRES; q++) if (q !== R.WATER && q !== R.GOLD && t.stock[q] > reserve(t, q) + 3) want = Math.max(want, s.price[q] - t.price[q]);
    for (let r = 0; r < NRES; r++) {
      const aid = kin && t.hungry > 18 && (r === R.FOOD || r === R.BREAD); if (r === R.GOLD || r === R.WATER || s.stock[r] - reserve(s, r, aid) < cap * 0.5 || t.stock[r] >= t.cap[r] * 0.95) continue;
      const sc = (t.price[r] * (1 - tax) - s.price[r] + want * 0.5 * (1 - tax)) * cap * (sea ? hull : 1) - d * (sea ? far * 0.55 : far) + (aid ? 60 : 0) + (kin ? 0 : push + (k.rel[t.kingdom]?.trade ? 6 : 0)) + noise(); list.push({ to: t.id, r, sc, d });
    }
  }
  return list;
}
/** Convoy de víveres desde la base hasta un ejército en campaña. */
export function startConvoy(sim: Sim, p: Person, s: Settlement, a: Army): boolean {
  if (s.stock[R.FOOD] < s.pop * 0.5 + CART) return false; const g = sim.person(a.general); if (!g || !goTo(sim, p, g.x, g.y)) return false;
  load(p, R.FOOD, take(s, R.FOOD, CART)); p.task = mkTask('comerciar', g.x, g.y, 0, a.id); if (s.stock[R.WOOD] > 8) { take(s, R.WOOD, 1); p.task.a = 1; /* Con los víveres va un atado de flechas y trapos. */ } p.task.ph = TR.SUPPLY; return true;
}

/** Una hueste enemiga cerca del camino se queda con la carga. */
function robbed(sim: Sim, p: Person, s: Settlement): boolean {
  if (!laden(p) || (sim.tick + p.id) % 2) return false; let foe: Person | undefined;
  sim.pgrid.near(p.x, p.y, 3, (q) => { if (q.army && !q.dead) { const a = sim.st.armies.find((o) => o.id === q.army); if (a && sim.atWar(a.kingdom, s.kingdom)) { foe = q; return true; } } });
  const f = foe as Person | undefined; if (!f) return false; const a = sim.st.armies.find((o) => o.id === f.army)!;
  for (const [r, n] of unload(p)) { if (r === R.FOOD || r === R.BREAD) a.food += n; else if (f.carry < 0 || f.carry === r) load(f, r, n); else drop(sim, p.x, p.y, r, n); }
  sim.log('economia', `La hueste de ${sim.king(a.kingdom)?.name ?? 'un reino enemigo'} saquea una caravana de ${s.name}.`, 2, { x: p.x, y: p.y, k: [a.kingdom, s.kingdom], who: [p.id] });
  return true;
}
const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** En viaje se come de la carga si es alimento, y se bebe en el camino. */
function ration(p: Person): void { if (p.hunger > 75 && (p.carry === R.FOOD || p.carry === R.BREAD) && p.carryN >= 1) { p.carryN--; p.hunger = Math.max(0, p.hunger - 60); } if (p.thirst > 90) p.thirst = 30; }

export function stepTrade(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; }; if (!s) { dropAll(sim, p); return quit(); }
  const home = () => { t.ph = TR.BACK; const d = t.sea ? sim.sett(t.id) : undefined; if (!(d && far(p, d) < 12 && voyage(sim, p, d, s)) && !goTo(sim, p, s.x, s.y)) { dropAll(sim, p); quit(); } };
  if (t.ph !== TR.LOAD && robbed(sim, p, s)) return home();
  if (t.ph === TR.LOAD) {
    const r = walk(sim, p); if (r < 0) return quit(); if (!r || --t.t > 0) return;
    const dst = sim.sett(t.id), res = t.a, n = Math.min((t.b / 10) * mastered(p), s.stock[res] - reserve(s, res, !!dst && dst.kingdom === s.kingdom)); if (!dst || n < 2 || !(t.sea ? voyage(sim, p, s, dst) : goTo(sim, p, dst.x, dst.y))) return quit();
    s.stock[res] -= n; load(p, res, dst.kingdom === s.kingdom ? n : duty(sim, s, 't_export', res, n)); s.sold += n; t.x = dst.x; t.y = dst.y; t.ph = TR.GO; t.a = Math.round(s.price[res] * 100); t.b = 0; return;
  }
  if (t.ph === TR.TAX) {
    const dst = sim.sett(t.id); ration(p); if (!laden(p)) return home(); if (!dst || sim.atWar(dst.kingdom, s.kingdom)) { p.path = null; t.ph = TR.BACK; t.b = -1; if (!goTo(sim, p, s.x, s.y)) { dropAll(sim, p); quit(); } return; }
    const r = walk(sim, p, 0.85); if (r < 0) { if (!goTo(sim, p, dst.x, dst.y)) home(); return; } if (r) { deliverRemit(sim, p, s, dst); refresh(p, dst); home(); } return;
  }
  if (t.ph === TR.SUPPLY) {
    ration(p); const a = sim.st.armies.find((q) => q.id === t.id), g = a && sim.person(a.general); if (!a || !g || a.state === 'retirada' || !laden(p)) return home();
    if (Math.max(Math.abs(g.x - p.x), Math.abs(g.y - p.y)) < 5) { for (const [, n] of unload(p)) a.food += n; if (t.a) { a.ammo += 22; a.med += 3; t.a = 0; } return home(); }
    const r = walk(sim, p, 0.85); if (r && !goTo(sim, p, g.x, g.y)) return home(); return;
  }
  const dst = sim.sett(t.id);
  if (t.ph === TR.GO) {
    if (!dst || sim.atWar(dst.kingdom, s.kingdom) || sim.tick - dst.alarm < 8) return home();
    ration(p); const r = walk(sim, p, 0.9); if (r < 0) { if (!goTo(sim, p, t.x, t.y)) home(); return; } if (!r) return;
    t.ph = TR.DEAL; t.t = 4; return;
  }
  if (t.ph === TR.DEAL) {
    if (--t.t > 0) return; if (!dst || p.carry < 0) return home();
    { const kin = dst.kingdom === s.kingdom; p.carryN = tolls(sim, s, dst, p.carry, p.carryN); if (dst.stock[p.carry] < dst.cap[p.carry]) { p.carryN = duty(sim, dst, kin ? 't_mercado' : 't_arancel', p.carry, p.carryN, s.kingdom); if (sim.ofType(dst, 'puerto').length) p.carryN = duty(sim, dst, 't_puerto', p.carry, p.carryN); p.carryN = marketFee(sim, dst, p.carry, p.carryN); } }
    const r = p.carry, n = Math.min(Math.max(0, dst.cap[r] - dst.stock[r]), p.carryN), value = n * dst.price[r];
    { const q = t.sea ? sim.sailing.get(p.id)?.[0] : undefined; if (q) q.gain += value; } dst.stock[r] += n; dst.bought += n; { const own = sim.king(s.kingdom); crossed(sim, s, dst, value); if (own && dst.kingdom !== s.kingdom) bounty(sim, s, own, value); } p.carryN -= n; if (p.carryN < 0.01) { p.carryN = 0; p.carry = -1; } refresh(p, dst);
    // Pago: primero en oro, luego en especie, con el bien que más falte en casa.
    let owed = value * (has(sim.king(s.kingdom), 'pesos') ? 0.925 : 0.85); const gold = Math.min(dst.stock[R.GOLD], owed / Math.max(1, dst.price[R.GOLD])); dst.stock[R.GOLD] -= gold; owed -= gold * dst.price[R.GOLD]; t.b = Math.round(gold * 100);
    let br = -1, bv = 0; for (let q = 0; q < NRES; q++) { if (q === r || q === R.GOLD || q === R.WATER) continue; const v = s.price[q] - dst.price[q] * 0.8; if (v > bv && dst.stock[q] > reserve(dst, q) + 2) { bv = v; br = q; } }
    if (br >= 0 && owed > 0) { const m = Math.min(owed / Math.max(0.3, dst.price[br]), dst.stock[br] - reserve(dst, br), CART); dst.stock[br] -= m; dst.sold += m; crossed(sim, dst, s, m * dst.price[br]); load(p, br, m); }
    if (p.skills[S.TRADE] < 100) p.skills[S.TRADE]++; p.xp.comerciante = (p.xp.comerciante ?? 0) + 40;
    // El comercio lleva mucho más que mercancías.
    gossip(sim, p, s, dst);
    if (dst.plague && p.sick === 0) { const src = sim.rng.pick(sim.mem(dst.id)); if (src?.sick) infect(sim, p, src.sick); }
    const k = sim.king(s.kingdom), k2 = sim.king(dst.kingdom);
    if (k && k2 && k !== k2) { meetKingdoms(sim, k, k2, 0.8); if (k2.knowTotal > k.knowTotal && sim.rng.chance(0.5)) { k.know += 0.8; k.knowTotal += 0.8; } }
    let route = sim.st.routes.find((q) => (q.a === s.id && q.b === dst.id) || (q.b === s.id && q.a === dst.id)); if (!route) { route = { a: s.id, b: dst.id, n: 0, last: 0 }; sim.st.routes.push(route); if (k !== k2) sim.log('economia', `Se abre una ruta comercial entre ${s.name} y ${dst.name}.`, 1, { set: s.id, who: [p.id], k: [s.kingdom, dst.kingdom] }); }
    route.n++; route.last = sim.tick; return home();
  }
  ration(p); const r = walk(sim, p, 0.9); if (r < 0) { if (!goTo(sim, p, s.x, s.y)) { dropAll(sim, p); quit(); } return; }
  if (r) {
    if (t.b < 0) { for (const [q, n] of unload(p)) s.fisc[q] += n; refresh(p, s); return quit(); } // Vuelve con los impuestos que no pudo entregar.
    const gold = t.b / 100; p.inc += gold * 4; s.stock[R.GOLD] += gold * 0.8; p.gold += gold * 0.2;
    for (const [q, n] of unload(p)) { s.bought += n; put(sim, s, q, n, p.x, p.y, false); }
    refresh(p, s); quit();
  }
}
/** Rutas vivas de un pueblo, para la interfaz. */
export const routesOf = (sim: Sim, s: Settlement) => sim.st.routes.filter((r) => (r.a === s.id || r.b === s.id) && sim.tick - r.last < TPY * 2);
