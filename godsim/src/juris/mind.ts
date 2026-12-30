import { prose } from '../history/prose';
import { TPY } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import { LAW } from '../law/catalog';
import { CRIMES } from '../law/crime';
import { fact, has } from '../law/legal';
import { holds } from '../law/principles';
import { DELEGABLE, mayRule, seatOf, setSeat } from '../law/seats';
import { doctrine, voice } from '../law/thought';
import { lawSchool } from '../law/tiers';
import type { Branch } from '../law/types';
import { hasTech } from '../politics/tech';
import { atWarAny } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { P, S, type EventType, type Kingdom, type Person, type Settlement } from '../sim/state';
import { CONCEPT, CONCEPTS, conceptPull, knows } from './concepts';
import { TRADITION, TRADITIONS, likeness } from './traditions';
import type { Concept, Forum, House, Influence, MindKind, Origin, Source } from './types';

/**
 * Pensamiento jurídico de cada reino. Mide de dónde sale su derecho, junta los problemas que se repiten, deja que alguien
 * les ponga nombre, y registra qué fuentes, tribunales e instituciones se disputan la autoridad. Nada avanza por calendario:
 * lo que no se enseña ni está en un libro se olvida.
 */
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
/** Anota un hecho en la historia jurídica del reino y, si importa, en la crónica del mundo. */
export function note(sim: Sim, k: Kingdom, kind: MindKind, s: string, imp = 0, o: { set?: number; who?: number[]; type?: EventType } = {}): void {
  const h = k.legal.mind.hist; h.push({ t: sim.tick, k: kind, s: prose(s) }); if (h.length > 240) h.splice(8, 40);
  if (imp) sim.log(o.type ?? 'cultura', s, imp, { k: [k.id], set: o.set ?? k.capital, who: (o.who ?? []).filter(Boolean) });
}
const jurists = (sim: Sim, k: Kingdom): Person[] => sim.livingSetts(k.id).flatMap((s) => sim.mem(s.id).filter((p) => !p.dead && !p.army && p.job === 'jurista'));
/** Quién puede ponerle nombre a un problema: un jurista, un juez con estudios o, donde nadie estudia, una persona mayor y respetada. */
export function thinker(sim: Sim, k: Kingdom): Person | undefined {
  let b: Person | undefined, bv = 0; for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) { if (p.dead || p.army || p.master || !sim.adult(p)) continue; const v = p.job === 'jurista' ? 60 + p.skills[S.LORE] + p.fame * 0.4 : p.job === 'juez' || p.office ? p.skills[S.LORE] + p.fame * 0.3 : sim.age(p) > 45 && p.skills[S.LORE] > 25 ? p.skills[S.LORE] * 0.7 + p.fame * 0.2 : 0; if (v > bv) { bv = v; b = p; } } return bv > 22 ? b : undefined;
}
/** De los juristas más formados del reino, uno: las ideas no salen siempre de la misma cabeza. */
function author(sim: Sim, k: Kingdom, p: Person): Person { const l = jurists(sim, k).filter((q) => q.skills[S.LORE] > p.skills[S.LORE] * 0.6).sort((a, b) => b.skills[S.LORE] - a.skills[S.LORE] || a.id - b.id).slice(0, 6); return l.length ? sim.rng.pick(l) : p; }

// ------------------------------------------------------------------ fuentes del derecho
export const SOURCE_INFO: Record<Source, { name: string; from: string; reach: string; read: string }> = {
  costumbre: { name: 'Costumbre', from: 'lo que los mayores hicieron siempre', reach: 'cada ciudad', read: 'la recuerdan los ancianos y los vecinos' },
  familia: { name: 'Justicia familiar', from: 'el honor y los pactos de cada linaje', reach: 'la parentela', read: 'la decide el cabeza de familia' },
  comunidad: { name: 'Asamblea y ancianos', from: 'el acuerdo de la comunidad', reach: 'quienes votan o se sientan en el consejo', read: 'la reunión que la dictó' },
  sagrado: { name: 'Mandato religioso', from: 'lo sagrado', reach: 'los fieles, y todos donde el credo gobierna', read: 'los sacerdotes' },
  decreto: { name: 'Decreto', from: 'la voluntad de quien gobierna', reach: 'todo el reino', read: 'la corona y sus funcionarios' },
  ley: { name: 'Ley escrita', from: 'el órgano que la votó', reach: 'todo el reino', read: 'los jueces, según el texto' },
  fallo: { name: 'Fallos de los jueces', from: 'lo ya resuelto en casos iguales', reach: 'quienes litigan', read: 'los jueces que siguen' },
  doctrina: { name: 'Opinión de juristas', from: 'el saber y el prestigio de quien escribe', reach: 'donde se leen sus libros', read: 'las escuelas' },
  tratado: { name: 'Tratados', from: 'la palabra dada a otro reino', reach: 'las partes', read: 'los embajadores' },
  principio: { name: 'Principios generales', from: 'lo que se tiene por justo en toda causa', reach: 'todos los tribunales', read: 'jueces y juristas' },
  militar: { name: 'Fuero militar', from: 'el mando', reach: 'la tropa', read: 'los oficiales' },
  pacto: { name: 'Pactos entre grupos', from: 'el acuerdo entre la corona, las ciudades y los señores', reach: 'quienes lo firmaron', read: 'las partes, y por eso se discute' },
};
/** Autoridad que cada fuente debería tener hoy, según las leyes, las instituciones y las personas que la sostienen. */
export function sourcesNow(sim: Sim, k: Kingdom): Record<Source, number> {
  const lg = k.legal, on = (...l: string[]) => l.reduce((n, id) => n + (has(k, id) ? 1 : 0), 0), wr = k.techs.escritura !== undefined, setts = sim.livingSetts(k.id), pop = Math.max(1, k.pop), codes = lg.codes.filter((c) => c.done >= 1).length;
  let root = 0, free = 0, houses = 0; for (const s of setts) { root += Math.min(1, s.city.rooted.length / 6) * s.pop; if (s.id !== k.capital) free += (s.city.auto / 100) * s.pop; if (hasBuilding(sim, s, 'concejo')) houses++; } root /= pop; free /= pop;
  const sole = !has(k, 'senado') && !has(k, 'asamblea'), rulings = Object.values(lg.prec).reduce((a, q) => a + q.n, 0), copies = sim.st.texts.filter((w) => !w.art && w.at.some((id) => sim.sett(id)?.kingdom === k.id)).length, written = lg.laws.length;
  return {
    costumbre: clamp((wr ? 20 : 46) + root * 36 + (holds(k, 'costumbre') ? 14 : 0) + doctrine(k, 'custom') * 22 - codes * 4 - (wr ? Math.min(12, written * 0.3) : 0)),
    familia: clamp((k.gov === 'tribu' ? 26 : 4) + on('talion', 'wergeld', 'composicion', 'aut_paterna', 'her_familiar', 'clientela', 'grupos_cinco', 'mat_concert') * 13 - lg.trust * 0.12 - codes * 4),
    comunidad: clamp(on('asamblea', 'consejo_ancianos', 'jurado', 'heliea', 'kenbet', 'thing', 'tribunado') * 15 + (['tribu', 'confederacion', 'democracia'].includes(k.gov) ? 16 : 0) + Math.min(10, houses * 4)),
    sagrado: clamp(on('del_sacros', 'deberes_rel', 'jueces_sacer', 't_diezmo', 'ordalia', 'cultos_prohib', 'harae') * 11 + (k.gov === 'teocracia' ? 32 : 0) + (lg.jur.teologico ?? 0) * 26 - on('tolerancia') * 10),
    decreto: clamp((sole ? 26 : 6) + (['imperio', 'dictadura', 'monarquia'].includes(k.gov) ? 14 : 0) + (lg.emergency > sim.tick ? 22 : 0) + k.legit * 0.18 + (lg.jur.decisionismo ?? 0) * 18 - on('limite_const') * 18),
    ley: clamp(((wr ? 6 : 0) + Math.min(30, written * 0.65) + Math.min(27, codes * 6) + on('publicidad', 'codificacion') * 6 + doctrine(k, 'code') * 14) * (wr ? 1 : 0.3)),
    fallo: clamp(Math.min(26, rulings * 0.35) + (holds(k, 'precedente') ? 20 : 0) + on('pretor', 'apelacion') * 8 + doctrine(k, 'prec') * 22 + lg.mind.rulings.length * 1.5 - codes * 3),
    doctrina: clamp(voice(k) * 26 + Math.min(30, copies * 3.5) + lg.prin.length * 1.5 + lg.mind.inst.filter((i) => i.k === 'universidad').length * 12),
    tratado: clamp(on('tratados', 'embajadas', 'alianza') * 12 + knows(k, 'gentes') * 24 + Object.values(k.rel).filter((r) => r.trade || r.ally).length * 5),
    principio: clamp(lg.prin.length * 7 + knows(k, 'natural') * 18 + knows(k, 'constitucion') * 14),
    militar: clamp(on('derecho_guerra', 'serv_militar', 'instruccion', 'ciud_militar', 'toque_queda') * 7 + (k.gov === 'dictadura' ? 24 : 0) + (atWarAny(sim, k.id) ? 8 : 0)),
    pacto: clamp(free * 34 + on('provincia', 'autonomia', 'timar', 'prop_noble', 'privilegios') * 7 + DELEGABLE.filter((b) => seatOf(k, b) !== 'reino').length * 2.5 + (k.gov === 'confederacion' ? 16 : 0)),
  };
}
function sources(sim: Sim, k: Kingdom): void {
  const m = k.legal.mind, now = sourcesNow(sim, k), fresh = !m.top; for (const s in now) m.src[s] = fresh ? now[s as Source] : (m.src[s] ?? 0) + (now[s as Source] - (m.src[s] ?? 0)) * 0.12;
  let b: Source = 'costumbre'; for (const s in now) if (m.src[s] > m.src[b]) b = s as Source; if (fresh) { m.top = b; return; }
  if (b !== m.top && m.src[b] > m.src[m.top] + 5) { const old = m.top as Source; m.top = b; note(sim, k, 'fuente', `En ${k.name} manda ahora ${low(SOURCE_INFO[b].name)}, por encima ${of(low(SOURCE_INFO[old].name))}.`, 2, { type: 'ley' }); }
}
const low = (s: string) => ({ Costumbre: 'la costumbre', 'Justicia familiar': 'la justicia familiar', 'Asamblea y ancianos': 'la asamblea', 'Mandato religioso': 'el mandato religioso', Decreto: 'el decreto', 'Ley escrita': 'la ley escrita', 'Fallos de los jueces': 'lo que fallan los jueces', 'Opinión de juristas': 'la opinión de los juristas', Tratados: 'los tratados', 'Principios generales': 'los principios generales', 'Fuero militar': 'el fuero militar', 'Pactos entre grupos': 'los pactos' })[s] ?? s;
const of = (s: string) => (s.startsWith('el ') ? `del ${s.slice(3)}` : `de ${s}`);
export const sourceThe = (s: string): string => low(SOURCE_INFO[s as Source]?.name ?? s);

// ------------------------------------------------------------------ problemas que se repiten
/** Suma presión a un concepto. `why` es el último hecho concreto, y es lo que se cita cuando el concepto nace. */
export function press(k: Kingdom, id: string, n: number, why: string): void { if (n <= 0) return; const m = k.legal.mind; m.need[id] = Math.min(100, (m.need[id] ?? 0) + Math.min(4.5, n)); m.seen[id] = why; }
function problems(sim: Sim, k: Kingdom): void {
  const { st } = sim, lg = k.legal, m = lg.mind, from = sim.tick - 30, sum: Record<string, number> = {}, why: Record<string, string> = {}, add = (id: string, n: number, w: string) => { sum[id] = (sum[id] ?? 0) + n; why[id] = w; }, P = Math.max(1, k.pop), setts = sim.livingSetts(k.id), town = (id: number) => sim.setts.get(id)?.name ?? k.name;
  for (const id in m.need) m.need[id] *= 0.988;
  for (let i = st.cases.length - 1; i >= 0; i--) {
    const c = st.cases[i]; if (c.t < sim.tick - TPY * 2) break; if (c.k !== k.id) continue;
    if (c.t > from) {
      const at = `en ${town(c.set)}`; if (c.crime === 'deuda') { add('contrato', 2.5, `un pleito por deuda ${at}`); add('obligacion', 1.6, `un pleito por deuda ${at}`); } else if (c.crime === 'linderos') { add('propiedad', 1.6, `un pleito de linderos ${at}`); add('posesion', 2.4, `un pleito de linderos ${at}`); } else if (c.crime === 'usurpacion' || c.crime === 'falsedad') { add('propiedad', 2.4, `una usurpación de tierras ${at}`); add('posesion', 0.8, `una usurpación de tierras ${at}`); }
      else if (c.crime === 'homicidio' || c.crime === 'lesiones') add('culpa', c.crime === 'homicidio' ? 2 : 1, `${c.crime === 'homicidio' ? 'un homicidio' : 'una pelea con heridos'} ${at}`); else if (c.crime === 'corrupcion' || c.crime === 'malversacion') { add('funcion', 2, `un funcionario acusado de robar ${at}`); add('limite', 0.8, `un funcionario acusado de robar ${at}`); } else if (CRIMES[c.crime]?.cat === 'sacros') add('derechos', 0.8, `una persecución por motivos de fe ${at}`); else if (c.crime === 'viajeros') add('mercantil', 1.2, `el asalto a una caravana cerca de ${town(c.set)}`);
      add('accion', 0.35, `las causas que se amontonan ${at}`);
    }
    if (c.at > from && (c.stage === 'cerrado' || c.stage === 'impune') && CRIMES[c.crime]?.cat !== 'civil') {
      const at = `en ${town(c.set)}`; if (c.stage === 'cerrado' && c.pen.length && c.author !== c.suspect) { add('prueba', 2.4, `la condena de un inocente ${at}`); add('garantias', 1.8, `la condena de un inocente ${at}`); add('responsabilidad', 1.8, `la condena de un inocente ${at}`); } else if (c.stage === 'impune') { add('prueba', 0.4, `un delito sin castigo ${at}`); add('accion', 0.3, `un delito sin castigo ${at}`); }
      if (c.how === 'ordalía' || c.how === 'combate') { add('prueba', 0.9, `un juicio resuelto por ${c.how === 'ordalía' ? 'ordalía' : 'combate'} ${at}`); add('garantias', 0.9, `un tormento judicial ${at}`); }
    }
  }
  let debts = 0, late = 0; for (const d of st.debts) if (sim.setts.get(d.set)?.kingdom === k.id) { debts++; if (d.missed) late++; } add('contrato', Math.min(1.6, debts * 0.12), 'los préstamos entre vecinos'); add('obligacion', Math.min(2, late * 0.3), 'las deudas que nadie paga');
  for (let i = st.graves.length - 1, n = 0; i >= 0 && n < 60; i--, n++) { const g = st.graves[i]; if (g.dead <= from) break; if (g.children.length && sim.setts.get(g.set)?.kingdom === k.id) add('sucesion', 0.55, `la herencia de ${fullName(g)}`); }
  let bound = 0, alien = 0, sore = 0, noise = 0; for (const s of setts) { for (const p of sim.mem(s.id)) if (!p.dead) { if (p.master) bound++; else if (p.civ === 0 || p.civ === 3) alien++; } if (s.loyalty < 40) sore++; noise += s.unrest * s.pop; if (s.riot) add('representacion', 2.5, `la revuelta de ${s.name}`); if (s.conquered && sim.tick - s.conquered < TPY) { add('guerra_justa', 2.5, `la toma de ${s.name}`); add('gentes', 1.5, `los vencidos de ${s.name}`); } if (s.work.anger > 50) add('trabajo', 1.4, `el malestar de los talleres de ${s.name}`); if (s.work.strike > sim.tick) add('trabajo', 2.5, `la huelga de ${s.name}`); if (s.work.hurt > 1) add('trabajo', 0.6, `los accidentes en ${s.name}`); } noise /= P;
  if (bound + alien) add('persona', Math.min(2.2, ((bound + alien) / P) * 9), bound > alien ? 'la gente esclavizada que litiga por su libertad' : 'los forasteros que nadie sabe cómo juzgar'); if (bound / P > 0.04) add('derechos', 1, 'la esclavitud'); if (['corporales', 'talion', 'cultos_prohib', 'ordalia', 'rigor_nobles'].some((id) => has(k, id))) add('derechos', 0.6, 'los castigos crueles');
  add('soberania', sore * 0.8, 'las ciudades que obedecen a medias'); if (lg.fac.some((f) => f.plot > 40)) add('soberania', 1, 'las conjuras contra quien gobierna'); if (m.forums.length > 1) add('soberania', 0.4 * m.forums.length, 'los tribunales que se disputan las causas');
  if (lg.burden > 0.22) { add('limite', 1.6, 'los impuestos que ahogan'); add('consentimiento', 1.4, 'los impuestos que ahogan'); } if (lg.corr > 30) { add('limite', 0.9, 'la corrupción'); add('funcion', 1.2, 'la corrupción'); } if (lg.emergency > sim.tick) add('limite', 2, 'el gobierno por decreto'); if (lg.evasion > 0.12) add('consentimiento', 1.6, 'la evasión'); if (lg.fy.unpaid > 1) add('funcion', 0.8, 'los sueldos impagos');
  if (noise > 40) add('representacion', 1.2, 'el malestar en las ciudades'); if (lg.stab < 40) { add('representacion', 0.8, 'la inestabilidad'); add('limite', 0.8, 'la inestabilidad'); }
  if (lg.laws.length > 32) add('constitucion', 0.55, 'tantas leyes que se pisan'); if (lg.struck.some((q) => q.t > from)) add('constitucion', 2.5, 'una norma anulada por chocar con otra superior');
  let trade = 0; for (const r of st.routes) if (sim.tick - r.last < 60) { const a = sim.setts.get(r.a), b = sim.setts.get(r.b); if (a && b && (a.kingdom === k.id || b.kingdom === k.id)) { trade++; if (a.kingdom !== b.kingdom) add('gentes', 0.4, `el comercio entre ${a.name} y ${b.name}`); why.mercantil = `el comercio entre ${a.name} y ${b.name}`; } } if (trade) add('mercantil', Math.min(3, trade * 0.8), why.mercantil);
  if (atWarAny(sim, k.id)) add('guerra_justa', 1.6, 'la guerra'); add('gentes', Math.min(1, Object.keys(k.rel).filter((i) => sim.king(+i) && !sim.king(+i)!.dead).length * 0.12), 'el trato con otros reinos');
  if (m.clash.some((q) => q.t > from)) { add('natural', 2, 'normas que se contradicen'); add('constitucion', 0.8, 'normas que se contradicen'); }
  for (const id in sum) press(k, id, sum[id], why[id]);
}

// ------------------------------------------------------------------ conceptos
/** Lo más lejos que puede llegar un concepto con los medios que hay para conservarlo y enseñarlo. */
export function ceiling(sim: Sim, k: Kingdom, id: string): number {
  let sch = 0; for (const s of sim.livingSetts(k.id)) sch = Math.max(sch, lawSchool(sim, s)); const books = sim.st.texts.filter((w) => w.con.includes(id) && w.at.some((q) => sim.sett(q)?.kingdom === k.id)).length;
  return Math.min(100, 24 + (hasTech(k, 'escritura') ? 8 : 0) + sch * 7 + Math.min(3, books) * 9 + (k.legal.mind.inst.some((i) => i.k === 'universidad') ? 12 : 0));
}
export function learn(sim: Sim, k: Kingdom, id: string, v: number, how: Origin, by = 0, from = 0): Concept {
  const m = k.legal.mind; let c = m.con.find((q) => q.id === id); if (c) { c.v = clamp(c.v + v); return c; } c = { id, v: clamp(v), t: sim.tick, by, how, from }; m.con.push(c); m.gone = m.gone.filter((q) => q !== id); return c;
}
export function forget(sim: Sim, k: Kingdom, id: string, why: string): void { const m = k.legal.mind; if (!m.con.some((c) => c.id === id)) return; m.con = m.con.filter((c) => c.id !== id); if (!m.gone.includes(id)) m.gone.push(id); note(sim, k, 'perdida', `En ${k.name} ya nadie sabe explicar qué es «${CONCEPT[id].name}»: ${why}.`, 2); }
const ready = (k: Kingdom, id: string): boolean => CONCEPT[id].req.every((r) => knows(k, r) >= 0.15);
/** Alguien le pone nombre a un problema viejo. */
export function coin(sim: Sim, k: Kingdom, id: string, p: Person): void {
  const m = k.legal.mind, d = CONCEPT[id], again = m.gone.includes(id); learn(sim, k, id, 12, 'propio', p.id); p.fame += 5; sim.bio(p, `Dio forma a una idea: ${d.desc.charAt(0).toLowerCase()}${d.desc.slice(1)}`);
  note(sim, k, 'concepto', `Tras ${m.seen[id] ?? d.from}, ${fullName(p)} ${again ? 'vuelve a pensar' : 'formula'} «${d.name}»: ${d.desc.charAt(0).toLowerCase()}${d.desc.slice(1)}`, 2, { who: [p.id], set: p.set });
}
function ideas(sim: Sim, k: Kingdom): void {
  const { rng } = sim, m = k.legal.mind, p = thinker(sim, k), J = p?.job === 'jurista', v = voice(k);
  if (p) for (const d of CONCEPTS) { const n = m.need[d.id] ?? 0; if (n < 34 || m.con.some((c) => c.id === d.id) || !ready(k, d.id)) continue; if (rng.chance((n - 30) / 700 * (J ? 1 + v : 0.35))) { coin(sim, k, d.id, J ? author(sim, k, p) : p); break; } }
  for (const c of [...m.con]) {
    const top = ceiling(sim, k, c.id), n = m.need[c.id] ?? 0; if (c.v > top + 0.5) { c.v -= 0.4; continue; } if (!p) { c.v -= 0.2; if (c.v < 5) forget(sim, k, c.id, 'no queda quien lo enseñe'); continue; }
    c.v = Math.min(top, c.v + (n < 12 ? 0.02 : 0.05 + (n / 100) * 0.26 + v * 0.06) * (J ? 1 : 0.4)); if (c.v < 5) forget(sim, k, c.id, 'nadie lo cultivó');
  }
}
/** Conflictos entre fuentes: una costumbre viva contra una ley nueva. Gana la que tiene más autoridad, y la que pierde se debilita de verdad. */
function clashes(sim: Sim, k: Kingdom): void {
  const { rng } = sim, m = k.legal.mind; if (!rng.chance(0.16)) return; const L = sim.livingSetts(k.id); if (!L.length) return; const s = rng.pick(L);
  for (const u of s.usage) {
    if (u.v < 45) continue; const d = LAW[u.id], l = k.legal.laws.find((q) => !q.off && q.id !== u.id && ((d.slot && LAW[q.id].slot === d.slot) || d.vs?.includes(q.id))); if (!l || s.city.fuero[u.id] || m.clash.some((q) => q.set === s.id && q.what.includes(d.name) && sim.tick - q.t < TPY * 6)) continue;
    const code = k.legal.codes.some((c) => c.done >= 1 && c.arts.includes(l.id)), side = m.src.ley >= m.src.decreto ? 'ley' : 'decreto', a = m.src.costumbre + u.v * 0.4 + rng.next() * 30 + (s.id === k.capital ? 0 : s.city.auto * 0.2), b = Math.max(m.src.ley, m.src.decreto) + 25 + (code ? 15 : 0) + rng.next() * 30, won = a > b, what = `la costumbre «${d.name}» contra la ley «${LAW[l.id].name}»`;
    m.clash.push({ t: sim.tick, set: s.id, a: 'costumbre', b: side, what, win: won ? 'costumbre' : side }); if (m.clash.length > 40) m.clash.shift();
    let end = ''; if (won) { u.v = Math.min(100, u.v + 12); s.loyalty = clamp(s.loyalty + 2); if (mayRule(k, u.id, s.city.auto)) { s.city.fuero = { ...s.city.fuero, [u.id]: { on: true, t: sim.tick, how: 'concejo', yes: 0, no: 0 } }; end = ' y la ciudad la guarda como fuero'; } } else { u.v = Math.max(0, u.v - 26); s.loyalty = clamp(s.loyalty - 3); s.unrest = clamp(s.unrest + 3); }
    note(sim, k, 'fuente', `En ${s.name} chocan ${what}. ${won ? `Los jueces siguen la costumbre${end}` : 'Se impone la ley escrita, y muchos vecinos lo toman a mal'}.`, 1, { set: s.id, type: 'ley' }); return;
  }
}

// ------------------------------------------------------------------ pluralismo: tribunales y fueros
export const FORUM_INFO: Record<Forum, { name: string; desc: string; does: string }> = {
  municipal: { name: 'Justicia de las ciudades', desc: 'Hay ramas del derecho que cada ciudad dicta por su cuenta.', does: 'Se acusa menos al vecino que al extraño.' }, religioso: { name: 'Tribunales religiosos', desc: 'Los sacerdotes juzgan las faltas contra lo sagrado.', does: 'Condenan con menos prueba en causas de fe.' },
  feudal: { name: 'Justicia señorial', desc: 'La nobleza con tierras juzga entre pares.', does: 'A un noble le cuesta más caer.' }, mercantil: { name: 'Tribunal de comercio', desc: 'Mercaderes que juzgan a mercaderes, rápido y según sus usos.', does: 'Las deudas entre mercaderes se prueban mejor.' },
  militar: { name: 'Fuero militar', desc: 'A la tropa la juzga su propio mando.', does: 'Condena rápido y con menos prueba.' }, pueblos: { name: 'Ley de los pueblos sometidos', desc: 'Las ciudades conquistadas conservan jueces o normas propias.', does: 'Protege a los suyos y calma a la ciudad.' },
};
export function forumsNow(sim: Sim, k: Kingdom): Forum[] {
  const setts = sim.livingSetts(k.id), out: Forum[] = [], cap = sim.sett(k.capital); let nob = 0; for (const s of setts) for (const p of sim.mem(s.id)) if (!p.dead && p.civ === 2) nob++;
  if (setts.length > 1 && DELEGABLE.some((b) => seatOf(k, b) === 'ciudad') || setts.some((s) => s.id !== k.capital && Object.keys(s.city.fuero).length > 1)) out.push('municipal'); if (has(k, 'jueces_sacer') || (k.legal.mind.src.sagrado ?? 0) > 48) out.push('religioso');
  if ((has(k, 'prop_noble') || has(k, 'timar') || has(k, 'privilegios')) && nob > Math.max(3, k.pop * 0.02)) out.push('feudal'); if (knows(k, 'mercantil') >= 0.3 && setts.some((s) => hasBuilding(sim, s, 'mercado'))) out.push('mercantil');
  if (setts.some((s) => hasBuilding(sim, s, 'cuartel')) && (has(k, 'instruccion') || has(k, 'serv_militar') || has(k, 'derecho_guerra') || k.gov === 'dictadura')) out.push('militar'); if (setts.some((s) => !!s.statute?.length || (s.conquered > 0 && !!cap && (s.culture !== cap.culture || has(k, 'ley_pueblos'))))) out.push('pueblos'); return out;
}
/** Qué fuero puede reclamar una causa. */
export function claim(sim: Sim, k: Kingdom, s: Settlement, crime: string, p: Person): Forum | undefined {
  const f = k.legal.mind.forums, cat = CRIMES[crime].cat, civil = cat === 'civil'; if (f.includes('religioso') && cat === 'sacros') return 'religioso'; if (f.includes('militar') && (p.job === 'soldado' || crime === 'desercion')) return 'militar'; if (f.includes('feudal') && p.civ === 2 && !civil) return 'feudal'; if (f.includes('mercantil') && crime === 'deuda' && (p.job === 'comerciante' || p.gold > 3)) return 'mercantil'; if (f.includes('pueblos') && (!!s.statute?.length || s.conquered > 0)) return 'pueblos'; if (f.includes('municipal') && s.id !== k.capital && cat !== 'estado') return 'municipal'; return undefined;
}
function jurisdictions(sim: Sim, k: Kingdom): void {
  const { rng } = sim, m = k.legal.mind; if (!m.forums.length) return;
  for (const s of sim.livingSetts(k.id)) for (const c of sim.docket(s.id)) {
    if (c.stage !== 'juicio' || c.forum || !c.suspect) continue; const p = sim.person(c.suspect); if (!p) continue; const f = claim(sim, k, s, c.crime, p); if (!f) { c.forum = 'reino'; continue; }
    const base = { municipal: s.city.auto * 0.5, religioso: (m.src.sagrado ?? 0) * 0.8, feudal: 26 + (m.src.pacto ?? 0) * 0.5, mercantil: 24 + knows(k, 'mercantil') * 40, militar: 20 + (m.src.militar ?? 0) * 0.7, pueblos: 24 + (s.statute?.length ? 25 : 0) + (has(k, 'ley_pueblos') ? 30 : 0) }[f], crown = 18 + k.legit * 0.3 + knows(k, 'soberania') * 34, fight = rng.chance(0.22), win = base + rng.next() * 30 > crown + rng.next() * 30; c.forum = fight ? (win ? f : 'reino') : win ? f : 'reino'; if (!fight) continue;
    const what = `quién juzga a ${fullName(p)} ${CRIMES[c.crime].cat === 'civil' ? 'en un' : 'por'} ${CRIMES[c.crime].name.toLowerCase()}`; m.clash.push({ t: sim.tick, set: s.id, a: f, b: 'reino', what, win: win ? f : 'reino' }); if (m.clash.length > 40) m.clash.shift(); press(k, 'soberania', 1.5, `la disputa por ${what}`);
    if (win) { k.legit = clamp(k.legit - 0.4); if (f === 'pueblos' || f === 'municipal') s.loyalty = clamp(s.loyalty + 1.5); } else if (f === 'feudal') { for (const q of sim.mem(s.id)) if (q.civ === 2) q.loyal = clamp(q.loyal - 3); } else if (f === 'pueblos' || f === 'municipal') s.loyalty = clamp(s.loyalty - 2);
    if (!m.hist.some((h) => h.k === 'fuero' && sim.tick - h.t < TPY && h.s.includes('Se disputa'))) note(sim, k, 'fuero', `Se disputa en ${s.name} ${what}: ${FORUM_INFO[f].name.toLowerCase()} o jueces del reino. ${win ? 'Se queda la causa el fuero' : 'Se la lleva el reino'}.`, 1, { set: s.id, type: 'justicia', who: [p.id] }); return;
  }
}
/** Lo que el fuero le hace a una causa: cuánto cuesta condenar. */
export const forumBar = (f: string | undefined): number => ({ municipal: 4, religioso: -9, feudal: 14, mercantil: 0, militar: -10, pueblos: 6 })[f as Forum] ?? 0;
/** Una vez por año un poder fuerte intenta que haya una sola justicia. Centraliza de verdad, y quien pierde su fuero no lo perdona. */
function unify(sim: Sim, k: Kingdom): void {
  const { rng } = sim, m = k.legal.mind, r = sim.person(k.ruler); if (!r || m.forums.length < 2 || k.legit < 55 || sim.tick - (m.hist.filter((h) => h.k === 'fuero' && h.s.includes('un solo tribunal')).at(-1)?.t ?? -9e9) < TPY * 12) return;
  if (!rng.chance(0.05 + Math.max(0, r.pers[P.AMB] - 55) / 400 + knows(k, 'soberania') * 0.16)) return; centralise(sim, k);
}
export function centralise(sim: Sim, k: Kingdom): void {
  const m = k.legal.mind, r = sim.person(k.ruler), hit: Settlement[] = []; for (const b of DELEGABLE) if (seatOf(k, b) !== 'reino' && !k.legal.compFix.includes(b)) setSeat(sim, k, b as Branch, 'reino', 'reino');
  for (const s of sim.livingSetts(k.id)) if (s.id !== k.capital && (s.statute?.length || s.conquered > 0 || s.city.auto > 50)) { if (s.statute) s.statute = null; s.loyalty = clamp(s.loyalty - 11); s.unrest = clamp(s.unrest + 14); hit.push(s); }
  m.forums = []; k.legit = clamp(k.legit + 3); note(sim, k, 'fuero', `${r ? fullName(r) : 'El gobierno'} manda que haya un solo tribunal y una sola ley en ${k.name}.${hit.length ? ` ${hit.map((s) => s.name).slice(0, 3).join(', ')} ${hit.length > 1 ? 'pierden sus fueros y lo resisten' : 'pierde sus fueros y lo resiste'}.` : ''}`, 3, { type: 'ley', who: r ? [r.id] : [] }); fact(sim, k, 'gobierno', `${k.name} unifica su justicia.`);
}

// ------------------------------------------------------------------ instituciones del saber jurídico
export const HOUSE_INFO: Record<House['k'], { name: string; does: string }> = { escribas: { name: 'Escuela de escribas', does: 'Copia leyes y contratos.' }, colegio: { name: 'Colegio de juristas', does: 'Reúne a quienes ejercen y cuida su prestigio.' }, universidad: { name: 'Universidad', does: 'Enseña derecho, copia libros más rápido y conserva mejor los conceptos.' }, superior: { name: 'Tribunal superior', does: 'Revisa condenas y fija cómo se interpretan las normas.' } };
function housesNow(sim: Sim, k: Kingdom): Omit<House, 't'>[] {
  const out: Omit<House, 't'>[] = [], wr = hasTech(k, 'escritura'); if (!wr) return out;
  for (const s of sim.livingSetts(k.id)) { const n = sim.mem(s.id).filter((p) => !p.dead && p.job === 'jurista').length, law = !!hasBuilding(sim, s, 'esc_derecho'), lib = !!hasBuilding(sim, s, 'biblioteca'), had = (t: House['k']) => k.legal.mind.inst.some((i) => i.k === t && i.set === s.id); if (law && lib && hasBuilding(sim, s, 'academia') && n >= (had('universidad') ? 1 : 3)) out.push({ k: 'universidad', set: s.id }); else if (lib && !law) out.push({ k: 'escribas', set: s.id }); if (law && n >= (had('colegio') ? 2 : 4)) out.push({ k: 'colegio', set: s.id }); if (s.id === k.capital && has(k, 'apelacion') && hasBuilding(sim, s, 'tribunal')) out.push({ k: 'superior', set: s.id }); } return out;
}
function houses(sim: Sim, k: Kingdom): void {
  const m = k.legal.mind, now = housesNow(sim, k), same = (a: { k: string; set: number }, b: { k: string; set: number }) => a.k === b.k && a.set === b.set;
  for (const h of m.inst.filter((q) => !now.some((n) => same(n, q)))) { const s = sim.setts.get(h.set); if (h.k !== 'colegio' && !(h.k === 'escribas' && now.some((n) => n.set === h.set))) note(sim, k, 'perdida', `${HOUSE_INFO[h.k].name} de ${s?.name ?? 'una ciudad perdida'}: ${s?.dead ? 'desaparece con la ciudad' : s && s.kingdom !== k.id ? 'queda en manos de otro reino' : 'cierra'}.`, h.k === 'universidad' ? 2 : 1); }
  for (const n of now) if (!m.inst.some((q) => same(n, q))) { const s = sim.sett(n.set)!; note(sim, k, 'institucion', `${s.name} tiene desde hoy ${n.k === 'superior' || n.k === 'colegio' ? 'un' : 'una'} ${HOUSE_INFO[n.k].name.toLowerCase()}.`, n.k === 'universidad' ? 3 : 1, { set: s.id }); }
  m.inst = now.map((n) => m.inst.find((q) => same(n, q)) ?? { ...n, t: sim.tick });
}
/** Con qué tradición histórica se parece más. Sólo es un nombre para lo que ya existe. */
function tradition(sim: Sim, k: Kingdom): void {
  const m = k.legal.mind, cur = m.trad ? likeness(k, TRADITION[m.trad]) : 0; let b = '', bv = 0.5; for (const t of TRADITIONS) { const v = likeness(k, t); if (v > bv) { bv = v; b = t.id; } } if (!b || b === m.trad || bv < cur + 0.12) return;
  const first = !m.trad; m.trad = b; m.tradT = sim.tick; if (!first) note(sim, k, 'tradicion', `El derecho de ${k.name} se parece cada vez más a un modelo conocido: ${TRADITION[b].name.toLowerCase()} (${TRADITION[b].era}).`, 2);
}
/** Ideas que derriban gobiernos: donde se piensa que el poder tiene límites y que el pueblo debe ser oído, un gobierno sin crédito no aguanta igual. */
export const upheaval = (k: Kingdom): number => (knows(k, 'limite') + knows(k, 'representacion') + knows(k, 'derechos') * 0.5) * (k.legit < 40 ? 1 : 0) * (k.legal.stab < 45 ? 1 : 0);

export function influenceOf(k: Kingdom, i: Influence): void { const l = k.legal.mind.inf; l.push(i); if (l.length > 40) l.shift(); }
/** Lo que la doctrina suma a las ganas de sancionar una ley: los conceptos ya pensados y, si es un código, las causas para codificar. */
export function thoughtPull(k: Kingdom, law: string, code: Branch | undefined): number { return conceptPull(k, law) + (code ? Math.min(12, causes(k, code).length * 3) : 0); }
/** Por qué conviene codificar una rama hoy. */
export function causes(k: Kingdom, b: Branch): string[] {
  const m = k.legal.mind, out: string[] = [], n = k.legal.laws.filter((l) => LAW[l.id].branch === b).length; if (n > 5) out.push(`hay ${n} leyes sueltas sobre lo mismo`); if (m.clash.filter((c) => c.a === 'costumbre').length > 1) out.push('las costumbres de cada ciudad chocan con la ley'); if (m.forums.length > 1) out.push('varios tribunales se disputan las causas'); if ((b === 'mercantil' || b === 'civil') && knows(k, 'mercantil') > 0.2) out.push('el comercio pide reglas parejas'); if (k.legit < 45) out.push('el gobierno busca legitimidad'); if (doctrine(k, 'code') > 0.35) out.push('las escuelas lo piden'); if (CONCEPTS.some((c) => c.branch === b && knows(k, c.id) > 0.45)) out.push('la doctrina ya ordenó la materia'); return out;
}

/** Un mes de vida jurídica. */
export function mindMonth(sim: Sim, k: Kingdom): void {
  const m = k.legal.mind, lg = k.legal; problems(sim, k); ideas(sim, k); sources(sim, k); clashes(sim, k); jurisdictions(sim, k);
  if (!m.con.length) return; const v = (id: string) => knows(k, id);
  // Lo que cada concepto maduro cambia en la vida del reino.
  if (k.legit < 78) k.legit += v('soberania') * 0.12; lg.corr = Math.max(0, lg.corr - v('limite') * 0.15 - v('funcion') * 0.3); lg.trust = Math.min(100, lg.trust + v('derechos') * 0.12); lg.stab = Math.min(100, lg.stab + v('sucesion') * 0.2 + v('constitucion') * 0.3);
  if (v('representacion') || v('trabajo')) for (const s of sim.livingSetts(k.id)) { s.unrest = Math.max(0, s.unrest - v('representacion') * 0.5); s.work.anger = Math.max(0, s.work.anger - v('trabajo') * 0.6); } if (v('gentes')) for (const i in k.rel) { const r = k.rel[i]; if (!r.war && r.op < 60) r.op += v('gentes') * 0.12; }
}
export function mindYear(sim: Sim, k: Kingdom): void {
  const m = k.legal.mind, was = m.forums; m.forums = forumsNow(sim, k); for (const f of m.forums) if (!was.includes(f)) note(sim, k, 'fuero', `${FORUM_INFO[f].name} en ${k.name}: ${FORUM_INFO[f].desc.charAt(0).toLowerCase()}${FORUM_INFO[f].desc.slice(1)}`, 1, { type: 'ley' });
  for (const f of was) if (!m.forums.includes(f)) note(sim, k, 'fuero', `Desaparece en ${k.name}: ${FORUM_INFO[f].name.toLowerCase()}.`); houses(sim, k); unify(sim, k); tradition(sim, k);
}
/** Un reino que se separa se lleva lo que sus juristas sabían, no lo que decían los libros que quedaron atrás. */
export function inherit(sim: Sim, from: Kingdom, to: Kingdom): void { for (const c of from.legal.mind.con) if (c.v > 8) to.legal.mind.con.push({ ...c, v: c.v * 0.75, t: sim.tick, how: 'herencia', from: from.id }); to.legal.mind.trad = from.legal.mind.trad; if (to.legal.mind.con.length) note(sim, to, 'influencia', `${to.name} conserva el derecho que aprendió en ${from.name}.`); }
export { jurists };
