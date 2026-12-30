import { fortCommand, fortLock } from '../siege/fortify';
import { lastOf } from '../news/events';
import { TPY } from '../core/calendar';
import { at, W } from '../economy/jobs';
import { force } from '../entities/gear';
import { fullName, hurt, kill, relate } from '../entities/life';
import { LAW } from '../law/catalog';
import { SELF_LAW, note, setOrdinance } from '../law/city';
import { topple } from '../law/constitution';
import { openCase } from '../law/crime';
import { factionOf } from '../law/factions';
import { banish } from '../law/justice';
import { allowed, amend, cash, enact, fact, has, hasIn, repeal, shown, transfer, under } from '../law/legal';
import { landOf } from '../law/property';
import type { Riot } from '../law/types';
import { manual } from '../player/me';
import type { Sim } from '../sim/sim';
import { P, R, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { rebel } from './kingdom';
import { ownRule, pact, repress, tired } from './secession';
import { fight, inTown, scars, target, toll, weary, type Fight } from './order';

/**
 * Revueltas de ciudad. El malestar de cada pueblo es la suma de motivos medidos; cuando rebasa lo
 * tolerable estalla contra quien la gente cree responsable. Quien manda intenta aplacarla y, si llega al
 * punto de ruptura, se pelea de verdad: si gana el pueblo, cambia lo que motivó la revuelta.
 */
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export type Cause = 'hambre' | 'impuestos' | 'jornales' | 'abusos' | 'guerra' | 'desigualdad' | 'dominio' | 'credo' | 'mando' | 'desamparo';
export type Foe = 'corona' | 'alcaldia' | 'tesoreria' | 'patrones' | 'nobleza' | 'clero';
export const CAUSES: Record<Cause, { name: string; why: string; /** Leyes que pide la gente. */ ask: string[]; /** Leyes que quiere ver caer. */ off: string[] }> = {
  hambre: { name: 'El hambre', why: 'no alcanza la comida', ask: ['f_emerg', 'reserva_grano', 'precios_reg', 'espigueo'], off: ['t_cosechas'] },
  impuestos: { name: 'Los impuestos', why: 'los impuestos ahogan', ask: ['ex_noble'], off: ['leva_extra', 'contrib_guerra', 't_capita', 't_cosechas', 't_transac', 't_hogar'] },
  jornales: { name: 'Los jornales', why: 'los jornales no alcanzan para vivir', ask: ['sal_minimo', 'jornada', 'sindicatos', 'huelga', 'descanso'], off: ['huelga_prohib', 'sal_maximo', 'enganche', 'ec_taller'] },
  abusos: { name: 'Los abusos', why: 'quienes mandan roban y nadie los castiga', ask: ['auditoria', 'resp_judicial', 'publicidad', 'jueces_elect'], off: ['indulto', 'juicio_privado', 'recaud_priv'] },
  guerra: { name: 'La guerra', why: 'la guerra se lleva a la gente y la comida', ask: ['tratados'], off: ['leva_extra', 'serv_militar', 'contrib_guerra', 'ec_guerra'] },
  desigualdad: { name: 'Los privilegios', why: 'unos pocos lo tienen todo', ask: ['igualdad', 'reforma_agr', 't_progresivo', 'ciud_universal'], off: ['privilegios', 'estamental', 'ciud_restr', 'ex_noble', 'prop_noble'] },
  dominio: { name: 'El dominio ajeno', why: 'gobierna gente de otro pueblo', ask: ['autonomia', 'ley_pueblos'], off: ['prohib_secesion', 'gob_prov', 'provincia'] },
  credo: { name: 'La persecución del credo', why: 'se persigue su manera de creer', ask: ['tolerancia'], off: ['cultos_prohib', 'deberes_rel', 'del_sacros', 't_diezmo'] },
  desamparo: { name: 'El desamparo', why: 'la ciudad quedó sin defensas y nadie hace nada', ask: ['trab_comun', 'f_obras'], off: ['indulto'] },
  mando: { name: 'El mal gobierno', why: 'nadie respeta ya a quien gobierna', ask: ['asamblea', 'limite_const', 'mandato'], off: ['poderes_emerg', 'censura', 'toque_queda'] },
};
export const FOES: Record<Foe, string> = { corona: 'quien gobierna el reino', alcaldia: 'la alcaldía', tesoreria: 'quien lleva las arcas', patrones: 'los más ricos de los talleres y el comercio', nobleza: 'la nobleza', clero: 'el clero' };
export const phase = (r: Riot): string => (r.heat < 35 ? 'Protesta' : r.heat < 70 ? 'Motín' : 'Insurrección');
export const BREAK = 44;
/** Desde qué malestar puede estallar hoy: sube mientras dure el recuerdo de lo que costaron las anteriores. */
export const limit = (sim: Sim, s: Settlement): number => Math.round(BREAK + weary(sim, s) + (s.quit?.how === 'represion' && s.quit.foe === s.kingdom && sim.tick < s.quit.calm ? 15 : 0));

/** De dónde sale el malestar de una ciudad: cada motivo con su peso, de mayor a menor. */
export function unrestParts(sim: Sim, s: Settlement, k: Kingdom): [Cause, number][] {
  const v = under(sim, s), lg = k.legal, on = (id: string) => (has(v, id) ? 1 : 0), fee = s.city.ord.find((o) => o.id === 'tasa_vecinal')?.p ?? 0, m = sim.person(s.mayor), other = s.culture !== k.culture, l: [Cause, number][] = [
    ['hambre', s.hungry * 1.2 + (s.stock[R.FOOD] < s.pop * 0.15 ? 12 : 0)], ['impuestos', Math.max(0, lg.burden - 0.08) * 110 + fee * 10 + on('leva_extra') * 9 + on('contrib_guerra') * 7],
    ['jornales', Math.max(0, s.work.anger - 45) * 0.95 + (s.work.owe > 0.35 ? 6 : 0)], ['abusos', lg.corr * 0.5 + Math.max(0, lg.impunity - 0.25) * 30 + Math.min(16, m?.loot ?? 0)], ['guerra', k.exhaustion * 0.42 + on('serv_militar') * (k.exhaustion > 20 ? 6 : 0)],
    ['desigualdad', Math.max(0, lg.gini - 0.42) * 80 + on('privilegios') * 6 + on('estamental') * 5 + on('ciud_restr') * 5 + k.soc.heat * 0.35], ['dominio', (other ? 9 : 0) * (on('ley_pueblos') || ownRule(s, k) ? 0.3 : 1) + (s.conquered && sim.tick - s.conquered < TPY * 25 ? 20 * (1 - (sim.tick - s.conquered) / (TPY * 25)) : 0) + (s.id !== k.capital ? Math.max(0, 35 - s.loyalty) * 0.4 : 0)],
    ['credo', s.religion && s.religion !== k.religion ? 5 + on('cultos_prohib') * 20 + on('deberes_rel') * 8 + on('del_sacros') * 6 - on('tolerancia') * 5 : 0], ['mando', Math.max(0, 42 - k.legit) * 0.7], ['desamparo', (s.def.st === 'abandonada' || s.breached ? Math.max(0, s.def.fear - 40) * 0.65 : 0) + (s.def.tax > sim.tick ? 3 : 0)]];
  return l.filter((q) => q[1] > 0.5).sort((a, b) => b[1] - a[1]);
}
/** Lo que contiene a la gente: lealtad, un concejo querido y guardias a la vista. */
export const restraint = (s: Settlement): number => (s.loyalty - 40) * 0.25 + (s.city.support - 50) * 0.12;
export const unrestGoal = (sim: Sim, s: Settlement, k: Kingdom): number => { const l = unrestParts(sim, s, k); return clamp((l[0]?.[1] ?? 0) + (l[1]?.[1] ?? 0) * 0.6 + l.slice(2).reduce((a, q) => a + q[1], 0) * 0.3 - restraint(s)); };

/** A quién culpa la gente. El motivo pesa, pero también quién decide de verdad en esa ciudad. */
export function blame(sim: Sim, s: Settlement, k: Kingdom, c: Cause): { foe: Foe; who: number } {
  const own = s.city.auto >= SELF_LAW && !!s.mayor && s.mayor !== k.ruler, l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.master && !p.army && p.id !== k.ruler), top = (f: (p: Person) => number, min = 0) => { let b: Person | undefined, bs = min; for (const p of l) { const v = f(p); if (v > bs) { bs = v; b = p; } } return b?.id ?? 0; };
  const crown = { foe: 'corona' as Foe, who: k.ruler }, town = own ? { foe: 'alcaldia' as Foe, who: s.mayor } : crown;
  if (c === 'impuestos') { const w = s.city.clerk || top((p) => (p.job === 'funcionario' ? 1 + p.loot + p.fame * 0.1 : 0)); return w && w !== k.ruler ? { foe: 'tesoreria', who: w } : crown; }
  if (c === 'jornales') { const w = top((p) => (p.job === 'comerciante' || p.job === 'artesano' || p.job === 'herrero' || p.civ === 2 ? cash(p) + landOf(sim, p) * 4 : 0), 8); return w ? { foe: 'patrones', who: w } : town; }
  if (c === 'desigualdad') { const w = top((p) => (p.civ === 2 ? 5 + cash(p) + landOf(sim, p) * 12 : 0)); return w ? { foe: 'nobleza', who: w } : town; }
  if (c === 'credo') { const w = top((p) => (p.job === 'sacerdote' && p.religion === k.religion ? 1 + p.fame + p.skills[S.LEAD] : 0)); return w ? { foe: 'clero', who: w } : crown; }
  if (c === 'hambre' || c === 'abusos') return town; return crown;
}
/** Quién responde por el orden: la ciudad si se gobierna sola, o la corona. */
export function keeper(sim: Sim, s: Settlement, k: Kingdom, r: Riot): Person | undefined { const m = sim.person(s.mayor), c = sim.person(k.ruler); return (r.foe === 'corona' || s.city.auto < SELF_LAW || !m ? c ?? m : m); }

const able = (sim: Sim, p: Person, k: Kingdom): boolean => !p.dead && sim.adult(p) && !p.army && !p.exp && !p.party && p.jail <= sim.tick && p.held <= sim.tick && p.hp > 30 && p.id !== k.ruler;
/** Quiénes salen a la calle: los que no creen en el gobierno, los que sufren el motivo y los que se animan. */
function crowd(sim: Sim, s: Settlement, k: Kingdom, c: string, foe: { foe: string; who: number }, heat: number): Person[] {
  const poor = (p: Person) => (c === 'hambre' ? (p.hunger > 60 ? 18 : 0) + (cash(p) < 1 ? 8 : 0) : c === 'jornales' ? (p.tab > 1 ? 14 : 0) + (p.tire > 45 ? 8 : 0) : c === 'desigualdad' ? (p.civ === 2 ? -80 : cash(p) < 2 ? 14 : 0) : c === 'dominio' ? (p.culture !== k.culture ? 16 : -20) : c === 'credo' ? (p.religion && p.religion !== k.religion ? 24 : -60) : c === 'impuestos' ? (p.due > 0.5 ? 18 : 4) : c === 'guerra' ? (p.sex && p.job !== 'soldado' ? 8 : 0) : 4);
  return sim.mem(s.id).filter((p) => able(sim, p, k) && !(p.job === 'guardia' || p.job === 'soldado') && p.id !== s.mayor && p.id !== foe.who && !manual(sim, p.id) && 46 - p.loyal + poor(p) + (50 - p.happy) * 0.3 + (p.pers[P.COU] - 50) * 0.35 + (p.pers[P.AGR] - 50) * 0.2 + heat * 0.22 + ((p.id * 37) % 21) - 10 > 12).slice(0, 500);
}
const inside = new WeakMap<number[], Set<number>>();
export const rioting = (s: Settlement | undefined, p: Person): boolean => { const r = s?.riot; if (!r) return false; let q = inside.get(r.in); if (!q) inside.set(r.in, (q = new Set(r.in))); return q.has(p.id); };
/** Bajo toque de queda, o en la revuelta, no se trabaja. */
export const idle = (sim: Sim, s: Settlement, p: Person): boolean => !!s.riot && (s.riot.curfew > sim.tick || rioting(s, p));
/** Quien participa va a gritar frente a la casa de quien culpa. */
export function marchTo(sim: Sim, p: Person, s: Settlement): void {
  const r = s.riot!; if (r.curfew > sim.tick || !rioting(s, p)) return; const b = target(sim, s, r), x = clamp((b?.x ?? s.x) + (p.id % 7) - 3, 0, sim.w.w - 1), y = clamp((b?.y ?? s.y) + ((p.id >> 3) % 5) - 1, 0, sim.w.h - 1);
  if (at(sim, p, sim.idx(x, y), W.SHOUT, 6) && r.heat > 35 && sim.rng.chance(0.03)) sim.fx.push({ k: 'humo', x, y });
}

/** Empieza una revuelta. Devuelve '' o por qué no se pudo. */
export function ignite(sim: Sim, s: Settlement, k: Kingdom, cause: Cause, by?: Person): string {
  if (s.riot) return 'Ya hay una revuelta en marcha.'; const f = blame(sim, s, k, cause), l = crowd(sim, s, k, cause, f, by ? 40 : 14); if (by && !l.includes(by)) l.push(by); if (l.length < 4) return 'Casi nadie sale a la calle.';
  const lead = by ?? l.reduce((a, b) => (spark(b) > spark(a) ? b : a)); s.riot = { t: sim.tick, cause, foe: f.foe, who: f.who, lead: lead.id, heat: 18 + Math.min(24, (l.length / Math.max(12, s.adults)) * 60), in: l.map((p) => p.id), curfew: 0, dead: 0, tried: [] };
  const w = sim.person(f.who), e = sim.log('rebelion', `Estalla una revuelta en ${s.name}: ${CAUSES[cause].why}. ${l.length === 1 ? 'una persona sigue' : `${l.length} personas siguen`} a ${fullName(lead)} contra ${FOES[f.foe]}${w ? `, ${fullName(w)}` : ''}.`, s.pop > 80 ? 4 : 3, { set: s.id, k: [k.id], who: [lead.id, f.who].filter(Boolean), th: `r${s.id}-${sim.tick}` }); fact(sim, k, 'revuelta', e.s); note(sim, s, e.s); lead.fame += 4; sim.bio(lead, `Encabezó una revuelta en ${s.name}.`); for (const p of l) { p.task = null; p.path = null; } return '';
}
/** El proceso de esta revuelta y el estallido que lo abrió. */
const riotOf = (sim: Sim, s: Settlement): { th?: string; why?: number[] } => { const r = s.riot; if (!r) return {}; const th = `r${s.id}-${r.t}`; return { th, why: [lastOf(sim, sim.tick - r.t + 1, (e) => e.th === th && e.t === r.t)] }; };
const spark = (p: Person): number => p.skills[S.LEAD] + p.pers[P.COU] * 0.7 + p.pers[P.AMB] * 0.4 - p.loyal * 0.4 + p.fame * 0.3;

// ------------------------------------------------------------------ aplacar
export interface Calm { id: string; name: string; icon: string; desc: string; /** Cuánto sirve para cada motivo. */ fit: Partial<Record<Cause, number>>; /** Mano dura, 0-1: qué temperamento la prefiere. */ hard: number; lock(sim: Sim, s: Settlement, k: Kingdom, r: Riot): string; /** Cambio del ardor de la revuelta y qué pasó. */ run(sim: Sim, s: Settlement, k: Kingdom, r: Riot, by: Person | undefined): [number, string] }
/** Quién defiende hoy: tiene que estar en la ciudad y creer todavía en quien manda. */
export const guards = (sim: Sim, s: Settlement, k: Kingdom): Person[] => sim.mem(s.id).filter((p) => able(sim, p, k) && inTown(s, p) && (p.job === 'guardia' || p.job === 'soldado') && p.loyal > 22);
const mob = (sim: Sim, r: Riot): Person[] => r.in.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead);
const granted = (sim: Sim, k: Kingdom, c: Cause): string => { const d = CAUSES[c]; return d.off.find((id) => has(k, id) && !k.legal.consti.includes(id) && LAW[id].branch !== 'tributaria') ?? d.ask.find((id) => !has(k, id) && LAW[id] && allowed(sim, k, LAW[id])) ?? ''; };
const heavy = (sim: Sim, s: Settlement, k: Kingdom): string => { const ids = ['leva_extra', 'contrib_guerra', 't_capita', 't_hogar', 't_transac', 't_cosechas', 't_produccion', 't_mercado', 't_tierras', 't_diezmo'].filter((id) => hasIn(sim, s, id) && has(k, id)); return ids.sort((a, b) => (k.legal.fy.paid[b] ?? 0) + (k.legal.last.paid[b] ?? 0) - (k.legal.fy.paid[a] ?? 0) - (k.legal.last.paid[a] ?? 0))[0] ?? ''; };
const barns = (s: Settlement): number => s.fisc[R.FOOD] + s.city.chest + s.tithe * 0.5;
/** Pelea de verdad entre los dos bandos. Devuelve los muertos. */
function clashOf(sim: Sim, a: Person[], b: Person[], hard: number, what: string): number { let n = 0; for (let i = 0; i < Math.min(a.length, 160); i++) { const p = a[i], q = b.length ? b[i % b.length] : undefined; if (p.dead || !q || q.dead || !sim.rng.chance(hard)) continue; const [w, l] = sim.rng.chance(force(p) / (force(p) + force(q))) ? [p, q] : [q, p]; hurt(sim, l, 22 + sim.rng.int(34), what, w.id); sim.fx.push({ k: 'golpe', x: l.x, y: l.y }); if (l.dead) n++; } return n; }
const power = (l: Person[]): number => l.reduce((a, p) => a + (p.dead ? 0 : force(p)), 0);

export const CALMS: Calm[] = [
  { id: 'repartir', name: 'Repartir grano', icon: 'pan', desc: 'Se abren los graneros públicos a la gente que está en la calle.', fit: { hambre: 46, jornales: 22, impuestos: 14 }, hard: 0.1, lock: (_m, s) => (barns(s) < s.pop * 0.08 ? 'Los graneros públicos están casi vacíos.' : ''),
    run: (sim, s, k, r) => { let n = Math.min(barns(s), s.pop * 0.35); const all = n, a = Math.min(n, s.fisc[R.FOOD]); s.fisc[R.FOOD] -= a; n -= a; const b = Math.min(n, s.city.chest); s.city.chest -= b; n -= b; s.tithe = Math.max(0, s.tithe - n); const l = mob(sim, r); for (const p of l) { p.grain += (all * 0.7) / Math.max(1, l.length); p.hunger = Math.max(0, p.hunger - 40); p.loyal = clamp(p.loyal + 4); } s.stock[R.FOOD] += all * 0.3; k.legal.fy.spent.auxilio = (k.legal.fy.spent.auxilio ?? 0) + all; return [-(CALMS[0].fit[r.cause as Cause] ?? 9) * Math.min(1, all / (s.pop * 0.2)), `Se reparten ${Math.round(all)} medidas de grano`]; } },
  { id: 'rebajar', name: 'Bajar un impuesto', icon: 'balanza', desc: 'El impuesto que más pesa baja a la mitad, o desaparece si ya era mínimo.', fit: { impuestos: 50, guerra: 14, hambre: 14, jornales: 10 }, hard: 0.15, lock: (sim, s, k) => (heavy(sim, s, k) || s.city.ord.some((o) => o.id === 'tasa_vecinal') ? '' : 'No rige ningún impuesto que se pueda bajar.'),
    run: (sim, s, k, r, by) => { const id = heavy(sim, s, k), v = CALMS[1].fit[r.cause as Cause] ?? 7; if (!id) { s.city.ord = s.city.ord.filter((o) => o.id !== 'tasa_vecinal'); return [-v, 'Cae la tasa vecinal']; } const d = LAW[id], l = k.legal.laws.find((q) => q.id === id)!; if (d.p && l.p / 2 >= d.p[2]) { amend(sim, k, id, { p: l.p / 2, by: by?.id }); return [-v, `«${d.name}» baja a ${shown(d, l.p / 2)}`]; } repeal(sim, k, id, 'para calmar una revuelta'); return [-v, `Se deroga «${d.name}»`]; } },
  { id: 'pactar', name: 'Conceder lo que piden', icon: 'carta', desc: 'Se negocia con quien encabeza la revuelta y se cambia una ley a favor de la gente.', fit: { desigualdad: 46, jornales: 44, abusos: 36, dominio: 40, credo: 48, mando: 40, guerra: 34 }, hard: 0.2, lock: (sim, _s, k, r) => (granted(sim, k, r.cause as Cause) ? '' : 'No hay ninguna ley que se pueda conceder.'),
    run: (sim, s, k, r, by) => { const c = r.cause as Cause, id = granted(sim, k, c), v = CALMS[2].fit[c] ?? 12, L = sim.person(r.lead); if (L) L.fame += 6; if (has(k, id)) { repeal(sim, k, id, `por el acuerdo con la gente de ${s.name}`); return [-v, `Se deroga «${LAW[id].name}»`]; } enact(sim, k, id, { by: by?.id, auth: 'concesión', why: `calmar la revuelta de ${s.name}` }); return [-v, `Se concede «${LAW[id].name}»`]; } },
  { id: 'destituir', name: 'Entregar a quien culpan', icon: 'borrar', desc: 'Pierde su cargo o su rango la persona señalada por la gente.', fit: { abusos: 48, hambre: 22, impuestos: 30, credo: 24, desigualdad: 20 }, hard: 0.35, lock: (sim, _s, k, r) => (r.foe === 'corona' || r.who === k.ruler ? 'La gente culpa a quien gobierna: nadie más puede pagar por eso.' : r.foe === 'patrones' ? 'No ocupa ningún cargo.' : sim.person(r.who) ? '' : 'Ya no está.'),
    run: (sim, s, _k, r) => { const p = sim.person(r.who)!; strip(sim, s, p); r.who = 0; p.loyal = clamp(p.loyal - 25); sim.bio(p, `Perdió su lugar para calmar una revuelta en ${s.name}.`); return [-(CALMS[3].fit[r.cause as Cause] ?? 14), `${fullName(p)} pierde su lugar`]; } },
  { id: 'hablar', name: 'Hablarle a la gente', icon: 'predicar', desc: 'Quien manda sale a dar la cara. Depende de su palabra y de cuánto respeto le queda; puede salir mal.', fit: { mando: 14, dominio: 6 }, hard: 0.3, lock: () => '',
    run: (sim, _s, k, r, by) => { if (!by) return [4, 'Nadie sale a dar la cara']; const v = by.skills[S.LEAD] * 0.32 + k.legit * 0.14 + (CALMS[4].fit[r.cause as Cause] ?? 0) + sim.rng.bell() * 14 - r.heat * 0.2; by.skills[S.LEAD] = Math.min(100, by.skills[S.LEAD] + 0.5); return v > 6 ? [-Math.min(28, v), `${fullName(by)} habla en la plaza y lo escuchan`] : [8, `${fullName(by)} habla en la plaza y lo abuchean`]; } },
  { id: 'mediar', name: 'Que medie el clero', icon: 'bendecir', desc: 'Una persona del templo se pone entre los dos bandos. Sirve si la respetan y si la culpa no es de su propia casa.', fit: { hambre: 6, guerra: 8 }, hard: 0.2, lock: (sim, s, _k, r) => (r.foe === 'clero' ? 'La gente culpa al clero.' : cleric(sim, s) ? '' : 'No hay sacerdotes en la ciudad.'),
    run: (sim, s, _k, r) => { const p = cleric(sim, s)!, n = 9 + p.skills[S.LEAD] * 0.18 + p.skills[S.LORE] * 0.1 + (CALMS[5].fit[r.cause as Cause] ?? 0); p.fame += 3; return [-n, `${fullName(p)} media entre los dos bandos`]; } },
  { id: 'queda', name: 'Toque de queda', icon: 'candado', desc: 'Un mes sin salir: la calle se vacía, pero tampoco trabaja nadie.', fit: { mando: 4 }, hard: 0.65, lock: (sim, s, k, r) => (r.curfew > sim.tick ? 'Ya rige.' : guards(sim, s, k).length < 2 ? 'No hay guardias para hacerlo cumplir.' : ''),
    run: (sim, s, _k, r) => { r.curfew = sim.tick + 30; s.loyalty = clamp(s.loyalty - 3); s.unrest = clamp(s.unrest + 3); return [-16, 'Nadie puede salir de su casa por un mes']; } },
  { id: 'detener', name: 'Detener a quien la encabeza', icon: 'prision', desc: 'Si la guardia puede con la gente, la revuelta queda sin cabeza. Si no, se enciende más.', fit: {}, hard: 0.8, lock: (sim, s, k, r) => (guards(sim, s, k).length < 2 ? 'No hay guardias que obedezcan.' : sim.person(r.lead) ? '' : 'Nadie la encabeza.'),
    run: (sim, s, k, r) => { const L = sim.person(r.lead)!, g = guards(sim, s, k), l = mob(sim, r); if (!sim.rng.chance(clamp((power(g) * 2.2) / (power(g) * 2.2 + power(l) * (r.heat / 60)), 0.1, 0.92))) { r.dead += clashOf(sim, g, l, 0.3, 'una revuelta'); return [14, `La guardia no logra llevarse a ${fullName(L)}`]; } L.jail = sim.tick + TPY; L.task = null; L.path = null; openCase(sim, s, k, { crime: 'rebelion', author: L.id, suspect: L.id, ev: 70, x: L.x, y: L.y, note: 'encabezó una revuelta' }); r.in = r.in.filter((id) => id !== L.id); const n = mob(sim, r); r.lead = n.length ? n.reduce((a, b) => (spark(b) > spark(a) ? b : a)).id : 0; const calm = k.legit > 45 || L.fame < 15; return [calm ? -26 : 10, `La guardia encierra a ${fullName(L)}${calm ? '' : ', y la gente lo toma como una afrenta'}`]; } },
  { id: 'reprimir', name: 'Reprimir', icon: 'guerra', desc: 'La guardia y los soldados cargan contra la gente. Si ganan, se dispersa; si pierden, toman el poder. Nadie lo olvida.', fit: {}, hard: 1, lock: (sim, s, k) => (guards(sim, s, k).length < 2 ? 'No hay fuerza que obedezca.' : ''),
    run: (sim, s, k, r, by) => { const g = guards(sim, s, k), l = mob(sim, r), A = power(l), n = clashOf(sim, l, g, 0.45, 'la represión'); r.dead += n; s.loyalty = clamp(s.loyalty - 9); k.legit = clamp(k.legit - 4 - n * 0.4); for (const p of l) { p.loyal = clamp(p.loyal - 6); if (by) relate(p, by.id, -18); } return power(g) * 1.5 + k.legit * 0.3 > A * sim.rng.float(0.6, 1.3) ? [-52, `La tropa carga contra la gente: ${n} ${n === 1 ? 'muerte' : 'muertes'}`] : [30, `La gente resiste la carga y la tropa retrocede: ${n} ${n === 1 ? 'muerte' : 'muertes'}`]; } },
];
CALMS.push({ id: 'amurallar', name: 'Prometer las murallas', icon: 'ladrillos', desc: 'Se ordena levantar o reconstruir las defensas. La obra la pagan los depósitos y los brazos de la ciudad.', fit: { desamparo: 56, guerra: 8 }, hard: 0.25, lock: (sim, s) => (s.def.order || s.def.st === 'obra' ? 'La obra ya está ordenada.' : fortLock(sim, s, s.def.st === 'abandonada' || s.def.st === 'sostenida' ? 'reconstruir' : 'levantar')),
  run: (sim, s, _k, r) => { fortCommand(sim, { k: 'muro', s: s.id, op: s.def.st === 'abandonada' || s.def.st === 'sostenida' ? 'reconstruir' : 'levantar' }); return [-({ desamparo: 56, guerra: 8 }[r.cause] ?? 4), 'Se ordena rehacer las murallas']; } });
export const CALM: Record<string, Calm> = Object.fromEntries(CALMS.map((c) => [c.id, c]));
const cleric = (sim: Sim, s: Settlement): Person | undefined => sim.mem(s.id).filter((p) => !p.dead && p.job === 'sacerdote').sort((a, b) => b.skills[S.LEAD] + b.fame - a.skills[S.LEAD] - a.fame || a.id - b.id)[0];
/** Le quita a alguien el cargo por el que lo señalan. */
function strip(sim: Sim, s: Settlement, p: Person): void {
  const c = s.city; if (s.mayor === p.id) s.mayor = 0; if (c.clerk === p.id) c.clerk = 0; if (c.chief === p.id) c.chief = 0; c.council = c.council.filter((id) => id !== p.id); s.judges = s.judges.filter((id) => id !== p.id); p.office = ''; if (p.civ === 2) p.civ = 1; if (p.job === 'funcionario' || p.job === 'gobernante' || p.job === 'juez' || p.job === 'sacerdote') p.job = 'ninguno'; p.task = null; note(sim, s, `${fullName(p)} deja su lugar por la revuelta.`);
}
/** Una autoridad, o quien juega, prueba una forma de aplacar la revuelta. */
export function calm(sim: Sim, s: Settlement, id: string, by?: Person): string {
  const k = sim.king(s.kingdom), r = s.riot, c = CALM[id]; if (!k || !r || !c) return 'No hay ninguna revuelta.'; const no = c.lock(sim, s, k, r); if (no) return no; const [d, text] = c.run(sim, s, k, r, by ?? keeper(sim, s, k, r)), again = r.tried.filter((q) => q.id === id).length, v = d < 0 ? d / (1 + again * 0.6) : d;
  r.heat = clamp(r.heat + v); s.unrest = clamp(s.unrest + v * 0.45); r.tried.push({ t: sim.tick, id, s: text, d: Math.round(v) }); note(sim, s, `${text}.`); sim.log('rebelion', `${s.name}: ${text[0].toLowerCase()}${text.slice(1)}.`.replace(/: (\S)/, (_m, a: string) => `: ${a}`), 2, { set: s.id, k: [k.id], ...riotOf(sim, s) }); if (r.heat <= 8) settle(sim, s, k, c.hard > 0.6 ? 'La fuerza la dispersó' : 'Se llegó a un acuerdo'); else if (r.heat >= 100) storm(sim, s, k); return '';
}
/** Qué elige quien manda: pesa si sirve, su temperamento y lo que ya probó. */
export function choose(sim: Sim, s: Settlement, k: Kingdom, r: Riot, by: Person | undefined): string {
  let b = '', bs = 0; const kind = by ? (by.pers[P.AGR] * 0.6 + by.pers[P.AMB] * 0.2 + (100 - by.pers[P.LOY]) * 0.2) / 100 : 0.5;
  for (const c of CALMS) { if (c.lock(sim, s, k, r)) continue; const v = ((c.fit[r.cause as Cause] ?? 0) * 0.8 + 16 + (c.hard > 0.6 ? r.heat * 0.25 : 0)) * (1.25 - Math.abs(c.hard - kind) * 1.3) * Math.pow(0.55, r.tried.filter((q) => q.id === c.id).length) + sim.rng.next() * 9; if (v > bs) { bs = v; b = c.id; } } return b;
}

// ------------------------------------------------------------------ mes a mes y desenlace
export function revoltMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const { rng } = sim, off = sim.st.off.includes('rebeliones'); burden(sim, s, k); s.unrest = clamp(s.unrest + (unrestGoal(sim, s, k) - s.unrest) * 0.14); const r = s.riot;
  if (!r) { const last = s.riots.at(-1); if (off || s.unrest < (s.riots.length || s.quit ? limit(sim, s) : BREAK) || s.pop < (s.riots.length ? 24 : 16) || (s.conquered && sim.tick - s.conquered < TPY) || (last && sim.tick - last.end < TPY * 3) || !rng.chance((s.unrest - limit(sim, s) + 4) * 0.006)) return; ignite(sim, s, k, unrestParts(sim, s, k)[0]?.[0] ?? 'mando'); return; }
  if (off) { settle(sim, s, k, 'Se disolvió'); return; }
  const l = crowd(sim, s, k, r.cause, { foe: r.foe, who: r.who }, r.heat), L = sim.person(r.lead); if (L && !L.dead && able(sim, L, k) && L.set === s.id) { if (!l.includes(L)) l.push(L); } else r.lead = l.length ? l.reduce((a, b) => (spark(b) > spark(a) ? b : a)).id : 0; r.in = l.map((p) => p.id);
  if (l.length < 3) { settle(sim, s, k, 'La gente volvió a su casa'); return; } const head = sim.person(r.lead);
  r.heat = clamp(r.heat + (s.unrest - 46) * 0.16 + 4 + (head ? head.skills[S.LEAD] * 0.05 : 0) + (l.length / Math.max(12, s.adults)) * 12 - (r.curfew > sim.tick ? 9 : 0) - (sim.tick - r.t) / 40); s.loyalty = clamp(s.loyalty - 0.5);
  if (r.heat >= 100) { storm(sim, s, k); return; } if (r.heat <= 8) { settle(sim, s, k, 'Se fue apagando'); return; }
  const by = keeper(sim, s, k, r); if (sim.tick - (r.tried.at(-1)?.t ?? r.t) < 20 || (by && manual(sim, by.id))) return; const id = choose(sim, s, k, r, by); if (id) calm(sim, s, id, by);
}
const close = (sim: Sim, s: Settlement, res: string, f?: Fight, lead = 0): void => { const r = s.riot!; s.riots = [...s.riots, { t: r.t, end: sim.tick, cause: r.cause, foe: r.foe, n: r.in.length, dead: r.dead, res, ...(f ? { hurt: f.hurt, met: f.met, win: f.win, lead } : {}) }].slice(-20); s.riot = null; };
/** Quien ganó se queda con el problema: si la causa sigue ahí, la gente le retira el apoyo. */
function burden(sim: Sim, s: Settlement, k: Kingdom): void {
  const o = s.riots.at(-1), L = o?.win && o.lead ? sim.person(o.lead) : undefined, y = o ? sim.tick - o.end : 0; if (!o || !L || y < TPY / 2 || y > TPY * 8 || (L.id !== s.mayor && L.id !== k.ruler)) return; const v = unrestParts(sim, s, k).find((q) => q[0] === o.cause)?.[1] ?? 0; if (v < 10) return;
  if (L.id === s.mayor) s.city.support = clamp(s.city.support - 1.2); else k.legit = clamp(k.legit - 0.5); if (o.owed) return; o.owed = true; const e = sim.log('rebelion', `En ${s.name} ya le reclaman a ${fullName(L)}, que llegó al poder con una revuelta: ${CAUSES[o.cause as Cause]?.why ?? 'nada cambió'}, igual que antes.`, 2, { set: s.id, k: [k.id], who: [L.id] }); note(sim, s, e.s);
}
function settle(sim: Sim, s: Settlement, k: Kingdom, how: string): void { s.unrest = Math.min(s.unrest, 34); const e = sim.log('rebelion', `Termina la revuelta de ${s.name}. ${how}.`, 2, { set: s.id, k: [k.id], ...riotOf(sim, s) }); note(sim, s, e.s); fact(sim, k, 'revuelta', e.s); close(sim, s, how); }

/** El asalto: gente contra tropa, y después se ve quién manda. */
export function storm(sim: Sim, s: Settlement, k: Kingdom): void {
  const r = s.riot!, l = mob(sim, r), g = guards(sim, s, k), L = sim.person(r.lead), boss = keeper(sim, s, k, r), f = fight(sim, k, l, g, L, 'una revuelta'); r.dead += f.dead;
  sim.watch?.({ city: s.name, rebels: l.length, guards: g.length, dead: f.dead, hurt: f.hurt, win: f.win });
  if (f.win && L) { const left = scars(sim, s, k, r, l, g, f, L, boss); triumph(sim, s, k, L, l.filter((p) => !p.dead), f); mark(sim, s, left); return; }
  const e = sim.log('rebelion', f.met ? `La gente de ${s.name} asalta el poder y ${f.met === 1 ? 'un defensor la rechaza' : `${f.met} defensores la rechazan`}: ${toll(r.dead, f.hurt)}.` : `La gente de ${s.name} llega hasta las puertas del poder, pero nadie la encabeza y se vuelve a su casa.`, f.met ? 4 : 3, { set: s.id, k: [k.id], who: L ? [L.id] : [], ...riotOf(sim, s) }); fact(sim, k, 'revuelta', e.s); note(sim, s, e.s); let m = 0; for (const p of [L, ...l]) if (p && !p.dead && m < 4 && (p === L || sim.rng.chance(0.12))) { openCase(sim, s, k, { crime: 'rebelion', author: p.id, suspect: p.id, ev: p === L ? 85 : 60, x: p.x, y: p.y, note: 'participó en una revuelta' }); m++; }
  const left = scars(sim, s, k, r, l, g, f, L, boss); for (const p of l) if (!p.dead) p.happy = clamp(p.happy - 8); s.loyalty = clamp(s.loyalty - 6); k.legit = clamp(k.legit - 3); s.unrest = 32; close(sim, s, f.met ? 'La tropa la aplastó' : 'Se quedó sin nadie al frente', f); mark(sim, s, left); if (r.cause === 'dominio' && s.id !== k.capital && f.met) repress(sim, s, k);
}
/** Deja escrito en la ciudad, y en su lista de revueltas, lo que costó. */
function mark(sim: Sim, s: Settlement, left: string): void { const o = s.riots.at(-1); if (o) o.left = left; note(sim, s, left); }
/** Ganó el pueblo. Lo que cambia depende de contra quién se alzó y por qué. */
export function triumph(sim: Sim, s: Settlement, k: Kingdom, L: Person, l: Person[], fg: Fight = { met: 0, hurt: 0, dead: 0, win: true }): void {
  const r = s.riot!, c = r.cause as Cause, w = sim.person(r.who), { rng } = sim, seat = s.id === k.capital, done: string[] = [], share = (n: number) => { for (const p of l) p.grain += n / Math.max(1, l.length); }, blood = clamp(0.15 + (L.pers[P.AGR] - 40) / 130 + r.dead * 0.02, 0.05, 0.8);
  const punish = (p: Person | undefined) => { if (!p || p.dead || p.id === k.ruler) return; const name = fullName(p); strip(sim, s, p); if (rng.chance(blood)) { for (const q of sim.mem(s.id)) if (q !== p && !q.dead && q.fam === p.fam) relate(q, L.id, -60); r.dead++; kill(sim, p, 'una turba', L.id); done.push(`matan a ${name}`); } else { banish(sim, p, k, `Una revuelta ${p.sex ? 'lo' : 'la'} echó de ${s.name}.`); done.push(`echan a ${name}`); } };
  const alone = `Nadie defendió a ${w ? fullName(w) : FOES[r.foe as Foe]}: el poder cayó sin pelea`.replace(/ a el /, ' al '), cost = () => (fg.met ? ` En el asalto hubo ${toll(r.dead, fg.hurt)}.` : ` ${alone}${r.dead ? `, pero la revuelta costó ${toll(r.dead, 0)}` : ''}.`);
  const tell = (what: string) => { const e = sim.log('rebelion', `Triunfa la revuelta de ${s.name}, con ${fullName(L)} al frente: ${what}.${cost()}`, 5, { set: s.id, k: [k.id], who: [L.id, r.who].filter(Boolean), ...riotOf(sim, s) }); fact(sim, k, 'revuelta', e.s); note(sim, s, e.s); };
  L.fame += 20; sim.bio(L, `Llevó a la victoria una revuelta en ${s.name}.`); s.unrest = clamp(12 + (unrestParts(sim, s, k).find((q) => q[0] === c)?.[1] ?? 0) * 0.4, 12, 36); s.loyalty = 58; for (const p of l) { p.loyal = clamp(p.loyal + 18); p.happy = clamp(p.happy + 10); }
  if (r.foe === 'corona') {
    if (seat) { const ruler = sim.person(k.ruler), f = k.legal.fac.find((q) => q.k === factionOf(sim, k, L)) ?? k.legal.fac.find((q) => q.k === 'comunes')!, was = k.gov, old = ruler ? fullName(ruler) : 'el gobierno'; laws(sim, k, c, done); const fate = f ? topple(sim, k, ruler, L, f, blood) : ''; if (ruler) done.unshift(`${old} pierde el gobierno y ${fate}`); if (k.gov !== was) done.push('cambia el régimen'); tell(done.join('; ')); close(sim, s, `Ganó el pueblo: ${done.join('; ')}`, fg, L.id); return; }
    if ((c === 'dominio' || k.legit < 30) && !tired(sim, s, k)) { tell(`${s.name} queda en manos de su gente y ya no obedece a ${k.name}`); close(sim, s, 'Ganó el pueblo: la ciudad dejó de obedecer al reino', fg, L.id); s.loyalty = 10; rebel(sim, s, k); return; }
    // No está para fundar un reino: lo que gana es gobernarse, y con eso se cierra el reclamo.
    if (c === 'dominio' && s.quit?.how !== 'autonomia') { done.push('la ciudad se queda en el reino con fuero propio'); laws(sim, k, c, done); tell(done.join('; ')); close(sim, s, `Ganó el pueblo: ${done.join('; ')}`, fg, L.id); pact(sim, s, k, L); return; }
    const m = sim.person(s.mayor); if (m && m !== L) punish(m); setOrdinance(sim, s, 'carta', { by: L.id, how: 'concejo' }); done.push('la ciudad impone una carta de derechos'); laws(sim, k, c, done);
  } else if (r.foe === 'nobleza') {
    const nobles = sim.mem(s.id).filter((p) => !p.dead && p.civ === 2 && p.id !== k.ruler).sort((a, b) => cash(b) + landOf(sim, b) * 12 - cash(a) - landOf(sim, a) * 12 || a.id - b.id).slice(0, 6), ids = new Set(nobles.map((p) => p.id)), land = s.parcels.filter((q) => ids.has(q.o)), to = l.filter((p) => !landOf(sim, p) && p.civ !== 2 && !p.master); let n = 0;
    for (const q of land) { const p = to[n % Math.max(1, to.length)]; if (!p) break; q.o = p.id; q.t = sim.tick; q.by = 'reparto tras una revuelta'; n++; } for (const p of nobles) { let left = cash(p) * 0.6; for (const q of l) if (left > 0.1) left -= transfer(p, q, Math.min(left, 3)); p.civ = 1; } punish(w); done.push(`${nobles.length} ${nobles.length === 1 ? 'noble pierde' : 'nobles pierden'} su rango`); if (n) done.push(`se reparten ${n} parcelas`); laws(sim, k, c, done);
  } else if (r.foe === 'patrones') {
    if (w) { let left = cash(w) * 0.5; const all = left; for (const q of l) if (left > 0.1) left -= transfer(w, q, Math.min(left, Math.max(0.2, all / l.length))); done.push(`saquean los bienes de ${fullName(w)}`); if (rng.chance(blood * 0.5)) punish(w); } s.work.raise = Math.min(1.7, s.work.raise + 0.25); s.work.anger = 8; for (const p of sim.mem(s.id)) p.tab = 0; done.push('suben los jornales y se borra lo fiado'); laws(sim, k, c, done);
  } else {
    punish(w); const n = r.foe === 'clero' ? s.tithe * 0.8 : s.city.chest * 0.7 + s.fisc[R.FOOD] * 0.3; if (r.foe === 'clero') s.tithe *= 0.2; else { s.city.chest *= 0.3; s.fisc[R.FOOD] *= 0.7; } share(n); if (n > 1) done.push(`se reparten ${Math.round(n)} medidas de grano`);
    if (r.foe === 'tesoreria') { const id = heavy(sim, s, k); if (id) { repeal(sim, k, id, `por la revuelta de ${s.name}`); done.push(`cae «${LAW[id].name}»`); } for (const p of sim.mem(s.id)) p.due = 0; } else laws(sim, k, c, done);
    if (r.foe === 'alcaldia') { s.city.council = []; s.city.term = 0; s.city.clerk = s.city.chief = 0; }
  }
  if (r.foe !== 'patrones' && r.foe !== 'clero' && s.id !== k.capital && !L.dead && L.set === s.id) { s.mayor = L.id; s.city.support = 72; done.push(`${fullName(L)} queda al frente de la ciudad`); }
  if (c === 'desamparo' && !fortLock(sim, s, s.def.st === 'abandonada' ? 'reconstruir' : 'levantar')) { s.def.order = true; done.push('la ciudad vuelve a levantar sus murallas'); }
  tell(done.join('; ') || 'la autoridad cede'); close(sim, s, `Ganó el pueblo: ${done.join('; ')}`, fg, L.id);
}
/** El pueblo impone lo que pedía: cae una ley que odiaba y entra otra que quería, si el reino la puede sostener. */
function laws(sim: Sim, k: Kingdom, c: Cause, done: string[]): void {
  const d = CAUSES[c], out = d.off.find((id) => has(k, id)), id = d.ask.find((q) => LAW[q] && !has(k, q) && allowed(sim, k, LAW[q])); if (out) { repeal(sim, k, out, 'por la fuerza de una revuelta'); done.push(`cae «${LAW[out].name}»`); } if (id) { enact(sim, k, id, { auth: 'rebelión', why: CAUSES[c].why }); done.push(`se impone «${LAW[id].name}»`); }
}
