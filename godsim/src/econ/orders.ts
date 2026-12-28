import { has } from '../law/legal';
import type { Sim } from '../sim/sim';
import { borrow, note, repay } from './debt';

/** Órdenes de quien juega sobre deuda y aranceles. Pasan por las mismas reglas que las de cada reino. */
export type EconCommand = { k: 'deuda'; r: number; op: 'tomar' | 'pagar'; n: number } | { k: 'recargo'; r: number; o: number; v: number };
export function econCommand(sim: Sim, c: EconCommand): void {
  const k = sim.king(c.r); if (!k || k.dead) return;
  if (c.k === 'deuda') { const n = Math.max(0, Math.min(5000, c.n || 0)); if (c.op === 'tomar') borrow(sim, k, n, 'por orden superior'); else repay(sim, k, n); return; }
  const o = sim.king(c.o); if (!o || o === k || o.dead || has(k, 'ec_autarq')) return; const v = Math.max(0, Math.min(0.4, Math.round((c.v || 0) * 100) / 100)), was = k.eco.tar[o.id] ?? 0; if (v === was) return;
  if (v) k.eco.tar[o.id] = v; else delete k.eco.tar[o.id]; if (v > was && o.rel[k.id]) o.rel[k.id].op -= 6; note(sim, k, v ? `Pone un recargo del ${Math.round(v * 100)} % a lo que llega de ${o.name}.` : `Levanta el recargo contra ${o.name}.`);
}
