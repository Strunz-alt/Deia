import { TPY } from '../core/calendar';
import { foodYears } from '../economy/labor';
import type { Sim } from '../sim/sim';
import { P, R, type Kingdom, type Settlement } from '../sim/state';
import { LAW } from './catalog';
import { note } from './city';
import { codeOf, has } from './legal';
import { holds } from './principles';
import { local, localLaws } from './seats';
import { CURRENT, doctrine } from './thought';
import { tierOf } from './tiers';

/** Desde acá un uso repetido rige como ley donde nada está escrito; por debajo de la mitad deja de hacerlo. */
export const ROOTED = 60;
/** Prácticas que nacen solas: qué tiene que estar pasando en la ciudad para que se repitan. */
const PRACTICE: Record<string, (sim: Sim, s: Settlement, k: Kingdom) => boolean> = {
  descanso: (_sim, s) => s.work.tired > 34 && foodYears(s) > 0.35,
  composicion: (sim, s) => sim.docket(s.id).some((c) => c.crime === 'homicidio' || c.crime === 'lesiones') && s.pop < 300,
  contr_testigos: (sim, s) => sim.st.debts.some((d) => d.set === s.id),
  usufructo: (_sim, s) => s.fields.length > 10 && s.pop < 250,
  servidumbre: (sim, s) => s.parcels.length > 8 || sim.st.cases.some((c) => c.set === s.id && c.crime === 'linderos'),
  pastos_com: (sim, s) => sim.herd(s.id).length > 5,
  aguas: (sim, s) => s.fields.length > 20 && sim.w.temp[sim.idx(s.x, s.y)] > 20,
  barbecho: (sim, s) => { let n = 0; for (const i of s.fields) n += sim.w.fert[i]; return s.fields.length > 10 && n / s.fields.length < 42; },
  veda: (_sim, s) => foodYears(s) > 0.9,
  her_familiar: () => true,
  mat_concert: (sim, s) => s.pop < 200 && (sim.person(s.mayor)?.pers[P.PIE] ?? 0) > 50,
  int_prohib: (sim, s) => !!s.religion && sim.st.debts.some((d) => d.set === s.id && d.missed > 0),
  accidentes: (_sim, s) => s.work.hurt + s.work.hurt0 > 2 && s.stock[R.FOOD] > s.pop * 0.8,
  conciliacion: (_sim, s) => s.work.strikes > 1,
};
export const CUSTOMARY = Object.keys(PRACTICE);
/** Rehace la lista de costumbres que rigen, sólo si cambió. */
function root(s: Settlement): void { const l = s.usage.filter((u) => u.v >= (s.city.rooted.includes(u.id) ? ROOTED / 2 : ROOTED)).map((u) => u.id); if (l.join() !== s.city.rooted.join()) s.city.rooted = l; }
/** Vida de las costumbres de una ciudad, una vez por mes. */
export function usageMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const c = doctrine(k, 'custom'), src = holds(k, 'costumbre') ? 1.5 : 1, up = 1.1 * src * (1 + c * 0.5) * (CURRENT[s.juris]?.traits.custom ?? 0 ? 1 + CURRENT[s.juris].traits.custom! * 0.3 : 1), was = s.city.rooted;
  for (const id of CUSTOMARY) if (PRACTICE[id](sim, s, k)) { const u = s.usage.find((q) => q.id === id); if (u) u.v = Math.min(100, u.v + up); else s.usage.push({ id, v: 4, t: sim.tick }); }
  for (const u of s.usage) {
    const d = LAW[u.id], against = k.legal.laws.some((l) => !l.off && ((d.slot && LAW[l.id].slot === d.slot && l.id !== u.id) || d.vs?.includes(l.id))) || s.city.fuero[u.id]?.on === false, live = CUSTOMARY.includes(u.id) && PRACTICE[u.id](sim, s, k);
    // Una ley escrita en contra la va borrando; un código que cierra la rama, más.
    u.v -= (against ? 1.6 : 0) / src + (codeOf(k, d.branch) && !has(k, u.id) ? 0.9 : 0) + (live ? 0 : 0.35 / src);
  }
  s.usage = s.usage.filter((u) => u.v > 0); root(s); for (const id of s.city.rooted) if (!was.includes(id)) note(sim, s, `Ya nadie recuerda cuándo empezó: «${LAW[id].name}» es costumbre en la ciudad.`);
}
/** Lo que rigió por generaciones no se olvida al derogarse: queda como costumbre en las ciudades. */
export function remember(sim: Sim, k: Kingdom, id: string): void {
  if (!local(id) || tierOf(id) > 2 || LAW[id].branch === 'tributaria' || LAW[id].slot === 'prop') return; const l = k.legal.past.at(-1); if (!l || l.id !== id || sim.tick - l.t < TPY * 15) return;
  for (const s of sim.livingSetts(k.id)) setUsage(sim, s, id, 72);
}
export function setUsage(sim: Sim, s: Settlement, id: string, v: number): void { if (!local(id)) return; const u = s.usage.find((q) => q.id === id); if (v <= 0) s.usage = s.usage.filter((q) => q !== u); else if (u) u.v = Math.max(u.v, v); else s.usage.push({ id, v, t: sim.tick }); root(s); }
/** Normas que pueden volverse costumbre por mano del jugador. */
export const usable = (): string[] => localLaws().filter((id) => tierOf(id) < 3 && LAW[id].branch !== 'tributaria' && LAW[id].slot !== 'prop');
/** Parte de la gente del reino que ya vive según esta costumbre, 0-1. */
export const spread = (sim: Sim, k: Kingdom, id: string): number => { let n = 0; for (const s of sim.livingSetts(k.id)) if (s.city.rooted.includes(id)) n += s.pop; return n / Math.max(1, k.pop); };
