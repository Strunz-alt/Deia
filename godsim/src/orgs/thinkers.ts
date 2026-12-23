import { TPY } from '../core/calendar';
import { fullName, relate } from '../entities/life';
import { propose } from '../law/reform';
import { LAW } from '../law/catalog';
import { has, possible } from '../law/legal';
import { factionOf } from '../law/factions';
import { THOUGHT } from '../law/schools';
import { hasBuilding } from '../economy/buildings';
import { setGov, GOVS } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { P, S, type Government, type Kingdom, type Org, type Person, type Settlement } from '../sim/state';
import { chron, close, folk, heir, like, living, newOrg, orgById } from './orgs';

/**
 * Escuelas filosóficas como organizaciones. Cada una defiende una idea del gobierno y de la ley, forma discípulos en varias
 * ciudades, escribe obras, discute con las demás y aconseja, incomoda o derriba a quien manda. Puede sobrevivir a su reino.
 */
export interface Creed { gov: Partial<Record<Government, number>>; law: Record<string, number>; says: string }
export const CREEDS: Record<string, Creed> = {
  estoica: { says: 'Quien gobierna está sujeto a la misma razón que los demás.', gov: { republica: 2, monarquia: 1, dictadura: -2, oligarquia: -1 }, law: { limite_const: 2, igualdad: 1, derecho_guerra: 1, manumision: 1, ec_austero: 1, resp_judicial: 1, prisioneros: 1 } },
  hedonista: { says: 'El Estado existe para que la gente viva tranquila.', gov: { 'ciudad-estado': 2, democracia: 1, imperio: -2, teocracia: -2, dictadura: -1 }, law: { descanso: 2, tolerancia: 2, mat_libre: 1, jornada: 1, ec_laissez: 1, serv_militar: -2, deberes_rel: -2, toque_queda: -1 } },
  legista: { says: 'Sin ley pareja y mando firme no hay pueblo, hay multitud.', gov: { imperio: 2, monarquia: 2, dictadura: 1, democracia: -2, tribu: -2, confederacion: -2 }, law: { codificacion: 2, publicidad: 2, tes_central: 2, carrera_adm: 2, auditoria: 1, pena_muerte: 1, autonomia: -2, privilegios: -1 } },
  humanista: { says: 'Toda persona tiene una dignidad que ningún gobierno le dio.', gov: { democracia: 3, republica: 2, dictadura: -3, oligarquia: -2, imperio: -1 }, law: { igualdad: 3, esclav_prohib: 3, manumision: 2, presuncion: 2, defensa_letrada: 2, ciud_universal: 2, pena_muerte: -2, corporales: -2, esclav_hered: -3, talion: -1 } },
  naturalista: { says: 'Se gobierna mejor cuando se entiende el mundo.', gov: { republica: 1, 'ciudad-estado': 2, teocracia: -2 }, law: { mecenazgo: 3, catedra_libre: 3, sanidad: 2, patentes: 1, veda: 1, cultos_prohib: -2, magia_prohib: -1 } },
  escolastica: { says: 'La ley humana sólo vale si refleja la divina.', gov: { teocracia: 3, monarquia: 1, democracia: -1 }, law: { deberes_rel: 2, t_diezmo: 2, jueces_sacer: 2, ex_relig: 2, int_prohib: 2, tolerancia: -1, cultos_prohib: 1 } },
  marcial: { says: 'Una ciudad vale lo que están dispuestos a hacer por ella.', gov: { imperio: 2, dictadura: 2, monarquia: 1, democracia: -1 }, law: { instruccion: 3, serv_militar: 2, f_militar: 2, ciud_militar: 2, fronteras: 1, botin: 1 } },
};
const TITLES: Record<string, string[]> = { estoica: ['Cartas a quien manda', 'Sobre la firmeza'], hedonista: ['El jardín y la plaza', 'Elogio de la calma'], legista: ['Tratado del orden', 'Los dos resortes del mando'], humanista: ['Sobre la dignidad', 'Diálogo del juez y el esclavo'], naturalista: ['Historia de las cosas vivas', 'Las causas del viento'], escolastica: ['Suma de las leyes', 'La ciudad y el templo'], marcial: ['El deber', 'Conversaciones de cuartel'] };
export const creedOf = (sim: Sim, p: Person): Org | undefined => { const o = orgById(sim, p.creed); return o && !o.dead ? o : undefined; };
export const townsOf = (sim: Sim, o: Org): Settlement[] => sim.livingSetts().filter((s) => s.school === o.id);

/** Peso de una escuela en un reino, 0-1: las ciudades donde enseña y los cargos que ocupan sus discípulos. */
export function influence(sim: Sim, k: Kingdom, o: Org): number {
  let pop = 0, all = 0, posts = 0, seats = 0; const count = (id: number, w: number) => { const p = sim.person(id); if (!p || p.dead) return; seats += w; if (p.creed === o.id) posts += w; };
  for (const s of sim.livingSetts(k.id)) { all += s.pop; if (s.school === o.id) pop += s.pop; count(s.mayor, 2); for (const id of s.city.council) count(id, 1); for (const id of s.judges) count(id, 1); } count(k.ruler, 5); return Math.min(1, (all ? (pop / all) * 0.5 : 0) + (seats ? (posts / seats) * 0.8 : 0));
}
export const strongest = (sim: Sim, k: Kingdom): [Org, number] | null => { let b: [Org, number] | null = null; for (const o of living(sim, 'escuela')) { const v = influence(sim, k, o); if (v > 0.05 && (!b || v > b[1])) b = [o, v]; } return b; };
/** Cuánto empuja a alguien su escuela, o la de su ciudad, a favor o en contra de una ley. */
export function creedLean(sim: Sim, p: Person, law: string): number { const own = creedOf(sim, p), t = own ?? orgById(sim, sim.sett(p.set)?.school); return t && !t.dead ? (CREEDS[t.idea]?.law[law] ?? 0) * (own ? 11 : 3) : 0; }

const lore = (p: Person) => p.skills[S.LORE] + p.fame * 0.4;
/** La academia de una ciudad toma una corriente: se suma a la escuela que ya la enseña cerca, revive una olvidada o funda la suya. */
export function adopt(sim: Sim, s: Settlement, head: Person, idea: string): Org {
  const { rng } = sim, had = creedOf(sim, head); let o = had?.idea === idea ? had : living(sim, 'escuela').find((q) => q.idea === idea && folk(sim, q).some((p) => p.set === s.id)); if (!o) o = living(sim, 'escuela').find((q) => q.idea === idea && townsOf(sim, q).some((t) => t.kingdom === s.kingdom));
  if (!o) { const old = sim.st.orgs.find((q) => q.kind === 'escuela' && q.dead && q.idea === idea && q.works.length); if (old && rng.chance(0.6)) { old.dead = 0; old.set = s.id; old.head = head.id; old.rep = 25; o = old; chron(sim, o, `${fullName(head)} encuentra «${old.works[0].t}» en ${s.name} y vuelve a enseñarla.`); sim.log('cultura', `${fullName(head)} revive en ${s.name} la ${o.name}, olvidada hacía años.`, 3, { set: s.id, who: [head.id] }); } }
  if (!o) { o = newOrg(sim, 'escuela', `Escuela ${THOUGHT[idea].name.toLowerCase()} de ${s.name}`, s.id, head, idea); chron(sim, o, `${fullName(head)} la funda en la academia de ${s.name}.`); }
  if (s.school !== o.id && o.log.length > 1) chron(sim, o, `Empieza a enseñarse en ${s.name}.`); s.school = o.id; enrol(o, head); return o;
}
function enrol(o: Org, p: Person): void { p.creed = o.id; if (!o.men.includes(p.id)) o.men.push(p.id); }
/** Vida mensual de una escuela: maestros, discípulos, obras, viajes y polémicas. */
export function creedMonth(sim: Sim, o: Org): void {
  const { rng } = sim, towns = townsOf(sim, o), was = o.head; o.men = o.men.filter((id) => sim.person(id)?.creed === o.id); const head = heir(sim, o, lore, 'a la cabeza');
  if (!head || (!towns.length && !o.men.length)) { o.dead = 0; for (const s of towns) s.school = 0; close(sim, o, o.works.length ? 'Nadie la enseña ya. Quedan sus libros.' : 'Se apaga sin dejar nada escrito.'); sim.log('cultura', `Se apaga la ${o.name}.`, 2, { set: o.set }); return; }
  if (was !== head.id && towns.length) o.set = towns.some((t) => t.id === head.set) ? head.set : towns[0].id; const rich = o.patron && sim.king(o.patron); if (rich && !rich.dead && rich.treasury > 4) { rich.treasury -= 0.4; o.gold += 0.4; o.inc += 0.4; } o.gold = Math.max(0, o.gold - 0.05 * towns.length); o.rep += (Math.min(90, 12 + lore(head) * 0.5 + o.works.length * 5 + (o.patron ? 10 : 0)) - o.rep) * 0.05;
  for (const s of towns) {
    if (!hasBuilding(sim, s, 'academia')) { s.school = 0; chron(sim, o, `Pierde su academia en ${s.name}.`); continue; }
    const free = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.master && !p.creed), n = o.men.filter((id) => sim.person(id)?.set === s.id).length; if (n >= Math.max(3, s.adults * 0.12) || !free.length || !rng.chance(0.25 + o.rep / 220)) continue;
    const fit = THOUGHT[o.idea].fit, q = free.reduce((a, b) => (fit(b) + b.pers[P.CUR] + b.skills[S.LORE] * 0.8 > fit(a) + a.pers[P.CUR] + a.skills[S.LORE] * 0.8 ? b : a)); enrol(o, q); if (q.skills[S.LORE] < 70) q.skills[S.LORE] += 2; relate(q, head.id, 12); if (q.bio.length < 45) sim.bio(q, `Entró como ${q.sex ? 'discípulo' : 'discípula'} en la ${o.name}.`);
  }
  if (head.skills[S.LORE] > 45 && o.works.length < 6 && rng.chance(0.012 + (o.gold > 4 ? 0.012 : 0))) { const t = TITLES[o.idea][o.works.length % TITLES[o.idea].length] + (o.works.length >= TITLES[o.idea].length ? `, libro ${o.works.length}` : ''); o.works.push({ t, s: CREEDS[o.idea].says, by: head.id, y: sim.tick }); head.fame += 12; o.rep = Math.min(100, o.rep + 6); chron(sim, o, `${fullName(head)} escribe «${t}».`); sim.bio(head, `Escribió «${t}».`); sim.log('cultura', `${fullName(head)} escribe «${t}», que circula entre las academias.`, 2, { who: [head.id], set: head.set }); }
  // Un discípulo que vive donde enseña otra escuela la desafía. Gana quien sabe más y tiene más prestigio, y la ciudad cambia de maestros.
  const away = folk(sim, o).filter((p) => { const s = sim.sett(p.set); return s && s.school !== o.id && !!hasBuilding(sim, s, 'academia'); }); if (away.length && rng.chance(0.05)) {
    const p = away.reduce((a, b) => (lore(b) > lore(a) ? b : a)), s = sim.sett(p.set)!, r = orgById(sim, s.school), you = r && folk(sim, r).filter((q) => q.set === s.id).sort((a, b) => lore(b) - lore(a))[0]; if (!r || r.dead || !you) { s.school = o.id; s.thought = o.idea; chron(sim, o, `${fullName(p)} abre cátedra en ${s.name}.`); return; }
    const me = lore(p) + o.rep * 0.6 + rng.float(0, 40), him = lore(you) + r.rep * 0.6 + rng.float(10, 50), won = me > him; like(o, r.id, -8); like(r, o.id, -8); (won ? p : you).fame += 5; relate(p, you.id, -10); const again = o.log.some((e) => sim.tick - e.t < TPY * 8 && e.s.includes(fullName(p)) && e.s.includes('discuten')); const text = `${fullName(p)} y ${fullName(you)} discuten en ${s.name} si ${topic(o, r)}. Gana ${fullName(won ? p : you)}.`; if (!again || won) { chron(sim, o, text); chron(sim, r, text); sim.log('cultura', text, 2, { set: s.id, who: [p.id, you.id] }); } if (won) { s.school = o.id; s.thought = o.idea; } else if (rng.chance(0.4) && p.id !== o.head) { enrol(r, p); chron(sim, r, `${fullName(p)} se convence y se queda.`); }
  }
}
/** Sobre qué no se ponen de acuerdo: la norma que una quiere y la otra rechaza. */
function topic(a: Org, b: Org): string { const A1 = CREEDS[a.idea], B1 = CREEDS[b.idea], l = Object.keys(A1.law).find((id) => (B1.law[id] ?? 0) * A1.law[id] < 0) ?? Object.keys(A1.law)[0]; return `conviene la norma «${LAW[l]?.name ?? l}»`; }

const possibleGov = (sim: Sim, k: Kingdom, g: Government): boolean => { const n = sim.livingSetts(k.id).length; return g === 'imperio' ? n >= 3 : g === 'confederacion' ? n >= 2 : g !== 'tribu'; };
/** El régimen que una escuela pondría hoy en lugar del que hay. */
export function wish(sim: Sim, k: Kingdom, o: Org): [Government, number] { const c = CREEDS[o.idea]; let b: Government = k.gov, v = c.gov[k.gov] ?? 0; for (const [g, n] of Object.entries(c.gov) as [Government, number][]) if (n > v && possibleGov(sim, k, g)) { b = g; v = n; } return [b, v - (c.gov[k.gov] ?? 0)]; }
/** Una vez por mes, la escuela más influyente de cada reino trata con su gobierno. */
export function regimeMonth(sim: Sim, k: Kingdom): void {
  const { rng } = sim, r = sim.person(k.ruler); for (const o of living(sim, 'escuela')) { if (o.patron === k.id && influence(sim, k, o) < 0.04) o.patron = 0; if (o.foe === k.id && rng.chance(0.01)) o.foe = 0; }
  const top = strongest(sim, k); if (!top || !r) return; const [o, v] = top, c = CREEDS[o.idea], head = sim.person(o.head); if (!head) return; const at = c.gov[k.gov] ?? 0, [gov, gain] = wish(sim, k, o), mark = { k: [k.id], who: [head.id, r.id], set: k.capital };
  // Quien gobierna se deja aconsejar por ideas que no lo amenazan.
  if (!r.creed && at >= 0 && v > 0.12 && rng.chance(0.03 + r.pers[P.CUR] / 2500)) { enrol(o, r); o.patron = k.id; o.foe = 0; chron(sim, o, `${fullName(r)}, al frente de ${k.name}, la protege y la escucha.`); sim.log('cultura', `${fullName(r)} se declara ${r.sex ? 'discípulo' : 'discípula'} de la ${o.name}.`, 3, mark); }
  // O la persigue si lo que enseña le quita autoridad. La gente que echa lleva las ideas a otra parte.
  else if (at <= -2 && r.creed !== o.id && v > 0.14 && o.foe !== k.id && !has(k, 'catedra_libre') && rng.chance(0.02 + Math.max(0, r.pers[P.AGR] - 45) / 900)) {
    o.foe = k.id; o.patron = 0; for (const s of sim.livingSetts(k.id)) if (s.school === o.id) { s.school = 0; s.thought = ''; } for (const p of folk(sim, o)) if (sim.sett(p.set)?.kingdom === k.id) p.loyal = Math.max(0, p.loyal - 14); k.legit = Math.max(0, k.legit - 3);
    const to = sim.livingSetts().filter((s) => s.kingdom !== k.id && !sim.atWar(s.kingdom, k.id)).sort((a, b) => Math.hypot(a.x - head.x, a.y - head.y) - Math.hypot(b.x - head.x, b.y - head.y))[0], reg = sim.regions(), out = to && !head.army && !head.office && !head.exp && head.party === 0 && sim.sett(head.set)?.kingdom === k.id && reg[sim.idx(to.x, to.y)] === reg[sim.idx(head.x, head.y)];
    if (out) { head.set = to.id; head.home = 0; head.job = 'ninguno'; head.task = null; head.path = null; o.set = to.id; sim.bio(head, `Desterrado por sus ideas, se instaló en ${to.name}.`.replace('Desterrado', head.sex ? 'Desterrado' : 'Desterrada')); } chron(sim, o, `${fullName(r)} cierra sus academias en ${k.name}${out ? `; ${fullName(head)} se va a ${to.name}` : ''}.`); sim.log('cultura', `${fullName(r)} prohíbe la ${o.name}: enseña que ${c.says[0].toLowerCase()}${c.says.slice(1, -1)}.`, 3, mark); return;
  }
  // Proyectos de ley que nacen en la academia y siguen el trámite de cualquier otro.
  if (rng.chance(0.05 + v * 0.2)) { const l = Object.entries(c.law).filter(([id, n]) => LAW[id] && !o.log.some((e) => sim.tick - e.t < TPY * 6 && e.s.includes(`«${LAW[id].name}»`) && e.s.includes(k.base)) && (n > 0 ? !has(k, id) && possible(sim, k, LAW[id]) : has(k, id))).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]; if (l) { const by = folk(sim, o).find((p) => sim.sett(p.set)?.kingdom === k.id && p.office) ?? (sim.sett(head.set)?.kingdom === k.id ? head : undefined), b = by && propose(sim, k, { law: l[0], op: l[1] > 0 ? 'sancion' : 'derogacion', by: by.id, fac: factionOf(sim, k, by), why: `lo pide la ${o.name}` }); if (b) chron(sim, o, `Lleva al gobierno de ${k.name} un proyecto para ${l[1] > 0 ? 'sancionar' : 'derogar'} «${LAW[l[0]].name}».`); } }
  // Cambio de régimen: con mucho peso y un gobierno sin crédito, o por reforma de quien manda y cree en ella.
  const since = k.reform ?? -9999; if (gov === k.gov || gain < 2 || sim.tick - since < TPY * 8) return; const believer = r.creed === o.id, crisis = v > 0.3 && k.legit < 46; if (!(crisis && rng.chance(0.03 + v * 0.06)) && !(believer && v > 0.35 && rng.chance(0.006))) return;
  k.reform = sim.tick; const old = GOVS[k.gov].label.toLowerCase(); chron(sim, o, `Sus ideas convierten la ${old} de ${k.base} en ${GOVS[gov].label.toLowerCase()}.`); setGov(sim, k, gov, believer && !crisis ? `${fullName(r)} lleva a la práctica lo que enseña la ${o.name}` : `la prédica de la ${o.name} gana la calle y el concejo`); k.legit = Math.min(100, k.legit + 12); for (const p of folk(sim, o)) if (sim.sett(p.set)?.kingdom === k.id) p.loyal = Math.min(100, p.loyal + 15);
}
