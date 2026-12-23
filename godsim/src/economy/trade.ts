import { goTo, walk } from '../ai/move';
import { mkTask, refresh } from '../ai/people';
import { infect } from '../entities/life';
import { hasTech } from '../politics/tech';
import { meetKingdoms } from '../politics/diplomacy';
import type { Sim } from '../sim/sim';
import { NRES, R, S, type Person, type Settlement, type Task } from '../sim/state';
import { stockCap } from './jobs';

/** Reserva que el asentamiento no vende. */
const reserve = (s: Settlement, r: number) => (r === R.FOOD ? s.pop * 0.9 : r === R.TOOLS || r === R.WEAPONS ? s.adults * 0.12 : 14 + s.pop * 0.15);

/**
 * El comerciante busca la mejor diferencia de precio entre su pueblo y los demás,
 * carga la mercancía y camina (o navega) hasta el destino. No hay teletransporte de bienes.
 */
export function startTrade(sim: Sim, p: Person, s: Settlement): boolean {
  const k = sim.king(s.kingdom); if (!k) return false;
  const cap = (hasTech(k, 'moneda') ? 16 : 8) * (1 + p.skills[S.TRADE] / 150);
  let best: Settlement | null = null, br = -1, bs = 2.5;
  for (const t of sim.st.settlements) {
    if (t === s || t.dead) continue;
    const d = Math.hypot(t.x - s.x, t.y - s.y); if (d > 75) continue;
    if (t.kingdom !== s.kingdom) { if (sim.atWar(t.kingdom, s.kingdom)) continue; const rel = k.rel[t.kingdom]; if (rel && !rel.trade && rel.op < -10) continue; }
    for (let r = 0; r < NRES; r++) {
      if (r === R.GOLD || s.stock[r] - reserve(s, r) < cap * 0.6) continue;
      const sc = (t.price[r] - s.price[r]) * cap - d * 0.16 + (t.kingdom === s.kingdom && r === R.FOOD && t.hungry > 30 ? 25 : 0) + sim.rng.next() * 3; if (sc > bs) { bs = sc; best = t; br = r; }
    }
  }
  if (!best || !goTo(sim, p, best.x, best.y)) return false;
  const n = Math.min(cap, s.stock[br] - reserve(s, br)); s.stock[br] -= n; p.carry = br; p.carryN = n;
  p.task = mkTask('comerciar', best.x, best.y, 0, best.id, Math.round(s.price[br] * 100)); return true;
}

/** Fases: 0 ida, 1 negociación, 2 vuelta con el pago. */
export function stepTrade(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; p.carry = -1; p.carryN = 0; };
  if (!s) return quit();
  const dst = sim.sett(t.id);
  if (t.ph === 0) {
    if (!dst || sim.atWar(dst.kingdom, s.kingdom)) { if (!goTo(sim, p, s.x, s.y)) return quit(); t.ph = 2; return; }
    if (p.hunger > 75 && p.carry === R.FOOD && p.carryN >= 1) { p.carryN--; p.hunger -= 60; } if (p.thirst > 90) p.thirst = 30;
    const r = walk(sim, p); if (r < 0) { if (!goTo(sim, p, t.x, t.y)) quit(); return; } if (!r) return;
    t.ph = 1; t.t = 4; return;
  }
  if (t.ph === 1) {
    if (--t.t > 0) return; if (!dst) { t.ph = 2; goTo(sim, p, s.x, s.y); return; }
    const r = p.carry, room = Math.max(0, stockCap(sim, dst, r) - dst.stock[r]), n = Math.min(room, p.carryN), value = n * dst.price[r];
    dst.stock[r] += n; p.carryN = 0; p.carry = -1; refresh(p, dst);
    // Pago: primero en oro, luego en especie, con el bien que más falte en casa.
    let owed = value * 0.85; const gold = Math.min(dst.stock[R.GOLD], owed / Math.max(1, dst.price[R.GOLD])); dst.stock[R.GOLD] -= gold; owed -= gold * dst.price[R.GOLD]; t.b = Math.round(gold * 100);
    let br = -1, bv = 0; for (let q = 0; q < NRES; q++) { if (q === r || q === R.GOLD) continue; const v = s.price[q] - dst.price[q] * 0.8; if (v > bv && dst.stock[q] > reserve(dst, q) + 2) { bv = v; br = q; } }
    if (br >= 0 && owed > 0) { const m = Math.min(owed / Math.max(0.3, dst.price[br]), dst.stock[br] - reserve(dst, br), 18); dst.stock[br] -= m; p.carry = br; p.carryN = m; }
    if (p.skills[S.TRADE] < 100) p.skills[S.TRADE]++;
    // El comercio lleva mucho más que mercancías.
    if (dst.plague && p.sick === 0) { const src = sim.rng.pick(sim.mem(dst.id)); if (src?.sick) infect(sim, p, src.sick); }
    const k = sim.king(s.kingdom), k2 = sim.king(dst.kingdom);
    if (k && k2 && k !== k2) { meetKingdoms(sim, k, k2, 0.8); if (k2.knowTotal > k.knowTotal && sim.rng.chance(0.5)) { k.know += 0.8; k.knowTotal += 0.8; } }
    let route = sim.st.routes.find((q) => (q.a === s.id && q.b === dst.id) || (q.b === s.id && q.a === dst.id)); if (!route) { route = { a: s.id, b: dst.id, n: 0, last: 0 }; sim.st.routes.push(route); if (k !== k2) sim.log('economia', `Se abre una ruta comercial entre ${s.name} y ${dst.name}.`, 1, { set: s.id, who: [p.id], k: [s.kingdom, dst.kingdom] }); }
    route.n++; route.last = sim.tick; t.ph = 2; if (!goTo(sim, p, s.x, s.y)) quit(); return;
  }
  if (p.hunger > 75 && p.carry === R.FOOD && p.carryN >= 1) { p.carryN--; p.hunger -= 60; } if (p.thirst > 90) p.thirst = 30;
  const r = walk(sim, p); if (r < 0) { if (!goTo(sim, p, s.x, s.y)) quit(); return; }
  if (r) {
    const gold = t.b / 100; s.stock[R.GOLD] += gold * 0.8; p.gold += gold * 0.2;
    if (p.carry >= 0) s.stock[p.carry] = Math.min(stockCap(sim, s, p.carry), s.stock[p.carry] + p.carryN);
    refresh(p, s); quit();
  }
}
