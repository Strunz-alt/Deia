import type { Sim } from '../sim/sim';
import { P, S, type Heritage, type Kingdom, type Person, type Settlement } from '../sim/state';
import { hasBuilding } from '../economy/buildings';
import { HERITAGE, HERITAGES, type Boon } from '../economy/heritage';
import { convert } from '../entities/life';
import { practice } from '../entities/practice';

const WITH = {} as Record<Boon, Heritage[]>; for (const h of HERITAGES) for (const k in HERITAGE[h].fx) (WITH[k as Boon] ??= []).push(h);
/** Lo que aportan a una ciudad sus obras culturales en pie. Cada tipo cuenta una vez. */
export const boon = (sim: Sim, s: Settlement, k: Boon): number => { let n = 0; for (const h of WITH[k]) if (sim.ofType(s, h).some((b) => b.lvl)) n += HERITAGE[h].fx[k]!; return n; };

/** Efecto mensual de las obras culturales. */
export function heritageMonth(sim: Sim, s: Settlement, k: Kingdom, m: Person[]): void {
  if (!HERITAGES.some((h) => hasBuilding(sim, s, h))) return; const f = Object.fromEntries((Object.keys(WITH) as Boon[]).map((q) => [q, boon(sim, s, q)])) as Record<Boon, number>;
  const { rng } = sim, up = (v: number, n: number) => Math.max(0, Math.min(100, v + n));
  if (f.animo || f.lealtad) for (const p of m) { if (f.animo && p.happy < 90) p.happy = up(p.happy, f.animo); if (f.lealtad && !p.master) p.loyal = up(p.loyal, f.lealtad); }
  if (f.fe && s.religion) for (let n = 0; n < f.fe * 2; n++) { const p = rng.pick(m); if (!p.dead && p.religion !== s.religion && rng.chance(0.5 - p.pers[P.PIE] / (p.religion ? 250 : 1000))) convert(sim, p, s.religion); }
  if (f.saber) { k.know += f.saber; k.knowTotal += f.saber; }
  if (f.salud) for (const p of m) if (!p.sick && p.hp < 60 && !p.bleed) p.hp += 2;
  if (f.apoyo) s.city.support = up(s.city.support, f.apoyo);
  if (f.justicia) k.legal.trust = up(k.legal.trust, f.justicia * Math.min(1, s.pop / Math.max(1, k.pop)));
  if (f.armas) for (const p of m) if ((p.job === 'soldado' || p.job === 'guardia') && !p.army && rng.chance(f.armas / 100)) { if (p.skills[S.COMBAT] < 80) p.skills[S.COMBAT]++; practice(sim, p, 'defensa', 1); }
}
