import { hasBuilding, lacking, working, upgrade, type Cost } from '../economy/buildings';
import { TPY } from '../core/calendar';
import { foodYears } from '../economy/labor';
import { hasTech } from '../politics/tech';
import { has } from '../law/legal';
import type { Sim } from '../sim/sim';
import { R, RES, type Kingdom, type Settlement, type ShipKind } from '../sim/state';
import { PORTS, capOf, countOf, fund, goldOf, portLevel, portLock, portOf } from './ports';

/** Qué barcos necesita hoy una ciudad y por qué. `want` ya respeta el tope del puerto; `wish` es lo que querría con un puerto mayor. */
export interface Need { kind: ShipKind; have: number; want: number; wish: number; score: number; why: string }
export function needs(sim: Sim, s: Settlement, k: Kingdom): Need[] {
  const reg = sim.regions(), here = reg[sim.idx(s.x, s.y)], P = s.pop, days = foodYears(s) * TPY, over = sim.livingSetts().filter((t) => t !== s && reg[sim.idx(t.x, t.y)] !== here && Math.hypot(t.x - s.x, t.y - s.y) < 130), ports = sim.livingSetts().filter((t) => t !== s && Math.hypot(t.x - s.x, t.y - s.y) < 130 && !sim.atWar(t.kingdom, k.id) && portLevel(sim, t) > 0);
  const foe = (id: number) => sim.atWar(id, k.id), war = over.some((t) => foe(t.kingdom)), raid = sim.st.ships.some((q) => q.kind === 'galera' && foe(sim.setts.get(q.set)?.kingdom ?? 0)), cold = over.some((t) => t.kingdom !== k.id && (k.rel[t.kingdom]?.op ?? 0) < -10), fishers = s.jobs.pescador ?? 0, traders = s.jobs.comerciante ?? 0, lean = s.hungry > 8 || days < 60;
  const out: Need[] = [], add = (kind: ShipKind, wish: number, score: number, why: string) => out.push({ kind, have: countOf(sim, s, kind), wish, want: Math.min(wish, capOf(sim, s, kind)), score, why });
  add('barca', P < 20 ? 0 : 1 + Math.ceil(fishers * 0.5) + (lean ? 3 : 0), 24 + s.hungry * 1.2 + (lean ? 26 : 0) + (has(k, 'ec_mercant') ? 0 : 3), lean ? 'falta comida y el mar la tiene' : 'hay pescadores para tripularlos');
  add('mercante', P < 30 || !ports.length ? (P >= 30 && over.length ? 1 : 0) : 1 + Math.min(6, Math.floor(traders / 3) + Math.floor(ports.length / 2)), 20 + Math.min(20, traders * 1.5) + Math.min(12, ports.length * 3) + (has(k, 'ec_mercant') ? 14 : 0) - (raid ? 10 : 0), ports.length ? `hay ${ports.length} ${ports.length === 1 ? 'puerto' : 'puertos'} con quien comerciar` : 'hay tierras del otro lado del mar');
  add('galera', !hasTech(k, 'armada') || P < 45 ? 0 : war ? 3 : raid || cold ? 2 : over.some((t) => t.kingdom !== k.id) || over.length ? 1 : 0, war ? 72 : raid ? 52 : cold ? 30 : 10, war ? 'hay un enemigo del otro lado del mar' : raid ? 'el enemigo tiene galeras' : cold ? 'se teme una guerra por mar' : 'hay costas propias que cuidar');
  return out.filter((n) => n.wish > 0 || n.have > 0).sort((a, b) => b.score - a.score || a.kind.localeCompare(b.kind));
}
/** Ampliación del puerto como obra del pueblo: la pide lo que hoy no entra. */
export function portProject(sim: Sim, s: Settlement, k: Kingdom): { t: string; score: number; cost: Cost; run: () => boolean } | null {
  const b = portOf(sim, s); if (!b || portLock(sim, s, k)) return null; const d = PORTS[b.lvl + 1], l = needs(sim, s, k).filter((n) => n.wish > capOf(sim, s, n.kind)); if (!l.length || !hasBuilding(sim, s, 'astillero')) return null;
  // Es una obra larga: se empieza con la mitad de los materiales y el resto se va sumando. Cuanto más tiempo queda chico el puerto, más se la reclama.
  if (goldOf(d.cost) > s.stock[R.GOLD] + s.city.coin + k.treasury * 0.5) return null; const half = d.cost.filter(([r]) => r !== R.GOLD).map(([r, n]) => [r, n * 0.5] as [number, number]), years = Math.min(8, (sim.tick - b.born) / TPY);
  return { t: d.name, score: 14 + years * 9 + l.reduce((n, q) => n + Math.min(14, q.score * 0.2), 0), cost: half, run: () => (enlarge(sim, s, k), true) };
}
/** Por qué quien juega no puede ordenar la ampliación hoy, con lo que falta. */
export function growLock(sim: Sim, s: Settlement, k: Kingdom): string {
  const no = portLock(sim, s, k); if (no) return no; const d = PORTS[portLevel(sim, s) + 1], lack = lacking(sim, s, d.cost).map(([r, n]) => [r, r === R.GOLD ? n - s.city.coin - k.treasury * 0.5 : n] as const).filter(([, n]) => n > 0); return lack.length ? `Falta ${lack.map(([r, n]) => `${Math.ceil(n)} de ${RES[r].toLowerCase()}`).join(', ')}.` : '';
}
/** Pone la obra: los materiales se llevan a pie hasta el muelle y la levantan los vecinos. */
export function enlarge(sim: Sim, s: Settlement, k: Kingdom): void { const b = portOf(sim, s); if (!b || portLock(sim, s, k) || working(b)) return; const d = PORTS[b.lvl + 1]; fund(s, k, goldOf(d.cost)); upgrade(sim, b, d.cost, d.need); }
