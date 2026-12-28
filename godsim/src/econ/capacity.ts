import { enforcement } from '../law/legal';
import type { Sim } from '../sim/sim';
import { S, type Kingdom } from '../sim/state';

/**
 * Capacidad del Estado: qué parte de lo que ordena ocurre de verdad. Es una media geométrica ponderada, así que una pata
 * muy floja arrastra a las demás: con buenos funcionarios pero sin control del territorio no se cobra nada.
 */
export const PARTS: [string, string, number][] = [
  ['admin', 'Administración', 0.2], ['honest', 'Honestidad', 0.14], ['law', 'Certeza jurídica', 0.1], ['reach', 'Alcance fiscal', 0.18], ['infra', 'Oficinas', 0.1], ['skill', 'Funcionarios', 0.08], ['stab', 'Estabilidad', 0.08], ['trust', 'Confianza', 0.06], ['land', 'Territorio', 0.06]];
export function measure(sim: Sim, k: Kingdom): void {
  const lg = k.legal, setts = sim.livingSetts(k.id), unit = (v: number) => Math.max(0.08, Math.min(1, v)); let off = 0, lore = 0, adults = 0, loyal = 0, house = 0, held = 0, pop = 0;
  for (const s of setts) { pop += s.pop; held += (s.riot ? 0.2 : Math.min(1, 0.15 + s.loyalty / 100)) * s.pop; house += Math.min(1, (sim.ofType(s, 'tesoreria').length ? 0.5 : 0) + (sim.ofType(s, 'ayuntamiento').length ? 0.25 : 0) + 0.2) * s.pop; for (const p of sim.mem(s.id)) { if (p.dead) continue; if (p.job === 'funcionario') { off++; lore += p.skills[S.LORE]; } if (sim.adult(p)) { adults++; loyal += p.loyal; } } }
  const n = Math.max(1, pop), q: Record<string, number> = { admin: unit(enforcement(k) * 0.85), honest: unit(0.95 - lg.corr / 50), law: unit(lg.trust / 85), reach: unit((off * 55 + 10) / Math.max(1, k.pop)), infra: unit(house / n), skill: unit(0.3 + (off ? lore / off : 0) / 100), stab: unit(lg.stab / 85), trust: unit(loyal / Math.max(1, adults) / 80), land: unit(held / n) };
  let v = 0; for (const [id, , w] of PARTS) v += Math.log(q[id]) * w; k.eco.parts = q; k.eco.able += (Math.exp(v) - k.eco.able) * 0.35;
}
/** Parte de una orden que se cumple. Sin reino no hay a quién obedecer. */
export const shareOf = (k: Kingdom | undefined): number => (k ? k.eco.able : 0);
/** De cada medida que el Estado gasta, lo que se queda en el camino. */
export const leakage = (k: Kingdom): number => Math.min(0.5, (k.legal.corr / 100) * 0.9 * (1.3 - k.eco.able));
