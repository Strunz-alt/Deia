import { TPY, yearOf } from '../core/calendar';
import { fullName, kill } from '../entities/life';
import { note, setOrdinance } from '../law/city';
import { banish } from '../law/justice';
import { fact, has } from '../law/legal';
import { squeeze } from '../law/reserves';
import type { Sim } from '../sim/sim';
import { P, type Kingdom, type Person, type Secession, type Settlement, type War } from '../sim/state';
import { host, power, relOf } from './diplomacy';
import { charisma } from './kingdom';

/**
 * Cómo termina una secesión. Cada ciudad se acuerda de cuándo quiso irse, de quién y en qué quedó, aunque el reino que fundó ya no
 * exista. Después de un alzamiento o de una reconquista hay un desenlace, según quién gobierna, con qué fuerza y con cuánta legitimidad:
 * se la reconoce con una tregua larga, se queda con un fuero de verdad, o se la reprime y se paga por eso.
 */
/** Con menos gente en armas que esto, un reino no sostiene una campaña y una ciudad no se alza sola: arma una revuelta. */
export const FIELD = 12;
export const TRUCE_FREE = TPY * 25;
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const years = (n: number): string => `${n} ${n === 1 ? 'año' : 'años'}`;

/** De qué se queja quien quiere irse. '' si hoy no hay un motivo que mueva a nadie. */
export function grievance(sim: Sim, s: Settlement, k: Kingdom): string {
  const q = s.quit; if (s.hungry > 25) return 'el hambre'; if (k.legal.burden > 0.22) return 'los impuestos'; if (q?.how === 'represion' && q.foe === k.id && sim.tick > q.calm) return `lo que ${k.name} hizo cuando quiso irse, que nadie olvidó`;
  if (s.conquered && sim.tick - s.conquered < TPY * 40) return 'la dominación extranjera'; if (s.culture !== k.culture) return 'las diferencias entre sus pueblos'; if (s.religion !== k.religion && s.religion) return 'la imposición religiosa'; if (k.legit < 35) return `el desprestigio de ${sim.person(k.ruler)?.title ?? 'su gobierno'}`;
  const c = sim.sett(k.capital); return c && Math.hypot(c.x - s.x, c.y - s.y) > 30 ? 'la lejanía de la capital' : '';
}
const heads = (sim: Sim, s: Settlement, k: Kingdom): Person[] => sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army && !p.exp && p.set === s.id && p.id !== k.ruler);
/** Por qué hoy no puede alzarse, o ''. Hace falta gente, alguien que la encabece, un motivo vivo y que haya pasado el recuerdo de la vez anterior. */
export function tired(sim: Sim, s: Settlement, k: Kingdom): string {
  const l = heads(sim, s, k).filter((p) => !p.master && p.hp > 40), q = s.quit; if (l.length < 10) return 'no le queda gente para otro alzamiento'; if (!l.some((p) => charisma(p) > 60)) return 'no hay quien la encabece'; const why = grievance(sim, s, k); if (!why) return 'no hay un motivo que mueva a la gente';
  if (q && q.foe === k.id && sim.tick < q.calm && !(sim.tick > (q.end + q.calm) / 2 && (s.hungry > 25 || k.legal.burden > 0.22))) return q.how === 'autonomia' ? `se gobierna con el fuero que pactó en el año ${yearOf(q.end)}` : 'todavía pesa lo que costó la vez anterior';
  const last = s.riots.at(-1); return last && !last.win && sim.tick - last.end < TPY * 8 ? 'la última revuelta está demasiado cerca' : '';
}
/** Gente que la ciudad sola puede poner en armas. */
export const levy = (sim: Sim, s: Settlement): number => sim.mem(s.id).filter((p) => !p.dead && p.job === 'soldado' && !p.army && p.oath?.k !== 'plaza').length + s.adults * 0.2;

/** ¿Se gobierna con un fuero pactado con este reino? */
export const ownRule = (s: Settlement, k: Kingdom): boolean => s.quit?.how === 'autonomia' && s.quit.foe === k.id;

export type Answer = 'reconocer' | 'autonomia' | 'fuerza';
/** Qué responde la corona, y con qué peso cada salida. Sin azar: sirve también para mostrarlo. */
export function weigh(sim: Sim, s: Settlement, k: Kingdom): Record<Answer, number> {
  const r = sim.person(k.ruler), agr = r?.pers[P.AGR] ?? 50, amb = r?.pers[P.AMB] ?? 50, loy = r?.pers[P.LOY] ?? 50, c = sim.sett(k.capital), far = c ? Math.hypot(c.x - s.x, c.y - s.y) : 30, ban = has(k, 'prohib_secesion'), busy = sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id)));
  const mine = s.adults * 0.5 + s.walls / 60 + 1, ratio = Math.min(6, Math.max(0.2, (power(sim, k) - mine) / mine)), again = s.quit?.foe === k.id ? s.quit.n : 0, soft = ['autonomia', 'ley_pueblos', 'tolerancia'].filter((id) => has(k, id)).length;
  const arms = Math.min(24, Math.max(0, levy(sim, s) / FIELD - 1) * 10); // Una ciudad que puede formar un ejército propio no se suelta ni se deja armada.
  return {
    fuerza: 10 + arms + agr * 0.5 + amb * 0.35 + (ratio - 1) * 6 + (ban ? 30 : 0) + (k.legit - 50) * 0.3 - k.exhaustion * 0.5 - (busy ? 25 : 0) - squeeze(sim, k) * 8,
    autonomia: 36 + (100 - agr) * 0.32 + loy * 0.2 + soft * 9 + (s.culture === k.culture ? 8 : 0) + Math.min(12, (ratio - 1) * 4) - (ban ? 10 : 0),
    reconocer: 36 + Math.min(24, far * 0.35) + (50 - k.legit) * 0.4 + k.exhaustion * 0.5 + (busy ? 20 : 0) + 24 / ratio + again * 10 - (ban ? 30 : 0) - amb * 0.15,
  };
}
export function answer(sim: Sim, s: Settlement, k: Kingdom): Answer { const w = weigh(sim, s, k); let b: Answer = 'autonomia', bs = -1e9; for (const id of ['reconocer', 'autonomia', 'fuerza'] as Answer[]) { const v = w[id] + sim.rng.bell() * 8; if (v > bs) { bs = v; b = id; } } return b; }

/** Anota en la ciudad una separación nueva. Se cuentan las que hubo contra el mismo reino. */
export function mark(sim: Sim, s: Settlement, k: Kingdom, how: Secession['how'], calm = 0): Secession { const q = s.quit; return (s.quit = { t: sim.tick, n: (q?.foe === k.id ? q.n : 0) + 1, foe: k.id, name: k.name, how, end: how === 'abierta' ? 0 : sim.tick, calm: calm ? sim.tick + calm : 0 }); }
/** Cierra la separación en curso sin contar otra. */
function close(sim: Sim, s: Settlement, k: Kingdom, how: Secession['how'], calm: number): void { const q = s.quit; if (!q || q.foe !== k.id) { mark(sim, s, k, how, calm); return; } q.how = how; q.end = sim.tick; q.calm = calm ? sim.tick + calm : 0; }

/** La ciudad se queda en el reino con gobierno propio: municipio, carta de derechos y su gente al mando. */
export function pact(sim: Sim, s: Settlement, k: Kingdom, lead: Person | undefined, again = false): void {
  if (again) close(sim, s, k, 'autonomia', TPY * 25); else mark(sim, s, k, 'autonomia', TPY * 25); s.status = 'municipio'; s.statute = null; s.conquered = 0; s.city.held = 0; s.loyalty = Math.max(s.loyalty, 60); s.unrest = Math.min(s.unrest, 20); setOrdinance(sim, s, 'carta', { by: lead?.id, how: 'concejo' });
  if (lead && !lead.dead && lead.set === s.id && lead.id !== k.ruler && !lead.army) { s.mayor = lead.id; s.city.support = Math.max(s.city.support, 68); } k.legit = clamp(k.legit - 3);
  const e = sim.log('tratado', `${k.name} y ${s.name} llegan a un acuerdo: la ciudad sigue en el reino con fuero, concejo y arcas propias${lead && s.mayor === lead.id ? `, y ${fullName(lead)} al frente` : ''}.`, 4, { k: [k.id], set: s.id, who: lead ? [lead.id] : [] }); fact(sim, k, 'gobierno', e.s); note(sim, s, e.s);
}
/** El reino la deja ir, con una tregua que nadie rompe sin un motivo nuevo. */
export function recognise(sim: Sim, k: Kingdom, n: Kingdom): void {
  const a = relOf(k, n.id), b = relOf(n, k.id); a.truce = b.truce = sim.tick + TRUCE_FREE; a.met ||= sim.tick; b.met ||= sim.tick; a.grudge = Math.min(a.grudge, 8); b.grudge = Math.min(b.grudge, 8); a.op = Math.max(a.op, -10); b.op = Math.max(b.op, -10); for (const s of sim.livingSetts(n.id)) if (s.quit?.foe === k.id) close(sim, s, k, 'reconocida', 0);
}
/** Mano dura: destierros, ejecuciones según quién mande y una guarnición por unos años. Compra calma, cuesta legitimidad y deja rencor. */
export function repress(sim: Sim, s: Settlement, k: Kingdom, again = false): void {
  const r = sim.person(k.ruler), agr = r?.pers[P.AGR] ?? 50, me = sim.st.player?.id ?? -1, l = heads(sim, s, k).filter((p) => p.loyal < 55 && !p.master && p.id !== me && p.oath?.k !== 'plaza').sort((a, b) => +!!b.title - +!!a.title || charisma(b) - charisma(a) || a.id - b.id).slice(0, Math.min(4, 1 + Math.floor(s.pop / 60))); let dead = 0, out = 0;
  for (const p of l) if (agr > 64 && dead < 2) { kill(sim, p, 'ejecución', r?.id ?? 0); dead++; } else { banish(sim, p, k, `${k.name} l${p.sex ? 'o' : 'a'} desterró de ${s.name} después del alzamiento.`); out++; } if (l.some((p) => p.id === s.mayor)) s.mayor = 0;
  if (again) close(sim, s, k, 'represion', 0); else mark(sim, s, k, 'represion'); s.quit!.calm = sim.tick + TPY * (12 + sim.rng.int(9)); k.legit = clamp(k.legit - 4 - dead * 2); s.city.held = Math.max(s.city.held, sim.tick + TPY * 3); s.unrest = Math.min(s.unrest, 30);
  const what = [dead ? `${dead} ${dead === 1 ? 'ejecución' : 'ejecuciones'}` : '', out ? `${out} ${out === 1 ? 'destierro' : 'destierros'}` : '', 'una guarnición en la plaza'].filter(Boolean), e = sim.log('rebelion', `${k.name} castiga a ${s.name} por haberse alzado: ${what.length > 1 ? `${what.slice(0, -1).join(', ')} y ${what.at(-1)}` : what[0]}.`, 4, { k: [k.id], set: s.id, who: r ? [r.id] : [] }); fact(sim, k, 'revuelta', e.s); note(sim, s, e.s);
}
/** El reino recuperó una ciudad que se le había ido. */
export function retake(sim: Sim, s: Settlement, k: Kingdom): void {
  const q = s.quit; if (!q || q.foe !== k.id || q.how === 'autonomia' || q.how === 'represion') return; const r = sim.person(k.ruler), hard = (r?.pers[P.AGR] ?? 50) * 0.6 + (r?.pers[P.AMB] ?? 50) * 0.25 + (q.n - 1) * 12 + (has(k, 'prohib_secesion') ? 20 : 0) - (has(k, 'ley_pueblos') || has(k, 'autonomia') ? 12 : 0) + sim.rng.bell() * 8;
  if (hard > 52) repress(sim, s, k, true); else pact(sim, s, k, heads(sim, s, k).filter((p) => !p.master).sort((a, b) => charisma(b) - charisma(a) || a.id - b.id)[0], true);
}
/** Termina una guerra de independencia con los dos reinos en pie: quien se fue, se fue. */
export function settled(sim: Sim, w: War): void { if (w.causeKey !== 'independencia') return; const n = sim.king(w.a[0]), k = sim.king(w.d[0]); if (!n || !k || n.dead) return; if (!k.dead) recognise(sim, k, n); else for (const s of sim.livingSetts(n.id)) if (s.quit?.foe === k.id && !s.quit.end) close(sim, s, k, 'reconocida', 0); }
/** ¿Hay que tener tropa encima de esta ciudad? Sólo los primeros años, y mientras el reino la pueda pagar. */
export const held = (sim: Sim, s: Settlement): boolean => { const q = s.quit, k = sim.king(s.kingdom); return !!q && !!k && q.how === 'represion' && q.foe === k.id && sim.tick - q.end < TPY * 6 && squeeze(sim, k) < 2; };
/** Lo que la separación pasada suma o resta a la lealtad de hoy: el fuero ata, el miedo calla unos años y el rencor vuelve después. */
export function scar(sim: Sim, s: Settlement): number { const q = s.quit; if (!q || q.foe !== s.kingdom) return 0; if (q.how === 'autonomia') return 8; if (q.how !== 'represion') return 0; return sim.tick < q.calm ? 6 : -12 * Math.exp(-(sim.tick - q.calm) / (TPY * 25)); }

const HOW: Record<Secession['how'], string> = { abierta: 'todavía no se resolvió', reconocida: 'le reconocieron la independencia', autonomia: 'se quedó, con un fuero propio', represion: 'la sometieron por la fuerza', negada: 'se fue sin que la reconocieran' };
/** La memoria de la ciudad, para leerla. */
export function quitText(sim: Sim, s: Settlement): string {
  const q = s.quit; if (!q) return ''; const foe = sim.king(q.foe), left = q.how === 'represion' && sim.tick < q.calm ? `. El miedo todavía la contiene: ${years(Math.max(1, Math.round((q.calm - sim.tick) / TPY)))} más` : ''; return `En el año ${yearOf(q.t)} se alzó contra ${foe?.name ?? q.name}${q.n > 1 ? `, por ${q.n}.ª vez` : ''}: ${HOW[q.how]}${left}.`;
}
/** ¿Los dos lados pueden poner en campaña fuerzas de verdad? Uno puede ser bastante menor si el otro es grande. */
export const serious = (sim: Sim, a: Kingdom, b: Kingdom): boolean => { const x = host(sim, a), y = host(sim, b), low = Math.min(x, y); return low >= FIELD || (low >= FIELD / 2 && x + y >= FIELD * 5); };
