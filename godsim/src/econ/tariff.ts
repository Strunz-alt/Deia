import { has, rate } from '../law/legal';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, R, type Kingdom, type Settlement } from '../sim/state';
import { note } from './debt';

/** Arancel que cobra `k` a lo que llega de `from`: el general, movido por la política comercial, más el recargo de represalia. */
export const tariffOf = (k: Kingdom | undefined, from: number): number => (k ? Math.min(0.9, rate(k, 't_arancel') * (has(k, 'ec_libre') ? 0.5 : has(k, 'ec_mercant') ? 1.5 : 1) + (k.eco.tar[from] ?? 0)) : 0);
/** Anota una venta de un pueblo a otro de distinto reino. */
export function crossed(sim: Sim, from: Settlement, to: Settlement, value: number): void {
  const a = sim.king(from.kingdom), b = sim.king(to.kingdom); if (!a || !b || a === b || value <= 0) return; from.eco.x += value; to.eco.m += value; (a.eco.flow[b.id] ??= [0, 0])[0] += value; (b.eco.flow[a.id] ??= [0, 0])[1] += value;
}
/** Premio a la exportación: lo paga el fisco del pueblo que vende, no sale de la nada. */
export function bounty(sim: Sim, s: Settlement, k: Kingdom, value: number): void { if (!has(k, 'ec_mercant')) return; const n = Math.min(value * 0.08, Math.max(0, s.fisc[R.FOOD] - s.pop * 0.05)); if (n <= 0) return; s.fisc[R.FOOD] -= n; s.stock[R.FOOD] += n; k.eco.prize += n; k.legal.fy.spent['premios a la exportación'] = (k.legal.fy.spent['premios a la exportación'] ?? 0) + n; void sim; }
/** ¿Puede cobrar en la frontera? Hacen falta oficio de comercio y alguien que cobre. */
const customs = (k: Kingdom): boolean => hasTech(k, 'comercio') && (k.legal.inst.find((i) => i.k === 'funcionarios')?.members.length ?? 0) > 0;
/** Represalias: quien paga afuera mucho más de lo que cobra termina respondiendo. Cede cuando el otro baja o cuando hay pacto. */
export function tariffMonth(sim: Sim, k: Kingdom): void {
  const e = k.eco; for (const f of Object.values(e.flow)) { f[0] *= 0.917; f[1] *= 0.917; } e.prize *= 0.917; const r = sim.person(k.ruler); if (!r) return;
  for (const o of sim.livingKings()) {
    if (o === k || !k.rel[o.id]?.met) continue; const own = e.tar[o.id] ?? 0, theirs = tariffOf(o, k.id), mine = tariffOf(k, o.id), f = e.flow[o.id]; if (!own && !(f && f[0] + f[1] > 2)) continue;
    if (theirs - mine > 0.08 && own < 0.4 && customs(k) && !has(k, 'ec_libre') && sim.rng.chance(0.02 + r.pers[P.AGR] / 1500)) { const up = Math.min(0.15, (theirs - mine) * 0.7); e.tar[o.id] = Math.round((own + up) * 100) / 100; k.rel[o.id].op -= 5; const b = o.rel[k.id]; if (b) b.op -= 7; note(sim, k, `Responde a los aranceles de ${o.name} (${Math.round(theirs * 100)} %) con un recargo del ${Math.round(e.tar[o.id] * 100)} %.`, true); }
    else if (own && (mine - theirs > 0.06 || k.rel[o.id].trade) && sim.rng.chance(0.06)) { const v = Math.round((own - 0.06) * 100) / 100; if (v > 0.01) e.tar[o.id] = v; else { delete e.tar[o.id]; note(sim, k, `Levanta el recargo contra ${o.name}.`); } }
  }
  for (const id of Object.keys(e.tar)) if (sim.king(+id)?.dead !== 0) delete e.tar[+id];
}
