import { TPY } from '../core/calendar';
import { ARMS } from '../entities/gear';
import { fullName } from '../entities/life';
import { SPECIES } from '../entities/species';
import { MYTHS, can } from '../myth/bestiary';
import { maxHpOf, mythName, mythsOn, taken } from '../myth/creatures';
import { danger, dwellers, theLair } from '../myth/lairs';
import { reveal } from '../myth/lairs';
import { RDEF } from '../regions/data';
import { chances, gate, perilOf } from '../regions/life';
import type { Sim } from '../sim/sim';
import { R, S, type Contract, type Creature, type Person, type Settlement } from '../sim/state';

/** Tablón de encargos. El pago sale de una caja real y queda apartado hasta que se cumple o vence. */
export const JOBS: Record<Contract['kind'], string> = { bestia: 'Dar muerte a una criatura', guarida: 'Limpiar una guarida', ruina: 'Explorar unas ruinas', brujo: 'Detener a un nigromante', explorar: 'Buscar de dónde vienen los ataques', region: 'Entrar en una región única' };
const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
export const openAt = (sim: Sim, set: number): Contract[] => sim.st.contracts.filter((c) => c.set === set && c.state === 'abierto');
export const contract = (sim: Sim, id: number | undefined): Contract | undefined => (id ? sim.st.contracts.find((c) => c.id === id) : undefined);

/** Lo que se sabe del objetivo, en palabras. */
export function target(sim: Sim, c: Contract): string {
  if (c.kind === 'bestia') { const b = sim.st.creatures.find((q) => q.id === c.aim); return b ? mythName(b) : 'una criatura que ya no está'; } if (c.kind === 'guarida') { const l = sim.st.lairs.find((q) => q.id === c.aim); return l ? theLair(l) : 'una guarida perdida'; }
  if (c.kind === 'region') return sim.st.regions.find((q) => q.id === c.aim)?.name ?? 'una región perdida';
  if (c.kind === 'ruina') return `las ruinas de ${sim.setts.get(c.aim)?.name ?? 'un pueblo sin nombre'}`; if (c.kind === 'brujo') { const p = sim.person(c.aim); return p ? fullName(p) : 'alguien que ya no está'; } return `las tierras cercanas a ${sim.setts.get(c.set)?.name ?? 'un pueblo'}`;
}
/** Paga por adelantado: del oro público, de la caja del concejo o del bolsillo de quien encarga. */
/** Lo que los vecinos juntarían entre todos: cada uno pone hasta un décimo de su oro. */
const givers = (sim: Sim, s: Settlement): Person[] => sim.mem(s.id).filter((p) => !p.dead && p.gold > 0.3 && !p.party && sim.adult(p));
const pool = (sim: Sim, s: Settlement): number => givers(sim, s).reduce((a, p) => a + p.gold * 0.1, 0);
function fund(sim: Sim, s: Settlement, n: number, p?: Person): boolean { if (p) { if (p.gold < n) return false; p.gold -= n; return true; } if (s.fisc[R.GOLD] >= n) { s.fisc[R.GOLD] -= n; return true; } if (s.city.coin >= n) { s.city.coin -= n; return true; } if (s.stock[R.GOLD] >= n * 2) { s.stock[R.GOLD] -= n; return true; } const all = pool(sim, s); if (all < n) return false; for (const q of givers(sim, s)) q.gold -= q.gold * 0.1 * (n / all); return true; }
/** Lo que un pueblo puede ofrecer hoy por un trabajo que vale `n`. */
export const bid = (s: Settlement, n: number): number => Math.max(0.5, Math.min(n, Math.max(s.fisc[R.GOLD], s.city.coin, s.stock[R.GOLD] / 2) * 0.45));
export function post(sim: Sim, s: Settlement, o: Pick<Contract, 'kind' | 'aim' | 'x' | 'y' | 'why'>, pay: number, risk: number, p?: Person, who = 'el concejo'): Contract | null {
  if (sim.st.contracts.some((c) => c.kind === o.kind && c.aim === o.aim && o.aim && (c.state === 'abierto' || c.state === 'tomado') && c.set === s.id) || !fund(sim, s, pay, p)) return null;
  const c: Contract = { id: sim.id(), t: sim.tick, until: sim.tick + TPY * 2, set: s.id, by: p?.id ?? 0, who, pay, risk, org: 0, party: 0, state: 'abierto', end: 0, ...o }; sim.st.contracts.push(c);
  if (risk >= 5) sim.log('criatura', `${who[0].toUpperCase() + who.slice(1)} de ${s.name} ofrece ${Math.round(pay)} de oro: ${JOBS[c.kind].toLowerCase()}, ${target(sim, c)}.`, 1, { set: s.id }); return c;
}
/** El pago vuelve a su caja. */
export function refund(sim: Sim, c: Contract, state: 'vencido' | 'fallido'): void { const p = c.by ? sim.person(c.by) : undefined, s = sim.sett(c.set); if (p && !p.dead) p.gold += c.pay; else if (s) s.fisc[R.GOLD] += c.pay; c.pay = 0; c.state = state; c.end = sim.tick; }
/** El objetivo ya no existe por causas ajenas. */
export function gone(sim: Sim, c: Contract): boolean {
  if (c.kind === 'bestia') return !sim.st.creatures.some((q) => q.id === c.aim && q.hp > 0); if (c.kind === 'guarida') { const l = sim.st.lairs.find((q) => q.id === c.aim); return !l || l.state === 'limpia'; }
  if (c.kind === 'region') return !sim.st.regions.some((g) => g.id === c.aim && g.state !== 'perdida');
  if (c.kind === 'ruina') return !sim.st.ruins.some((q) => q.set === c.aim && !q.dug); if (c.kind === 'brujo') { const p = sim.person(c.aim); return !p || p.dead > 0 || p.party >= 0; } return false;
}
/** Fuerza de un grupo contra un objetivo: 1 es un combate parejo. Sirve para decidir, no para resolver la pelea. */
export function odds(sim: Sim, men: Person[], c: Pick<Contract, 'kind' | 'aim'>): number {
  if (c.kind === 'region') { const g = sim.st.regions.find((q) => q.id === c.aim); return g && men.length ? chances(sim, men, g) * 1.7 : 0; }
  const foes: Creature[] = c.kind === 'bestia' ? sim.st.creatures.filter((q) => q.id === c.aim) : c.kind === 'guarida' ? sim.st.creatures.filter((q) => q.lair === c.aim && q.hp > 0) : []; const might = men.reduce((a, p) => a + SPECIES[p.sp].str * (1 + p.weapon * 0.35) * ARMS[p.arm].dmg * (1 + p.skills[S.COMBAT] / 90) + (p.magic ? p.gift * 0.4 : 0), 0);
  const need = foes.reduce((a, q) => a + maxHpOf(q) * (0.6 + MYTHS[q.sp].rank * 0.35) / Math.max(0.6, taken(q, 'corte')), 0); return need ? (might * 26) / need : c.kind === 'brujo' ? might / 70 : might / 45;
}
/** Mes del tablón: vencen encargos viejos y los pueblos publican los que les duelen. */
export function contractsMonth(sim: Sim): void {
  const st = sim.st, { rng } = sim; for (const c of st.contracts) if (c.state === 'abierto' && (sim.tick > c.until || !sim.sett(c.set) || gone(sim, c))) refund(sim, c, 'vencido'); else if (c.state === 'tomado' && !st.parties.some((a) => a.id === c.party && a.job === c.id)) { c.state = 'abierto'; c.party = c.org = 0; }
  if (st.contracts.length > 80) st.contracts = st.contracts.filter((c) => c.state === 'abierto' || c.state === 'tomado' || sim.tick - c.end < TPY * 6).slice(-120);
  const reg = sim.regions();
  for (const s of sim.livingSetts()) {
    if (s.pop < 30 || openAt(sim, s.id).length > 2 || !rng.chance(0.35)) continue; const here = reg[sim.idx(s.x, s.y)], close = (x: number, y: number, r: number) => cheb(x, y, s.x, s.y) < r && reg[sim.idx(x, y)] === here, purse = Math.max(s.fisc[R.GOLD], s.city.coin, s.stock[R.GOLD] / 2), common = pool(sim, s) * 0.98;
    const rich = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && p.gold > 8 && !p.party).sort((a, b) => b.gold - a.gold || a.id - b.id)[0], cost = (n: number) => Math.min(n, Math.max(purse * 0.45, common));
    if (mythsOn(sim)) {
      // Quien volvió con vida de un ataque señala de dónde salieron.
      for (const l of st.lairs) if (l.victims && l.state === 'habitada' && !l.known.includes(s.kingdom) && close(l.x, l.y, 46) && rng.chance(0.25)) { reveal(sim, l, s.kingdom); break; }
      const lair = st.lairs.filter((l) => l.state === 'habitada' && l.known.includes(s.kingdom) && !can(l.sp, 'mar') && close(l.x, l.y, 46)).sort((a, b) => b.victims - a.victims || a.id - b.id)[0];
      if (lair && dwellers(sim, lair).length) { const d = danger(sim, lair), pay = cost(2 + d * 1.8 + lair.victims * 0.3); if (pay > 1.5 && post(sim, s, { kind: 'guarida', aim: lair.id, x: lair.x, y: lair.y, why: lair.victims ? `Se llevó ${lair.victims} vidas.` : 'Está demasiado cerca.' }, pay, d)) continue; }
      const beast = st.creatures.filter((c) => c.hp > 0 && !c.set && !MYTHS[c.sp].good && !can(c.sp, 'mar') && (c.goal === 'ataque' || c.kills > 0) && close(c.x, c.y, 34)).sort((a, b) => b.kills - a.kills || a.id - b.id)[0];
      if (beast) { const l = st.lairs.find((q) => q.id === beast.lair), d = MYTHS[beast.sp].rank * (beast.lord ? 1.6 : 1); if (l && !l.known.includes(s.kingdom)) { const pay = cost(3); if (pay > 1 && post(sim, s, { kind: 'explorar', aim: l.id, x: Math.max(1, Math.min(sim.w.w - 2, l.x + rng.range(-5, 5))), y: Math.max(1, Math.min(sim.w.h - 2, l.y + rng.range(-5, 5))), why: 'Los ataques vienen de algún lado y nadie sabe de cuál.' }, pay, d * 0.6)) continue; } const pay = cost(1.5 + d * 1.7 + beast.kills * 0.3); if (pay > 1.2 && post(sim, s, { kind: 'bestia', aim: beast.id, x: beast.x, y: beast.y, why: beast.kills ? `Mató a ${beast.kills}.` : 'Ronda los campos.' }, pay, d)) continue; }
    }
    const mage = st.people.find((p) => p.party < 0 && !p.dead && close(p.x, p.y, 50)); if (mage) { const pay = cost(9); if (pay > 2 && post(sim, s, { kind: 'brujo', aim: mage.id, x: mage.x, y: mage.y, why: 'Levanta a los muertos.' }, pay, 4)) continue; }
    // Un gobernante o un sabio que oyó hablar de un lugar único paga por una muestra.
    const wonder = st.regions.find((g) => g.known.includes(s.kingdom) && g.stock >= 1 && (g.dry ?? 0) <= sim.tick && g.state !== 'perdida' && g.kind !== 'abismo' && cheb(g.x, g.y, s.x, s.y) < 75); if (wonder && rng.chance(0.18)) { const i = gate(sim, wonder, sim.idx(s.x, s.y)), d = perilOf(sim, wonder, s.kingdom), pay = cost(4 + d * 1.6); if (i >= 0 && pay > 2 && post(sim, s, { kind: 'region', aim: wonder.id, x: i % sim.w.w, y: (i / sim.w.w) | 0, why: `Se paga bien ${RDEF[wonder.kind].res.n.toLowerCase()}.` }, pay, d)) continue; }
    const ruin = st.ruins.find((r) => !r.dug && close(r.x, r.y, 55)); if (ruin && rich && rng.chance(0.4)) post(sim, s, { kind: 'ruina', aim: ruin.set, x: ruin.x, y: ruin.y, why: 'Quiere saber qué quedó ahí.' }, Math.min(6, rich.gold * 0.35), 2, rich, fullName(rich));
  }
}
