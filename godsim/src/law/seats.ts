import { TPY } from '../core/calendar';
import type { Sim } from '../sim/sim';
import { P, type Government, type Kingdom } from '../sim/state';
import { BRANCHES, CATALOG, LAW, type Ctx } from './catalog';
import { codeBranch, dropCode } from './codes';
import { fact, repeal } from './legal';
import type { Branch, Seat } from './types';

/**
 * Competencias: quién dicta las normas de cada rama. «reino» lo reserva a la corona o sus cámaras y borra
 * las normas locales; «compartida» deja que una ciudad con autonomía se aparte; «ciudad» lo entrega a los
 * concejos, y la ley del reino sólo rige donde la ciudad no dictó la suya.
 */
export const DELEGABLE: Branch[] = ['penal', 'procesal', 'civil', 'laboral', 'mercantil', 'agraria', 'tributaria'];
export const SEAT_NAMES: Record<Seat, string> = { reino: 'El reino', compartida: 'Compartida', ciudad: 'Cada ciudad' };
export const SEAT_NOTES: Record<Seat, string> = { reino: 'Rige una sola ley para todos. Los concejos no pueden apartarse.', compartida: 'Legisla el reino. Una ciudad con autonomía de 45 o más puede apartarse.', ciudad: 'Legisla cada concejo. La ley del reino rige sólo donde la ciudad no dictó la suya, y el reino no dicta leyes nuevas.' };
const R: Seat = 'reino', S: Seat = 'compartida', C: Seat = 'ciudad', each = (penal: Seat, procesal: Seat, civil: Seat, laboral: Seat, mercantil: Seat, agraria: Seat, tributaria: Seat) => ({ penal, procesal, civil, laboral, mercantil, agraria, tributaria });
/** Punto de partida de cada forma de gobierno. */
export const REGIME: Record<Government, Record<string, Seat>> = {
  tribu: each(C, C, S, C, C, C, S), 'ciudad-estado': each(S, S, C, C, S, C, S), monarquia: each(R, R, S, S, R, S, R), republica: each(R, R, S, S, R, S, R), oligarquia: each(R, S, S, S, R, S, S),
  imperio: each(R, R, S, R, R, S, R), confederacion: each(C, C, C, C, S, C, C), democracia: each(R, S, S, S, S, C, S), teocracia: each(R, R, R, S, S, S, R), dictadura: each(R, R, R, R, R, R, R),
};
export const seatOf = (k: Kingdom, b: Branch): Seat => k.legal.comp[b] ?? (DELEGABLE.includes(b) ? REGIME[k.gov][b] : 'reino');

/** Lo que sólo tiene sentido para el reino entero, aunque su rama se delegue. */
const REALM = new Set(['t_arancel', 't_export', 'monopolio', 'del_estado', 'patentes', 'moneda_oficial', 'sociedades', 'letras', 'prot_mercad', 'ferias', 'pesos', 'resp_judicial', 'jueces_elect', 'jueces_desig', 'jueces_sacer', 'publicidad', 'confiscacion', 'indulto', 'exilio', 'cultos_prohib', 'ex_noble', 'ex_relig', 'tolerancia']);
/** Grupos de una rama delegable que siguen siendo del reino. */
const GROUPS = new Set(['Codificación', 'Condición de las personas', 'Saber', 'Derecho antiguo', 'Tesorería y control', 'Prestaciones y obligaciones']);
const mine = new Set<string>();
/** ¿Puede una ciudad dictar esta norma, si la rama lo permite? */
export function local(id: string): boolean { if (!mine.size) for (const d of CATALOG) if (d.id === 'manumision' || (DELEGABLE.includes(d.branch) && !REALM.has(d.id) && !GROUPS.has(d.group))) mine.add(d.id); return mine.has(id); }
/** Leyes que una ciudad puede dictarse, por rama. */
export const localLaws = (b?: Branch): string[] => CATALOG.filter((d) => local(d.id) && (!b || d.branch === b)).map((d) => d.id);
/** ¿La rama de esta ley está abierta para una ciudad con autonomía `auto`? */
export const mayRule = (k: Kingdom, id: string, auto: number): boolean => { const s = seatOf(k, LAW[id].branch); return local(id) && !k.legal.consti.includes(id) && (s === 'ciudad' || (s === 'compartida' && auto >= 45)); };

export function setSeat(sim: Sim, k: Kingdom, b: Branch, seat: Seat, how: 'regimen' | 'reino' | 'divina'): void {
  if (!DELEGABLE.includes(b)) return; const was = seatOf(k, b); if (how === 'divina' && !k.legal.compFix.includes(b)) k.legal.compFix = [...k.legal.compFix, b]; if (was === seat && k.legal.comp[b]) return; k.legal.comp = { ...k.legal.comp, [b]: seat }; if (was === seat) return; k.legal.compT = sim.tick;
  if (seat === 'reino') for (const s of sim.livingSetts(k.id)) { const f = Object.entries(s.city.fuero), keep = f.filter(([id]) => LAW[id].branch !== b); if (keep.length < f.length) { s.city.fuero = Object.fromEntries(keep); if (how !== 'regimen') s.loyalty = Math.max(0, s.loyalty - 4); } }
  if (seat === 'ciudad') { const l = k.legal.laws.find((q) => codeBranch(q.id) === b); if (l) { dropCode(k, b); repeal(sim, k, l.id, 'al pasar la rama a las ciudades', true); } if (how !== 'regimen') for (const s of sim.livingSetts(k.id)) if (s.id !== k.capital) s.loyalty = Math.min(100, s.loyalty + 4); }
  if (how !== 'regimen') { const n = BRANCHES[b].toLowerCase(), e = sim.log('ley', `${k.name}: desde hoy el derecho ${n} ${seat === 'ciudad' ? 'lo dicta cada ciudad' : seat === 'reino' ? 'lo dicta sólo el reino' : 'lo dictan el reino y las ciudades autónomas'}.`, 2, { k: [k.id], set: k.capital }); fact(sim, k, 'gobierno', e.s); }
}
/** Al cambiar de régimen vuelve el reparto propio de esa forma de gobierno, salvo lo que fijó el jugador. */
export function regimeSeats(sim: Sim, k: Kingdom): void { for (const b of DELEGABLE) if (!k.legal.compFix.includes(b)) setSeat(sim, k, b, REGIME[k.gov][b], 'regimen'); }
/** Cada tanto el reino revisa el reparto: un gobierno débil cede ramas y uno fuerte y ambicioso las reclama. */
export function seatsYear(sim: Sim, k: Kingdom, c: Ctx): void {
  const r = sim.person(k.ruler), lg = k.legal; if (!r || c.towns < 2 || sim.tick - lg.compT < TPY * 5) return; const far = sim.livingSetts(k.id).filter((s) => s.id !== k.capital), sore = far.reduce((a, s) => a + s.loyalty, 0) / Math.max(1, far.length);
  const give = (45 - sore) * 0.012 + (45 - lg.stab) * 0.008 + (lg.load > lg.cap ? 0.12 : 0) + (k.gov === 'confederacion' || k.gov === 'democracia' ? 0.08 : 0), take = (r.pers[P.AMB] - 60) * 0.006 + (k.legit - 65) * 0.006 + (k.gov === 'imperio' || k.gov === 'dictadura' ? 0.1 : 0) - (sore < 40 ? 0.2 : 0), free = DELEGABLE.filter((b) => !lg.compFix.includes(b)); if (!free.length) return;
  if (give > 0 && give >= take && sim.rng.chance(Math.min(0.35, give))) { const l = free.filter((b) => seatOf(k, b) !== 'ciudad' && b !== 'tributaria'); if (l.length) { const b = sim.rng.pick(l); setSeat(sim, k, b, seatOf(k, b) === 'reino' ? 'compartida' : 'ciudad', 'reino'); } }
  else if (take > 0 && sim.rng.chance(Math.min(0.3, take))) { const l = free.filter((b) => seatOf(k, b) !== 'reino'); if (l.length) { const b = sim.rng.pick(l); setSeat(sim, k, b, seatOf(k, b) === 'ciudad' ? 'compartida' : 'reino', 'reino'); } }
}
