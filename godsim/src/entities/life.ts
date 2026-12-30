import { practised } from '../lore/arts';
import { avenged, goalMonth } from '../mind/goals';
import { allegiance, bereave, fadeYear, hearth, mood, remember, settleMemory, tell } from '../mind/memory';
import { comeOfAge } from '../society/classes';
import { lineage, mourn, wed } from '../society/houses';
import { lastOf } from '../news/events';
import { quarrel, startFight } from '../combat/duel';
import { sk } from './practice';
import { AT, bodyMonth, bornTraits, edge, genes, injure, maxLife, pain, psy } from './body';
import { bequeath, quaff } from './items';
import { isDeepWater } from '../world/biomes';
import { manual } from '../player/me';
import { blankGear } from './gear';
import { plague } from '../history/prose';
import { TPY } from '../core/calendar';
import { onRulerDeath } from '../politics/kingdom';
import { hasTech } from '../politics/tech';
import { boon } from '../culture/works';
import type { Sim } from '../sim/sim';
import { P, S, roomy, type Person, type Settlement } from '../sim/state';
import { startMigration } from '../economy/expansion';
import { buildingsOf } from '../economy/buildings';
import { dropAll } from '../economy/storage';
import { familyName, personName, plagueName } from './names';
import { strain } from './adapt';
import { SPECIES, kindred } from './species';
import { blankCivic, ruled } from '../law/types';
import { openCase, temptation } from '../law/crime';
import { bornStatus, dowry, familyMonth, matchScore, mayTakeWife, settleEstate } from '../law/family';

export const g = (p: Person, m: string, f: string) => (p.sex ? m : f);
export const fullName = (p: Person) => `${p.name} ${p.fam}`;
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/** Rasgos innatos: [nombre, probabilidad]. Los divinos (inmortal, bendito, maldito) los otorga el jugador. */
const INNATE: [string, number][] = [['genio', 0.014], ['fortachón', 0.03], ['enfermizo', 0.04], ['longevo', 0.025], ['estéril', 0.03], ['carismático', 0.03], ['ágil', 0.03], ['don arcano', 0.02]];

export interface NewPerson { sp: number; x: number; y: number; ageYears?: number; sex?: 0 | 1; mother?: Person; father?: Person; set?: number; culture?: number; religion?: number; fam?: string }

export function createPerson(sim: Sim, o: NewPerson): Person {
  const { rng } = sim, d = SPECIES[o.sp], sex = o.sex ?? (rng.chance(0.5) ? 1 : 0), ma = o.mother, pa = o.father, src = lineage(sim, ma, pa);
  const pers = d.pers.map((bias, k) => Math.round(clamp(ma && pa ? (ma.pers[k] + pa.pers[k]) / 2 * 0.55 + (50 + bias) * 0.45 + rng.bell() * 34 : 50 + bias + rng.bell() * 45)));
  const traits: string[] = [];
  for (const [t, base] of INNATE) { const pr = t === 'don arcano' ? d.gift : base; if (rng.chance((ma?.traits.includes(t) || pa?.traits.includes(t)) ? pr * 6 : pr)) traits.push(t); }
  const adultPts = o.ageYears && o.ageYears >= d.adult ? 14 : 0;
  const skills = d.skill.map((v, k) => clamp(v + adultPts + rng.int(8) + (k === S.LORE && traits.includes('genio') ? 35 : 0) + (k === S.LEAD && traits.includes('carismático') ? 25 : 0) + (k === S.COMBAT && traits.includes('fortachón') ? 15 : 0)));
  const p: Person = {
    id: sim.id(), name: personName(rng, o.sp, sex), fam: o.fam ?? src?.fam ?? familyName(rng, o.sp), sp: o.sp, sex, born: sim.tick - Math.round((o.ageYears ?? 0) * TPY),
    x: o.x, y: o.y, mother: ma?.id ?? 0, father: pa?.id ?? 0, spouse: 0, children: [],
    set: o.set ?? 0, culture: o.culture ?? 0, religion: o.religion ?? 0, job: 'ninguno', hp: d.hp, hunger: rng.int(30) * Math.sign(d.eat), thirst: rng.int(30) * Math.sign(d.drink), energy: 80, happy: 60,
    pers, traits, skills, rel: [], loyal: 60 + Math.round((pers[P.LOY] - 50) / 3), carry: -1, carryN: 0, bag: [], weapon: 0, armor: 0, ...blankGear(), tool: 0, cloth: o.ageYears ? 20 : 0, gold: 0, xp: {}, past: [], pay: 0,
    task: null, path: null, pi: 0, mp: 0, army: 0, unit: 0, cd: 0, sick: 0, sickT: 0, immune: [], home: ma?.home ?? 0, preg: 0, pregBy: 0, exp: 0,
    bio: [], title: '', fame: 0, kills: 0, dead: 0, cause: '', house: src?.house ?? 0, cls: -1, orig: -1, mem: [], goal: null, aims: [], ...blankCivic(),
  };
  if (traits.includes('don arcano')) p.gift = Math.min(95, 28 + rng.int(48) + Math.round(Math.max(ma?.gift ?? 0, pa?.gift ?? 0) * 0.2));
  roomy(p); p.gen = genes(p.id, p.sp, ma, pa); bornTraits(p.id, traits, ma, pa); p.hp = maxLife(p);
  sim.st.people.push(p); sim.people.set(p.id, p);
  return p;
}

export function hurt(sim: Sim, p: Person, dmg: number, cause: string, by = 0): void {
  if (p.dead) return;
  if (p.traits.includes('bendito')) dmg *= 0.5;
  p.hp -= dmg;
  if (p.hp > 0) { if (p.items && p.hp < 30) quaff(sim, p); return; } if (p.items && p.hp > -25 && quaff(sim, p)) return;
  if (p.traits.includes('inmortal')) { p.hp = 1; return; }
  kill(sim, p, cause, by);
}

export function kill(sim: Sim, p: Person, cause: string, by = 0): void {
  if (p.dead) return;
  const st = sim.st, killer = by ? sim.person(by) : undefined;
  p.dead = sim.tick; p.cause = cause; p.hp = 0; p.task = null; p.path = null;
  st.counters.deaths++; st.counters.byCause[causeKey(cause)] = (st.counters.byCause[causeKey(cause)] ?? 0) + 1;
  dropAll(sim, p);
  const age = Math.floor(sim.age(p));
  sim.bio(p, killer ? `Murió a los ${age} años a manos de ${fullName(killer)} (${cause}).` : `Murió a los ${age} años. Causa: ${cause}.`);
  if (killer) { killer.kills++; killer.fame += p.fame > 30 ? 12 : 1; if (p.fame > 20 || killer.kills === 1 || killer.kills % 5 === 0) sim.bio(killer, `Dio muerte a ${fullName(p)}${killer.kills > 1 ? ` (${killer.kills}.ª víctima)` : ''}.`); }
  const sp = p.spouse ? sim.person(p.spouse) : undefined;
  if (sp) { sp.wives = sp.wives.filter((w) => w !== p.id && !!sim.person(w)); /* Quien murió no hereda el lugar de la esposa principal. */ if (sp.spouse === p.id) sp.spouse = sp.wives.shift() ?? 0; sp.happy = clamp(sp.happy - 25); sim.bio(sp, `${g(sp, 'Enviudó', 'Enviudó')} de ${fullName(p)}.`); }
  // La herencia pasa al cónyuge o a los hijos; la familia recuerda a los asesinos.
  for (const id of p.wives) { const q = sim.person(id); if (q) { q.spouse = 0; q.happy = clamp(q.happy - 20); } }
  const kids = p.children.map((c) => sim.person(c)).filter((q): q is Person => !!q), heirs = [...new Set([...(sp ? [sp] : []), ...kids, ...settleEstate(sim, p)])];
  bequeath(sim, p, heirs);
  if (killer) for (const h of heirs) relate(h, killer.id, -70);
  bereave(sim, p, killer); if (killer) avenged(sim, p, killer, cause); settleMemory(p);
  p.rel = p.rel.slice(0, 6); p.lots = []; p.owe = []; p.wives = [];
  if (p.fame >= 20 || p.title) sim.log('muerte', `Muere ${p.title ? p.title + ' ' : ''}${fullName(p)} a los ${age} años (${cause}).`, p.fame >= 60 ? 3 : 2, { x: p.x, y: p.y, who: [p.id], set: p.set });
  mourn(sim, p, killer); onRulerDeath(sim, p, killer);
}
const causeKey = (c: string) => (c.startsWith('el ataque') ? 'fieras' : c.startsWith('enfermedad') ? 'enfermedad' : c);

export function relate(a: Person, id: number, dv: number): number {
  let r = a.rel.find((q) => q.id === id);
  if (!r) {
    if (a.rel.length >= 10) { let w = 0; for (let k = 1; k < a.rel.length; k++) if (Math.abs(a.rel[k].v) < Math.abs(a.rel[w].v)) w = k; a.rel.splice(w, 1); }
    r = { id, v: 0 }; a.rel.push(r);
  }
  // La inteligencia emocional acerca y la desconfianza demora.
  if (dv > 0) dv = Math.round(dv * (1 + (psy(a, 'emocional') - psy(a, 'desconfianza')) / 260) * 10) / 10; return (r.v = clamp(r.v + dv, -100, 100));
}
export const relLabel = (v: number) => (v >= 70 ? 'Amistad íntima' : v >= 30 ? 'Amistad' : v > -30 ? 'Conocidos' : v > -70 ? 'Rivalidad' : 'Enemistad');

/** Afinidad entre dos personalidades, -1..1. */
export function affinity(a: Person, b: Person): number {
  let d = 0; for (let k = 0; k < 5; k++) d += Math.abs(a.pers[k] - b.pers[k]);
  return 0.55 - d / 190 + (a.religion && a.religion === b.religion ? 0.12 : a.religion && b.religion ? -0.12 : 0) + (a.culture === b.culture ? 0.08 : -0.1) + (a.sp === b.sp ? 0 : kindred(a.sp, b.sp) ? -0.06 : -0.15) - (a.pers[P.AGR] + b.pers[P.AGR] - 100) / 260;
}
export function meet(sim: Sim, a: Person, b: Person): void {
  const dv = Math.round((affinity(a, b) + sim.rng.bell() * 0.45) * 26);
  const was = a.rel.find((r) => r.id === b.id)?.v ?? 0, v = relate(a, b.id, dv); relate(b, a.id, Math.round(dv * 0.9));
  if (was < 70 && v >= 70) { sim.bio(a, `Trabó una amistad íntima con ${fullName(b)}.`); sim.bio(b, `Trabó una amistad íntima con ${fullName(a)}.`); remember(sim, a, 'amigo', { a: b }); remember(sim, b, 'amigo', { a }); }
  if (was > -70 && v <= -70) { sim.bio(a, `Se enemistó a muerte con ${fullName(b)}.`); sim.bio(b, `Se enemistó a muerte con ${fullName(a)}.`); remember(sim, a, 'enemigo', { a: b }); remember(sim, b, 'enemigo', { a }); }
  a.happy = clamp(a.happy + dv / 5); b.happy = clamp(b.happy + dv / 6);
  // En confianza se cuentan las cosas: así un hecho llega a quien no estuvo.
  if (v > 25 && (a.mem.length || b.mem.length) && sim.rng.chance(0.07)) { const old = a.born <= b.born; tell(sim, old ? a : b, old ? b : a); }
  // El trato cotidiano también transmite creencias; quien se propuso predicar insiste.
  const zeal = a.goal?.k === 'fe' ? a : b.goal?.k === 'fe' ? b : null; if (zeal && a.religion !== b.religion && zeal.religion && v > 0 && sim.rng.chance(0.14)) { convert(sim, zeal === a ? b : a, zeal.religion); zeal.goal!.n++; }
  else if (a.religion !== b.religion && sim.rng.chance(0.05) && v > 20) { if (a.pers[P.PIE] > b.pers[P.PIE]) { if (a.religion) convert(sim, b, a.religion); } else if (b.religion) convert(sim, a, b.religion); }
}
export function convert(sim: Sim, p: Person, rel: number): void {
  if (p.religion === rel) return;
  const had = p.religion; p.religion = rel; const r = sim.religion(rel);
  if (r) sim.bio(p, had ? `Abandonó su fe y abrazó ${r.name}.` : `Abrazó la fe de ${r.name}.`);
}

export const kin = (a: Person, b: Person) => a.id === b.mother || a.id === b.father || b.id === a.mother || b.id === a.father || (!!a.mother && a.mother === b.mother) || (!!a.father && a.father === b.father);
/** Una de cada veinte personas busca pareja de su mismo sexo. */
export const sameSex = (p: Person) => p.id % 20 === 7;

/** Quien se casa con alguien de otro pueblo deja el suyo. */
export function moveIn(sim: Sim, p: Person, q: Person): void { const s = sim.sett(p.set)!; sim.bio(q, `Dejó ${sim.sett(q.set)?.name ?? 'su pueblo'} para casarse en ${s.name}.`); remember(sim, q, 'partida', { s: `para casarse en ${s.name}` }); q.set = p.set; q.home = 0; q.path = null; q.job = 'ninguno'; q.task = { k: 'migrar', x: s.x, y: s.y, ph: 0, t: 0, id: s.id, a: 0, b: 0 }; }

function courtship(sim: Sim, p: Person, age: number): void {
  if (manual(sim, p.id)) return;
  const { rng } = sim, m = sim.mem(p.set), d = SPECIES[p.sp]; if (m.length < 2) return;
  for (let k = 0; k < 5; k++) {
    // El último intento mira a los pueblos vecinos del mismo reino: quien se casa afuera, se muda.
    let q = rng.pick(m);
    if (k === 4) { const s = sim.sett(p.set)!, near = sim.st.settlements.filter((o) => !o.dead && o !== s && o.kingdom === s.kingdom && Math.hypot(o.x - s.x, o.y - s.y) < 40); if (!near.length) return; const o = sim.mem(rng.pick(near).id); if (!o.length) return; q = rng.pick(o); if (q.army || q.exp || sim.king(s.kingdom)?.ruler === q.id) return; }
    if (q === p || q.dead || q.spouse || manual(sim, q.id) || q.jail > sim.tick || p.jail > sim.tick || !kindred(q.sp, p.sp) || sameSex(q) !== sameSex(p) || (q.sex === p.sex) !== sameSex(p) || kin(p, q)) continue;
    const qa = sim.age(q); if (qa < d.adult || Math.abs(qa - age) > d.life * 0.2) continue;
    const v = p.rel.find((r) => r.id === q.id)?.v ?? 0;
    if (!rng.chance(0.22 + matchScore(sim, sim.sett(p.set)!, p, q, affinity(p, q)) * 0.5 + v / 150 + (p.goal?.k === 'familia' || q.goal?.k === 'familia' ? 0.12 : 0))) continue;
    if (q.set !== p.set) moveIn(sim, p, q);
    if (p.spouse) { p.wives.push(q.id); q.spouse = p.id; if (p.home) q.home = p.home; relate(p, q.id, 40); relate(q, p.id, 30); sim.bio(p, `Tomó también por esposa a ${fullName(q)}.`); sim.bio(q, `Se casó con ${fullName(p)}, que ya tenía otra esposa.`); dowry(sim, sim.sett(p.set)!, p, q); return; }
    marry(sim, p, q); dowry(sim, sim.sett(p.set)!, p, q); return;
  }
}
export function marry(sim: Sim, p: Person, q: Person): void {
  p.spouse = q.id; q.spouse = p.id; wed(sim, p, q); relate(p, q.id, 55); relate(q, p.id, 55);
  const home = p.home || q.home; if (home) { p.home = home; q.home = home; }
  p.happy = clamp(p.happy + 20); q.happy = clamp(q.happy + 20); remember(sim, p, 'boda', { b: q }); remember(sim, q, 'boda', { b: p });
  sim.bio(p, `Se unió en matrimonio con ${fullName(q)}.`); sim.bio(q, `Se unió en matrimonio con ${fullName(p)}.`);
}

/** Cuánto empuja o frena los nacimientos el momento que vive la ciudad: peste y sitio los cortan; el lugar que dejaron los muertos los alienta mientras haya qué comer. */
export function recovery(sim: Sim, s: Settlement): number { if (s.plague || sim.tick - s.alarm < 20) return 0.6; const lost = 1 - s.pop / Math.max(1, s.peak); return 1 + (s.hungry < 8 && lost > 0.12 ? Math.min(0.5, lost) : 0) + (s.pop < s.housing * 0.9 ? 0.12 : 0); }
/** Comida guardada: la abundancia anima a tener hijos y la escasez los frena. */
export function plenty(s: Settlement): number { const y = s.stock[0] / Math.max(1, s.pop * 2.6 * Math.max(0.05, s.mouths)); return (y > 0.6 ? 1.3 : y > 0.35 ? 1.15 : y > 0.12 ? 0.85 : 0.3) * (s.hungry > 15 ? 0.5 : 1); }
/** Cuánto lugar queda: un pueblo chico, con la despensa llena y tierra de sobra, se casa antes y tiene más hijos. El impulso se apaga al acercarse a lo que la ciudad aguanta con comodidad. */
export function elbow(sim: Sim, s: Settlement): number { return plenty(s) < 1.1 || s.plague || sim.tick - s.alarm < 60 ? 1 : 1 + 0.5 * Math.max(0, 1 - s.pop / (cityComfort(sim, s) * 0.95)); }
/** Tope técnico blando de población total; las especies minoritarias casi no lo sufren. */
export function roomFor(sim: Sim, sp: number): number { const room = Math.max(0, 1 - Math.pow(sim.st.people.length / sim.st.popCap, 3)); return sim.spCount[sp] < sim.st.popCap * 0.12 ? Math.max(room, 0.7) : room; }
/** Probabilidad mensual de concebir; calibrada para 5-7 hijos por mujer fértil en condiciones plenas; las especies longevas compensan sus generaciones lentas. */
function conception(sim: Sim, p: Person, age: number, s: Settlement): void {
  const d = SPECIES[p.sp], pa = sim.person(p.spouse);
  if (d.breed !== 'par' || !pa || SPECIES[pa.sp].breed !== 'par' || pa.sex === p.sex || pa.set !== p.set || age > d.fertEnd || p.traits.includes('estéril') || pa.traits.includes('estéril')) return;
  const window = (d.fertEnd - d.adult) * 12;
  let pr = (12.5 * Math.sqrt(d.fertility) * Math.sqrt(window / 348) / window) * (age < d.adult + (d.fertEnd - d.adult) * 0.45 ? 1.5 : 0.6);
  // Comida, techo, salud y paz: lo que falta frena, lo que sobra ayuda. Después de una guerra o una peste, los que quedan tienen más lugar y más hijos.
  pr *= p.home ? 1 : s.pop > s.housing * 1.25 + 8 ? 0.3 : 0.65; pr *= recovery(sim, s) * plenty(s) * elbow(sim, s) * (1 - strain(s, p.sp) * 0.9);
  pr *= p.children.length > 6 ? 0.35 : 1;
  pr *= roomFor(sim, p.sp);
  if (sim.religion(p.religion)?.virtue === 'fecundidad') pr *= 1.2;
  if (sim.rng.chance(pr)) { p.preg = sim.tick + 90; p.pregBy = pa.id; }
}

function birth(sim: Sim, p: Person): void {
  const pa = sim.anyone(p.pregBy), twins = sim.rng.chance(0.012) ? 2 : 1;
  p.preg = 0; const s = sim.sett(p.set); if (!s || !pa) return;
  for (let k = 0; k < twins; k++) {
    const c = createPerson(sim, { sp: pa.sp !== p.sp && sim.rng.chance(0.5) ? pa.sp : p.sp, x: p.x, y: p.y, mother: p, father: pa, set: p.set, culture: sim.rng.chance(0.7) ? s.culture : p.culture, religion: p.religion || pa.religion });
    p.children.push(c.id); pa.children.push(c.id); sim.st.counters.births++;
    const kk = sim.king(s.kingdom); if (kk) bornStatus(sim, c, p, pa, kk);
    sim.bio(c, `Nació en ${s.name}, ${g(c, 'hijo', 'hija')} de ${fullName(p)} y ${fullName(pa)}${twins > 1 ? ', en un parto de mellizos' : ''}.`);
    remember(sim, p, 'hijo', { b: c, f: p.children.length === 1 ? 1.25 : 0.85 }); if (!pa.dead) remember(sim, pa, 'hijo', { b: c, f: pa.children.length === 1 ? 1.25 : 0.85 });
    if (p.children.length === 1) sim.bio(p, `Tuvo a su primer descendiente, ${c.name}.`);
    if (!pa.dead && pa.children.length === 1) sim.bio(pa, `Tuvo a su primer descendiente, ${c.name}.`);
    const k2 = sim.king(s.kingdom); if (k2 && (k2.ruler === p.id || k2.ruler === pa.id)) sim.log('muerte', `Nace ${fullName(c)}, ${g(c, 'hijo', 'hija')} de quien gobierna ${k2.name}.`, 1, { who: [c.id, p.id, pa.id], set: s.id });
  }
  if (sim.rng.chance(hasTech(sim.kingOf(p), 'medicina') ? 0.003 : 0.012)) kill(sim, p, 'parto');
}

// ------------------------------------------------------------------ enfermedad
export function startEpidemic(sim: Sim, s: Settlement, lethal = 0.1 + sim.rng.next() * 0.3): void {
  const d = { id: sim.id(), name: plagueName(sim.rng), lethal, contagion: 0.25 + sim.rng.next() * 0.35, start: sim.tick, end: 0, deaths: 0, cases: 0 };
  sim.st.diseases.push(d); s.plague = d.id;
  const m = sim.mem(s.id); for (let k = 0; k < Math.min(3, m.length); k++) infect(sim, sim.rng.pick(m), d.id);
  sim.log('epidemia', `Estalla ${plague(d.name)} en ${s.name}.`, 3, { set: s.id, th: `p${d.id}` });
}
export function infect(sim: Sim, p: Person, id: number): void {
  if (p.dead || p.sick || p.immune.includes(id) || p.traits.includes('bendito') || p.traits.includes('inmune')) return;
  const d = sim.st.diseases.find((q) => q.id === id), ill = SPECIES[p.sp].ill; if (!d || !ill || (ill < 1 && !sim.rng.chance(ill))) return;
  p.sick = id; p.sickT = 2 + sim.rng.int(4); d.cases++;
}
function sickness(sim: Sim, p: Person): void {
  const { rng } = sim, d = sim.st.diseases.find((q) => q.id === p.sick); if (!d) { p.sick = 0; return; }
  const med = hasTech(sim.kingOf(p), 'medicina') ? 0.45 : 1, home = sim.sett(p.set), filth = home && home.pop > home.housing * 1.2 ? 1.3 : 1;
  for (let k = 0; k < 3; k++) { const m = sim.mem(p.set); if (m.length > 1) { const q = rng.pick(m); if (rng.chance(d.contagion * filth * (med < 1 ? 0.7 : 1))) infect(sim, q, d.id); } }
  const age = sim.age(p), frail = age < 5 || age > SPECIES[p.sp].life * 0.7 ? 1.8 : 1;
  if (rng.chance(d.lethal * 0.3 * med * frail * SPECIES[p.sp].ill * (home ? 1 + strain(home, p.sp) : 1) * (p.traits.includes('enfermizo') ? 1.6 : 1) * (1 - edge(p, AT.CON) * 1.1))) { d.deaths++; kill(sim, p, `enfermedad: ${d.name}`); return; }
  p.hp = Math.max(5, p.hp - 12); p.energy = Math.max(0, p.energy - 30);
  if (--p.sickT <= 0) { p.sick = 0; p.immune.push(d.id); if (p.immune.length > 8) p.immune.shift(); sim.bio(p, `Sobrevivió a ${plague(d.name)}.`); remember(sim, p, 'peste', { s: plague(d.name) }); }
}

/** Habitantes que una ciudad aloja sin hacinamiento, según su saneamiento y construcción. */
export function cityComfort(sim: Sim, s: Settlement): number {
  const k = sim.king(s.kingdom), n = (t: 'pozo' | 'hospital' | 'taberna' | 'templo' | 'mercado' | 'ayuntamiento' | 'banos') => buildingsOf(sim, s, t).filter((b) => b.lvl).length;
  return (ruled(s, 'limpieza') ? 1.15 : 1) * (ruled(s, 'edificacion') ? 1.1 : 1) * (80 + (hasTech(k, 'construccion') ? 30 : 0) + (hasTech(k, 'ingenieria') ? 50 : 0) + (hasTech(k, 'arquitectura') ? 60 : 0) + (hasTech(k, 'medicina') ? 40 : 0) + n('pozo') * 60 + n('hospital') * 120 + n('taberna') * 70 + n('templo') * 50 + n('mercado') * 30 + n('ayuntamiento') * 60 + n('banos') * 80 + boon(sim, s, 'lugar'));
}

/** Revisión mensual de cada persona: edad, familia, salud, ánimo y rencores. */
export function monthlyPerson(sim: Sim, p: Person): void {
  const { rng, w } = sim, d = SPECIES[p.sp], age = sim.age(p), s = sim.sett(p.set), k = s && sim.king(s.kingdom);
  // Vejez: el riesgo crece de forma exponencial cerca de la esperanza de vida.
  const life = d.life * (p.traits.includes('longevo') ? 1.25 : 1) * (p.traits.includes('vampírico') ? 2 : 1) * (p.traits.includes('bendito') ? 1.15 : p.traits.includes('maldito') ? 0.7 : 1) * (hasTech(k, 'medicina') ? 1.08 : 1);
  if (!p.traits.includes('inmortal')) {
    if (age > life * 0.72 && !sim.st.off.includes('vejez') && rng.chance(0.0025 * Math.exp((age / life - 0.72) * 13))) return kill(sim, p, 'vejez');
    if (age < 2 && d.breed !== 'taller' && d.breed !== 'rito' && rng.chance((hasTech(k, 'medicina') ? 0.002 : 0.0055) * (practised(s, 'partear') ? 0.75 : 1) * (s ? 1 + strain(s, p.sp) * 3 : 1))) return kill(sim, p, 'muerte infantil');
    if (p.traits.includes('enfermizo') && rng.chance(0.0008)) return kill(sim, p, 'dolencia crónica');
    if (p.sick) { sickness(sim, p); if (p.dead) return; }
  }
  const i = sim.idx(p.x, p.y);
  if (w.rad[i] > 30) { hurt(sim, p, w.rad[i] / 6, 'radiación'); if (p.dead) return; if (rng.chance(0.05) && !p.traits.includes('estéril')) { p.traits.push('estéril'); sim.bio(p, 'La radiación le arrebató la posibilidad de tener descendencia.'); } }
  if (w.corr[i] > 90) { p.pers[P.AGR] = clamp(p.pers[P.AGR] + 1); p.happy = clamp(p.happy - 3); }
  // La locura ataca a quien tenga cerca.
  if (p.traits.includes('loco') && !p.jail && rng.chance(0.35)) { let q: Person | undefined; sim.pgrid.near(p.x, p.y, 2, (o) => { if (!q && o !== p && !o.dead) q = o; }); if (q) { if (sim.adult(p) && !p.army && !p.exp && !p.fight && sim.adult(q) && !q.army && !q.exp) startFight(sim, p, q, 'sangre', 'un ataque de locura'); else { const n = 14 + rng.int(26); hurt(sim, q, n, 'un ataque de locura', p.id); injure(sim, q, n, 'golpe', 'un ataque de locura'); } } }
  if (p.preg && sim.tick >= p.preg && !isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) { birth(sim, p); if (p.dead) return; }
  if (!s || !k) return;

  // Ánimo: tiende a un objetivo que depende de la vida concreta de la persona.
  let goal = 52 + (p.home ? 9 : -9) + (p.spouse ? 7 : 0) - s.hungry * 0.35 - (p.sick ? 18 : 0) - k.legal.burden * 45 - (p.master ? 12 : 0) - Math.min(8, p.unpaid) + (p.grain > 6 ? 3 : 0) + (p.religion && p.religion === s.religion ? 5 : 0) - Math.min(26, Math.max(0, s.pop - cityComfort(sim, s)) * 0.16) - (p.thirst > 100 ? 12 : 0) - (p.cloth <= 0 && w.temp[i] + sim.st.climate < 4 ? 5 : 0) + (p.pay > 0.2 ? 2 : 0) - (p.job === 'soldado' && p.pay < 0.05 ? 5 : 0) + p.rel.reduce((a, r) => a + (r.v > 40 ? 3 : r.v < -40 ? -3 : 0), 0) + mood(p);
  if (p.cloth > 0) p.cloth--;
  if (p.culture !== k.culture) goal -= 6;
  if (p.traits.includes('maldito')) goal -= 20; if (p.traits.includes('vampírico')) goal -= 9; if (p.body) goal -= pain(p) * 0.22;
  p.happy = clamp(p.happy + (goal - p.happy) * 0.15);
  p.loyal = clamp(p.loyal + ((k.legit * 0.4 + p.happy * 0.35 + p.pers[P.LOY] * 0.25 + allegiance(p, k.id)) - p.loyal) * 0.06);
  if (p.mem.length && Math.floor(sim.tick / 10) % 12 === p.id % 12) fadeYear(sim, p);

  if (age < d.adult) return; if (age < d.adult + 1 / 12) comeOfAge(sim, p); bodyMonth(sim, p, s); hearth(sim, p); goalMonth(sim, p, s, k); if (p.dead || !p.set || p.set !== s.id) return;
  if (p.jail > sim.tick || p.held > sim.tick) return;
  if (!p.army && !p.exp) { familyMonth(sim, p, s); temptation(sim, p, s, k); if (p.dead || !p.set) return; }
  if (!p.spouse && age < d.life * 0.6 && !p.army && !p.exp) courtship(sim, p, age); else if (p.spouse && !p.army && !p.exp && age < d.life * 0.5 && rng.chance(0.1) && mayTakeWife(sim, s, p)) courtship(sim, p, age);
  else if (p.spouse && !p.sex && !p.preg && !p.army && !p.exp) conception(sim, p, age, s);

  // Asesinatos: exige enemistad mortal, agresividad y cercanía.
  if ((p.pers[P.AGR] > 66 || (p.goal?.k === 'venganza' && p.pers[P.AGR] > 45)) && !p.army && !manual(sim, p.id)) for (const r of p.rel) if (r.v <= -70 && rng.chance(0.012)) {
    const q = sim.person(r.id); if (!q || q.dead || q.set !== p.set || q.army) continue;
    if (rng.chance(0.35 + sk(p, 'sigilo') / 160 + (p.skills[S.COMBAT] - q.skills[S.COMBAT]) / 200)) {
      kill(sim, q, 'asesinato', p.id); s.loyalty = clamp(s.loyalty - 2);
      if (!q.dead) break;
      const crime = sim.log('asesinato', `${fullName(p)} asesina a ${q.title ? q.title + ' ' : ''}${fullName(q)} en ${s.name}.`, q.fame >= 40 ? 4 : 2, { who: [p.id, q.id], set: s.id, th: `a${q.id}`, hid: true, why: [lastOf(sim, 5, (e) => e.type === 'muerte' && e.who.includes(q.id))] });
      openCase(sim, s, k, { crime: 'homicidio', author: p.id, victim: q.id, x: q.x, y: q.y, fact: crime.id }); // Desde acá, que se haga justicia depende de testigos, guardias y jueces.
    } else { startFight(sim, p, q, 'muerte', 'odio viejo'); openCase(sim, s, k, { crime: 'lesiones', author: p.id, victim: q.id, x: q.x, y: q.y }); }
    break;
  }
  if (!p.army && !p.exp && !p.party && !p.fight && p.rel.length) quarrel(sim, p);
  // Hambre o desdicha prolongada: la familia busca otro hogar.
  if ((p.happy < 30 || s.hungry > 60) && !p.army && !p.exp && !p.master && p.forced <= sim.tick && rng.chance(0.09)) startMigration(sim, p, s);
}
