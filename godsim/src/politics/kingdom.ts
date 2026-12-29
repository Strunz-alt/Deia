import { FIELD, answer, grievance, levy, mark, pact, recognise, scar, serious, tired } from './secession';
import { host } from './diplomacy';
import { ignite } from './revolt';
import { squeeze } from '../law/reserves';
import { discover, missing, recoverable, wisdomMonth } from '../lore/realm';
import { blankWis } from '../lore/types';
import { PEOPLE } from '../culture/peoples';
import { COSMO } from '../culture/cosmos';
import { blankRealm } from '../econ/types';
import { remember } from '../mind/memory';
import { claim, claimsYear, crisis, enthrone, royalMatch } from '../society/dynasty';
import { socialYear } from '../society/classes';
import { inherit } from '../juris/mind';
import { dissolve, stand } from '../military/units';
import { boon } from '../culture/works';
import { sk } from '../entities/practice';
import { AT, edge } from '../entities/body';
import { unload } from '../economy/storage';
import { TPY, roman } from '../core/calendar';
import { fullName, g, kill } from '../entities/life';
import { SPECIES } from '../entities/species';
import { hasBuilding } from '../economy/buildings';
import { backing, legalMonth, legalYear } from '../law';
import { elect, regimeOf, ruleOf } from '../law/constitution';
import { openCase } from '../law/crime';
import { provincialLoyalty } from '../law/empire';
import { banish } from '../law/justice';
import { active, fact, has, installRegime } from '../law/legal';
import { blankLegal, type FactionKind } from '../law/types';
import { setJob } from '../economy/labor';
import type { Sim } from '../sim/sim';
import { P, R, S, type Government, type Kingdom, type Person, type Settlement, blankSocial } from '../sim/state';
import { diplomacyYear, power, relOf } from './diplomacy';
import { TECH_BY_ID, available, hasTech, type TechBranch } from './tech';
import { endWarsOf, startWar } from './war';
import { fealty, blankMil, garrison } from './command';

export const GOVS: Record<Government, { name: (b: string) => string; m: string; f: string; legit: number; reach: number; label: string }> = {
  tribu: { name: (b) => `Tribu de ${b}`, m: 'Cacique', f: 'Cacica', legit: 6, reach: 0.6, label: 'Tribu' },
  'ciudad-estado': { name: (b) => `Ciudad-Estado de ${b}`, m: 'Regente', f: 'Regente', legit: 8, reach: 0.7, label: 'Ciudad-Estado' },
  monarquia: { name: (b) => `Reino de ${b}`, m: 'Rey', f: 'Reina', legit: 4, reach: 1, label: 'Monarquía' },
  republica: { name: (b) => `República de ${b}`, m: 'Cónsul', f: 'Cónsul', legit: 10, reach: 0.95, label: 'República' },
  oligarquia: { name: (b) => `Señoría de ${b}`, m: 'Síndico', f: 'Síndica', legit: -4, reach: 0.95, label: 'Oligarquía' },
  imperio: { name: (b) => `Imperio de ${b}`, m: 'Emperador', f: 'Emperatriz', legit: 0, reach: 1.5, label: 'Imperio' },
  confederacion: { name: (b) => `Confederación de ${b}`, m: 'Portavoz', f: 'Portavoz', legit: 8, reach: 1.45, label: 'Confederación' },
  democracia: { name: (b) => `Democracia de ${b}`, m: 'Estratego', f: 'Estratega', legit: 12, reach: 0.8, label: 'Democracia' },
  teocracia: { name: (b) => `Teocracia de ${b}`, m: 'Pontífice', f: 'Suma Sacerdotisa', legit: 5, reach: 1, label: 'Teocracia' },
  dictadura: { name: (b) => `Dictadura de ${b}`, m: 'Dictador', f: 'Dictadora', legit: -6, reach: 1.1, label: 'Dictadura' },
};
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const dynastic = (k: Kingdom) => k.gov === 'monarquia' || k.gov === 'imperio' || k.gov === 'tribu';
export const atWarAny = (sim: Sim, id: number) => sim.st.wars.some((w) => !w.end && (w.a.includes(id) || w.d.includes(id)));
export const heritage = (k: Kingdom) => k.name;

export function createKingdom(sim: Sim, founder: Person, s: Settlement, gov: Government, from?: Kingdom): Kingdom {
  const used = new Set(sim.livingKings().map((q) => q.color)); let color = 0; while (used.has(color)) color++;
  const k: Kingdom = {
    id: (sim.st.kingdoms.at(-1)?.id ?? 0) + 1, name: GOVS[gov].name(s.name), color, sp: founder.sp, founded: sim.tick, dead: 0, ruler: 0, base: s.name, rulers: [], dynasty: founder.fam, house: 0, claims: [], soc: blankSocial(), capital: s.id, gov,
    legit: 62, treasury: 0, eco: blankRealm(), legal: blankLegal(), culture: s.culture, religion: s.religion, techs: from ? { ...from.techs } : {}, wis: { ...blankWis(), keep: from ? Object.fromEntries(Object.keys(from.techs).map((t) => [t, sim.tick])) : {} }, research: '', know: 0, knowTotal: from ? from.knowTotal : 0,
    rel: {}, overlord: 0, tributeTo: 0, tributeUntil: 0, exhaustion: 0, pop: s.pop, peak: s.pop, army: 0, stats: [], mil: blankMil(),
  };
  // Quien se separa conserva las leyes que ya tenía.
  if (from) k.legal.laws = active(from).map((l) => ({ ...l, ex: [...l.ex] }));
  if (from) inherit(sim, from, k);
  sim.st.kingdoms.push(k); sim.kings.set(k.id, k); s.kingdom = k.id; s.status = 'propia'; s.statute = null; s.city.held = 0; installRegime(sim, k, gov, true); fact(sim, k, 'gobierno', from ? `${k.name} se separa de ${from.name} y conserva sus leyes.` : `${k.name} se rige por la costumbre de sus mayores.`);
  sim.log('reino', `Nace ${k.name}` + (from ? `, tras separarse de ${from.name}.` : '.'), from ? 3 : 4, { k: from ? [k.id, from.id] : [k.id], set: s.id, who: [founder.id] });
  crown(sim, k, founder, from ? 'encabeza la secesión' : 'es reconocido como guía');
  return k;
}

export function crown(sim: Sim, k: Kingdom, p: Person, how: string): void {
  const old = sim.anyone(k.ruler); if (old && !old.dead) old.title = '';
  const last = k.rulers.at(-1); if (last && !last.to) last.to = sim.tick;
  k.ruler = p.id; k.rulers.push({ id: p.id, from: sim.tick, to: 0, h: 0 });
  p.title = g(p, GOVS[k.gov].m, GOVS[k.gov].f); p.fame += 45; if (p.office === 'juez') { const q = sim.sett(p.set); if (q) q.judges = q.judges.filter((i) => i !== p.id); } p.office = ''; p.master = 0; p.jail = p.forced = 0; if (p.civ !== 2) p.civ = 1; setJob(sim, p, 'gobernante'); p.exp = 0; k.legal.term = 0;
  if (dynastic(k)) k.dynasty = p.fam; enthrone(sim, k, p);
  const how2 = p.sex ? how : how.replace('reconocido', 'reconocida').replace('elegido', 'elegida').replace('impuesto', 'impuesta').replace('designado', 'designada').replace('aclamado', 'aclamada');
  sim.log('coronacion', `${fullName(p)} ${how2} y gobierna ${k.name} como ${p.title}.`, k.rulers.length === 1 ? 2 : 3, { who: [p.id], k: [k.id], set: k.capital });
  if (k.rulers.length > 1 && !how2.includes('mandato')) fact(sim, k, 'gobierno', `${fullName(p)} ${how2} y gobierna como ${p.title}.`);
  sim.bio(p, `Llegó al gobierno de ${k.name} como ${p.title}.`); remember(sim, p, 'ascenso', { s: `llegó al gobierno de ${k.name}`, f: 1.7 });
}

/** Todos los adultos vivos de un reino. */
function subjects(sim: Sim, k: Kingdom): Person[] {
  const out: Person[] = [];
  for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead && !p.exp && sim.adult(p)) out.push(p);
  return out;
}
const best = <T,>(arr: T[], f: (x: T) => number): T | undefined => { let b: T | undefined, bs = -1e9; for (const x of arr) { const s = f(x); if (s > bs) { bs = s; b = x; } } return b; };
export const charisma = (p: Person) => p.skills[S.LEAD] * 1.1 + p.pers[P.AMB] * 0.4 + p.pers[P.SOC] * 0.3 + p.skills[S.LORE] * 0.2 + p.fame * 0.4 + edge(p, AT.CAR) * 30 + sk(p, 'persuasion') * 0.1;

export function onRulerDeath(sim: Sim, p: Person, killer?: Person): void {
  for (const k of sim.st.kingdoms) if (!k.dead && k.ruler === p.id) {
    const r = k.rulers.at(-1); if (r) r.to = sim.tick;
    k.ruler = 0; k.legit = clamp(k.legit - (killer ? 14 : 5));
    const kk = killer && sim.kingOf(killer); if (kk && kk !== k) relOf(k, kk.id).grudge += 30;
    succession(sim, k, p);
  }
}

/** Legitimidad con la que una herencia no se discute: cuantas más ciudades, más jefes que contentar y más gente a la que recurrir. */
export const contested = (cities: number): number => 62 + Math.min(24, Math.max(0, cities - 3) * 1.5);

/** Traspaso del poder según el régimen. Puede derivar en guerra civil. */
export function succession(sim: Sim, k: Kingdom, prev?: Person): void {
  const all = subjects(sim, k); if (!all.length) return;
  if (!prev) prev = sim.anyone(k.rulers.at(-1)?.id ?? 0);
  const rule = ruleOf(k); if (rule === 'imperial' || k.legal.heirFix) { const h = sim.person(k.legal.heir); k.legal.heir = k.legal.heirFix = 0; if (h && !h.dead && sim.kingOf(h) === k && h.id !== prev?.id) { crown(sim, k, h, `recibe el mando que ${prev ? fullName(prev) : 'el gobierno anterior'} le había confiado`); const setts = sim.livingSetts(k.id), r = prev?.children.map((c) => sim.person(c)).find((q) => q && q !== h && sim.adult(q) && q.pers[P.AMB] > 70 && sim.kingOf(q) === k); if (r && setts.length >= 3 && k.legit < 40 && sim.rng.chance(0.4)) civilWar(sim, k, r, setts); return; } }
  if (rule !== 'elect' && prev) {
    const inK = (q?: Person): q is Person => !!q && !q.dead && sim.kingOf(q) === k;
    const kids = prev.children.map((c) => sim.person(c)).filter(inK).sort((a, b) => a.born - b.born || a.id - b.id);
    const parents = [sim.anyone(prev.mother), sim.anyone(prev.father)];
    const sibs = [...new Set(parents.flatMap((q) => q?.children ?? []))].filter((c) => c !== prev!.id).map((c) => sim.person(c)).filter(inK).filter((q) => sim.adult(q));
    const heir = kids.find((q) => sim.adult(q)) ?? sibs[0] ?? kids[0];
    if (heir) {
      const rival = [...kids, ...sibs].find((q) => q !== heir && sim.adult(q) && q.pers[P.AMB] > 62 && q.pers[P.LOY] < 62);
      const minor = !sim.adult(heir); if (minor) k.legit = clamp(k.legit - 12);
      crown(sim, k, heir, `hereda el mando de ${fullName(prev)}${minor ? ', aún menor de edad,' : ''}`);
      const setts = sim.livingSetts(k.id);
      if (rival && !sim.st.off.includes('rebeliones') && setts.length >= 3 && k.legit < contested(setts.length) && sim.rng.chance(0.45)) civilWar(sim, k, rival, setts); else if (rival) claim(sim, k, rival, 46, `es de la misma sangre que ${fullName(heir)}`);
      return;
    }
    crisis(sim, k, prev, all); return;
  }
  const n = elect(sim, k, prev?.id) ?? best(all, charisma);
  if (n) crown(sim, k, n, k.gov === 'oligarquia' ? 'es designado por las familias ricas' : k.gov === 'teocracia' ? 'es elegido por el sacerdocio' : 'es elegido en asamblea');
}

/** `join`: ciudades que se suman seguro al bando rival. */
export function civilWar(sim: Sim, k: Kingdom, rival: Person, setts: Settlement[], join: Settlement[] = []): void {
  const seat = sim.sett(rival.set) && rival.set !== k.capital ? sim.sett(rival.set)! : setts.filter((s) => s.id !== k.capital).sort((a, b) => a.loyalty - b.loyalty || a.id - b.id)[0];
  if (!seat) return;
  rival.set = seat.id; rival.home = 0;
  sim.log('rebelion', `Guerra civil en ${k.name}: ${fullName(rival)} reclama el gobierno desde ${seat.name}.`, 5, { who: [rival.id, k.ruler], k: [k.id], set: seat.id });
  const nk = createKingdom(sim, rival, seat, k.gov === 'tribu' ? 'monarquia' : k.gov, k);
  for (const s of setts) if (s !== seat && s.id !== k.capital && Math.hypot(s.x - seat.x, s.y - seat.y) < Math.hypot(s.x - sim.setts.get(k.capital)!.x, s.y - sim.setts.get(k.capital)!.y) && sim.rng.chance(0.75)) { s.kingdom = nk.id; s.loyalty = 60; }
  for (const s of join) if (s !== seat && s.kingdom === k.id) { s.kingdom = nk.id; s.loyalty = 60; }
  startWar(sim, nk, k, 'sucesion');
}

/** Un reino sin asentamientos deja de existir. */
export function kingdomFall(sim: Sim, k: Kingdom, by?: Kingdom): void {
  if (k.dead) return;
  k.dead = sim.tick; const r = sim.person(k.ruler); if (r) { r.title = ''; sim.bio(r, `Vio desaparecer ${k.name}.`); } const last = k.rulers.at(-1); if (last && !last.to) last.to = sim.tick;
  const yrs = Math.max(1, Math.round((sim.tick - k.founded) / TPY));
  sim.log('caida', `Cae ${k.name} tras ${yrs} años de existencia${by ? `, ${by.gov === 'tribu' || by.gov === 'republica' ? 'absorbida' : 'absorbida'} por ${by.name}` : ''}. En su apogeo reunió ${k.peak} almas.`, 5, { k: by ? [k.id, by.id] : [k.id], set: k.capital });
  for (const o of sim.st.kingdoms) { if (o.overlord === k.id) o.overlord = 0; if (o.tributeTo === k.id) o.tributeTo = 0; }
  for (const a of sim.st.armies) if (a.kingdom === k.id) { for (const id of a.men) { const p = sim.person(id); if (p) { p.army = 0; p.path = null; } } stand(sim, a); a.men = []; }
  for (const u of sim.st.units) if (u.kingdom === k.id && !u.dead) dissolve(sim, u, `Desaparece con la caída de ${k.name}.`);
  endWarsOf(sim, k);
}

export function setGov(sim: Sim, k: Kingdom, gov: Government, why: string): void {
  if (k.gov === gov) return; const old = k.name; k.gov = gov; k.name = GOVS[gov].name(k.base);
  const r = sim.person(k.ruler); if (r) r.title = g(r, GOVS[gov].m, GOVS[gov].f); installRegime(sim, k, gov);
  const e = sim.log('reino', `${old} se transforma en ${k.name}: ${why}.`, 4, { k: [k.id], set: k.capital, who: r ? [r.id] : [] }); fact(sim, k, 'gobierno', e.s);
}

/** Patente de corso: en guerra, particulares con licencia asaltan una caravana enemiga y dejan parte en el tesoro. */
function privateer(sim: Sim, k: Kingdom): void {
  if (!atWarAny(sim, k.id) || !sim.rng.chance(0.35)) return; const v = sim.st.people.find((p) => !p.dead && p.task?.k === 'comerciar' && p.carryN > 2 && !!p.set && sim.atWar(k.id, sim.sett(p.set)?.kingdom ?? 0)), s = v && sim.sett(v.set), cap = sim.sett(k.capital); if (!v || !s || !cap) return;
  let n = 0; for (const [r, m] of unload(v)) { n += m; cap.fisc[r] += m * 0.5; } if (n > 0) sim.log('economia', `Con patente de ${k.name}, unos corsarios roban una caravana de ${s.name}.`, 1, { set: s.id, k: [k.id, s.kingdom], x: v.x, y: v.y });
}
export function kingdomMonth(sim: Sim, k: Kingdom): void {
  const setts = sim.livingSetts(k.id);
  if (!setts.length) { if (!sim.st.expeditions.some((e) => e.kingdom === k.id)) kingdomFall(sim, k); return; }
  k.pop = setts.reduce((a, s) => a + s.pop, 0); k.peak = Math.max(k.peak, k.pop);
  k.army = sim.st.armies.filter((a) => a.kingdom === k.id).reduce((a, q) => a + q.men.length, 0);
  let cap = setts.find((s) => s.id === k.capital);
  if (!cap) { cap = setts.reduce((a, b) => (b.pop > a.pop ? b : a)); k.capital = cap.id; k.legit = clamp(k.legit - 12); sim.log('reino', `${k.name} traslada su capital a ${cap.name}.`, 3, { k: [k.id], set: cap.id }); }
  let ruler = sim.person(k.ruler); if (!ruler || sim.kingOf(ruler) !== k) { k.ruler = 0; succession(sim, k); ruler = sim.person(k.ruler); }

  // La vida jurídica del mes: instituciones, cuentas, proyectos, votos y conjuras (src/law).
  const c = legalMonth(sim, k); if (k.dead) return; ruler = sim.person(k.ruler);
  if (k.tributeTo && sim.tick > k.tributeUntil) k.tributeTo = 0;
  if (k.treasury > 25 && k.legit < 55 && cap && !atWarAny(sim, k.id) && !squeeze(sim, k)) { k.treasury -= 12; cap.stock[R.GOLD] += 12; k.legit = clamp(k.legit + 5); } // Obras y repartos: el oro queda en la capital.
  // Auxilio: el tesoro da oro al más hambriento para que las caravanas de grano vayan hacia allá (trade.ts).
  const needy = setts.find((s) => s.hungry > 30); if (needy && k.treasury > 10) { k.treasury -= 3; needy.stock[R.GOLD] += 3; }

  if (has(k, 'corso')) privateer(sim, k);
  // Saber: trabajo de investigadores (se suma en jobs.ts) + experiencia cotidiana.
  const gain = k.pop * 0.013 * (has(k, 'mecenazgo') ? 1.6 : 1) + (hasTech(k, 'imprenta') ? k.pop * 0.02 : 0); k.know += gain; k.knowTotal += gain;
  wisdomMonth(sim, k); research(sim, k);

  const lead = ruler ? ruler.skills[S.LEAD] : 0, hungry = setts.reduce((a, s) => a + s.hungry * s.pop, 0) / Math.max(1, k.pop);
  const goal = 36 + lead * 0.35 + GOVS[k.gov].legit + (hasTech(k, 'filosofia') ? 6 : 0) + (hasBuilding(sim, cap, 'palacio') ? 9 : 0) + (hasBuilding(sim, cap, 'senado') ? 5 : 0) + Math.min(12, boon(sim, cap, 'legit')) + (backing(k) - 55) * 0.3 + (k.legal.trust - 50) * 0.2 - Math.min(10, k.legal.crime * k.legal.impunity * 3) - Math.max(0, k.legal.burden - 0.15) * 40 - (c.deficit > 0.4 ? 4 : 0) + (k.religion && ruler?.religion === k.religion ? 6 : -4) - hungry * 0.5 - k.exhaustion * 0.22 + (ruler?.traits.includes('carismático') ? 8 : 0) + (ruler?.traits.includes('bendito') ? 10 : 0);
  k.legit = clamp(k.legit + (goal - k.legit) * 0.03);
  if (!atWarAny(sim, k.id)) k.exhaustion *= 0.97;
}

/** Golpe: lo encabeza el jefe de un bando que venía conspirando. Si fracasa, va a juicio. */
export function coup(sim: Sim, k: Kingdom, ruler: Person, plot: Person, fac: FactionKind): void {
  // Pesa lo que harían los mandos de la capital: sin ellos nadie se sostiene en el poder.
  const cap = sim.sett(k.capital), off = cap ? garrison(sim, k, cap).filter((p) => p.rank) : [], arms = off.length ? off.reduce((a, p) => a + fealty(sim, k, p) * p.rank, 0) / off.reduce((a, p) => a + p.rank, 0) : 45, ok = sim.rng.chance(Math.max(0.08, Math.min(0.92, 0.3 + (50 - k.legit) / 110 + (fac === 'militares' ? 0.18 : 0) + (45 - arms) / 140 + (plot.skills[S.COMBAT] - ruler.skills[S.COMBAT]) / 250)));
  if (!ok) { const e = sim.log('rebelion', `Fracasa una conjura de ${fullName(plot)} contra ${ruler.title} ${fullName(ruler)}.`, 3, { who: [plot.id, ruler.id], k: [k.id], set: k.capital }); fact(sim, k, 'revuelta', e.s); const s = sim.sett(plot.set); if (s) openCase(sim, s, k, { crime: 'rebelion', author: plot.id, suspect: plot.id, victim: ruler.id, ev: 88, x: plot.x, y: plot.y, note: 'un golpe fallido' }); k.legit = clamp(k.legit + 6); return; }
  seize(sim, k, ruler, plot, fac, sim.rng.chance(0.55), `Golpe de Estado en ${k.name}: ${fullName(plot)} derroca a ${ruler.title} ${fullName(ruler)}`);
}
/** Toma del poder consumada: cae quien gobernaba, cambia el régimen según el bando y asume quien encabezó. */
export function seize(sim: Sim, k: Kingdom, ruler: Person, plot: Person, fac: FactionKind, deadly: boolean, tale: string, src = 0): void {
  const e = sim.log('rebelion', `${tale}${deadly ? '. Quien gobernaba muere en el asalto' : ''}.`, 5, { who: [plot.id, ruler.id], k: [k.id], set: k.capital, ...(src ? { th: `c${plot.id}`, why: [src] } : {}) }); fact(sim, k, 'revuelta', e.s);
  sim.bio(ruler, `Fue derrocado del gobierno de ${k.name}.`.replace('derrocado', g(ruler, 'derrocado', 'derrocada'))); remember(sim, ruler, 'traicion', { a: plot, k, s: `le quitó el gobierno de ${k.name}` });
  const gov = regimeOf(k, fac, plot), was = k.gov; ruler.title = ''; if (gov !== was) setGov(sim, k, gov, gov === 'dictadura' ? 'las armas toman el gobierno' : gov === 'teocracia' ? 'el sacerdocio toma el gobierno' : 'unas pocas familias toman el gobierno');
  crown(sim, k, plot, 'toma el poder por la fuerza'); k.legit = 42; for (const f of k.legal.fac) f.plot = 0;
  if (deadly) kill(sim, ruler, 'asesinato', plot.id); else if (sim.rng.chance(0.5)) banish(sim, ruler, k, `Partió al destierro tras perder el gobierno de ${k.name}.`);
}

const BRANCH_LIKES: Record<string, TechBranch> = { mercantil: 'Oficios', artesana: 'Oficios', agraria: 'Sustento', erudita: 'Saber', contemplativa: 'Saber', guerrera: 'Guerra', belicosa: 'Guerra', silvana: 'Sustento', marinera: 'Oficios', nómada: 'Guerra' };
function research(sim: Sim, k: Kingdom): void {
  if (!k.research || k.techs[k.research] !== undefined) {
    const opts = available(k).filter((t) => !missing(sim, k, t)); if (!opts.length) { k.research = ''; return; }
    const val = sim.culture(k.culture)?.values ?? [], hungry = sim.livingSetts(k.id).some((s) => s.hungry > 15), war = atWarAny(sim, k.id);
    k.research = best(opts, (t) => 60 - t.cost * 0.06 + (val.some((v) => BRANCH_LIKES[v] === t.branch) ? 16 : 0) + (t.branch === 'Sustento' && hungry ? 40 : 0) + (t.branch === 'Guerra' && war ? 26 : 0) + (t.id === 'agricultura' ? 45 : 0) + sim.rng.next() * 26)!.id;
  }
  const t = TECH_BY_ID[k.research], cost = techCost(sim, k, k.research);
  if (k.know < cost) return;
  k.know -= cost; k.techs[t.id] = sim.tick; k.research = ''; const back = !!k.wis.gone[t.id];
  const first = !sim.st.kingdoms.some((o) => o !== k && o.techs[t.id] !== undefined);
  const sage = best(subjects(sim, k).filter((p) => p.job === 'investigador'), (p) => p.skills[S.LORE] + p.pers[P.CUR] * 0.3); discover(sim, k, t.id, sage);
  if (sage) { sage.fame += 14; sim.bio(sage, `Sus estudios dieron a ${k.name} el dominio de: ${t.name}.`); }
  sim.log('tecnologia', `${k.name} ${back ? 'vuelve a dominar' : 'domina'} ${t.name}${sage ? ` gracias a ${fullName(sage)}` : ''}${first ? '. Es el primer pueblo del mundo en lograrlo' : ''}.`, first ? 3 : 2, { k: [k.id], set: k.capital, who: sage ? [sage.id] : [] });
}
/** Costo efectivo: aprender de vecinos que ya lo saben es más barato. */
export function techCost(sim: Sim, k: Kingdom, id: string): number {
  let c = TECH_BY_ID[id].cost; const known = Object.keys(k.rel).filter((o) => k.rel[+o].met && k.rel[+o].op > -30 && sim.king(+o)?.techs[id] !== undefined && !sim.king(+o)!.wis.secret.includes(id)).length;
  return Math.round(c * Math.max(0.5, 1 - known * 0.17) * (k.wis.gone[id] ? (recoverable(sim, k, id) ? 0.3 : 0.6) : 1));
}

/** El sacerdocio domina la vida pública. */
const c0 = (k: Kingdom): boolean => (k.legal.fac.find((f) => f.k === 'sacerdotes')?.infl ?? 0) > 0.28 && has(k, 'del_sacros');
export function kingdomYear(sim: Sim, k: Kingdom): void {
  const setts = sim.livingSetts(k.id), { rng } = sim, ruler = sim.person(k.ruler); if (!setts.length || !ruler) return;
  const cap = sim.sett(k.capital); if (cap) { k.culture = cap.culture; if (cap.religion && k.religion !== cap.religion && rng.chance(0.2)) { const r = sim.religion(cap.religion); k.religion = cap.religion; if (r) sim.log('religion', `${k.name} adopta ${r.name} como culto oficial.`, 3, { k: [k.id], set: cap.id, th: `f${r.id}` }); } }
  legalYear(sim, k);
  // Evolución institucional.
  const species = new Set(setts.map((s) => s.sp)).size, val = sim.culture(k.culture)?.values ?? [];
  // Cada cultura tiene una forma de gobierno que le sale sola. La toma al dejar de ser tribu, o más adelante si la que hay no convence, y siempre que el reino dé la talla.
  const tend = PEOPLE[sim.culture(k.culture)?.cosmos ?? '']?.gov, ready = tend && tend !== k.gov && k.pop >= 42 && (tend === 'imperio' ? setts.length >= 4 : tend === 'confederacion' ? setts.length >= 2 : tend === 'ciudad-estado' ? setts.length === 1 : tend === 'teocracia' ? hasBuilding(sim, setts[0], 'templo') : tend === 'dictadura' ? k.pop >= 60 : true);
  if (ready && rng.chance(k.gov === 'tribu' ? 0.3 : k.legit < 45 ? 0.05 : 0.02)) setGov(sim, k, tend, `así se gobierna su gente, ${COSMO[sim.culture(k.culture)!.cosmos].adj}`);
  else if (k.gov === 'tribu' && (!tend || k.pop >= 90) && k.pop >= 42 && rng.chance(0.3)) {
    if (setts.length === 1 && hasTech(k, 'comercio') && k.pop > 60) setGov(sim, k, 'ciudad-estado', 'la ciudad se da leyes propias');
    else if (setts.length >= 3 && (val.includes('silvana') || val.includes('nómada') || val.includes('contemplativa'))) setGov(sim, k, 'confederacion', 'los pueblos acuerdan un consejo común');
    else if (setts.length >= 2 || k.pop > 80) setGov(sim, k, 'monarquia', `${fullName(ruler)} se ciñe la corona`);
  } else if (k.gov === 'ciudad-estado' && setts.length >= 3 && rng.chance(0.4)) setGov(sim, k, hasTech(k, 'escritura') && ruler.pers[P.AMB] < 60 ? 'republica' : 'monarquia', 'la ciudad ya gobierna un territorio');
  else if ((k.gov === 'monarquia' || k.gov === 'republica') && ((setts.length >= 7 && k.pop > 260) || (setts.length >= 5 && species > 1)) && ruler.pers[P.AMB] > 52 && rng.chance(0.25)) setGov(sim, k, 'imperio', `${fullName(ruler)} proclama su dominio sobre muchos pueblos`);
  else if (k.gov === 'imperio' && setts.length <= 3 && rng.chance(0.3)) setGov(sim, k, 'monarquia', 'poco queda de su antigua grandeza');
  else if (k.gov === 'monarquia' && k.legit < 38 && hasTech(k, 'escritura') && rng.chance(0.14)) setGov(sim, k, hasTech(k, 'comercio') && rng.chance(0.45) ? 'oligarquia' : 'republica', 'una revuelta limita el poder de la corona');
  else if (k.gov === 'oligarquia' && k.legit < 32 && rng.chance(0.15)) setGov(sim, k, 'republica', 'el pueblo expulsa a las grandes familias');
  else if ((k.gov === 'republica' || k.gov === 'ciudad-estado') && has(k, 'asamblea') && !has(k, 'senado') && k.pop > 70 && k.legal.stab > 45 && rng.chance(0.12)) setGov(sim, k, 'democracia', 'la asamblea asume todo el gobierno');
  else if (k.gov === 'monarquia' && c0(k) && rng.chance(0.1)) setGov(sim, k, 'teocracia', 'el sacerdocio gobierna en nombre de los dioses');
  else if (k.gov === 'dictadura' && k.legit > 60 && k.legal.stab > 55 && rng.chance(0.08)) setGov(sim, k, ruler.pers[P.AMB] > 60 ? 'monarquia' : 'republica', ruler.pers[P.AMB] > 60 ? `${fullName(ruler)} se ciñe la corona` : `${fullName(ruler)} devuelve el poder a las magistraturas`);
  // Un vasallo fuerte o un señor débil acaban en ruptura.
  const lord = sim.king(k.overlord);
  if (lord?.dead) k.overlord = 0;
  else if (lord && (power(sim, k) > power(sim, lord) * 0.85 || lord.legit < 25) && rng.chance(0.25)) { k.overlord = 0; sim.log('rebelion', `${k.name} rompe su vasallaje con ${lord.name}.`, 4, { k: [k.id, lord.id], set: k.capital }); if (ruler.pers[P.AMB] > 50) { startWar(sim, k, lord, 'independencia'); return; } }
  // Los grandes reinados envejecen con sus gobernantes: aprenden a mandar.
  if (ruler.skills[S.LEAD] < 100 && rng.chance(0.6)) ruler.skills[S.LEAD]++;
  socialYear(sim, k); royalMatch(sim, k); claimsYear(sim, k); if (k.dead || !k.ruler) return; diplomacyYear(sim, k);
}

/** Lealtad mensual de un asentamiento a su reino; por debajo del umbral, se rebela. */
export function settlementPolitics(sim: Sim, s: Settlement, m: Person[]): void {
  const k = sim.king(s.kingdom); if (!k || k.dead) return;
  const tally = (f: (p: Person) => number) => { const c = new Map<number, number>(); for (const p of m) c.set(f(p), (c.get(f(p)) ?? 0) + 1); let b = 0, n = 0; for (const [v, q] of c) if (q > n) { n = q; b = v; } return { b, n }; };
  const rel = tally((p) => p.religion); if (rel.b !== s.religion && (rel.n > m.length * 0.5 || !s.religion)) s.religion = rel.b;
  const cul = tally((p) => p.culture); if (cul.b && cul.n > m.length * 0.55) s.culture = cul.b;
  s.sp = tally((p) => p.sp).b;
  // Asimilación lenta de las minorías culturales.
  for (let n = 0; n < (1 + m.length / 60) * (has(k, 'integracion') && s.conquered ? 3 : 1); n++) { const p = sim.rng.pick(m); if (p.culture !== s.culture && sim.rng.chance(0.12)) p.culture = s.culture; else if (s.culture !== k.culture && s.conquered && sim.rng.chance(0.02)) p.culture = k.culture; }
  const cap = sim.sett(k.capital); if (!cap) return;
  const dist = Math.hypot(cap.x - s.x, cap.y - s.y) / GOVS[k.gov].reach / (has(k, 'caminos_mil') ? 1.2 : 1) / (has(k, 'postas') ? 1.5 : 1), avg = m.reduce((a, p) => a + p.loyal, 0) / m.length;
  const each = has(k, 'ley_pueblos'), tolerant = each || has(k, 'tolerancia') || hasTech(k, 'filosofia');
  const recent = s.conquered ? Math.max(0, 20 - (sim.tick - s.conquered) / TPY * 0.7) : 0;
  const goal = s.id === k.capital ? 90 : 58 + (k.legit - 50) * 0.55 + (avg - 50) * 0.6 - dist * 0.42 - s.hungry * 0.4 - (s.culture !== k.culture ? (each ? 2 : 12) : 0) - (s.religion !== k.religion && s.religion && !tolerant ? (has(k, 'cultos_prohib') ? 16 : 9) : 0) - (s.sp !== k.sp ? 9 : 0) - recent - k.legal.burden * 40 - k.legal.corr * 0.06 + provincialLoyalty(sim, k, s) + scar(sim, s);
  s.loyalty = clamp(s.loyalty + (goal - s.loyalty) * 0.05);
  if (s.id === k.capital || s.loyalty > 22 || sim.st.off.includes('rebeliones') || s.riot || s.pop < 20 || sim.tick - s.alarm < 60 || (s.conquered && sim.tick - s.conquered < TPY * 6) || !sim.rng.chance((0.015 + (22 - s.loyalty) / 400) * (has(k, 'prohib_secesion') ? 0.5 : 1)) || tired(sim, s, k)) return;
  // Con gente para una campaña se alza la ciudad entera; si no, sale a la calle y se juega ahí.
  if (levy(sim, s) >= FIELD) { rebel(sim, s, k, m); return; } if (!ignite(sim, s, k, 'dominio', best(m.filter((p) => sim.adult(p) && !p.army && !p.exp && !p.master && p.hp > 40 && p.id !== k.ruler && p.id !== (sim.st.player?.id ?? -1)), charisma))) s.riot!.heat = Math.max(s.riot!.heat, 45);
}

/** Una ciudad se levanta contra su reino y la corona contesta. `divine`: lo dispuso quien juega, y entonces se va seguro. */
export function rebel(sim: Sim, s: Settlement, k: Kingdom, m = sim.mem(s.id).filter((p) => !p.dead), divine = false): void {
  const lead = best(m.filter((p) => sim.adult(p) && !p.dead && !p.army && !p.exp && p.id !== k.ruler), charisma); if (!lead) return;
  const why = grievance(sim, s, k) || 'las ganas de gobernarse', reply = answer(sim, s, k);
  sim.log('rebelion', `${s.name} se alza contra ${k.name}. La causa: ${why}.`, 4, { set: s.id, k: [k.id], who: [lead.id] }); if (reply === 'autonomia' && !divine) { pact(sim, s, k, lead); return; }
  const nk = createKingdom(sim, lead, s, s.pop > 60 && hasTech(k, 'comercio') ? 'ciudad-estado' : SPECIES[s.sp] && s.pop < 40 ? 'tribu' : 'monarquia', k); mark(sim, s, k, 'abierta');
  s.loyalty = 75; s.conquered = 0; for (const p of m) if (!p.master && p.civ === 0) p.civ = 1; fact(sim, k, 'revuelta', `${s.name} se separa del reino. La causa: ${why}.`);
  for (const o of sim.livingSetts(k.id)) if (o.id !== k.capital && o.loyalty < 34 && Math.hypot(o.x - s.x, o.y - s.y) < 34 && !(o.quit?.foe === k.id && sim.tick < o.quit.calm) && sim.rng.chance(0.6)) { o.kingdom = nk.id; o.loyalty = 65; o.conquered = 0; o.statute = null; o.status = 'propia'; o.city.held = 0; mark(sim, o, k, 'abierta'); sim.log('rebelion', `${o.name} se suma a la rebelión de ${s.name}.`, 3, { set: o.id, k: [nk.id, k.id] }); }
  k.legit = clamp(k.legit - 6); if (reply === 'fuerza' && serious(sim, nk, k) && startWar(sim, nk, k, 'independencia')) return;
  if (reply === 'fuerza') { for (const o of sim.livingSetts(nk.id)) if (o.quit) { o.quit.how = 'negada'; o.quit.end = sim.tick; } const a = relOf(k, nk.id), b = relOf(nk, k.id); a.met = b.met = sim.tick; a.op = Math.min(a.op, -30); a.grudge += 12; sim.log('tratado', `${k.name} no reconoce a ${nk.name}, pero tampoco manda tropa: ${sim.st.off.includes('pactos') || sim.st.off.includes('guerras') ? 'nadie declara la guerra' : host(sim, k) < FIELD ? 'no tiene con qué' : 'no vale una campaña'}.`, 3, { k: [k.id, nk.id], set: s.id }); return; }
  recognise(sim, k, nk); sim.log('tratado', `${k.name} reconoce la independencia de ${nk.name}.`, 3, { k: [k.id, nk.id], set: s.id });
}
export { roman };
