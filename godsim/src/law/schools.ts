import { hasBuilding, nearestBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { adopt, creedOf } from '../orgs/thinkers';
import { orgById } from '../orgs/orgs';
import { note, dropOrdinance } from './city';
import { has, hasIn } from './legal';
import { cityRoom, cityUsed, tierOf } from './tiers';

export interface Thought { id: string; name: string; desc: string; fit: (p: Person) => number }
/** Corrientes de pensamiento. Una academia sigue la que mejor le calza a quien la dirige. */
export const THOUGHTS: Thought[] = [
  { id: 'estoica', name: 'Estoica', desc: 'Enseña a soportar la adversidad: el ánimo de la ciudad no se hunde.', fit: (p) => p.pers[P.COU] + p.pers[P.LOY] - p.pers[P.AGR] * 0.4 },
  { id: 'hedonista', name: 'Hedonista', desc: 'Busca el placer sereno: sube el ánimo de todos y baja un poco la lealtad.', fit: (p) => p.pers[P.SOC] * 1.3 + (100 - p.pers[P.AMB]) * 0.6 },
  { id: 'legista', name: 'Legista', desc: 'Pide orden por encima de todo: suben la lealtad y el respeto a la ley.', fit: (p) => p.pers[P.LOY] + p.pers[P.AMB] * 0.7 },
  { id: 'humanista', name: 'Humanista', desc: 'Defiende la dignidad de cada persona: sube la confianza en la justicia y empuja a liberar esclavos.', fit: (p) => p.pers[P.SOC] + (100 - p.pers[P.AGR]) * 0.8 },
  { id: 'naturalista', name: 'Naturalista', desc: 'Observa el mundo: su academia aporta un 50 % más de conocimiento.', fit: (p) => p.pers[P.CUR] * 1.7 },
  { id: 'escolastica', name: 'Escolástica', desc: 'Concilia la razón con la fe: suben la devoción y la paz religiosa.', fit: (p) => p.pers[P.PIE] * 1.6 },
  { id: 'marcial', name: 'Del deber', desc: 'Filosofía de cuartel: soldados y guardias ganan valor y destreza.', fit: (p) => p.pers[P.COU] * 0.9 + p.pers[P.AGR] * 0.8 },
];
export const THOUGHT: Record<string, Thought> = Object.fromEntries(THOUGHTS.map((t) => [t.id, t]));
export const thinks = (s: Settlement | undefined, id: string): boolean => s?.thought === id;
const up = (v: number, d: number) => Math.max(0, Math.min(100, v + d));

/** Vida de las escuelas, una vez por mes: la academia elige corriente y la contagia; sin juristas, las normas difíciles caducan. */
export function schoolMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const { rng } = sim, open = nearestBuilding(sim, s, 'academia', s.x, s.y), wise = adults.filter((p) => p.job === 'filósofo' && !p.army);
  if (!open || !wise.length) { if (s.thought && rng.chance(open ? 0.05 : 0.5)) { s.thought = ''; s.school = 0; } }
  else {
    const head = wise.reduce((a, b) => (b.skills[S.LORE] + b.fame > a.skills[S.LORE] + a.fame ? b : a));
    if (!s.thought || rng.chance(0.006)) {
      const taught = creedOf(sim, head), best = taught && !s.thought ? THOUGHT[taught.idea] : THOUGHTS.reduce((a, b) => (b.fit(head) > a.fit(head) ? b : a)); // quien aprendió con una escuela enseña lo que aprendió
     
      if (best.id !== s.thought) { const first = !s.thought; s.thought = best.id; head.fame += 6; sim.bio(head, `Hizo de la academia de ${s.name} la casa de la escuela ${best.name.toLowerCase()}.`); sim.log('cultura', `${fullName(head)} ${first ? 'abre' : 'lleva'} la academia de ${s.name} ${first ? 'con' : 'a'} la escuela ${best.name.toLowerCase()}.`, 2, { who: [head.id], set: s.id, k: [k.id] }); }
    }
    // La escuela es una organización: la academia se suma a una que ya existe o funda la suya.
    const mine = orgById(sim, s.school); if (s.thought && (!mine || mine.dead || mine.idea !== s.thought)) adopt(sim, s, head, s.thought);
    const m = Math.min(1, (wise.length * 30) / Math.max(30, adults.length)) * (has(k, 'catedra_libre') ? 1.5 : 1);
    for (const p of adults) switch (s.thought) {
      case 'estoica': if (p.happy < 45) p.happy = up(p.happy, 2.5 * m); break;
      case 'hedonista': p.happy = up(p.happy, 1.4 * m); p.loyal = up(p.loyal, -0.25 * m); break;
      case 'legista': p.loyal = up(p.loyal, 0.7 * m); break;
      case 'escolastica': p.pers[P.PIE] = p.pers[P.PIE] < 75 && rng.chance(0.03 * m) ? p.pers[P.PIE] + 1 : p.pers[P.PIE]; p.happy = up(p.happy, 0.3 * m); break;
      case 'marcial': if ((p.job === 'soldado' || p.job === 'guardia') && rng.chance(0.25 * m)) { p.skills[S.COMBAT] = up(p.skills[S.COMBAT], 1); p.pers[P.COU] = Math.min(90, p.pers[P.COU] + 1); } break;
    }
    if (s.thought === 'humanista') { k.legal.trust = up(k.legal.trust, 0.4 * m); if (rng.chance(0.04 * m)) { const q = adults.find((p) => p.master > 0); if (q) { const o = sim.person(q.master); q.master = 0; q.civ = 3; q.loyal = up(q.loyal, 25); sim.bio(q, 'Recuperó la libertad gracias a la prédica de la academia.'); if (o) sim.bio(o, `Liberó a ${fullName(q)}, convencido por la academia de ${s.name}.`); } } }
  }
  // Una norma que nadie sabe aplicar cae en desuso; las que puso el jugador quedan.
  if (rng.chance(0.12)) { const u = cityUsed(s), r = cityRoom(sim, s); for (const t of [3, 2]) if (u[t] > r[t]) { const o = s.city.ord.filter((q) => tierOf(q.id) === t && q.how !== 'divina').at(-1); if (o) { dropOrdinance(sim, s, o.id, 'Por falta de juristas cae en desuso', 0, 0); break; } const f = Object.entries(s.city.fuero).filter(([id, q]) => q.on && tierOf(id) === t && q.how !== 'divina').at(-1); if (f) { s.city.fuero = Object.fromEntries(Object.entries(s.city.fuero).filter(([id]) => id !== f[0])); note(sim, s, 'Por falta de juristas deja de aplicarse una parte del fuero.'); break; } } }
}
/** Lo que hacen, mes a mes, las leyes que no tienen otro lugar propio. */
export function customs(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const { rng } = sim;
  if (hasBuilding(sim, s, 'teatro')) for (const p of adults) { p.happy = up(p.happy, 1.2); p.loyal = up(p.loyal, 0.2); }
  if (hasBuilding(sim, s, 'juzgado')) k.legal.trust = up(k.legal.trust, 0.35 * Math.min(1, s.pop / Math.max(1, k.pop)));
  if (hasBuilding(sim, s, 'esc_militar')) for (const p of adults) if (p.job === 'soldado' && !p.army && (p.rank || rng.chance(0.15))) { if (p.skills[S.LEAD] < 75 && rng.chance(0.5)) p.skills[S.LEAD]++; if (p.skills[S.COMBAT] < 75 && rng.chance(0.5)) p.skills[S.COMBAT]++; p.loyal = up(p.loyal, 0.4); }
  if (hasIn(sim, s, 'toque_queda')) for (const p of adults) p.happy = up(p.happy, -0.5);
  if (hasIn(sim, s, 'descanso')) for (const p of adults) p.happy = up(p.happy, 1);
  if (has(k, 'patentes')) { let n = 0; for (const p of adults) if ((p.job === 'herrero' || p.job === 'carpintero' || p.job === 'artesano' || p.job === 'albañil') && p.skills[S.CRAFT] >= 55) n++; k.know += n * 0.12; k.knowTotal += n * 0.12; }
  if (has(k, 'instruccion')) for (const p of adults) if (!p.master && p.skills[S.COMBAT] < 16 && rng.chance(0.12)) p.skills[S.COMBAT]++;
}
