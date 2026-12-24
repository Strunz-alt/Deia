import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import { claim } from './dynasty';
import { bloodOf, bond, chron, found, houseOf, setHead } from './houses';

/** Órdenes del jugador sobre las casas. `id` es la casa, salvo en fundar y reclamar, donde es una persona. */
export type HouseOp = 'fundar' | 'jefe' | 'acercar' | 'enfrentar' | 'nombre' | 'reclamar';
export interface HouseCommand { k: 'casa'; op: HouseOp; id: number; n?: number; v?: string }

/** Por qué no se puede; '' si se puede. */
export function houseLock(sim: Sim, c: HouseCommand): string {
  if (c.op === 'fundar' || c.op === 'reclamar') {
    const p = sim.person(c.id); if (!p || p.dead) return 'Esa persona ya no vive.'; if (!sim.adult(p)) return 'Todavía es menor de edad.'; if (p.master) return 'Quien tiene dueño no puede hacerlo.';
    if (c.op === 'fundar') return houseOf(sim, p.house)?.head === p.id ? 'Ya encabeza su propia casa.' : '';
    const k = c.n ? sim.king(c.n) : sim.kingOf(p); return !k || k.dead ? 'No vive en ningún reino.' : k.ruler === p.id ? 'Ya gobierna.' : k.claims.some((q) => q.p === p.id && q.v >= 60) ? 'Ya reclama ese trono.' : '';
  }
  const h = houseOf(sim, c.id); if (!h || h.dead) return 'Esa casa ya no existe.';
  if (c.op === 'jefe') { const p = sim.person(c.n ?? 0); return !p || p.dead || p.house !== h.id ? 'No es de esta casa.' : ''; }
  if (c.op === 'nombre') return (c.v ?? '').trim() ? '' : 'Falta el nombre.';
  const o = houseOf(sim, c.n); return !o || o.dead || o === h ? 'Falta la otra casa.' : '';
}
export function houseCommand(sim: Sim, c: HouseCommand): void {
  if (houseLock(sim, c)) return; const h = houseOf(sim, c.id);
  if (c.op === 'fundar') { const p = sim.person(c.id)!, n = found(sim, p, 'por una voluntad que nadie discute'); n.n = bloodOf(sim, n).length; sim.log('linaje', `${fullName(p)} funda la ${n.name}.`, 2, { set: p.set, who: [p.id] }); }
  else if (c.op === 'reclamar') { const p = sim.person(c.id)!, k = (c.n ? sim.king(c.n) : sim.kingOf(p))!; const old = k.claims.find((q) => q.p === p.id); if (old) old.v = 70; else claim(sim, k, p, 70, 'una voluntad que nadie discute lo señala'); sim.log('linaje', `${fullName(p)} reclama el trono de ${k.name}.`, 2, { k: [k.id], set: p.set, who: [p.id] }); }
  else if (!h) return; else if (c.op === 'jefe') setHead(sim, h, sim.person(c.n!)!, ' por una voluntad que nadie discute');
  else if (c.op === 'nombre') { const was = h.name; h.name = c.v!.trim().replace(/\s+/g, ' ').slice(0, 40); if (!/^casa /i.test(h.name)) h.name = `casa ${h.name}`.slice(0, 45); if (was !== h.name) chron(sim, h, `La ${was} pasa a llamarse ${h.name}.`); }
  else bond(sim, h, houseOf(sim, c.n)!, c.op === 'acercar' ? 35 : -35, 'por una voluntad que nadie discute');
}
