import { TPY } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { put, take } from '../economy/storage';
import { ranged } from '../entities/gear';
import { give, make, sell } from '../entities/items';
import { fullName, relate } from '../entities/life';
import { SPECIES } from '../entities/species';
import { has } from '../law/legal';
import { MYTHS, can } from '../myth/bestiary';
import { formParty, home, members, setOut } from '../myth/parties';
import { lairOf, plunder, reveal, theLair } from '../myth/lairs';
import type { Sim } from '../sim/sim';
import { P, R, S, type Contract, type Creature, type Org, type Party, type Person, type Settlement } from '../sim/state';
import { contract, odds, openAt, refund, target } from './contracts';
import { chron, close, folk, heir, like, living, newOrg, orgById } from './orgs';

/** Gremios de aventureros: fundación, rangos, encargos, planes de viaje, reparto del botín, cuentas, competencia y quiebra. */
export const RANKS = ['novato', 'explorador', 'veterano', 'maestro', 'leyenda'] as const;
const NEED: [number, number][] = [[0, 0], [55, 1], [130, 4], [240, 10], [420, 20]];
/** Trayectoria: experiencia, destreza, saber y fama. */
export const score = (p: Person): number => (p.adv?.xp ?? 0) + p.skills[S.COMBAT] * 0.5 + p.skills[S.LORE] * 0.2 + Math.min(120, p.fame) * 0.3;
export function rankOf(p: Person): number { let r = 0; for (let i = 1; i < NEED.length; i++) if (score(p) >= NEED[i][0] && (p.adv?.done ?? 0) + (p.adv?.slain ?? 0) * 0.5 >= NEED[i][1]) r = i; return p.adv ? r : 0; }
/** Reglas internas: cuánto se queda la casa y cuánto pesa el mérito al repartir. */
export const RULES: Record<string, { name: string; desc: string; cut: number; merit: number }> = {
  parejo: { name: 'Partes iguales', desc: 'La casa toma el 15 % y el resto se divide por cabeza.', cut: 0.15, merit: 0 }, merito: { name: 'A cada cual lo suyo', desc: 'La casa toma el 20 % y el resto va según el daño que hizo cada uno.', cut: 0.2, merit: 0.75 }, casa: { name: 'La casa primero', desc: 'La casa toma el 35 %, pero paga equipo y curaciones.', cut: 0.35, merit: 0.3 },
};
const N1 = ['Hermandad', 'Compañía', 'Orden', 'Casa', 'Liga', 'Cofradía'], N2 = ['del Farol', 'de la Espada Rota', 'del Grifo Gris', 'de los Siete Pasos', 'del Cuervo Blanco', 'del Camino', 'de la Última Antorcha', 'del Lobo Tuerto', 'de la Piedra Negra', 'del Mapa Quemado'];
export const guildAt = (sim: Sim, set: number): Org | undefined => living(sim, 'aventureros').find((o) => o.set === set);
export const guildParties = (sim: Sim, o: Org): Party[] => sim.st.parties.filter((a) => a.org === o.id);
const adv = (p: Person) => (p.adv ??= { xp: 0, slain: 0, done: 0, failed: 0, org: 0 });

/** Quien mató algo suma experiencia, y sus compañeros una parte. */
export function credit(sim: Sim, p: Person, c: Creature, a?: Party): void {
  const r = MYTHS[c.sp].rank, n = r * r * (c.lord ? 6 : 3); if (!a) { if (p.adv || r >= 3) { adv(p).xp += n; p.adv!.slain++; } return; }
  for (const q of members(sim, a)) { const share = (a.dmg?.[q.id] ?? 0) / Math.max(1, MYTHS[c.sp].hp); adv(q).xp += n * (0.25 + Math.min(1, share)); if (q === p || share > 0.25) q.adv!.slain++; if (q.skills[S.COMBAT] < 95 && sim.rng.chance(0.15 * r)) q.skills[S.COMBAT]++; } const k = contract(sim, a.job); if (k && k.kind === 'bestia' && k.aim === c.id) win(sim, a, k);
}
export function win(sim: Sim, a: Party, k: Contract): void { if (k.state === 'tomado') { k.state = 'cumplido'; k.end = sim.tick; } void a; }

/** Por qué no se puede fundar un gremio en esa ciudad, o ''. */
export function foundLock(sim: Sim, s: Settlement | undefined): string { const k = s && sim.king(s.kingdom); return !s || s.dead || !k ? 'Esa ciudad ya no existe.' : guildAt(sim, s.id) ? `${s.name} ya tiene un gremio.` : s.pop < 55 ? 'Hacen falta 55 habitantes para sostener un gremio.' : !founder(sim, s) ? 'Nadie en la ciudad tiene fama, mando y oro para fundarlo.' : ''; }
const founder = (sim: Sim, s: Settlement): Person | undefined => sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army && !p.exp && !p.master && !p.office && p.party >= 0 && p.jail <= sim.tick && sim.king(s.kingdom)?.ruler !== p.id && p.id !== s.mayor && p.gold >= 3 && !p.adv?.org && (p.adv?.xp ?? 0) * 0.5 + p.fame + p.skills[S.LEAD] * 0.4 + p.skills[S.COMBAT] * 0.4 + p.pers[P.AMB] * 0.2 > 48 && p.pers[P.COU] > 40).sort((a, b) => score(b) + b.skills[S.LEAD] - score(a) - a.skills[S.LEAD] || a.id - b.id)[0];
export function foundGuild(sim: Sim, s: Settlement): Org | null {
  if (foundLock(sim, s)) return null; const p = founder(sim, s)!, { rng } = sim; let name = ''; for (let i = 0; i < 14; i++) { name = `${rng.pick(N1)} ${rng.pick(N2)}`; if (!sim.st.orgs.some((o) => o.name === name)) break; }
  const o = newOrg(sim, 'aventureros', name, s.id, p, p.pers[P.AMB] > 66 ? 'casa' : p.pers[P.SOC] > 58 ? 'parejo' : 'merito'), put0 = Math.min(p.gold * 0.6, 25); p.gold -= put0; o.gold = put0; adv(p).org = o.id; p.fame += 6; chron(sim, o, `${fullName(p)} la funda en ${s.name} con ${put0.toFixed(1)} de oro propio.`); sim.bio(p, `Fundó la ${name}, gremio de aventureros de ${s.name}.`);
  const a = p.party > 0 ? sim.st.parties.find((q) => q.id === p.party) : undefined; if (a) { a.org = o.id; for (const q of members(sim, a)) join(sim, o, q); } sim.log('criatura', `${fullName(p)} funda en ${s.name} la ${name}, un gremio de aventureros.`, 3, { set: s.id, who: [p.id], k: [s.kingdom] }); return o;
}
export function join(sim: Sim, o: Org, p: Person): void { if (!o.men.includes(p.id)) o.men.push(p.id); const a = adv(p); if (a.org !== o.id) { a.org = o.id; if (p.id !== o.founder) sim.bio(p, `Se anotó como ${RANKS[rankOf(p)]} en la ${o.name}.`); } }

/** Toma un encargo: estudia al enemigo, elige gente, compra remedios y víveres, y sale. */
export function accept(sim: Sim, a: Party, k: Contract, o?: Org): boolean {
  const men = members(sim, a), s = sim.sett(a.from), lead = sim.person(a.leader); if (!s || !lead || k.state !== 'abierto' || men.length < 2) return false; const risk = 1 / Math.max(0.2, odds(sim, men, k)), D = Math.max(Math.abs(k.x - s.x), Math.abs(k.y - s.y)), need = Math.round(men.length * (4 + D / 6)); if (s.stock[R.FOOD] < need * 1.5) return false;
  const roles = Number(men.some((p) => p.shield)) + Number(men.some(ranged)) + Number(men.some((p) => p.magic || p.skills[S.LORE] > 45)), l = k.kind === 'guarida' ? sim.st.lairs.find((q) => q.id === k.aim) : undefined; let potions = 0;
  const purse = o ?? { gold: 0 }; for (let i = 0; i < men.length && purse.gold > 4 && risk > 0.5; i++) { const p = men[i]; if (p.items?.some((q) => q.slot === 'poción')) continue; purse.gold -= 0.8; s.stock[R.GOLD] += 0.8; if (o) o.out += 0.8; give(sim, p, make(sim, { n: 'Poción curativa', mat: 'hierbas', val: 1.2, w: 0.4, p: 1, fem: true, slot: 'poción', eff: { vida: 30 } }, `Comprada en ${s.name}`), 'La recibió'); potions++; }
  a.plan = { prep: Math.min(0.35, lead.skills[S.LORE] / 420 + lead.skills[S.LEAD] / 420 + roles * 0.045 + (l?.known.includes(s.kingdom) ? 0.05 : 0)), risk, potions, food: need }; a.dmg = {}; a.job = k.id; k.state = 'tomado'; k.org = o?.id ?? 0; k.party = a.id;
  setOut(sim, a, men, [k.kind === 'bestia' ? 'cazar' : k.kind, k.aim, k.x, k.y]); const more = Math.max(0, need - men.length * 4); if (more) a.food += take(s, R.FOOD, more); if (o) chron(sim, o, `${a.name} toman un encargo de ${s.name}: ${target(sim, k)}, por ${k.pay.toFixed(1)} de oro.`); return true;
}
/** Un grupo busca encargo que se anime a tomar. Los de un gremio miran también los tableros vecinos. */
export function seek(sim: Sim, a: Party, men: Person[]): boolean {
  const s = sim.sett(a.from)!, o = orgById(sim, a.org), lead = sim.person(a.leader)!, reg = sim.regions(), here = reg[sim.idx(s.x, s.y)], dare = 0.85 - lead.pers[P.COU] / 320 - (o ? 0.05 : 0);
  const l = sim.st.contracts.filter((k) => k.state === 'abierto' && reg[sim.idx(k.x, k.y)] === here && Math.max(Math.abs(k.x - s.x), Math.abs(k.y - s.y)) < (o ? 75 : 50) && (k.set === s.id || (o && sim.sett(k.set) && !sim.atWar(sim.sett(k.set)!.kingdom, s.kingdom)))).map((k) => [k, odds(sim, men, k)] as const).filter(([, v]) => v > dare).sort((x, y) => y[0].pay - x[0].pay || x[0].id - y[0].id);
  for (const [k] of l) { const rival = o && living(sim, 'aventureros').find((q) => q !== o && q.set === k.set && guildParties(sim, q).some((g) => g.goal === 'descanso')); if (o && rival) { like(o, rival.id, -4); like(rival, o.id, -6); if (rival.rep > o.rep + 15) continue; } if (accept(sim, a, k, o)) return true; } return false;
}
/** Cada integrante, parte del reparto entre 0 y 1. */
export function shares(men: Person[], a: Party, merit: number): number[] { const t = men.reduce((n, p) => n + (a.dmg?.[p.id] ?? 0), 0); return men.map((p) => (1 - merit) / men.length + merit * (t ? (a.dmg?.[p.id] ?? 0) / t : 1 / men.length)); }
/** De vuelta en casa: se cobra, se vende, se reparte y se anota. */
export function reckon(sim: Sim, a: Party, men: Person[], s: Settlement): void {
  const o = orgById(sim, a.org), k = contract(sim, a.job), rule = RULES[o?.idea ?? 'merito'], cut = o && !o.dead ? rule.cut : 0, own = new Set(men.map((p) => p.id)); let paid = 0;
  if (k && k.party === a.id) {
    if (k.state === 'cumplido') { paid = k.pay; k.pay = 0; for (const p of men) { adv(p).done++; p.adv!.xp += 6 + k.risk * 2; } if (o) { o.done++; o.rep = Math.min(100, o.rep + 2 + k.risk * 0.6); chron(sim, o, `${a.name} cumplen con ${sim.setts.get(k.set)?.name ?? 'un pueblo perdido'} y cobran ${paid.toFixed(1)} de oro.`); } const by = sim.person(k.by); if (by) for (const p of men) relate(by, p.id, 14); const t = sim.sett(k.set); if (t) for (const p of sim.mem(t.id)) if (sim.rng.chance(0.4)) p.happy = Math.min(100, p.happy + 2); }
    else { for (const p of men) adv(p).failed++; if (o) { o.failed++; o.rep = Math.max(0, o.rep - 4); chron(sim, o, `${a.name} vuelven sin cumplir: ${target(sim, k)}.`); } if (k.state === 'tomado') { if (sim.tick > k.until) refund(sim, k, 'fallido'); else { k.state = 'abierto'; k.party = k.org = 0; } } }
  }
  const pot = a.gold + paid, house = pot * cut; if (o) { o.gold += house; o.inc += house; } const part = shares(men, a, o ? rule.merit : 0.5); men.forEach((p, i) => (p.gold += (pot - house) * part[i] * 0.88)); s.stock[R.GOLD] += (pot - house) * 0.12; a.gold = 0;
  // Lo útil se lo queda quien mejor lo aprovecha; las materias se venden y lo que nadie paga va al depósito del gremio.
  for (const i of a.stash ?? []) {
    if (i.slot && i.slot !== 'poción') { const w = men.map((p, n) => [p, part[n] * 3 + (i.slot === 'libro' ? p.skills[S.LORE] / 30 : 0) + ((i.eff?.arc ?? 0) && p.magic ? 4 : 0) - (p.items?.filter((q) => q.slot === i.slot).length ?? 0) * 1.2] as const).sort((x, y) => y[1] - x[1] || x[0].id - y[0].id)[0][0]; give(sim, w, i, 'Le tocó a'); continue; }
    if (i.slot === 'poción') { give(sim, men.find((p) => !p.items?.some((q) => q.slot === 'poción')) ?? men[0], i, 'Le tocó a'); continue; }
    const got = sell(sim, s.id, i, own); if (got) { if (o) { o.gold += got * cut; o.inc += got * cut; } men.forEach((p, n) => (p.gold += got * (1 - cut) * part[n])); } else if (o && !o.dead) o.items.push(i); else give(sim, men[0], i, 'Se lo quedó');
  }
  a.stash = []; a.job = 0; a.plan = undefined; a.dmg = {}; if (pot > 8) sim.log('criatura', `${a.name} vuelven a ${s.name} con ${Math.round(pot)} de oro${paid ? ' y el encargo cumplido' : ''}.`, 1, { set: s.id, who: [a.leader] });
}
/** El grupo entró a la guarida y ya no queda quien la defienda. */
export function storm(sim: Sim, a: Party, lairId: number): void {
  const l = sim.st.lairs.find((q) => q.id === lairId), s = sim.sett(a.from); if (!l || l.state === 'limpia') { home(sim, a); return; } const { gold, items } = plunder(sim, l, a.name); a.gold += gold; (a.stash ??= []).push(...items); for (const i of items) i.hist.push(`Hallado por ${a.name.replace('Los', 'los')}`); a.fame += 5; for (const p of members(sim, a)) { p.fame += 5; adv(p).xp += 12; }
  const k = contract(sim, a.job); if (k?.kind === 'guarida' && k.aim === l.id) win(sim, a, k); sim.log('criatura', `${a.name} limpian ${theLair(l)}${gold > 1 ? ` y sacan ${Math.round(gold)} de oro` : ''}${items.length ? ` y ${items.length} ${items.length === 1 ? 'objeto' : 'objetos'}` : ''}.`, 3, { x: l.x, y: l.y, who: [a.leader], set: s?.id }); home(sim, a);
}
/** Llegan a la zona que había que reconocer: lo que se encuentra queda en los mapas del reino. */
export function scoutOut(sim: Sim, a: Party): void { const s = sim.sett(a.from), kd = s?.kingdom ?? 0, l = sim.st.lairs.filter((q) => Math.max(Math.abs(q.x - a.x), Math.abs(q.y - a.y)) < 14); for (const q of l) reveal(sim, q, kd); const k = contract(sim, a.job); if (k?.kind === 'explorar' && l.length) win(sim, a, k); if (l.length) sim.log('criatura', `${a.name} encuentran ${theLair(l[0])}.`, 2, { x: l[0].x, y: l[0].y, set: s?.id }); home(sim, a); }
/** Lo que pasa en el camino y nadie planeó. */
export function mishap(sim: Sim, a: Party, men: Person[], lead: Person): void {
  const { rng } = sim, o = orgById(sim, a.org), roll = rng.next(), storm0 = sim.st.storms.some((t) => Math.hypot(t.x - lead.x, t.y - lead.y) < t.r), say = (t: string) => { if (o) chron(sim, o, `${a.name}: ${t}`); };
  if (storm0 || roll < 0.2) { a.food *= 0.7; for (const p of men) if (rng.chance(0.3)) p.energy = Math.max(0, p.energy - 20); say('un temporal les arruina parte de los víveres.'); }
  else if (roll < 0.4) { if (lead.skills[S.LORE] + lead.skills[S.LEAD] < 50) { a.since -= 12; a.food = Math.max(0, a.food - men.length * 1.5); lead.path = null; say('se pierden y gastan días de más.'); } }
  else if (roll < 0.55) { const p = rng.pick(men); p.bleed = Math.max(p.bleed ?? 0, 5); say(`${fullName(p)} se lastima en una caída.`); }
  else if (roll < 0.72) { a.food += men.length * 2; for (const p of men) if (p.skills[S.FIELD] < 60 && rng.chance(0.4)) p.skills[S.FIELD]++; say('cazan y juntan hierbas en el camino.'); }
  else if (roll < 0.86 && men.length > 2) { const p = men.find((q) => q !== lead && (q.rel.find((r) => r.id === lead.id)?.v ?? 0) < -15); if (p) { a.men = a.men.filter((id) => id !== p.id); p.party = 0; p.path = null; p.task = null; relate(p, lead.id, -20); say(`${fullName(p)} discute con ${fullName(lead)} y se vuelve solo.`.replace('solo', p.sex ? 'solo' : 'sola')); } else for (const p of men) for (const q of men) if (p !== q) relate(p, q.id, 2); }
  else { const l = sim.st.lairs.find((q) => q.state === 'habitada' && Math.max(Math.abs(q.x - lead.x), Math.abs(q.y - lead.y)) < 12); if (l) { reveal(sim, l, sim.sett(a.from)?.kingdom ?? 0); say(`dan sin querer con ${theLair(l)}.`); } }
}
/** Rumbo a la guarida: se eligen los que hay que matar primero. */
export const lairTarget = (sim: Sim, a: Party): number => sim.st.creatures.find((c) => c.lair === a.aim && c.hp > 0 && !can(c.sp, 'mar') && lairOf(sim, c))?.id ?? 0;

export function guildMonth(sim: Sim, o: Org): void {
  const s = sim.sett(o.set), { rng } = sim; if (!s) { const t = o.branches.map((id) => sim.sett(id)).find(Boolean); if (t) { o.set = t.id; o.branches = o.branches.filter((b) => b !== t.id); chron(sim, o, `Perdida su sede, la casa se muda a ${t.name}.`); } else { spill(sim, o, 'La ciudad de la sede ya no existe.'); } return; }
  const k = sim.king(s.kingdom), was = o.head, head = heir(sim, o, (p) => score(p) + p.skills[S.LEAD], 'al frente'); if (!head) { spill(sim, o, 'Se quedó sin gente.'); return; } if (was !== o.head) o.rep = Math.max(5, o.rep - 5); const men = folk(sim, o), seat = !!hasBuilding(sim, s, 'casa_avent');
  for (const p of men) { if (p.gold > 1.5 && p.party > 0) { p.gold -= 0.05; o.gold += 0.05; o.inc += 0.05; } if (!p.party && (sim.age(p) > SPECIES[p.sp].life * 0.7 || (p.adv && !p.adv.xp && sim.tick - o.born > TPY * 3))) { o.men = o.men.filter((id) => id !== p.id); if (p.adv) p.adv.org = 0; } }
  if (k && has(k, 'recompensas') && s.fisc[R.GOLD] > 2) { s.fisc[R.GOLD] -= 0.4; o.gold += 0.4; o.inc += 0.4; }
  const cost = 0.05 + men.length * 0.008 + (seat ? 0.03 : 0) + o.branches.length * 0.05; o.gold -= cost; o.out += cost; s.stock[R.GOLD] += Math.min(cost, Math.max(0, o.gold + cost));
  if (o.items.length) { const i = o.items[0], n = sell(sim, [o.set, ...o.branches][(sim.tick / 10) % (1 + o.branches.length) | 0], i, new Set(o.men)); if (n) { o.items.shift(); o.gold += n; o.inc += n; } else o.items.push(o.items.shift()!); if (o.items.length > 24) o.items.shift(); }
  // Con la caja sana, la casa cura y viste a los suyos con lo que vende el pueblo.
  if (o.gold > 5 && (o.idea === 'casa' || o.gold > 12)) for (const p of men) { if (p.party > 0 && p.armor < 2 && s.stock[R.ARMOR] >= 1 && o.gold > 5) { s.stock[R.ARMOR]--; s.stock[R.GOLD] += 1.5; o.gold -= 1.5; o.out += 1.5; p.armor = 2; break; } }
  if (o.gold < 0) { if (++o.broke > 12) { spill(sim, o, 'La casa quiebra: nadie le fía más.'); return; } } else o.broke = 0;
  o.rep += (25 - o.rep) * 0.004; const ps = guildParties(sim, o); if (s.alarm && sim.tick - s.alarm < 25) return;
  // Nuevos grupos: uno sin sede, dos o más con ella.
  if (ps.length < (seat ? 2 + Math.floor(o.rep / 45) : 1) + o.branches.length && (openAt(sim, s.id).length || ps.length < 1) && rng.chance(0.4)) { const t = o.branches.length && rng.chance(0.4) ? sim.sett(rng.pick(o.branches)) ?? s : s, a = formParty(sim, t, undefined, o); if (a) { for (const p of members(sim, a)) join(sim, o, p); chron(sim, o, `Sale al camino un grupo nuevo: ${a.name}.`); } }
  // Expansión, rivalidad y robo de talentos.
  if (o.gold > 24 && o.rep > 45 && o.branches.length < 3 && rng.chance(0.1)) { const t = sim.livingSetts().filter((q) => q.id !== o.set && !o.branches.includes(q.id) && q.pop > 60 && !sim.atWar(q.kingdom, s.kingdom) && !guildAt(sim, q.id)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (t && Math.hypot(t.x - s.x, t.y - s.y) < 90) { o.gold -= 10; o.out += 10; t.stock[R.GOLD] += 10; o.branches.push(t.id); chron(sim, o, `Abre una casa en ${t.name}.`); sim.log('criatura', `La ${o.name} abre una casa en ${t.name}.`, 2, { set: t.id }); } }
  for (const q of living(sim, 'aventureros')) if (q !== o && (o.rel[q.id] ?? 0) < -45 && o.gold > 8 && rng.chance(0.08)) { const p = folk(sim, q).find((x) => x.id !== q.head && !x.party && rankOf(x) > 0); if (p) { o.gold -= 2; p.gold += 2; q.men = q.men.filter((id) => id !== p.id); join(sim, o, p); like(q, o.id, -15); chron(sim, o, `Le roba a la ${q.name} a ${fullName(p)}, por 2 de oro.`); chron(sim, q, `${fullName(p)} se pasa a la ${o.name}.`); break; } }
}
/** Cierra el gremio y reparte lo que quedaba entre su gente. */
function spill(sim: Sim, o: Org, why: string): void {
  const men = folk(sim, o); for (const p of men) if (p.adv) p.adv.org = 0; for (const a of guildParties(sim, o)) a.org = 0; const s = sim.setts.get(o.set), gold = Math.max(0, o.gold); men.forEach((p) => (p.gold += gold / men.length)); if (!men.length && s && !s.dead) put(sim, s, R.GOLD, gold, s.x, s.y, false); const l = close(sim, o, why); l.forEach((i, n) => men.length && give(sim, men[n % men.length], i, 'Lo recibió')); sim.log('criatura', `Cierra la ${o.name}. ${why}`, 2, { set: o.set });
}
/** Mes de una ciudad: puede nacer un gremio donde hay con qué y con quién. */
export function guildBirth(sim: Sim, s: Settlement): void { if (sim.st.off.includes('criaturas') || s.pop < 55 || living(sim, 'aventureros').length > 1 + sim.livingSetts().length * 0.6) return; const spark = sim.st.parties.some((a) => a.from === s.id && a.fame > 3) || openAt(sim, s.id).length > 0; if (sim.rng.chance(spark ? 0.05 : 0.004)) foundGuild(sim, s); }
