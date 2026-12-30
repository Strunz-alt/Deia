import { unearth } from '../juris/works';
import { MOVES, hitPerson, pauseOf } from '../combat/duel';
import { practice, sk } from '../entities/practice';
import { AT, edge } from '../entities/body';
import { maxLife } from '../entities/body';
import { feedGroup, follow, goTo, stepToward, walk } from '../ai/move';
import { arm } from '../entities/gear';
import { fullName, relate } from '../entities/life';
import { SPECIES } from '../entities/species';
import { take } from '../economy/storage';
import { setJob } from '../economy/labor';
import { has } from '../law/legal';
import { mageName, magicOn } from '../magic/spells';
import type { Sim } from '../sim/sim';
import { P, R, S, fightOf, type Kingdom, type Party, type Person, type Settlement } from '../sim/state';
import { walkable } from '../world/biomes';
import { eco } from '../world/ecology';
import { inMap } from '../world/world';
import { M, MYTHS, can } from './bestiary';
import { fightBeast, near, spawnCreature } from './creatures';
import { manual } from '../player/me';
import { hoard } from '../entities/items';
import { contract } from '../orgs/contracts';
import { lairTarget, mishap, reckon, scoutOut, seek, storm, win } from '../orgs/guilds';
import { chances, gate, lure, visit } from '../regions/life';
import type { Org } from '../sim/state';

const far = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const WHO = ['Halcones', 'Lobos', 'Cuervos', 'Hijos', 'Guardianes', 'Errantes', 'Faroles', 'Leones', 'Martillos', 'Zorros'], OF = ['del Alba', 'de la Bruma', 'del Camino Largo', 'de Hierro', 'del Último Fuego', 'de la Luna Rota', 'del Norte', 'sin Rey', 'del Juramento', 'de Ceniza'];
export const GOALS: Record<Party['goal'], string> = { cazar: 'va tras una criatura', ruina: 'explora unas ruinas', brujo: 'persigue a un nigromante', guarida: 'va a limpiar una guarida', explorar: 'reconoce tierras sin mapa', region: 'va hacia una región única', volver: 'vuelve a casa', descanso: 'descansa en el pueblo' };
export const partyOf = (sim: Sim, p: Person): Party | undefined => (p.party > 0 ? sim.st.parties.find((q) => q.id === p.party) : undefined);
export const members = (sim: Sim, a: Party): Person[] => a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead && p.party === a.id);

/** Gente libre, valiente o curiosa que dejaría todo por una aventura. */
const bold = (sim: Sim, s: Settlement, k: Kingdom): Person[] => sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.party && !p.army && !p.exp && !p.master && !p.preg && !p.fix && !p.office && p.jail <= sim.tick && p.held <= sim.tick && p.forced <= sim.tick && p.id !== k.ruler && p.id !== s.mayor && p.hp > 50 && p.rank < 2 && sim.age(p) < SPECIES[p.sp].life * 0.55 && p.pers[P.COU] + p.pers[P.CUR] * 0.6 + p.skills[S.COMBAT] * 0.5 + p.gift * 0.3 > 98);
/** Arma una partida en un pueblo. Falla si no hay al menos tres voluntarios. */
/** Por qué un pueblo no puede reunir una partida ahora, o ''. */
export function partyLock(sim: Sim, s: Settlement | undefined): string { const k = s && sim.king(s.kingdom); return !s || s.dead || !k ? 'Esa ciudad ya no existe.' : bold(sim, s, k).length < 3 ? `En ${s.name} no hay tres personas libres y valientes para salir de aventuras.` : ''; }
export function formParty(sim: Sim, s: Settlement, boss?: Person, org?: Org): Party | null {
  const k = sim.king(s.kingdom); if (!k) return null; const { rng } = sim, l = bold(sim, s, k).filter((p) => !org || !p.adv?.org || p.adv.org === org.id).sort((a, b) => Number(!!org && b.adv?.org === org.id) * 80 - Number(!!org && a.adv?.org === org.id) * 80 + b.skills[S.COMBAT] + b.pers[P.COU] + (b.magic ? 60 : 0) - a.skills[S.COMBAT] - a.pers[P.COU] - (a.magic ? 60 : 0) || a.id - b.id).filter((p) => p !== boss); if (l.length < (boss ? 2 : 3)) return null;
  const men = boss ? [boss, ...l.slice(0, 2 + rng.int(4))] : l.slice(0, 3 + rng.int(4)), lead = boss ?? men.reduce((a, b) => (b.skills[S.LEAD] + b.pers[P.COU] * 0.4 + b.fame > a.skills[S.LEAD] + a.pers[P.COU] * 0.4 + a.fame ? b : a));
  let name = ''; for (let i = 0; i < 12; i++) { name = `Los ${rng.pick(WHO)} ${rng.pick(OF)}`; if (!sim.st.parties.some((q) => q.name === name)) break; }
  const a: Party = { id: sim.id(), name, leader: lead.id, men: men.map((p) => p.id), from: s.id, goal: 'descanso', aim: 0, x: s.x, y: s.y, since: sim.tick, food: 0, gold: 0, fame: 0, slain: 0, dug: 0, ...(org ? { org: org.id } : {}) }; sim.st.parties.push(a);
  for (const p of men) { p.party = a.id; p.task = null; p.path = null; setJob(sim, p, 'aventurero'); if (p.skills[S.COMBAT] < 18) p.skills[S.COMBAT] = 18; arm(sim, p, s); sim.bio(p, `Se sumó a ${name.replace('Los', 'los')}, ${p === lead ? 'al frente de la partida' : `que encabeza ${fullName(lead)}`}.`); }
  sim.log('criatura', `${fullName(lead)} reúne en ${s.name} a ${name.replace('Los', 'los')}: ${men.length} aventureros en busca de fortuna.`, 2, { who: [lead.id], set: s.id, k: [k.id] }); return a;
}
export function dissolve(sim: Sim, a: Party, why = ''): void {
  const l = members(sim, a), s = sim.sett(a.from); if (l.length && (a.stash?.length || a.job) && s) reckon(sim, a, l, s); for (const p of l) { p.party = 0; p.path = null; p.task = null; p.gold += a.gold / l.length; setJob(sim, p, 'ninguno'); if (s && !p.set) p.set = s.id; } if (why && l.length) sim.log('criatura', `${a.name} se separan${why}.`, 1, { set: a.from, who: [a.leader] }); a.men = [];
}
/** Elige la próxima aventura entre las criaturas, los nigromantes y las ruinas que quedan cerca. */
function quest(sim: Sim, a: Party, men: Person[]): boolean {
  const s = sim.sett(a.from)!, k = sim.king(s.kingdom), power = men.reduce((q, p) => q + SPECIES[p.sp].str * (1 + p.weapon * 0.35) * (1 + p.skills[S.COMBAT] / 90) + (p.magic ? p.gift * 0.4 : 0), 0), { rng } = sim; let best = 0.4, go: [Party['goal'], number, number, number] | null = null; const reg = sim.regions(), here = reg[sim.idx(s.x, s.y)];
  const lead = sim.person(a.leader)!;
  if (seek(sim, a, men)) return true; // primero lo que alguien paga
  for (const c of sim.st.creatures) { if (can(c.sp, 'mar')) continue; const d = MYTHS[c.sp], D = far(c.x, c.y, s.x, s.y); if (c.hp <= 0 || D > 60 || c.sp === M.golem || (!d.fly && reg[sim.idx(c.x, c.y)] !== here)) continue; if (d.good && ((k && has(k, 'criat_proteg')) || lead.pers[P.AGR] < 74 || lead.pers[P.PIE] > 45 || c.sp === M.guardian)) continue;
    const odds = (power * 26) / (d.hp * (0.6 + d.rank * 0.35)), v = odds < 0.75 - Math.min(0.3, a.fame / 120) ? 0 : (d.rank + (k && has(k, 'recompensas') ? 1.5 : 0) + c.kills * 0.2) / (1 + D / 22) * rng.float(0.7, 1.3); if (v > best) { best = v; go = ['cazar', c.id, c.x, c.y]; } }
  for (const p of sim.st.people) if (p.party < 0 && !p.dead) { const D = far(p.x, p.y, s.x, s.y), v = D > 60 || reg[sim.idx(p.x, p.y)] !== here ? 0 : (3.4 / (1 + D / 22)) * rng.float(0.7, 1.3); if (v > best) { best = v; go = ['brujo', p.id, p.x, p.y]; } }
  for (const q of sim.st.ruins) { const D = far(q.x, q.y, s.x, s.y); if (q.dug || D > 70 || near(sim, q.x, q.y, 4) || reg[sim.idx(q.x, q.y)] !== here) continue; const v = ((1.2 + lead.pers[P.CUR] / 70) / (1 + D / 28)) * rng.float(0.7, 1.3); if (v > best) { best = v; go = ['ruina', q.set, q.x, q.y]; } }
  for (const g of sim.st.regions) { if (!g.known.includes(s.kingdom) || g.state === 'perdida') continue; const D = far(g.x, g.y, s.x, s.y), w = lure(sim, g, a), o = D > 75 || !w ? 0 : chances(sim, men, g); if (o < 0.36 - lead.pers[P.COU] / 700) continue; const i = gate(sim, g, sim.idx(s.x, s.y)), v = i < 0 ? 0 : ((o * 2.4 + lead.pers[P.CUR] / 90) / (1 + D / 28)) * w * rng.float(0.7, 1.3); if (v > best) { best = v; go = ['region', g.id, i % sim.w.w, (i / sim.w.w) | 0]; } }
  if (!go || s.stock[R.FOOD] < men.length * 6) return false; setOut(sim, a, men, go); return true;
}
/** La partida carga víveres, se arma y sale hacia su aventura. */
export function setOut(sim: Sim, a: Party, men: Person[], go: [Party['goal'], number, number, number]): void {
  const s = sim.sett(a.from); [a.goal, a.aim, a.x, a.y] = go; a.since = sim.tick; if (s) a.food += take(s, R.FOOD, men.length * 4); for (const p of men) { if (s) arm(sim, p, s); p.path = null; p.task = null; }
}
export const home = (sim: Sim, a: Party) => { const s = sim.sett(a.from); a.goal = 'volver'; a.aim = 0; a.since = sim.tick; if (s) { a.x = s.x; a.y = s.y; } const l = sim.person(a.leader); if (l) l.path = null; };

/** Decisiones de cada partida, cada pocos días. El paso a paso lo da `partyStep`. */
export function updateParties(sim: Sim): void {
  const st = sim.st; if (!st.parties.length) return;
  for (const a of st.parties) {
    if ((sim.tick + a.id) % 5) continue; const men = members(sim, a); a.men = men.map((p) => p.id); if (!men.length) { if (a.fame > 3 && a.goal !== 'descanso') sim.log('muerte', `Nadie volvió de ${a.name.replace('Los', 'los')}.`, 2, { x: a.x, y: a.y, set: a.from }); continue; }
    let lead = sim.person(a.leader); if (!lead || lead.dead || lead.party !== a.id) { lead = men.reduce((x, y) => (y.skills[S.LEAD] > x.skills[S.LEAD] ? y : x)); a.leader = lead.id; }
    let s = sim.sett(a.from); if (!s) { const t = near(sim, lead.x, lead.y, 60); if (!t) { dissolve(sim, a); continue; } a.from = t.id; s = t; for (const p of men) { p.set = t.id; p.home = 0; } }
    if (a.goal !== 'descanso' && !feedGroup(men, a, 1 + (eco(sim.w.biome[sim.idx(lead.x, lead.y)]).eat ?? 0) * 0.6 - Math.max(...men.map((p) => sk(p, 'supervivencia'))) / 260)) { if (a.goal !== 'volver') home(sim, a); }
    const weak = men.filter((p) => p.hp > maxLife(p) * 0.45).length < men.length * 0.5;
    if (a.goal === 'descanso' && manual(sim, a.leader)) continue; // Decide quien juega.
    if (a.goal === 'descanso') {
      if (men.length < 2 || sim.king(s.kingdom)?.capital === undefined || men.every((p) => sim.age(p) > SPECIES[p.sp].life * 0.62)) { dissolve(sim, a, ' después de tantos caminos'); continue; }
      if (sim.tick - a.since > 40 && !weak && sim.tick - s.alarm > 20 && sim.rng.chance(0.25)) { if (!quest(sim, a, men) && sim.tick - a.since > 500) dissolve(sim, a, ': ya no quedan aventuras cerca'); } continue;
    }
    if (a.goal === 'volver') { if (far(lead.x, lead.y, s.x, s.y) < 4 || sim.tick - a.since > 300) { reckon(sim, a, men, s); a.goal = 'descanso'; a.since = sim.tick; for (const p of men) { p.path = null; p.task = null; } } continue; }
    if (weak || sim.tick - a.since > 420) { home(sim, a); continue; } if (a.plan && sim.rng.chance(0.035)) mishap(sim, a, men, lead); if (!a.men.includes(lead.id)) continue;
    if (a.goal === 'cazar') { const c = st.creatures.find((q) => q.id === a.aim); if (!c) { home(sim, a); continue; } if (far(c.x, c.y, a.x, a.y) > 4) { a.x = c.x; a.y = c.y; lead.path = null; } }
    if (a.goal === 'brujo') { const b = sim.person(a.aim); if (!b || b.dead || b.party >= 0) { home(sim, a); continue; } a.x = b.x; a.y = b.y; }
    if (a.goal === 'guarida' && far(lead.x, lead.y, a.x, a.y) <= 3 && !lairTarget(sim, a)) { storm(sim, a, a.aim); continue; } if (a.goal === 'explorar' && far(lead.x, lead.y, a.x, a.y) <= 2) { scoutOut(sim, a); continue; }
    if (a.goal === 'region' && far(lead.x, lead.y, a.x, a.y) <= 2) { visit(sim, a, men, lead); continue; }
    if (a.goal === 'ruina' && far(lead.x, lead.y, a.x, a.y) <= 2) dig(sim, a, men, lead);
  }
  if (st.parties.some((a) => !a.men.length)) st.parties = st.parties.filter((a) => a.men.length);
}
/** Una ruina guarda lo que dejó su pueblo: oro, saber, armas viejas y, a veces, algo que no quiere visitas. */
function dig(sim: Sim, a: Party, men: Person[], lead: Person): void {
  const { rng } = sim, r = sim.st.ruins.find((q) => q.set === a.aim); if (!r || r.dug) { home(sim, a); return; } r.dug = sim.tick; a.dug++; unearth(sim, r.set, lead); const old = Math.min(3, (sim.tick - r.t) / 1200), roll = rng.next(); let text = '';
  const kk = contract(sim, a.job); if (kk?.kind === 'ruina' && kk.aim === r.set) win(sim, a, kk); (a.stash ??= []).push(...hoard(sim, 1 + Math.round(old), `De las ruinas de ${r.name}`));
  if (roll < 0.3) { const sp = rng.chance(0.3) ? M.espectro : M.esqueleto, n = sp === M.espectro ? 1 : 2 + rng.int(3); for (let i = 0; i < n; i++) spawnCreature(sim, sp, r.x, r.y, { quiet: true }); text = `despiertan en las ruinas de ${r.name} a ${n > 1 ? `${n} esqueletos` : 'un espectro'}`; a.goal = 'cazar'; a.aim = sim.st.creatures.at(-1)!.id; a.gold += 3 + old * 4; }
  else if (roll < 0.65) { const g = 5 + rng.int(9) + old * 6; a.gold += g; text = `encuentran ${Math.round(g)} de oro en las ruinas de ${r.name}`; }
  else if (roll < 0.85) { const k = sim.kingOf(lead), n = 14 + old * 12; if (k) { k.know += n; k.knowTotal += n; } text = `traen de las ruinas de ${r.name} tablillas y libros que su reino creía perdidos`; }
  else { const p = rng.pick(men); if (p.magic) { p.gift = Math.min(100, p.gift + 12); p.mana = p.gift; text = `hallan en las ruinas de ${r.name} un grimorio, y ${fullName(p)} aprende de él`; } else { p.weapon = 2; if (!p.arm) p.arm = 2; p.armor = Math.max(p.armor, 2); text = `hallan en las ruinas de ${r.name} una espada antigua, que se queda ${fullName(p)}`; p.arm = 2; } }
  a.fame += 2; for (const p of men) { p.fame += 3; for (const q of men) if (p !== q) relate(p, q.id, 6); } sim.log('criatura', `${a.name} ${text}.`, 2, { x: r.x, y: r.y, who: [lead.id], k: [sim.kingOf(lead)?.id ?? 0] }); if (a.goal === 'ruina') home(sim, a);
}
/** Un día en la vida de quien viaja con una partida. */
export function partyStep(sim: Sim, p: Person): boolean {
  const a = partyOf(sim, p); if (!a) { p.party = 0; return false; } if (a.goal === 'descanso') return false; p.thirst = Math.min(p.thirst, 40); p.energy = Math.max(p.energy, 40); if (p.magic && p.mana < p.gift) p.mana += 0.6 * (1 + edge(p, AT.SAB)); if (p.hp < maxLife(p) && a.goal === 'volver') p.hp += 0.3;
  const lead = sim.person(a.leader) ?? p, step = (x: number, y: number) => { p.path = null; stepToward(sim, p, x, y, 1.1); };
  if (sim.st.creatures.length && (a.goal !== 'volver' || (sim.tick + p.id) % 2 === 0) && fightBeast(sim, p, 7, 0, step)) return true;
  if (a.goal === 'cazar' && fightBeast(sim, p, 7, a.aim, step)) return true;
  if (a.goal === 'guarida') { const t = lairTarget(sim, a); if (t && fightBeast(sim, p, 9, t, step)) return true; }
  if (a.goal === 'brujo') { const b = sim.person(a.aim); if (b && !b.dead && far(b.x, b.y, p.x, p.y) < 7) { if (far(b.x, b.y, p.x, p.y) > 1) step(b.x, b.y); else if (p.cd <= 0) { p.cd = pauseOf(p); if (!b.fight) b.fight = fightOf({ foe: p.id, to: 'muerte', t: sim.tick, last: sim.tick, why: 'una partida' }); hitPerson(sim, p, b, MOVES.golpe); if (b.dead) { const kk = contract(sim, a.job); if (kk?.kind === 'brujo' && kk.aim === b.id) win(sim, a, kk); a.fame += 9; a.gold += b.gold + 6; p.fame += 16; for (const q of members(sim, a)) q.fame += 5; sim.log('criatura', `${a.name} dan muerte a ${fullName(b)}, ${mageName(b).toLowerCase() || 'hechicero'}, y sus muertos vuelven a la tierra.`, 3, { x: b.x, y: b.y, who: [p.id, b.id] }); } } return true; } }
  if (lead !== p) { follow(sim, p, lead, 1 + (p.id % 2)); return true; }
  if (far(p.x, p.y, a.x, a.y) <= 1) return true; if (!p.path && !goTo(sim, p, a.x, a.y)) { if (a.goal === 'volver') { p.x = a.x; p.y = a.y; } else home(sim, a); return true; } practice(sim, p, 'exploracion', 0.015); walk(sim, p, 0.95 + sk(p, 'exploracion') / 500); return true;
}

/** Hechiceros de sombra que huyeron: levantan muertos y viven lejos. `party` vale -1. */
export function renegadeStep(sim: Sim, p: Person): void {
  p.hunger = Math.min(p.hunger, 30); p.thirst = Math.min(p.thirst, 30); p.energy = 60; const { rng, w } = sim; if (p.mana < p.gift) p.mana += 0.4; const s = near(sim, p.x, p.y, 13);
  if (p.path) { if (walk(sim, p) < 0) p.path = null; } else if (s && rng.chance(0.2)) { for (let t = 0; t < 8; t++) { const x = p.x + rng.range(-22, 22), y = p.y + rng.range(-22, 22); if (inMap(w, x, y) && walkable(w.biome[sim.idx(x, y)]) && !near(sim, x, y, 13) && goTo(sim, p, x, y)) break; } }
  if ((sim.tick + p.id) % 30 || !magicOn(sim) || sim.st.off.includes('criaturas') || s || p.mana < 25) return;
  const own = sim.st.creatures.filter((c) => c.boss === p.id); if (own.length >= 3 + p.gift / 20) return; p.mana -= 25; for (let i = 0; i < 2; i++) spawnCreature(sim, M.esqueleto, p.x, p.y, { boss: p.id, quiet: true }); sim.fx.push({ k: 'golpe', x: p.x, y: p.y });
  for (const c of own) { c.hx = p.x; c.hy = p.y; } if (!own.length) { const t = near(sim, p.x, p.y, 45); sim.log('criatura', `${fullName(p)}, ${mageName(p).toLowerCase()}, levanta a los muertos ${t ? `en las afueras de ${t.name}` : 'lejos de todo'}.`, 3, { x: p.x, y: p.y, who: [p.id], set: t?.id }); }
}
/** Mes de un pueblo: quizá salga una partida nueva; quien venció a algo grande inspira a otros. */
export function partyMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  if (s.pop < 40 || sim.tick - s.alarm < 30) return; let n = 0; for (const a of sim.st.parties) if (a.from === s.id) n++; if (n >= 1 + Math.floor(s.pop / 700)) return;
  if (sim.rng.chance(0.022 * (has(k, 'recompensas') ? 2 : 1))) formParty(sim, s);
}
