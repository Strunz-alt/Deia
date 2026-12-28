import { TPY, yearOf } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import { mind as currentOf } from '../law/thought';
import { orgById } from '../orgs/orgs';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { S, type Kingdom, type Person, type Settlement } from '../sim/state';
import type { Code } from '../law/types';
import { CONCEPT, CONCEPTS, knows } from './concepts';
import { learn, note } from './mind';
import type { Work, WorkKind } from './types';

/**
 * Obras jurídicas. Una obra existe mientras alguna ciudad guarde una copia: se copia por escuelas, bibliotecas y caravanas,
 * se comenta, se traduce, se prohíbe y se pierde con la biblioteca que la tenía. Una copia puede quedar bajo las ruinas y reaparecer.
 */
export const KIND: Record<WorkKind, string> = { tratado: 'tratado', comentario: 'comentario', glosa: 'glosa', dictamen: 'colección de dictámenes', traduccion: 'traducción', edicto: 'edicto', digesto: 'digesto', instituta: 'manual de enseñanza', codigo: 'código', tecnica: 'libro de oficio' };
/** Cómo entiende cada corriente lo que explica. */
const TAKE: Record<string, string> = {
  teologico: 'Vale en conciencia, y ante lo sagrado, antes que ante el juez.', racional: 'Cualquiera puede descubrirlo pensando, nazca donde nazca.', naturalismo: 'Lo enseña la vida misma, no quien gobierna.', positivismo: 'Obliga porque una ley lo dice, y sólo desde entonces.', nominalismo: 'No hay regla general: hay este caso y estas personas.', decisionismo: 'Significa lo que decida quien tiene la última palabra.', historicismo: 'Los abuelos ya lo sabían; el jurista sólo le pone nombre.', exegesis: 'Todo está en el texto: basta leerlo bien.', conceptual: 'Se deduce de una figura exacta, como en geometría.', utilitarismo: 'Se justifica si deja a más gente mejor que antes.', realismo: 'Es lo que los jueces de verdad van a hacer con vos.', sociologico: 'Hay que mirar primero cómo vive la gente.', critica: 'Conviene preguntar a quién le sirve.', economico: 'La buena regla es la que evita el próximo pleito.', garantismo: 'Ante la duda, protege al más débil de la sala.',
};
/** ¿Hay en la ciudad dónde guardar un libro? */
export const shelf = (sim: Sim, s: Settlement | undefined): boolean => !!s && !s.dead && (!!hasBuilding(sim, s, 'biblioteca') || !!hasBuilding(sim, s, 'esc_derecho') || !!hasBuilding(sim, s, 'universidad') || !!hasBuilding(sim, s, 'escuela'));
export const worksIn = (sim: Sim, k: Kingdom): Work[] => sim.st.texts.filter((w) => !w.art && w.at.some((id) => sim.sett(id)?.kingdom === k.id));
export const worksBy = (sim: Sim, id: number): Work[] => sim.st.texts.filter((w) => !w.art && w.by === id);
export const workById = (sim: Sim, id: number): Work | undefined => sim.st.texts.find((w) => w.id === id);

export function publish(sim: Sim, k: Kingdom, s: Settlement, p: Person | undefined, kind: WorkKind, t: string, con: string[], o: { base?: number; org?: number; quiet?: boolean; says?: string } = {}): Work {
  const cur = p?.jur?.cur ?? (p ? currentOf(p).id : ''), w: Work = { id: sim.id(), k: kind, t, by: p?.id ?? 0, name: p ? fullName(p) : 'una comisión', org: o.org ?? p?.jur?.org ?? 0, cur, con, y: sim.tick, king: k.id, set: s.id, base: o.base ?? 0, at: [s.id], ban: [], lost: 0, hid: 0, found: 0, says: o.says ?? `${con[0] ? CONCEPT[con[0]].desc : ''} ${TAKE[cur] ?? ''}`.trim() };
  sim.st.texts.push(w); if (sim.st.texts.length > 260) { const i = sim.st.texts.findIndex((q) => q.lost && !q.hid); if (i >= 0) sim.st.texts.splice(i, 1); }
  for (const id of con) if (k.legal.mind.con.some((c) => c.id === id)) learn(sim, k, id, kind === 'tratado' ? 6 : 3, 'propio');
  if (p) { p.fame += kind === 'tratado' || kind === 'digesto' ? 9 : 4; sim.bio(p, `Escribió «${t}».`); const g = orgById(sim, w.org); if (g && !g.dead) { g.rep = Math.min(100, g.rep + 4); g.log.push({ t: sim.tick, s: `${fullName(p)} escribe «${t}».` }); } }
  if (!o.quiet) note(sim, k, 'obra', `${w.name} escribe en ${s.name} «${t}» (${KIND[kind]}).`, kind === 'tratado' || kind === 'digesto' || kind === 'instituta' ? 2 : 1, { set: s.id, who: p ? [p.id] : [] }); return w;
}
const strip = (t: string) => t.replace(/^(Glosa a|Comentario a) /, '').replace(/[«»“”]/g, '').replace(/, en la lengua de .*$/, '');
/** Un jurista escribe: abre un tema, comenta a otro o junta sus propias respuestas. */
export function write(sim: Sim, k: Kingdom, s: Settlement, p: Person): Work | undefined {
  const { rng } = sim, here = worksIn(sim, k), mine = new Set(worksBy(sim, p.id).map((w) => w.t)), l = k.legal.mind.con.filter((c) => c.v > 6); if (!l.length) return;
  const themes = l.map((c) => ({ c, n: (k.legal.mind.need[c.id] ?? 0) + rng.next() * 30 + (c.by === p.id ? 40 : 0) - here.filter((w) => w.con.includes(c.id)).length * 14 })).sort((a, b) => b.n - a.n || (a.c.id < b.c.id ? -1 : 1)), id = themes[0].c.id, d = CONCEPT[id], base = here.filter((w) => w.con.includes(id) && w.by !== p.id && w.k !== 'glosa' && w.k !== 'comentario').sort((a, b) => a.y - b.y)[0];
  if (base && rng.chance(0.65)) { const old = sim.tick - base.y > TPY * 25 || !sim.person(base.by), t = `${old ? 'Glosa a' : 'Comentario a'} “${strip(base.t)}”`; if (!mine.has(t)) return publish(sim, k, s, p, old ? 'glosa' : 'comentario', t, [id], { base: base.id }); }
  if (k.legal.mind.rulings.length > 2 && rng.chance(0.2)) { const t = `Respuestas de ${fullName(p)}`; if (!mine.has(t)) return publish(sim, k, s, p, 'dictamen', t, l.slice(0, 3).map((c) => c.id)); }
  const n = sim.st.texts.filter((w) => w.k === 'tratado' && w.con[0] === id).length, t = n ? `${d.book}, según ${fullName(p)}` : d.book; if (mine.has(t)) return; return publish(sim, k, s, p, 'tratado', t, [id]);
}
/** Al terminar un código se guardan su texto y, si la doctrina da para tanto, un digesto con lo mejor de los juristas y un manual para enseñarlo. */
export function codeBooks(sim: Sim, k: Kingdom, c: Code): void {
  const s = sim.sett(k.capital); if (!s || !shelf(sim, s)) return; const p = sim.person(c.by), con = CONCEPTS.filter((q) => q.branch === c.b && knows(k, q.id) > 0.1).map((q) => q.id); publish(sim, k, s, p, 'codigo', c.name + (c.ed > 1 ? `, ${c.ed}.ª edición` : ''), con, { quiet: true, says: `${c.arts.length} leyes en un solo cuerpo.` });
  const old = worksIn(sim, k).filter((w) => w.k === 'tratado' || w.k === 'dictamen' || w.k === 'glosa' || w.k === 'comentario'); if (old.length < 5 || sim.st.texts.some((w) => w.k === 'digesto' && w.king === k.id && sim.tick - w.y < TPY * 30)) return;
  const all = [...new Set(old.flatMap((w) => w.con))]; publish(sim, k, s, p, 'digesto', `Digesto de ${k.base}`, all, { says: `Fragmentos de ${old.length} obras de ${new Set(old.map((w) => w.by)).size} juristas, ordenados por tema.` }); publish(sim, k, s, p, 'instituta', `Institutas de ${k.base}`, all.slice(0, 6), { says: 'El derecho explicado desde el principio, para quien empieza.' });
}
/** Se pierde la copia de una ciudad. Si era la última, se pierde la obra. */
export function drop(sim: Sim, w: Work, set: number, why: string): void {
  if (!w.at.includes(set)) return; w.at = w.at.filter((q) => q !== set); if (w.at.length) return; w.lost = sim.tick; const s = sim.setts.get(set); if (s?.dead && sim.st.ruins.some((r) => r.set === set && !r.dug) && sim.rng.chance(0.65)) w.hid = set;
  const k = sim.king(s?.kingdom ?? w.king) ?? sim.king(w.king); if (w.art) { sim.log('cultura', `Se pierde la última copia de «${w.t}»: ${why}.`, 2, { set, k: k ? [k.id] : [] }); return; } if (k) note(sim, k, 'perdida', `Se pierde la última copia de «${w.t}», de ${w.name}: ${why}.`, 2, { set });
}
/** Vida mensual de los libros: copias, caravanas, pérdidas y traducciones. */
export function worksMonth(sim: Sim): void {
  const { rng, st } = sim; for (const w of st.texts) {
    if (w.lost) continue; for (const id of [...w.at]) { const s = sim.setts.get(id); if (!s || s.dead) drop(sim, w, id, `cayó ${s?.name ?? 'la ciudad'}`); else if (!shelf(sim, s)) drop(sim, w, id, `ardió o se cerró la biblioteca de ${s.name}`); } if (w.lost || w.art || w.at.length >= 12) continue;
    const s = sim.sett(rng.pick(w.at)); if (!s) continue; const k = sim.king(s.kingdom); if (!k || !hasTech(k, 'escritura')) continue; const uni = k.legal.mind.inst.some((i) => i.k === 'universidad' && i.set === s.id);
    if (!rng.chance(0.02 * (hasTech(k, 'imprenta') ? 3 : 1) * (uni ? 1.8 : 1) * (w.k === 'digesto' || w.k === 'instituta' ? 1.5 : 1))) continue;
    const near = sim.livingSetts().filter((t) => !w.at.includes(t.id) && !w.ban.includes(t.kingdom) && shelf(sim, t) && (t.kingdom === k.id || st.routes.some((r) => sim.tick - r.last < TPY && ((r.a === s.id && r.b === t.id) || (r.b === s.id && r.a === t.id))) || st.orgs.some((o) => o.id === w.org && !o.dead && t.bench === o.id))); if (!near.length) continue; const t = rng.pick(near); if (t.kingdom === s.kingdom || rng.chance(0.45)) carry(sim, w, s, t);
  }
}
/** Lleva una copia a otra ciudad. A un pueblo de otra cultura llega traducida, y la traducción es otra obra. */
export function carry(sim: Sim, w: Work, from: Settlement, to: Settlement): void {
  if (w.at.includes(to.id)) return; const k = sim.king(to.kingdom), first = w.k === 'traduccion' ? w.base : w.id; if (k && from.kingdom !== to.kingdom && from.culture !== to.culture && w.king !== k.id && ['tratado', 'digesto', 'instituta', 'dictamen', 'traduccion'].includes(w.k)) {
    const had = sim.st.texts.find((q) => q.k === 'traduccion' && q.base === first && q.king === k.id); if (had) { if (!had.lost && !had.at.includes(to.id)) had.at.push(to.id); return; }
    const p = sim.mem(to.id).filter((q) => !q.dead && (q.job === 'jurista' || q.job === 'filósofo' || q.job === 'investigador')).sort((a, b) => b.skills[S.LORE] - a.skills[S.LORE])[0]; if (p) { publish(sim, k, to, p, 'traduccion', `${strip(w.t)}, en la lengua de ${k.base}`, w.con, { base: first, org: w.org, says: w.says }); return; }
  } w.at.push(to.id);
}
/** Quien gobierna manda retirar una obra. Las copias que estén en otro reino se salvan. */
export function ban(sim: Sim, k: Kingdom, w: Work): number { if (!w.ban.includes(k.id)) w.ban.push(k.id); let n = 0; for (const id of [...w.at]) if (sim.sett(id)?.kingdom === k.id && sim.rng.chance(0.75)) { drop(sim, w, id, `${k.name} mandó quemarla`); n++; } return n; }
/** Alguien excava una ruina y encuentra lo que quedó. */
export function unearth(sim: Sim, set: number, p: Person): Work | undefined {
  const w = sim.st.texts.find((q) => q.lost && q.hid === set); if (!w) return; const k = sim.kingOf(p), home = [sim.sett(p.set), ...(k ? sim.livingSetts(k.id) : [])].find((s) => shelf(sim, s)); if (!k || !home) return;
  return recover(sim, w, k, home, `${fullName(p)} vuelve de las ruinas de ${sim.setts.get(set)?.name ?? 'una ciudad perdida'} con «${w.t}», de ${w.name}, perdida desde el año ${yearOf(w.lost)}`);
}
export function recover(sim: Sim, w: Work, k: Kingdom, s: Settlement, text: string): Work { w.lost = 0; w.hid = 0; w.found = sim.tick; w.ban = w.ban.filter((q) => q !== k.id); w.at = [s.id]; if (w.art) { sim.log('cultura', `${text}.`, 3, { set: s.id, k: [k.id] }); return w; } note(sim, k, 'obra', `${text}.`, 3, { set: s.id }); return w; }
