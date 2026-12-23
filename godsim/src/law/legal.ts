import { knowsLaw } from '../culture/culture';
import { realmFits, tierOf } from './tiers';
import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import { prose } from '../history/prose';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Government, Kingdom, Person, Settlement } from '../sim/state';
import { FACTION_NAMES, LAW, type LawDef } from './catalog';
import { onEnact, onRepeal } from './change';
import { CODE_MIN, codeBranch, loosen } from './codes';
import { regimeSeats } from './seats';
import type { Branch, Code, FactionKind, LawRec, LegalFact } from './types';

/**
 * Orden jurídico de un reino: qué rige, desde cuándo y por qué. Los demás sistemas sólo preguntan
 * `has(k, id)` o `rate(k, id)`; ninguno guarda su propia copia de las leyes.
 */
const index = new WeakMap<LawRec[], Map<string, LawRec>>();
/** Todo lo que tiene leyes: un reino, o lo que rige en una ciudad según `under`. */
export interface Lawful { legal: { laws: LawRec[] } }
const inForce = (k: Lawful): Map<string, LawRec> => { let m = index.get(k.legal.laws); if (!m) { m = new Map(); for (const l of k.legal.laws) if (!l.off) m.set(l.id, l); index.set(k.legal.laws, m); } return m; };
export const has = (k: Lawful | undefined, id: string): boolean => !!k && inForce(k).has(id);
/** Valor de una ley con tasa o plazo; 0 si no rige. */
export const rate = (k: Lawful | undefined, id: string): number => (k ? inForce(k).get(id)?.p ?? 0 : 0);
export const exempt = (k: Lawful, id: string, f: FactionKind): boolean => !!inForce(k).get(id)?.ex.includes(f);
export const active = (k: Lawful): LawRec[] => k.legal.laws.filter((l) => !l.off);
/** Un código terminado y todavía coherente. */
export const codeOf = (k: Kingdom, b: Branch): Code | undefined => k.legal.codes.find((c) => c.b === b && c.done >= 1);
interface View { laws: LawRec[]; consti: string[]; fuero: object; statute: string[] | null; rooted: readonly string[]; codes: Code[]; prin: object; v: Lawful }
const views = new WeakMap<Settlement, View>();
/**
 * Derecho que rige de verdad en una ciudad. Manda primero la norma propia, después el estatuto de la
 * provincia y la ley del reino; la costumbre arraigada llena lo que nadie escribió. Sin nada local es el
 * reino mismo, y así la consulta no cuesta nada.
 */
export function under(sim: Sim, s: Settlement): Lawful | undefined {
  const k = sim.king(s.kingdom); if (!k) return undefined; const f = s.city.fuero, r = s.city.rooted; let own = r.length > 0 || !!s.statute; if (!own) for (const _ in f) { own = true; break; } if (!own) return k;
  const lg = k.legal, m = views.get(s); if (m && m.laws === lg.laws && m.consti === lg.consti && m.fuero === f && m.statute === s.statute && m.rooted === r && m.codes === lg.codes && m.prin === lg.prin) return m.v;
  const rec = (id: string, t: number, auth: string, p?: number): LawRec => ({ id, t, by: 0, auth, p: p ?? LAW[id].p?.[1] ?? 0, ex: [], amended: 0, off: 0 });
  const top = (id: string) => lg.consti.includes(id), barred = (id: string) => lg.consti.some((q) => q !== id && ((LAW[q].slot && LAW[q].slot === LAW[id].slot) || LAW[q].vs?.includes(id) || LAW[id].vs?.includes(q)) && lg.laws.some((l) => l.id === q && !l.off));
  // Lo blindado en la constitución rige aunque la ciudad haya dicho otra cosa.
  const laws = lg.laws.filter((l) => !l.off && (top(l.id) || (!f[l.id] && !(s.statute && LAW[l.id].branch === 'civil')))); if (s.statute) for (const id of s.statute) if (LAW[id] && !f[id] && !top(id) && !barred(id)) laws.push(rec(id, 0, 'estatuto'));
  for (const id in f) if (f[id].on && !top(id) && !barred(id)) laws.push(rec(id, f[id].t, 'fuero', f[id].p));
  // La costumbre calla donde hay ley sobre lo mismo, donde un código completo cerró la rama y en lo penal si nadie puede ser castigado sin ley.
  for (const id of r) { const d = LAW[id]; if (!d || f[id] || laws.some((l) => l.id === id || (d.slot && LAW[l.id].slot === d.slot) || d.vs?.includes(l.id) || LAW[l.id].vs?.includes(id)) || codeOf(k, d.branch) || (d.branch === 'penal' && lg.prin.some((q) => q.id === 'legalidad'))) continue; laws.push(rec(id, 0, 'costumbre')); }
  const v: Lawful = { legal: { laws } }; views.set(s, { laws: lg.laws, consti: lg.consti, fuero: f, statute: s.statute, rooted: r, codes: lg.codes, prin: lg.prin, v }); return v;
}
export const hasIn = (sim: Sim, s: Settlement, id: string): boolean => has(under(sim, s), id);
export const rateIn = (sim: Sim, s: Settlement, id: string): number => rate(under(sim, s), id);

export const fact = (sim: Sim, k: Kingdom, kind: LegalFact['k'], text: string): void => { k.legal.hist.push({ t: sim.tick, k: kind, s: prose(text) }); if (k.legal.hist.length > 400) k.legal.hist.splice(0, 60); };
/** Un reino sólo sanciona por su cuenta lo que sus escuelas de derecho le permiten sostener; cambiar una ley por otra de igual dificultad no suma. */
export const fits = (sim: Sim, k: Kingdom, d: LawDef): boolean => realmFits(sim, k, d.id) || (!!d.slot && k.legal.laws.some((l) => LAW[l.id].slot === d.slot && tierOf(l.id) >= tierOf(d.id)));
export const allowed = (sim: Sim, k: Kingdom, d: LawDef): boolean => possible(sim, k, d) && fits(sim, k, d);
export const possible = (sim: Sim, k: Kingdom, d: LawDef): boolean => (!d.tech || hasTech(k, d.tech)) && (!d.cult || knowsLaw(sim, k, d.id) !== '') && k.pop >= (d.pop ?? 0) && sim.livingSetts(k.id).length >= (d.towns ?? 1) && (d.with ?? []).every((w) => has(k, w)) && (!codeBranch(d.id) || k.legal.laws.filter((l) => LAW[l.id].branch === codeBranch(d.id)).length >= CODE_MIN);
export const shown = (d: LawDef, p: number): string => (!d.p ? '' : d.p[5] === '%' ? `${Math.round(p * 100)} %` : `${String(Math.round(p * 100) / 100).replace('.', ',')} ${d.p[5]}`);

export interface EnactOpt { p?: number; by?: number; auth?: string; ex?: FactionKind[]; quiet?: boolean; why?: string }
/** Sanciona una ley. Reemplaza a la que ocupaba su casillero y a las incompatibles. */
export function enact(sim: Sim, k: Kingdom, id: string, o: EnactOpt = {}): void {
  const d = LAW[id], lg = k.legal; if (!d) return; const old = lg.laws.find((l) => l.id === id);
  if (old) { if (old.off) { lg.laws = lg.laws.map((l) => (l === old ? { ...l, off: 0 } : l)); note(sim, k, `Vuelve a regir en ${k.name}: ${d.name}.`, o, 2); return; } amend(sim, k, id, o); return; }
  for (const l of [...lg.laws]) { const q = LAW[l.id]; if ((d.slot && q.slot === d.slot) || d.vs?.includes(l.id) || q.vs?.includes(id)) repeal(sim, k, l.id, `sustituida por «${d.name}»`, true); }
  const p = d.p ? Math.max(d.p[2], Math.min(d.p[3], o.p ?? d.p[1])) : 0;
  lg.laws = [...lg.laws, { id, t: sim.tick, by: o.by ?? k.ruler, auth: o.auth ?? 'decreto', p, ex: o.ex ?? [], amended: 0, off: 0 }];
  if (!o.quiet) note(sim, k, `${k.name} sanciona: ${d.name}${d.p ? ` (${shown(d, p)})` : ''}${o.why ? `. Motivo: ${o.why}` : ''}.`, o, ['prop', 'suc', 'igualdad', 'ciudadania'].includes(d.slot ?? '') || id.startsWith('esclav') ? 3 : 2);
  loosen(k, id, 7); onEnact(sim, k, id, !!o.quiet, !!o.quiet || o.auth === 'voluntad divina');
}
export function repeal(sim: Sim, k: Kingdom, id: string, how: string, quiet = false): void {
  const lg = k.legal, l = lg.laws.find((q) => q.id === id); if (!l) return; lg.laws = lg.laws.filter((q) => q !== l); if (lg.consti.includes(id)) lg.consti = lg.consti.filter((q) => q !== id); lg.past.push({ ...l, end: sim.tick, how }); if (lg.past.length > 200) lg.past.shift(); loosen(k, id, 5);
  if (!quiet) note(sim, k, `${k.name} deroga: ${LAW[id].name}, ${how}.`, {}, 2); onRepeal(sim, k, id);
  for (const q of [...lg.laws]) if (LAW[q.id].with?.includes(id)) repeal(sim, k, q.id, `sin efecto al caer «${LAW[id].name}»`, true);
}
export function amend(sim: Sim, k: Kingdom, id: string, o: EnactOpt): void {
  const d = LAW[id], l = k.legal.laws.find((q) => q.id === id); if (!l) return; const p = d.p ? Math.max(d.p[2], Math.min(d.p[3], o.p ?? l.p)) : 0, ex = o.ex ?? l.ex; if (p === l.p && ex.join() === l.ex.join()) return;
  loosen(k, id, 3); k.legal.laws = k.legal.laws.map((q) => (q === l ? { ...q, p, ex, amended: q.amended + 1 } : q));
  if (!o.quiet) note(sim, k, `${k.name} reforma: ${d.name}${p !== l.p ? `, de ${shown(d, l.p)} a ${shown(d, p)}` : ''}${ex.join() === l.ex.join() ? '' : ex.length ? `, salvo ${ex.map((f) => FACTION_NAMES[f].toLowerCase()).join(' y ')}` : ', sin excepciones'}.`, o, 1);
}
export function suspend(sim: Sim, k: Kingdom, id: string, on: boolean, o: EnactOpt = {}): void {
  const l = k.legal.laws.find((q) => q.id === id); if (!l || !!l.off === on) return; k.legal.laws = k.legal.laws.map((q) => (q === l ? { ...q, off: on ? Math.max(1, sim.tick) : 0 } : q));
  if (!o.quiet) note(sim, k, `${k.name} ${on ? 'suspende' : 'restablece'}: ${LAW[id].name}${o.why ? `. Motivo: ${o.why}` : ''}.`, o, 2);
}
function note(sim: Sim, k: Kingdom, text: string, o: EnactOpt, imp: number): void { const e = sim.log('ley', text, imp, { k: [k.id], set: k.capital, who: o.by ? [o.by] : [] }); fact(sim, k, 'ley', e.s); }

/** Carga administrativa de todo lo vigente. Más pueblos y más gente hacen más pesada cada ley. */
export const load = (sim: Sim, k: Kingdom): number => active(k).reduce((a, l) => { const c = codeOf(k, LAW[l.id].branch), on = c?.arts.includes(l.id); return a + LAW[l.id].cost * (on ? 1 - 0.45 * (c!.coh / 100) : has(k, 'codificacion') ? 0.8 : 1); }, 0) * (k.legal.prin.some((p) => p.id === 'jerarquia') ? 0.93 : 1) * 0.5 * (0.6 + Math.sqrt(k.pop) / 40 + sim.livingSetts(k.id).length * 0.06);
/** Qué parte de la ley llega a cumplirse, 0,25-1. */
export const enforcement = (k: Kingdom): number => Math.max(0.25, Math.min(1, k.legal.cap / Math.max(1, k.legal.load)));

/** Paquete constitucional de cada forma de gobierno. Lo demás lo legisla cada reino. */
export const GOV_LAWS: Record<Government, [string, number?][]> = {
  tribu: [['suc_hered'], ['consejo_ancianos'], ['prop_comunal'], ['composicion'], ['her_familiar']],
  'ciudad-estado': [['suc_elect'], ['asamblea'], ['consejo_ancianos'], ['multa'], ['t_mercado']],
  monarquia: [['suc_hered'], ['t_cosechas'], ['tributo_especie'], ['multa'], ['del_estado'], ['jueces_desig']],
  republica: [['suc_elect'], ['senado'], ['magistraturas'], ['mandato', 2], ['limite_const'], ['multa'], ['jueces_elect'], ['t_cosechas', 0.05]],
  oligarquia: [['suc_elect'], ['senado'], ['ciud_restr'], ['estamental'], ['t_mercado'], ['t_cosechas']],
  imperio: [['suc_imperial'], ['t_cosechas', 0.1], ['tributo_especie'], ['provincia'], ['gob_prov'], ['tes_central'], ['del_estado'], ['jueces_desig']],
  confederacion: [['suc_elect'], ['consejo_ancianos'], ['autonomia'], ['tes_local'], ['limite_const']],
  democracia: [['suc_elect'], ['asamblea'], ['mandato', 1], ['limite_const'], ['jueces_elect'], ['jurado'], ['publicidad'], ['t_cosechas', 0.05]],
  teocracia: [['suc_elect'], ['jueces_sacer'], ['del_sacros'], ['t_diezmo', 0.08], ['ex_relig'], ['t_cosechas', 0.05]],
  dictadura: [['suc_imperial'], ['poderes_emerg'], ['serv_militar'], ['f_militar'], ['pena_muerte'], ['del_estado'], ['jueces_desig'], ['t_cosechas', 0.1]],
};
/** Leyes que un régimen no tolera: caen cuando se instala. */
const GOV_BANS: Partial<Record<Government, string[]>> = {
  monarquia: ['mandato', 'reeleccion', 'limite_const', 'asamblea'], imperio: ['mandato', 'reeleccion', 'limite_const', 'asamblea', 'tribunado'], dictadura: ['mandato', 'reeleccion', 'limite_const', 'asamblea', 'senado', 'tribunado', 'magistraturas', 'veto_mag'],
  democracia: ['ciud_restr', 'privilegios', 'estamental', 'senado', 'poderes_emerg'], republica: ['poderes_emerg'], teocracia: ['mandato', 'reeleccion', 'tolerancia', 'asamblea'], oligarquia: ['asamblea', 'tribunado', 'igualdad', 'mandato'],
};
export function installRegime(sim: Sim, k: Kingdom, gov: Government, quiet = false): void {
  if (k.legal.consti.length) k.legal.consti = []; // Un régimen nuevo no hereda lo blindado por el anterior.
  for (const id of GOV_BANS[gov] ?? []) if (k.legal.laws.some((l) => l.id === id)) repeal(sim, k, id, 'por el cambio de régimen', quiet);
  for (const [id, p] of GOV_LAWS[gov]) { const d = LAW[id]; if (d.tech && !hasTech(k, d.tech)) continue; const cur = k.legal.laws.find((l) => l.id === id); if (!cur) enact(sim, k, id, { p, auth: 'constitución', quiet }); }
  const m = k.legal.laws.find((l) => l.id === 'mandato' && !l.off); k.legal.term = m ? sim.tick + Math.round(m.p * TPY) : 0; k.legal.heir = k.legal.heirFix = 0; regimeSeats(sim, k);
}

// ------------------------------------------------------------------ personas
export const isSlave = (p: Person): boolean => p.master !== 0;
/** No dispone de su trabajo: esclavo o condenado. */
export const bound = (sim: Sim, p: Person): boolean => p.master !== 0 || p.forced > sim.tick || p.jail > sim.tick;
export const citizen = (p: Person): boolean => (p.civ === 1 || p.civ === 2) && !p.master;
/** El Senado, los cargos y las urnas están abiertos a ciudadanos libres de condena en curso. */
export const eligible = (sim: Sim, p: Person): boolean => citizen(p) && !p.dead && !p.exp && p.jail <= sim.tick && p.forced <= sim.tick && sim.adult(p);
export const CIV = ['Forastero', 'Ciudadano', 'Noble', 'Liberto'];
export const civName = (p: Person): string => (p.master ? 'Esclavo' : CIV[p.civ]);
/** Una medida de grano es la unidad de cuenta. El oro vale veinte. */
export const GOLD = 20;
export const cash = (p: Person): number => p.grain + p.gold * GOLD;
/** Cobra en grano y, si no alcanza, en oro. Devuelve lo cobrado. `floor`: grano que no se le quita. */
export function charge(p: Person, n: number, floor = 0): { grain: number; gold: number; sum: number } { const g = Math.min(n, Math.max(0, p.grain - floor)); p.grain -= g; const o = Math.min((n - g) / GOLD, p.gold); p.gold -= o; return { grain: g, gold: o, sum: g + o * GOLD }; }
/** Traspaso privado de una persona a otra. */
export const transfer = (a: Person, b: Person, n: number, floor = 0): number => { const c = charge(a, n, floor); b.grain += c.grain; b.gold += c.gold; return c.sum; };
export const mayorOf = (sim: Sim, s: Settlement): Person | undefined => sim.person(s.mayor) ?? (sim.person(sim.king(s.kingdom)?.ruler ?? 0)?.set === s.id ? sim.person(sim.king(s.kingdom)!.ruler) : undefined);
export const named = (sim: Sim, id: number, none = 'alguien') => { const p = sim.anyone(id); return p ? fullName(p) : none; };
export type { Branch };
