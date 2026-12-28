import { mindYear, realmClock } from '../juris/spread';
import { revoltMonth } from '../politics/revolt';
import { reviewYear } from './ranks';
import { realmRoom } from './tiers';
import { TPY, monthOf } from '../core/calendar';
import type { Sim } from '../sim/sim';
import { S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { hasBuilding } from '../economy/buildings';
import { ennoble } from './change';
import { designate, plotsMonth, termsMonth } from './constitution';
import { creditMonth } from './credit';
import { provincesYear } from './empire';
import { census } from './factions';
import { refreshInstitutions } from './institutions';
import { courtStats, justiceMonth, pruneCases } from './justice';
import { militaryMonth } from '../politics/command';
import { fact, has, isSlave, load } from './legal';
import { parcelMonth } from './property';
import { agenda, billsMonth, demands } from './reform';
import { fiscMonth, fiscalMonth, fiscalYear, hasTaxes, payrollOf } from './taxes';
import { certainty, codesMonth } from './codes';
import { workMonth } from './labour';
import { policyMonth } from './policy';
import { realmMonth } from '../econ/realm';
import { principlesMonth } from './principles';
import { seatsYear } from './seats';
import { jurisRealm } from './thought';
import { ancientMonth, ancientYear } from '../culture/ancient';
import type { Ctx } from './catalog';
const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** Vida jurídica de un pueblo, una vez por mes. */
export function civicMonth(sim: Sim, s: Settlement, adults: Person[]): void {
  const k = sim.king(s.kingdom); if (!k || k.dead) return;
  parcelMonth(sim, s, k, adults); workMonth(sim, s, k, adults); policyMonth(sim, s, k, adults); creditMonth(sim, s, k, adults); ancientMonth(sim, s, k, adults); fiscMonth(sim, s, k, adults); justiceMonth(sim, s, k); revoltMonth(sim, s, k); if (sim.king(s.kingdom) !== k || k.dead) return;
  // Caminos para volverse ciudadano.
  for (const p of adults) if (p.civ !== 1 && p.civ !== 2 && !isSlave(p)) {
    if (has(k, 'ciud_militar') && (p.xp.soldado ?? 0) + (p.xp.guardia ?? 0) > 420) grant(sim, p, k, 'por sus años de armas'); else if (has(k, 'ciud_merito') && monthOf(sim.tick) === 0 && (p.fame > 14 || (p.xp[p.job] ?? 0) > 1500)) grant(sim, p, k, 'por sus méritos');
    else if (!has(k, 'ciud_restr') && p.civ === 0 && sim.rng.chance(has(k, 'hospitalidad') ? 0.03 : has(k, 'extranjeria') ? 0.004 : 0.01)) p.civ = 1;
  }
}
function grant(sim: Sim, p: Person, k: Kingdom, why: string): void { p.civ = 1; p.loyal = Math.min(100, p.loyal + 12); sim.bio(p, `Obtuvo la ciudadanía de ${k.name} ${why}.`); }

/** Vida jurídica de un reino, una vez por mes: medir, gobernar, votar y conspirar. */
export function legalMonth(sim: Sim, k: Kingdom): Ctx {
  const lg = k.legal, setts = sim.livingSetts(k.id), r = sim.person(k.ruler); refreshInstitutions(sim, k);
  const career = (has(k, 'carrera_adm') ? 1.25 : 1) * (has(k, 'examenes') ? 1.2 : 1); let off = 0, seats = 0; for (const s of setts) { seats += s.judges.length * 0.8 + (s.mayor ? 1.5 : 0) + (hasBuilding(sim, s, 'ayuntamiento') ? 3 : 0) + (hasBuilding(sim, s, 'tesoreria') ? 2.5 : 0); for (const p of sim.mem(s.id)) if (p.job === 'funcionario' && !p.dead) off += (0.7 + p.skills[S.LORE] / 80) * career; }
  lg.cap = 6 + Math.min(12, realmRoom(sim, k)[3] * 0.6) + (r ? r.skills[S.LEAD] / 9 : 0) + off + seats + (k.techs.escritura !== undefined ? 4 : 0) + (k.techs.matematicas !== undefined ? 3 : 0) + (k.techs.imprenta !== undefined ? 6 : 0) + (has(k, 'archivo') ? 4 : 0) + (has(k, 'postas') ? Math.min(12, 2 + setts.length * 2) : 0); lg.load = load(sim, k);
  if (monthOf(sim.tick) % 3 === k.id % 3) { const j = courtStats(sim, k); lg.crime = (j.crimes / Math.max(20, k.pop)) * 50; lg.impunity += ((j.solved + j.free ? j.free / (j.solved + j.free) : 0.3) - lg.impunity) * 0.3; }
  lg.trust = clamp(lg.trust + (52 + (has(k, 'publicidad') ? 7 : 0) + (has(k, 'juicio_publico') ? 5 : has(k, 'juicio_privado') ? -5 : 0) + (has(k, 'resp_judicial') ? 4 : 0) + (has(k, 'igualdad') ? 5 : has(k, 'privilegios') ? -6 : 0) + (has(k, 'presuncion') ? 3 : 0) + (has(k, 'resp_estado') ? 5 : 0) + certainty(k, 'penal') * 3 + certainty(k, 'procesal') * 3 + certainty(k, 'constitucional') * 4 - lg.impunity * 24 - lg.corr * 0.3 - lg.crime * 0.4 - lg.trust) * 0.04);
  jurisRealm(sim, k); realmClock(sim, k); codesMonth(sim, k); principlesMonth(sim, k); fiscalMonth(sim, k); realmMonth(sim, k); const c = census(sim, k); demands(sim, k);
  const back = lg.fac.reduce((a, f) => a + f.support * f.infl, 0), plot = lg.fac.reduce((a, f) => Math.max(a, f.plot), 0), was = lg.stab;
  lg.stab = clamp(lg.stab + (14 + k.legit * 0.38 + back * 0.4 + lg.trust * 0.2 - 4 - c.hungry * 0.7 - Math.min(18, lg.crime * (1 + lg.impunity * 4)) - k.exhaustion * 0.12 - plot * 0.12 - lg.stab) * 0.12); c.stab = lg.stab;
  if (was >= 30 && lg.stab < 30) fact(sim, k, 'crisis', `La estabilidad de ${k.name} se derrumba.`);
  if (monthOf(sim.tick) === 6) seatsYear(sim, k, c); billsMonth(sim, k, c); agenda(sim, k, c); termsMonth(sim, k, c); if (!sim.st.off.includes('rebeliones')) plotsMonth(sim, k, c); if (!k.dead) militaryMonth(sim, k); return c;
}
/** Apoyo conjunto de los bandos, ponderado por influencia. */
export const backing = (k: Kingdom): number => (k.legal.fac.length ? k.legal.fac.reduce((a, f) => a + f.support * f.infl, 0) : 55);
export function legalYear(sim: Sim, k: Kingdom): void {
  fiscalYear(sim, k); provincesYear(sim, k); ancientYear(sim, k); if (k.dead) return; reviewYear(sim, k); mindYear(sim, k); if (has(k, 'estamental') && Math.floor(sim.tick / TPY) % 5 === k.id % 5) ennoble(sim, k); { const h = sim.person(k.legal.heir); if (k.legal.heirFix && (!h || sim.kingOf(h) !== k)) k.legal.heir = k.legal.heirFix = 0; if (has(k, 'suc_imperial') && !k.legal.heirFix) k.legal.heir = designate(sim, k)?.id ?? 0; } if (k.id === sim.livingKings()[0]?.id) pruneCases(sim);
}
export { hasTaxes, payrollOf };
