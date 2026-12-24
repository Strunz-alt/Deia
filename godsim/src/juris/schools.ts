import { remember as recall } from '../mind/memory';
import { TPY } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { fullName, relate } from '../entities/life';
import { CATALOG, LAW } from '../law/catalog';
import { codeOf, has, possible } from '../law/legal';
import { factionOf } from '../law/factions';
import { propose } from '../law/reform';
import { CURRENT, leans, mind } from '../law/thought';
import { chron, close, exile, folk, heir, like, living, newOrg, orgById } from '../orgs/orgs';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Org, type Person, type Settlement } from '../sim/state';
import { CONCEPT, knows } from './concepts';
import { ceiling, influenceOf, learn, note, press } from './mind';
import { ban, publish, shelf, worksIn, write } from './works';

/**
 * Escuelas de juristas. Nacen cuando alguien con una idea propia junta discípulos; viven de cátedras, libros, jueces formados
 * y protección; discuten por normas concretas y mueren sin gente. No pertenecen a ningún reino: pueden sobrevivirlo.
 */
export const lore = (p: Person): number => p.skills[S.LORE] + p.fame * 0.4;
const learned = (p: Person): boolean => p.job === 'jurista' || p.job === 'juez' || p.job === 'funcionario';
export const benches = (sim: Sim, o: Org): Settlement[] => sim.livingSetts().filter((s) => s.bench === o.id);
export const schoolOf = (sim: Sim, p: Person): Org | undefined => { const o = orgById(sim, p.jur?.org); return o && !o.dead ? o : undefined; };
/** Abre la vida intelectual de una persona. */
export function scholar(p: Person): NonNullable<Person['jur']> { return (p.jur ??= { cur: mind(p).id, org: 0, master: 0, won: 0, lost: 0, last: 0 }); }
export function enter(sim: Sim, o: Org, p: Person, master: number): void {
  const j = scholar(p), was = orgById(sim, j.org); if (was && was !== o) was.men = was.men.filter((q) => q !== p.id); j.org = o.id; j.cur = o.idea; if (master !== p.id) j.master = master; if (!o.men.includes(p.id)) o.men.push(p.id);
}
/** Peso de una escuela en un reino, 0-1: cátedras, jueces y cargos de su gente. */
export function sway(sim: Sim, k: Kingdom, o: Org): number {
  let pop = 0, all = 0, post = 0, seats = 0; const see = (id: number, w: number) => { const p = sim.person(id); if (!p || p.dead) return; seats += w; if (p.jur?.org === o.id) post += w; }; for (const s of sim.livingSetts(k.id)) { all += s.pop; if (s.bench === o.id) pop += s.pop; for (const id of s.judges) see(id, 2); see(s.mayor, 1); } see(k.ruler, 3); return Math.min(1, (all ? (pop / all) * 0.5 : 0) + (seats ? (post / seats) * 0.7 : 0) + (o.patron === k.id ? 0.1 : 0));
}
/** Cuánta prueba más, o menos, pide un juez formado en cada corriente. */
const BENT: Record<string, number> = { garantismo: 9, racional: 4, critica: 3, positivismo: 3, exegesis: 2, nominalismo: 2, conceptual: 1, sociologico: 1, utilitarismo: -1, teologico: -3, historicismo: -1, decisionismo: -8 };
export const bench = (j: Person): number => (j.jur?.org ? BENT[j.jur.cur] ?? 0 : 0);

export function found(sim: Sim, s: Settlement, p: Person, quiet = false): Org {
  const j = scholar(p), old = sim.st.orgs.find((q) => q.kind === 'derecho' && q.dead && q.idea === j.cur && sim.st.texts.some((w) => w.org === q.id && w.at.includes(s.id)));
  // Si en la ciudad se conservan los libros de una escuela muerta que pensaba igual, se la continúa en vez de empezar de cero.
  if (old) { const w = sim.st.texts.find((q) => q.org === old.id && q.at.includes(s.id))!; old.dead = 0; old.set = s.id; old.head = p.id; old.rep = 26; old.men = []; enter(sim, old, p, p.id); s.bench = old.id; s.juris = old.idea; chron(sim, old, `${fullName(p)} lee «${w.t}» en ${s.name} y vuelve a enseñar sus ideas.`); const k = sim.king(s.kingdom); if (k) note(sim, k, 'escuela', `${fullName(p)} lee «${w.t}» y revive en ${s.name} la ${old.name}.`, 3, { set: s.id, who: [p.id] }); return old; }
  const own = sim.st.orgs.some((o) => o.name === `Escuela de ${s.name}`), o = newOrg(sim, 'derecho', own ? `Escuela de ${fullName(p)}` : `Escuela de ${s.name}`, s.id, p, j.cur); enter(sim, o, p, p.id); s.bench = o.id; s.juris = o.idea; p.fame += 6; const k = sim.king(s.kingdom); chron(sim, o, `${fullName(p)} la funda en ${s.name}. Enseña ${CURRENT[o.idea].name.toLowerCase()}.`); sim.bio(p, `Fundó la ${o.name}.`);
  if (k && !quiet) note(sim, k, 'escuela', `${fullName(p)} funda la ${o.name}. Su doctrina: ${CURRENT[o.idea].desc.split('. ')[0].toLowerCase()}.`, 2, { set: s.id, who: [p.id] }); return o;
}
/** Cada mes, en cada ciudad con escuela de derecho: cátedras, fundaciones, alumnos y libros. */
export function benchMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const { rng } = sim; if (!hasBuilding(sim, s, 'esc_derecho')) { if (s.bench) { const o = orgById(sim, s.bench); if (o && !o.dead) chron(sim, o, `Pierde su cátedra en ${s.name}.`); s.bench = 0; } return; }
  const all = sim.mem(s.id).filter((p) => !p.dead && !p.army && !p.master && sim.adult(p) && learned(p)), jur = all.filter((p) => p.job === 'jurista').sort((a, b) => lore(b) - lore(a) || a.id - b.id), head = jur[0]; let o = orgById(sim, s.bench); if (o && (o.dead || o.idea !== s.juris)) { if (!o.dead) chron(sim, o, `Pierde la cátedra de ${s.name} frente a otra corriente.`); s.bench = 0; o = undefined; }
  if (!head) return; scholar(head);
  if (!o) { const same = living(sim, 'derecho').find((q) => q.idea === s.juris && folk(sim, q).some((p) => p.set === s.id)); if (same) { s.bench = same.id; chron(sim, same, `Gana la cátedra de ${s.name}.`); } else if (s.juris && !schoolOf(sim, head) && head.skills[S.LORE] > 32 && k.legal.mind.con.length && rng.chance(0.03 + head.fame / 1500)) { head.jur!.cur = s.juris; found(sim, s, head); } }
  o = orgById(sim, s.bench); if (o && !o.dead) {
    const mine = o.men.filter((id) => sim.person(id)?.set === s.id).length, free = all.filter((p) => !p.jur?.org); if (free.length && mine < 3 + s.pop * 0.03 && rng.chance(0.16 + o.rep / 400)) { const m = folk(sim, o).filter((p) => p.set === s.id).sort((a, b) => lore(b) - lore(a))[0], p = free.reduce((a, b) => (CURRENT[o!.idea].fit(b) + lore(b) > CURRENT[o!.idea].fit(a) + lore(a) ? b : a)); enter(sim, o, p, m?.id ?? o.head); if (p.skills[S.LORE] < 75) p.skills[S.LORE] += 3; if (m) { relate(p, m.id, 14); recall(sim, p, 'maestro', { a: m, s: 'derecho' }); sim.bio(p, `Estudió derecho con ${fullName(m)} en la ${o.name}.`); } o.gold += 0.05; o.inc += 0.05; }
  }
  if (hasTech(k, 'escritura') && shelf(sim, s)) { const p = jur[rng.int(Math.min(4, jur.length))], j = scholar(p); if (p.skills[S.LORE] > 34 && sim.tick - j.last > TPY * 2 && rng.chance(0.012 + p.skills[S.LORE] / 6000 + (o?.patron ? 0.008 : 0))) { j.last = sim.tick; write(sim, k, s, p); } }
}
/** Sobre qué norma no se ponen de acuerdo dos corrientes: una que rige y a la que una defiende y la otra combate. */
export function quarrel(k: Kingdom, a: string, b: string, skip: (name: string) => boolean = () => false): { law: string; d: number } | undefined { let best: { law: string; d: number } | undefined; for (const l of k.legal.laws) { if (l.off || skip(LAW[l.id].name)) continue; const x = leans(a, l.id), y = leans(b, l.id), d = Math.abs(x - y); if (d >= 5 && (!best || d > best.d)) best = { law: l.id, d }; } return best; }
/** Discusión pública entre dos juristas de escuelas distintas. Quien gana cambia algo: la cátedra, la norma o el modo de leerla. */
export function debate(sim: Sim, k: Kingdom, s: Settlement, p: Person, q: Person, forced?: boolean): boolean {
  const { rng } = sim, a = schoolOf(sim, p), b = schoolOf(sim, q); if (!a || !b || a === b) return false; const m = k.legal.mind, said = (s: string) => m.debates.some((d) => sim.tick - d.t < TPY * 9 && (d.a === a.id || d.b === a.id) && (d.a === b.id || d.b === b.id) && d.what.includes(`«${s}»`)), t = quarrel(k, a.idea, b.idea, said), open = m.con.filter((c) => !said(CONCEPT[c.id].name)), con = open.length ? rng.pick(open).id : '', what = t ? `cómo se entiende «${LAW[t.law].name}»` : `qué es «${con ? CONCEPT[con].name : ''}»`;
  if (!t && !con) return false; const books = (o: Org) => Math.min(20, worksIn(sim, k).filter((w) => w.org === o.id).length * 4), won = forced ?? lore(p) + books(a) + a.rep * 0.4 + rng.next() * 45 > lore(q) + books(b) + b.rep * 0.4 + rng.next() * 45, W = won ? p : q, L = won ? q : p, wo = won ? a : b, lo = won ? b : a; W.jur!.won++; L.jur!.lost++; W.fame += 5; wo.rep = Math.min(100, wo.rep + 5); lo.rep = Math.max(0, lo.rep - 2); like(a, b.id, -7); like(b, a.id, -7); relate(p, q.id, -8); let how = '';
  if (t) { const v = leans(wo.idea, t.law), n = LAW[t.law].name; if (v < 0) { const bill = propose(sim, k, { law: t.law, op: 'derogacion', by: W.id, fac: factionOf(sim, k, W), why: `la ${wo.name} la discutió y ganó` }); if (bill) how = `y pide derogar «${n}»`; else { k.legal.trust = Math.max(0, k.legal.trust - 0.5); how = `y los jueces la leen con más cuidado`; } } else { const c = codeOf(k, LAW[t.law].branch); if (c) { k.legal.codes = k.legal.codes.map((x) => (x === c ? { ...x, coh: Math.min(100, x.coh + 6) } : x)); how = `y su lectura ordena «${c.name}»`; } else { k.legal.trust = Math.min(100, k.legal.trust + 1); how = 'y los jueces adoptan su lectura'; } } } else if (con) { learn(sim, k, con, 4, 'propio'); how = 'y la idea queda más clara'; }
  if (s.bench === lo.id && W.set === s.id && rng.chance(0.4)) { s.bench = wo.id; s.juris = wo.idea; how += `${how ? ', además de quedarse' : 'y se queda'} con la cátedra`; chron(sim, wo, `Gana la cátedra de ${s.name}.`); chron(sim, lo, `Pierde la cátedra de ${s.name}.`); }
  m.debates.push({ t: sim.tick, set: s.id, a: a.id, b: b.id, p: p.id, q: q.id, win: wo.id, what, how }); if (m.debates.length > 40) m.debates.shift(); const text = `${fullName(p)}, de la ${a.name}, y ${fullName(q)}, de la ${b.name}, discuten en ${s.name} ${what}. Gana ${fullName(W)}${how ? ` ${how}` : ''}.`; chron(sim, a, text); chron(sim, b, text); note(sim, k, 'debate', text, 2, { set: s.id, who: [p.id, q.id] }); return true;
}
const HARSH = ['garantismo', 'critica', 'racional'];
/** Vida mensual de una escuela. */
export function schoolMonth(sim: Sim, o: Org): void {
  const { rng } = sim; o.men = o.men.filter((id) => sim.person(id)?.jur?.org === o.id); const was = o.head, head = heir(sim, o, lore, 'a la cabeza'), towns = benches(sim, o);
  if (!head) { const books = sim.st.texts.some((w) => w.org === o.id && !w.lost); for (const s of towns) s.bench = 0; close(sim, o, books ? 'Muere su último jurista. Quedan sus libros.' : 'Muere su último jurista sin dejar nada escrito.'); const k = sim.king(sim.setts.get(o.set)?.kingdom ?? 0); if (k) note(sim, k, 'perdida', `Se apaga la ${o.name}.`, 2, { set: o.set }); return; }
  if (was !== head.id) o.set = head.set || o.set; const home = sim.sett(head.set), k = home && sim.king(home.kingdom), pat = o.patron ? sim.king(o.patron) : undefined; if (pat && !pat.dead && pat.treasury > 4) { pat.treasury -= 0.3; o.gold += 0.3; o.inc += 0.3; } else if (pat?.dead) o.patron = 0; o.gold = Math.max(0, o.gold - 0.04 * towns.length); o.rep += (Math.min(90, 10 + lore(head) * 0.45 + sim.st.texts.filter((w) => w.org === o.id && !w.lost).length * 4 + towns.length * 4) - o.rep) * 0.04;
  // Discípulos en ciudades sin su cátedra: la disputan.
  for (const p of folk(sim, o)) { const s = sim.sett(p.set); if (!s || s.bench === o.id || !hasBuilding(sim, s, 'esc_derecho') || !rng.chance(0.018)) continue; const kk = sim.king(s.kingdom), r = orgById(sim, s.bench), q = r && folk(sim, r).filter((x) => x.set === s.id).sort((a, b) => lore(b) - lore(a))[0]; if (kk && q && r !== o) { debate(sim, kk, s, p, q); return; } if (!q && kk) { s.bench = o.id; s.juris = o.idea; chron(sim, o, `${fullName(p)} abre cátedra en ${s.name}.`); note(sim, kk, 'escuela', `${fullName(p)} abre en ${s.name} una cátedra de la ${o.name}.`, 1, { set: s.id, who: [p.id] }); return; } }
  if (!k || !home) return; const r = sim.person(k.ruler), v = sway(sim, k, o); if (!r) return;
  if (rng.chance(0.02)) { const rivals = living(sim, 'derecho').filter((q) => q !== o && benches(sim, q).some((s) => s.kingdom === k.id)); if (rivals.length) { const b = rng.pick(rivals), q = folk(sim, b).filter((x) => sim.sett(x.set)?.kingdom === k.id).sort((x, y) => lore(y) - lore(x))[0]; if (q) debate(sim, k, home, head, q); } }
  // Un maestro lleva la escuela a otra ciudad del reino que tiene aulas y nadie que enseñe.
  if (rng.chance(0.03 + o.rep / 3000)) { const s = sim.livingSetts(k.id).find((q) => !q.bench && hasBuilding(sim, q, 'esc_derecho') && sim.mem(q.id).some((p) => !p.dead && p.job === 'jurista' && !p.jur?.org)); if (s) { const p = sim.mem(s.id).find((q) => !q.dead && q.job === 'jurista' && !q.jur?.org)!; enter(sim, o, p, head.id); s.bench = o.id; s.juris = o.idea; chron(sim, o, `${fullName(p)} lleva sus enseñanzas a ${s.name}.`); } }
  const threat = HARSH.includes(o.idea) && ['dictadura', 'imperio', 'teocracia', 'monarquia'].includes(k.gov) && !has(k, 'limite_const') && !has(k, 'catedra_libre');
  if (!threat && o.patron !== k.id && o.foe !== k.id && v > 0.2 && rng.chance(0.015 + r.pers[P.CUR] / 5000)) { o.patron = k.id; chron(sim, o, `${fullName(r)} la toma bajo su protección.`); note(sim, k, 'escuela', `${fullName(r)} protege a la ${o.name} y escucha a sus juristas.`, 2, { who: [r.id, head.id] }); }
  else if (threat && v > 0.12 && o.foe !== k.id && rng.chance(0.004 + Math.max(0, r.pers[P.AGR] - 45) / 2500)) { persecute(sim, k, o, r, head); return; }
  if (o.foe === k.id && rng.chance(0.012)) o.foe = 0;
  // Proyectos de ley: lo que la escuela predica y los conceptos del reino vuelven pensable.
  if (o.foe !== k.id && rng.chance(0.03 + v * 0.14)) { const l = CATALOG.map((d) => [d.id, leans(o.idea, d.id)] as const).filter(([id, n]) => Math.abs(n) >= 5 && (n > 0 ? !has(k, id) && possible(sim, k, LAW[id]) : has(k, id)) && !k.legal.done.some((b) => b.law === id && sim.tick - b.end < TPY * 8)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5); if (l.length) { const [id, n] = rng.pick(l), b = propose(sim, k, { law: id, op: n > 0 ? 'sancion' : 'derogacion', by: head.id, fac: factionOf(sim, k, head), why: `lo pide la ${o.name}` }); if (b) chron(sim, o, `Lleva al gobierno de ${k.name} un proyecto para ${n > 0 ? 'sancionar' : 'derogar'} «${LAW[id].name}».`); } }
  // El edicto anual: donde hay pretor, el magistrado publica qué reclamos va a aceptar.
  if (has(k, 'pretor') && rng.chance(0.006) && home.judges.length && shelf(sim, home)) { const j = sim.person(home.judges[0]), con = k.legal.mind.con.filter((c) => CONCEPT[c.id].branch === 'civil' || CONCEPT[c.id].branch === 'procesal').slice(0, 3).map((c) => c.id); if (j && con.length && !sim.st.texts.some((w) => w.by === j.id && w.k === 'edicto')) { publish(sim, k, home, j, 'edicto', `Edicto de ${fullName(j)}`, con, { org: 0, says: 'Los reclamos que el magistrado va a aceptar durante su cargo.' }); learn(sim, k, con[0], 4, 'propio'); } }
}
/** Quien gobierna cierra una escuela, manda quemar sus libros y destierra a su cabeza, que se lleva las ideas a otra parte. */
export function persecute(sim: Sim, k: Kingdom, o: Org, r: Person, head: Person): void {
  o.foe = k.id; if (o.patron === k.id) o.patron = 0; for (const s of sim.livingSetts(k.id)) if (s.bench === o.id) { s.bench = 0; s.juris = ''; } let n = 0; for (const w of sim.st.texts) if (w.org === o.id && !w.lost) n += ban(sim, k, w); for (const p of folk(sim, o)) if (sim.sett(p.set)?.kingdom === k.id) p.loyal = Math.max(0, p.loyal - 12); k.legit = Math.max(0, k.legit - 2); press(k, 'derechos', 4.5, `la persecución de la ${o.name}`); press(k, 'limite', 3, `la persecución de la ${o.name}`);
  const to = exile(sim, k, head), k2 = to && sim.king(to.kingdom); chron(sim, o, `${fullName(r)} cierra sus cátedras en ${k.name}${to ? `; ${fullName(head)} se va a ${to.name}` : ''}.`); note(sim, k, 'escuela', `${fullName(r)} prohíbe la ${o.name}${n ? ` y manda quemar ${n} ${n === 1 ? 'copia' : 'copias'} de sus libros` : ''}.${to ? ` ${fullName(head)} se exilia en ${to.name}.` : ''}`, 3, { who: [r.id, head.id] });
  if (k2 && k2 !== k) { o.set = to!.id; const best = k.legal.mind.con.filter((c) => knows(k2, c.id) * 100 < c.v * 0.4).sort((a, b) => b.v - a.v)[0]; if (best) { learn(sim, k2, best.id, Math.min(ceiling(sim, k2, best.id), best.v * 0.4), 'exilio', head.id, k.id); influenceOf(k2, { t: sim.tick, from: k.id, id: best.id, how: 'exilio', res: 'adoptada' }); note(sim, k2, 'influencia', `${fullName(head)}, exiliado de ${k.name}, enseña en ${to!.name} qué es «${CONCEPT[best.id].name}».`.replace('exiliado', head.sex ? 'exiliado' : 'exiliada'), 2, { set: to!.id, who: [head.id] }); } }
}
