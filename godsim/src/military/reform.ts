import { PEOPLE } from '../culture/peoples';
import { TPY } from '../core/calendar';
import { prose } from '../history/prose';
import { fact, has } from '../law/legal';
import { troops } from '../politics/command';
import { TECH_BY_ID, hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Army, Battle, Kingdom } from '../sim/state';
import { disburse, purse } from './chest';
import { TAL, talents } from './leaders';
import { known } from './battle';
import { FORMS } from './forms';
import { DOC, DOCTRINES, NEEDS, PLANS, ROLE, type Plan } from './tables';
import { clamp, cosmosOf, docOf, living, mixOf, note, roleFor } from './units';

/** Cómo cambia la manera de pelear de un reino: qué puede adoptar, cuánto tarda y qué lo empuja a hacerlo. */
/** Por qué un reino no puede adoptar una doctrina; '' si puede. */
export function docLock(sim: Sim, k: Kingdom, id: string): string {
  const d = DOC[id]; if (!d) return 'no existe'; if (docOf(k).id === id) return 'ya es la suya'; if (k.mil.reform) return 'ya está reformando el ejército'; const t = d.tech.filter((q) => !hasTech(k, q)); if (t.length) return `falta saber ${t.map((q) => TECH_BY_ID[q].name.toLowerCase()).join(' y ')}`; const n = troops(sim, k).length; if (n < d.men) return `hacen falta ${d.men} soldados de carrera y hay ${n}`; const g = Math.round(n * d.gold); if (purse(sim, k) < g) return `cuesta ${g} de oro y hay para ${Math.floor(purse(sim, k))}`; return '';
}
/** La doctrina que mejor va con la cultura del reino, si ya la puede sostener. */
export function natural(sim: Sim, k: Kingdom): string { let c = cosmosOf(sim, k); if (!c) return 'tribal'; c = PEOPLE[c]?.like ?? c; const l = DOCTRINES.filter((d) => d.cults.includes(c) && d.tech.every((t) => hasTech(k, t))).sort((a, b) => a.cults.indexOf(c) - b.cults.indexOf(c) || b.tech.length - a.tech.length); return l[0]?.id ?? 'tribal'; }
const mark = (sim: Sim, k: Kingdom, s: string): void => { k.mil.hist.push({ t: sim.tick, s: prose(s) }); if (k.mil.hist.length > 60) k.mil.hist.shift(); };

export function startReform(sim: Sim, k: Kingdom, id: string, why: string): boolean {
  if (docLock(sim, k, id)) return false; const d = DOC[id], T = troops(sim, k), g = sim.person(k.mil.gen), wit = g ? talents(sim, g) : null; if (!disburse(sim, k, T, Math.round(T.length * d.gold) / Math.max(1, T.length), 'reforma militar')) return false; k.mil.reform = { to: id, t: sim.tick, until: sim.tick + Math.round(d.days * (1.5 - ((wit?.[TAL.ADA] ?? 30) + (wit?.[TAL.PLA] ?? 30)) / 200)), why };
  const e = sim.log('guerra', `${k.name} empieza a reformar su ejército: deja «${docOf(k).name}» por «${d.name}». El motivo: ${why}.`, 3, { k: [k.id], who: g ? [g.id] : [], set: k.capital }); fact(sim, k, 'gobierno', e.s); mark(sim, k, e.s); return true;
}
const low = (s: string) => s[0].toLowerCase() + s.slice(1);
/** La doctrina nueva entra en vigor: la vieja no desaparece, queda como costumbre de una parte de la tropa. */
export function adopt(sim: Sim, k: Kingdom, id: string, quiet = false): void {
  const old = docOf(k), d = DOC[id]; k.mil.mix = old.id !== 'tribal' && old.id !== id ? old.id : ''; k.mil.doc = id; k.mil.docT = sim.tick; k.mil.reform = null; let n = 0;
  for (const u of living(sim, k.id)) if (!u.kind && !u.levy) { const keep = d.mix.some(([r]) => r === u.role) && u.fights > 0; if (!keep) { const r = roleFor(sim, k, u); if (r !== u.role) { u.role = r; n++; if (u.sub && (ROLE[r].unit === 2 || (ROLE[u.sub]?.unit === 1) === (ROLE[r].unit === 1))) { u.sub = ''; u.subs = []; } } u.shift = null; } if (!quiet) { u.disc = clamp(u.disc - 14); u.coh = clamp(u.coh - 8); note(sim, u, `Aprende a pelear de otra manera: ${low(d.name)}.`); } }
  if (!quiet) { const e = sim.log('guerra', `${k.name} pelea ahora con otra doctrina: ${d.name}.${n ? ` ${n} ${n === 1 ? 'unidad cambia' : 'unidades cambian'} de armas.` : ''}`, 3, { k: [k.id], set: k.capital }); mark(sim, k, e.s); }
}

/** Mensual: reforma en marcha, instituciones y aprendizaje de las derrotas. */
export function reformMonth(sim: Sim, k: Kingdom): void {
  const m = k.mil; if (!DOC[m.doc]) { m.doc = natural(sim, k); m.docT = sim.tick; }
  if (m.reform) { if (sim.tick >= m.reform.until) adopt(sim, k, m.reform.to); } else if (sim.rng.chance(0.12)) learn(sim, k);
  // También se aprende en paz, de quien comercia o es aliado y pelea mejor.
  if (sim.rng.chance(0.01)) { const o = sim.livingKings().find((q) => q !== k && (k.rel[q.id]?.ally || k.rel[q.id]?.trade) && docOf(q).drill > docOf(k).drill); if (o) borrow(sim, k, o, 1.5); }
  const sys = armySystem(sim, k); if (sys !== m.sys) { if (m.sys) { const e = `El ejército de ${k.name} pasa a ser otra cosa: ${SYSTEMS[sys][0].toLowerCase()}.`; mark(sim, k, e); fact(sim, k, 'gobierno', prose(e)); } m.sys = sys; }
  m.lore = m.lore.filter((l) => sim.tick - l.t < TPY * 15).slice(-12);
}
/** Piensa en una doctrina mejor. Una derrota sola no alcanza: hace falta que se repita, o que el reino haya aprendido algo nuevo. */
export function learn(sim: Sim, k: Kingdom): boolean {
  const m = k.mil, d = docOf(k), g = sim.person(m.gen) ?? sim.person(k.ruler); if (!g || sim.tick - m.docT < TPY * 3) return false; const lost = m.lore.filter((l) => !l.win && l.t > m.docT), won = m.lore.filter((l) => l.win && l.t > m.docT), ada = talents(sim, g)[TAL.ADA];
  if (lost.length >= 2 && lost.length > won.length && ada > 22) {
    const by = new Map<string, number>(); for (const l of lost) by.set(l.doc, (by.get(l.doc) ?? 0) + 1); const worst = [...by].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0], c = cosmosOf(sim, k);
    const l = DOCTRINES.filter((q) => q.id !== 'tribal' && !docLock(sim, k, q.id)).map((q) => [q, (q.foil.includes(worst) ? 3 : 0) + (q.id === worst ? 2 : 0) + (q.cults.includes(c) ? 1.5 : 0) + (q.drill - d.drill) / 40] as const).filter(([, v]) => v > 1.4).sort((a, b) => b[1] - a[1]); if (!l.length) return false; const q = l[0][0]; return startReform(sim, k, q.id, q.id === worst ? 'las derrotas ante quienes ya pelean así' : `${lost.length} derrotas, la mayoría contra «${DOC[worst].name}»`);
  }
  if (d.id === 'tribal') { const n = natural(sim, k); if (n !== 'tribal' && !docLock(sim, k, n)) return startReform(sim, k, n, 'la hueste vecinal ya no alcanza para un reino que creció'); } return false;
}
/** Copia del otro una sola cosa: una formación, una clase de tropa que se puede enseñar o una maniobra. Lo que depende del cuerpo no se aprende. */
/** Lo que un reino recuerda de cada batalla, con quién fue y cómo peleaba. */
export function borrow(sim: Sim, k: Kingdom, from: Kingdom, weight: number, sure = false): string {
  const g = sim.person(k.mil.gen) ?? sim.person(k.ruler); if (!g || k.mil.arts.length >= 12) return ''; const ada = talents(sim, g)[TAL.ADA] / 100, last = sim.st.armies.find((a) => a.kingdom === from.id)?.last;
  const have = new Set([...docOf(k).forms, ...(mixOf(k)?.forms ?? [])].map((f) => `f${f}`)), l = [...known(from).filter((f) => f > 0 && f !== 5 && !FORMS[f].kin).map((f) => `f${f}`), ...living(sim, from.id).filter((u) => ROLE[u.role]?.lend).map((u) => `r:${u.role}`), ...(last && NEEDS[last] ? [`p:${last}`] : [])].filter((q, i, a) => !have.has(q) && !k.mil.arts.includes(q) && a.indexOf(q) === i); if (!l.length || (!sure && !sim.rng.chance(weight * (0.06 + ada * 0.3)))) return '';
  const q = sim.rng.pick(l); k.mil.arts.push(q); const what = q[0] === 'f' ? `a formar en ${FORMS[+q.slice(1)].say}` : q[0] === 'r' ? `a armar ${ROLE[q.slice(2)].name.toLowerCase()}` : `una maniobra: ${PLANS[q.slice(2) as Plan][0].toLowerCase()}`; const e = sim.log('guerra', `${k.name} aprende de ${from.name} ${what}.`, 2, { k: [k.id, from.id], set: k.capital }); mark(sim, k, e.s); return q;
}
export function lesson(sim: Sim, b: Battle, winner: Kingdom, loser: Kingdom): void {
  if (b.lossA + b.lossD < 6) return; borrow(sim, loser, winner, 1); borrow(sim, winner, loser, 0.35); winner.mil.lore.push({ t: sim.tick, win: true, doc: docOf(loser).id, foe: loser.id }); loser.mil.lore.push({ t: sim.tick, win: false, doc: docOf(winner).id, foe: winner.id });
}

// ------------------------------------------------------------------ institución militar
export const SYSTEMS: Record<string, [string, string]> = {
  milicia: ['Milicia ciudadana', 'Casi nadie vive de las armas: pelean los vecinos y vuelven a su casa.'], leva: ['Leva obligatoria', 'La ley saca gente de cada pueblo. Son muchos, poco entrenados y con ganas de volver.'], feudal: ['Mesnadas feudales', 'Cada señor trae a los suyos, y los suyos le responden a él.'],
  legiones: ['Legiones profesionales', 'Tropa que sirve años, cobra del tesoro y se debe a su general tanto como al reino.'], provincial: ['Ejércitos provinciales', 'Cada provincia sostiene su guarnición. Lejos de la capital, obedecen al gobernador.'], permanente: ['Ejército permanente', 'Soldados de oficio en cada plaza, pagados por el Estado.'], ninguno: ['Sin ejército', 'No hay tropa de carrera ni ley que la convoque.'],
};
/** Tipo de ejército que resulta de las leyes, la doctrina y la gente que hay. No se elige: se construye. */
export function armySystem(sim: Sim, k: Kingdom): string {
  const n = troops(sim, k).length, share = n / Math.max(1, k.pop), towns = sim.livingSetts(k.id).length; if (docOf(k).id === 'feudal' || has(k, 'timar')) return 'feudal'; if (has(k, 'serv_militar') || has(k, 'leva_extra')) return n > 40 && docOf(k).drill > 80 ? 'legiones' : 'leva'; if (n < 4) return n ? 'milicia' : 'ninguno';
  if (docOf(k).drill >= 80 && n >= 16) return 'legiones'; if (towns > 3 && (has(k, 'gob_prov') || has(k, 'autonomia'))) return 'provincial'; return share > 0.035 ? 'permanente' : 'milicia';
}
/** Resumen de la hueste para comparar antes y después. */
export const docOfArmy = (sim: Sim, a: Army): string => { const k = sim.king(a.kingdom); return k ? `${docOf(k).name}${mixOf(k) ? `, con costumbres de «${mixOf(k)!.name}»` : ''}` : ''; };
