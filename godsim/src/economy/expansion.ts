import { mineral, strain } from '../entities/adapt';
import { enshrine, remember } from '../mind/memory';
import { manual } from '../player/me';
import { TPY } from '../core/calendar';
import { capacity, fleetAt, reserveShips, sendHome } from '../sea/ships';
import { fullName } from '../entities/life';
import { placeName } from '../entities/names';
import { SPECIES } from '../entities/species';
import { findPath, stride } from '../ai/path';
import { feedGroup, follow, goTo, walk } from '../ai/move';
import { newCulture } from '../politics/beliefs';
import { createKingdom } from '../politics/kingdom';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { NRES, P, R, type Person, type Settlement } from '../sim/state';
import { B, buildable, isDeepWater } from '../world/biomes';
import { dread } from '../regions/life';
import { ORE, inMap, nearestFresh } from '../world/world';
import { buildingsOf } from './buildings';
import { cityComfort } from '../entities/life';
import { setGoals } from './planning';
import { ORE_RES, survey } from './sources';
import { mineable } from './jobs';
import { foodYears } from './labor';
import { has, hasIn } from '../law/legal';
import { blankDef, blankRing, ruled } from '../law/types';
import { KINDS } from '../siege/forts';
import { redraw } from '../politics/ring';
import { blankEconomy, drop, dropAll, load, put, refreshStores, take, unload } from './storage';

export const MIN_DIST = 13;

/** Valor de un lugar para fundar: agua, suelo, minerales, bosque, clima y gustos de la especie. */
export function siteScore(sim: Sim, sp: number, x: number, y: number): number {
  const w = sim.w, i = sim.idx(x, y), d = SPECIES[sp];
  if (!buildable(w.biome[i]) || w.owner[i] || w.rad[i] > 20 || w.corr[i] > 40) return -1;
  for (const s of sim.st.settlements) if (!s.dead && Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) < MIN_DIST) return -1;
  // Quien no bebe no busca el agua, y a quien no come le importa menos la tierra fértil.
  let sc = d.drink ? (nearestFresh(w, x, y, 5) >= 0 ? 34 : nearestFresh(w, x, y, 9) >= 0 ? 12 : -45) : 20, n = 0, fert = 0, like = 0, ore = 0, wood = 0, land = 0, wet = 0;
  for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) {
    if (!inMap(w, x + dx, y + dy)) continue; const j = sim.idx(x + dx, y + dy); n++;
    fert += w.fert[j]; if (d.likes.includes(w.biome[j])) like++; if (isDeepWater(w.biome[j]) || w.biome[j] === B.RIVER) wet++; if (w.ore[j] > ORE.STONE) ore += 2; else if (w.ore[j]) ore++; if (w.trees[j] > 100) wood++; if (buildable(w.biome[j])) land++;
  }
  if (land < n * (d.swim || d.fly ? 0.3 : 0.45)) return -1; if (d.swim) sc += Math.min(30, wet * 3) - (wet ? 0 : 60);
  sc += fert / n * 0.62 * Math.min(1, 0.25 + d.eat * 0.75) + like / n * 34 + Math.min(16, ore * 2) + Math.min(12, wood * 1.5);
  if (sim.st.regions.length) sc -= dread(sim, x, y);
  // Las ruinas atraen: hay piedra cortada, tierra roturada y caminos.
  if (sim.st.ruins.some((r) => Math.max(Math.abs(r.x - x), Math.abs(r.y - y)) < 5)) sc += 22;
  const t = w.temp[i]; if (t < d.tmin + 8) sc -= (d.tmin + 8 - t) * 2.2; if (t > d.tmax - 6) sc -= (t - d.tmax + 6) * 3;
  return sc;
}

export function foundSettlement(sim: Sim, x: number, y: number, founder: Person, kingdom: number, origin = 0): Settlement {
  const rng = sim.rng, st = sim.st;
  const s: Settlement = {
    id: sim.id(), name: placeName(rng, founder.sp, (n) => st.settlements.some((q) => q.name === n)), x, y, kingdom, sp: founder.sp, culture: founder.culture, religion: founder.religion,
    founded: sim.tick, founder: founder.id, stock: new Array(NRES).fill(0), price: new Array(NRES).fill(1), bld: [], fields: [], radius: 5, walls: 0, wallsMax: 0, loyalty: 75, pop: 1, adults: 1, housing: 0, peak: 1,
    jobs: {}, water: -1, dead: 0, conquered: 0, hungry: 0, alarm: -999, capProg: 0, capBy: 0, lastExp: sim.tick, origin, prod: new Array(NRES).fill(0), cons: new Array(NRES).fill(0), plague: 0, left: 0, ...blankEconomy(),
  };
  // El id de dueño se guarda en 16 bits: los asentamientos usan su propio contador compacto.
  s.id = st.settlements.length ? st.settlements[st.settlements.length - 1].id + 1 : 1;
  st.settlements.push(s); sim.setts.set(s.id, s);
  if (!s.kingdom) {
    if (!founder.culture) { founder.culture = newCulture(sim, founder.sp, 0, s).id; s.culture = founder.culture; }
    s.kingdom = createKingdom(sim, founder, s, 'tribu').id;
  }
  if (!origin) { s.stock[R.FOOD] = Math.round(22 * Math.max(1, SPECIES[founder.sp].eat)); if (mineral(founder)) s.stock[R.STONE] = 14; s.stock[R.WOOD] = 10; } // Las colonias llegan con lo que cargaron de su pueblo.
  claimLand(sim, s); s.water = nearestFresh(sim.w, x, y, 18); refreshStores(sim, s); survey(sim, s); setGoals(sim, s);
  founder.set = s.id; founder.fame += 22; sim.bio(founder, `Fundó ${s.name}.`);
  const from = origin ? sim.setts.get(origin) : undefined, k = sim.king(s.kingdom)!;
  sim.log('fundacion', from ? `${fullName(founder)} guía a colonos de ${from.name} y funda ${s.name}, en tierras de ${k.name}.` : `${fullName(founder)} funda ${s.name}.`, from ? 2 : 3, { set: s.id, who: [founder.id] });
  const old = st.ruins.find((r) => Math.max(Math.abs(r.x - x), Math.abs(r.y - y)) < 7);
  if (old) { // Los escombros se reaprovechan, pero hay que juntarlos a mano.
    st.ruins = st.ruins.filter((r) => r !== old); for (const i of old.at) { sim.touch(i); if (!sim.w.bld[i]) drop(sim, i % sim.w.w, (i / sim.w.w) | 0, R.STONE, 3); }
    sim.log('fundacion', `${s.name} se levanta sobre las ruinas de ${old.name}, abandonada hacía ${Math.max(1, Math.floor((sim.tick - old.t) / TPY))} años.`, 3, { set: s.id });
  }
  return s;
}

/** Un pueblo abandonado deja ruinas y bienes desparramados. Sus edificios desaparecen. */
export function leaveRuin(sim: Sim, s: Settlement): void {
  const st = sim.st, at: number[] = []; for (let r = 0; r < NRES; r++) if (s.stock[r] > 5) { drop(sim, s.x + (r % 3) - 1, s.y + ((r / 3) | 0) % 3 - 1, r, s.stock[r] * 0.5); s.stock[r] = 0; }
  { const left = s.fisc[R.FOOD] + s.tithe + s.city.chest; if (left > 5) drop(sim, s.x, s.y, R.FOOD, left * 0.5); s.city.chest = 0; } s.fisc.fill(0); s.tithe = 0; s.parcels = []; s.judges = [];
  for (const b of buildingsOf(sim, s)) { sim.buildings.delete(b.id); const i = sim.idx(b.x, b.y); sim.w.bld[i] = 0; sim.touch(i); if (b.lvl && b.type !== 'campamento' && at.length < 60) at.push(i); b.inv.forEach((n, r) => drop(sim, b.x, b.y, r, n)); }
  st.buildings = st.buildings.filter((b) => b.set !== s.id); s.bld = []; sim.rebuilt(s.id);
  for (let j = 0; j < s.ring.t.length && at.length < 170; j++) if (KINDS[s.ring.k[j]].stone) at.push(s.ring.t[j]); s.ring = blankRing(); s.def = blankDef(); s.holes = []; s.walls = s.wallsMax = 0; redraw(sim);
  if (at.length > 2) { st.ruins.push({ set: s.id, name: s.name, x: s.x, y: s.y, t: sim.tick, at }); if (st.ruins.length > 60) for (const i of st.ruins.shift()!.at) sim.touch(i); }
}

/** Reclama los tiles libres dentro del radio de influencia. */
export function claimLand(sim: Sim, s: Settlement): void {
  const w = sim.w, r = s.radius;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = s.x + dx, y = s.y + dy; if (!inMap(w, x, y) || dx * dx + dy * dy > r * r + r) continue;
    const i = sim.idx(x, y); if (!w.owner[i]) { w.owner[i] = s.id; sim.touch(i); }
  }
}
export function releaseLand(sim: Sim, s: Settlement): void {
  const w = sim.w, r = Math.max(s.radius, s.reach ?? 0) + 1;
  for (let y = Math.max(0, s.y - r); y <= Math.min(w.h - 1, s.y + r); y++) for (let x = Math.max(0, s.x - r); x <= Math.min(w.w - 1, s.x + r); x++) {
    const i = sim.idx(x, y); if (w.owner[i] === s.id) { w.owner[i] = 0; w.crop[i] = 0; sim.touch(i); }
  }
  s.fields = [];
}

/** Busca el mejor sitio entre muestras al azar alrededor de un punto. */
export function scout(sim: Sim, sp: number, x: number, y: number, rMin: number, rMax: number, tries: number): { x: number; y: number; sc: number } | null {
  let best: { x: number; y: number; sc: number } | null = null;
  for (let k = 0; k < tries; k++) {
    const a = x + sim.rng.range(-rMax, rMax), b = y + sim.rng.range(-rMax, rMax);
    if (!inMap(sim.w, a, b) || Math.max(Math.abs(a - x), Math.abs(b - y)) < rMin) continue;
    const sc = siteScore(sim, sp, a, b) - Math.hypot(a - x, b - y) * 0.35;
    if (sc > (best?.sc ?? 0)) best = { x: a, y: b, sc };
  }
  return best;
}

/** Por qué conviene un pueblo nuevo. Sin uno de estos motivos la gente se queda donde está, y la ciudad crece. */
export function motive(sim: Sim, s: Settlement, t?: { x: number; y: number }): string {
  if (s.pop > s.housing * 1.08 || s.pop > cityComfort(sim, s)) return 'ya no entran más'; if (s.eco.un > 0.14) return 'sobran brazos y falta trabajo'; if (s.pop > 80 && s.fields.length < s.pop * 0.4) return 'no queda tierra para todos'; if (s.unrest > 60) return 'están peleados con quienes mandan';
  if (!t) return ''; const w = sim.w, k = s.kingdom, want = new Set(mineable(sim, s).filter((r) => r !== R.STONE && r !== R.CLAY && sim.livingSetts(k).every((q) => !q.ores.some((i) => ORE_RES[w.ore[i]] === r)))); if (want.size) for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (inMap(w, t.x + dx, t.y + dy) && want.has(ORE_RES[w.ore[sim.idx(t.x + dx, t.y + dy)]])) return 'hay un mineral que el reino no tiene';
  const near = sim.st.settlements.some((q) => !q.dead && q.kingdom !== k && Math.hypot(q.x - t.x, q.y - t.y) < 26); return near && (sim.person(sim.king(k)?.ruler ?? 0)?.pers[P.AMB] ?? 0) > 55 ? 'quieren cuidar la frontera' : '';
}
/** Gente que hace falta para fundar: el pueblo que se parte antes de tiempo deja dos aldeas. */
export const SPLIT = { pop: 105, law: 75 };
/** Decide y organiza una expedición colonizadora. */
export function tryExpand(sim: Sim, s: Settlement): void {
  const k = sim.king(s.kingdom)!, { rng } = sim;
  const settle = has(k, 'colonizacion'), push = motive(sim, s); if (sim.st.off.includes('colonias')) return; // Quien se va porque sobra sale con menos provisiones.
  if (sim.tick - s.lastExp < TPY * (settle ? 3.5 : s.pop > s.housing || s.pop > 70 ? 5 : 7) || s.pop < (settle ? SPLIT.law : SPLIT.pop) || s.pop < s.peak * 0.85 || s.hungry > (push ? 45 : 25) || s.stock[0] < s.pop * (push ? 0.2 : 0.6) || sim.tick - s.alarm < TPY) return;
  const ruler = sim.person(k.ruler), amb = ruler ? ruler.pers[P.AMB] : 50, crowd = push ? 2.2 : 1;
  if (!rng.chance((settle ? 0.055 : 0.035) * crowd * (0.5 + amb / 100))) return;
  const reg0 = sim.regions(), dock = hasTech(k, 'navegacion') ? fleetAt(sim, k, reg0[sim.idx(s.x, s.y)]) : [], sail = capacity(dock) >= 9;
  const t = scout(sim, s.sp, s.x, s.y, MIN_DIST, sail ? 80 : 38, sail ? 60 : 34);
  if (!t || t.sc < 38) { s.lastExp = sim.tick - TPY * 5; return; }
  const why = push || motive(sim, s, t); if (!why) { s.lastExp = sim.tick - TPY * 5; return; }
  const reg = sim.regions(), sea = reg[sim.idx(t.x, t.y)] !== reg[sim.idx(s.x, s.y)];
  if (sea && !sail) return;
  if (!findPath(sim.w, s.x, s.y, t.x, t.y, sea, stride(s.sp), 30000)) { s.lastExp = sim.tick - TPY * 5; return; }
  const free = sim.mem(s.id).filter((p) => !p.dead && !p.army && !p.exp && !manual(sim, p.id) && p.id !== k.ruler && sim.adult(p) && sim.age(p) < SPECIES[p.sp].fertEnd && p.job !== 'soldado' && !p.office && p.id !== s.mayor && !p.master && p.jail <= sim.tick && p.forced <= sim.tick);
  const lead = [...free].sort((a, b) => (b.pers[P.CUR] + b.pers[P.AMB] + b.skills[5]) - (a.pers[P.CUR] + a.pers[P.AMB] + a.skills[5]) || a.id - b.id)[0];
  if (!lead) return;
  const men: number[] = [], add = (p?: Person) => { if (p && !p.dead && !p.army && !p.exp && p.set === s.id && !men.includes(p.id) && p.id !== k.ruler && !manual(sim, p.id)) men.push(p.id); };
  const family = (p: Person) => { add(p); add(sim.person(p.spouse)); for (const c of p.children) { const q = sim.person(c); if (q && !sim.adult(q)) add(q); } };
  family(lead);
  for (let n = 0; n < 60 && men.length < Math.min(30, 9 + s.pop * 0.07); n++) { const p = rng.pick(free); if (p.spouse || rng.chance(0.3)) family(p); }
  if (men.length < 6) return; const eid = sim.id(); if (sea) { men.length = Math.min(men.length, capacity(dock)); if (!reserveShips(sim, eid, dock, men.length)) return; }
  let food = take(s, R.FOOD, Math.min(s.stock[0] * 0.35, men.length * 2.5)); if (settle) { const n = Math.min(s.fisc[R.FOOD] * 0.4, men.length * 1.5); s.fisc[R.FOOD] -= n; food += n; k.legal.fy.spent.colonias = (k.legal.fy.spent.colonias ?? 0) + n; } s.lastExp = sim.tick;
  for (const id of men) { const p = sim.person(id)!; dropAll(sim, p); if (sim.adult(p) && s.stock[R.WOOD] > 12) load(p, R.WOOD, take(s, R.WOOD, 5)); }
  const e = { id: eid, from: s.id, kingdom: k.id, x: t.x, y: t.y, leader: lead.id, men, food, start: sim.tick };
  sim.st.expeditions.push(e);
  for (const id of men) { const p = sim.person(id)!; p.exp = e.id; p.task = null; p.path = null; p.home = 0; sim.bio(p, `Partió de ${s.name} en una expedición colonizadora guiada por ${fullName(lead)}: ${why}.`); }
  sim.log('migracion', `${men.length} vecinos de ${s.name} salen a fundar un pueblo: ${why}.`, 1, { set: s.id, who: [lead.id] });
}

export function updateExpeditions(sim: Sim): void {
  const st = sim.st; if (!st.expeditions.length) return;
  const done = new Set<number>();
  for (const e of st.expeditions) {
    e.men = e.men.filter((id) => sim.person(id) && !sim.person(id)!.dead);
    const men = e.men.map((id) => sim.person(id)!);
    if (!men.length) { done.add(e.id); sim.log('migracion', `Una expedición salida de ${sim.setts.get(e.from)?.name ?? 'tierras olvidadas'} se pierde para siempre.`, 2, { x: e.x, y: e.y, k: [e.kingdom] }); continue; }
    let lead = men.find((p) => p.id === e.leader);
    if (!lead) { lead = men.find((p) => sim.adult(p)) ?? men[0]; e.leader = lead.id; }
    feedGroup(men, e);
    if (!lead.path && (lead.x !== e.x || lead.y !== e.y) && !goTo(sim, lead, e.x, e.y, true)) { disband(sim, men); done.add(e.id); continue; }
    const r = walk(sim, lead, 0.85);
    for (const p of men) if (p !== lead) follow(sim, p, lead, 2);
    if (r === 1 && men.filter((p) => Math.max(Math.abs(p.x - lead!.x), Math.abs(p.y - lead!.y)) < 5).length >= men.length * 0.6 || sim.tick - e.start > TPY * 3) {
      done.add(e.id);
      const k = sim.king(e.kingdom);
      if (siteScore(sim, lead.sp, lead.x, lead.y) < 0 || !sim.adult(lead)) { disband(sim, men); continue; }
      const s = foundSettlement(sim, lead.x, lead.y, lead, k && !k.dead ? k.id : 0, e.from);
      for (const q of [...(sim.sailing.get(e.id) ?? [])]) sendHome(sim, q); s.stock[0] += e.food; for (const p of men) for (const [r, n] of unload(p)) put(sim, s, r, n, p.x, p.y, false);
      for (const p of men) { p.set = s.id; p.exp = 0; p.home = 0; p.path = null; if (p !== lead) sim.bio(p, `Fue parte de la fundación de ${s.name}.`); }
    }
  }
  if (done.size) st.expeditions = st.expeditions.filter((e) => !done.has(e.id));
}
/** Los colonos vuelven a su origen o quedan como nómadas. */
function disband(sim: Sim, men: Person[]): void { for (const p of men) { dropAll(sim, p); p.exp = 0; p.path = null; if (!sim.sett(p.set)) p.set = 0; } }

/** Una familia deja su asentamiento por otro mejor de su reino o de un reino en paz. */
export function startMigration(sim: Sim, p: Person, s: Settlement): void {
  if (manual(sim, p.id) || (p.tab > 2 && hasIn(sim, s, 'enganche'))) return; // Quien juega decide cuándo se muda.
  let best: Settlement | null = null, bs = s.hungry > 50 ? -20 : 12;
  for (const t of sim.st.settlements) {
    if (t.dead || t === s || t.hungry > 30 || sim.atWar(t.kingdom, s.kingdom) || t.kingdom === p.exiled) continue;
    const d = Math.hypot(t.x - s.x, t.y - s.y); if (d > 60) continue; const law = sim.king(t.kingdom), abroad = t.kingdom !== s.kingdom, door = !abroad ? 0 : has(law, 'hospitalidad') ? 14 : has(law, 'extranjeria') ? (t.stock[0] < t.pop ? -60 : -8) : 0, gate = ruled(t, 'puertas_ab') ? 10 : ruled(t, 'puertas_cer') ? -45 : 0;
    const crowd = (q: Settlement) => Math.max(0, q.pop - cityComfort(sim, q)), sc = Math.min(40, t.stock[0] / Math.max(1, t.pop) * 25) + (t.housing > t.pop ? 14 : -20) - Math.max(0, t.pop - 80) * 0.05 - Math.min(60, crowd(t) * 0.3) + Math.min(30, crowd(s) * 0.2) - d * 0.7 + (t.sp === p.sp ? 14 : -34) + (t.culture === p.culture ? 6 : 0) + (t.kingdom === s.kingdom ? 5 : 0) + door + gate;
    if (sc > bs) { bs = sc; best = t; }
  }
  if (best) relocate(sim, p, s, best, `Emigró de ${s.name} a ${best.name}${s.hungry > 40 ? ' huyendo del hambre' : ' en busca de una vida mejor'}.`);
}
/** Un pueblo que no llega a esto busca gente de afuera. */
const SMALL = 70;
/** Aldea sin futuro: lleva años sin crecer, no guarda una frontera ni saca un mineral, y tiene cerca con quién juntarse. */
export const hopeless = (sim: Sim, s: Settlement, age: number): boolean => s.pop < 24 && age > 14 && s.pop <= s.peak * 0.85 && !s.fort && !(s.escort) && !s.ores.some((i) => { const r = ORE_RES[sim.w.ore[i]] ?? -1; return r > R.STONE && r !== R.CLAY && sim.w.oreN[i] > 60; });
/** Una familia que anda con niños chicos, sin cargos ni deudas que la aten. */
const loose = (sim: Sim, p: Person): boolean => !p.dead && sim.adult(p) && sim.age(p) < SPECIES[p.sp].fertEnd && !p.army && !p.exp && !p.party && !p.office && !p.master && p.jail <= sim.tick && p.held <= sim.tick && p.forced <= sim.tick && p.job !== 'soldado' && p.job !== 'gobernante' && !manual(sim, p.id);
/**
 * Los pueblos buscan crecer. El que es chico y tiene comida y techo llama a familias de los pueblos grandes o hambrientos de su reino
 * y les adelanta el sustento del viaje; el que se quedó casi vacío y sin parejas jóvenes se junta con su vecino.
 */
export function growMonth(sim: Sim, s: Settlement, m: Person[]): void {
  const { rng } = sim, k = sim.king(s.kingdom); if (!k || s.pop >= SMALL || sim.tick - s.alarm < 60 || s.plague || sim.tick - s.founded < TPY) return;
  const kin = (r: number) => sim.livingSetts(s.kingdom).filter((t) => t !== s && !t.plague && sim.tick - t.alarm > 60 && Math.hypot(t.x - s.x, t.y - s.y) < r);
  const age = (sim.tick - s.founded) / TPY, last = s.pop < 9 && age > 5, stuck = !last && hopeless(sim, s, age);
  if ((last || stuck) && k.capital !== s.id && !m.some((p) => manual(sim, p.id)) && !m.some((p) => p.preg) && rng.chance(last ? 0.12 : 0.05)) {
    const t = kin(last ? 60 : 42).filter((q) => q.pop > s.pop && q.hungry < 20 && (last || (foodYears(q) > 0.45 && q.eco.un < 0.12))).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y) || a.id - b.id)[0], heads = m.filter((p) => sim.adult(p)); if (t && heads.length) {
      let left = 0; for (const p of heads) if (p.set === s.id && relocate(sim, p, s, t, last ? `Dejó ${s.name}, donde ya casi no quedaba nadie, y se fue a vivir a ${t.name}.` : `Dejó ${s.name}, que no crecía, y se mudó con sus vecinos a ${t.name}.`)) { p.grain += take(s, R.FOOD, Math.min(4, (s.stock[R.FOOD] / heads.length) * 0.8)); left++; }
      if (left) for (const p of m) if (p.set === s.id && !p.dead && !sim.adult(p)) relocate(sim, p, s, t, `Dejó ${s.name} junto con los demás y se fue a vivir a ${t.name}.`, true); // Nadie deja atrás a quien quedó sin familia.
      // Lo que el pueblo recordaba lo siguen contando en la ciudad que lo recibe.
      if (left) { for (const q of [...s.lore].sort((a, b) => b.w - a.w).slice(0, 4)) enshrine(t, { ...q }); sim.log('migracion', last ? `Los últimos vecinos de ${s.name} se mudan a ${t.name}.` : `${s.name} se junta con ${t.name}: sus ${left > 1 ? `${left} familias y gente sola` : 'últimos vecinos'} se mudan con lo que tienen.`, 2, { set: t.id }); } return;
    }
  }
  if (stuck) return; // Quien está por irse no llama a nadie.
  const spare = s.stock[R.FOOD] - s.pop * 1.2; if (s.hungry > 8 || spare < 8 || s.stock[R.WATER] < 1 || !rng.chance(0.14)) return;
  // Se van de donde sobra gente o falta pan; nunca más de una familia por llamado y sin vaciar al que da.
  let from: Settlement | undefined, bs = 0; for (const t of kin(70)) { const sc = (t.pop > 90 ? (t.pop - 90) * 0.3 : 0) + (t.eco.un > 0.12 ? t.eco.un * 80 : 0) + (t.pop > t.housing ? 12 : 0) + (t.pop > 20 ? t.hungry : 0) - (t.culture === s.culture ? 0 : 4); if (sc > bs) { bs = sc; from = t; } } if (!from) return;
  const src = from, fams = sim.mem(src.id).filter((p) => loose(sim, p) && (!p.spouse || loose(sim, sim.person(p.spouse) ?? p)) && SPECIES[p.sp].breed === SPECIES[s.sp].breed && strain(s, p.sp) < 0.3); if (!fams.length) return;
  // Primero, los solteros que acá tendrían con quién casarse; después, matrimonios jóvenes.
  let lone = 0; for (const p of m) if (!p.spouse && sim.adult(p) && sim.age(p) < SPECIES[p.sp].fertEnd) lone += p.sex ? 1 : -1; const pool = Math.abs(lone) > 1 ? fams.filter((p) => !p.spouse && (p.sex === 1) === lone < 0) : fams.filter((p) => p.spouse), p = rng.pick(pool.length ? pool : fams);
  if (!relocate(sim, p, src, s, `Se mudó de ${src.name} a ${s.name}: allá pedían gente y ofrecían comida y tierra.`)) return;
  let n = 0; for (const id of [p.id, p.spouse, ...p.children]) { const q = sim.person(id); if (!q || q.dead || q.set !== s.id || q.task?.k !== 'migrar') continue; q.grain += take(s, R.FOOD, 1); n++; }
  if (n > 2) sim.log('migracion', `${s.name} pide pobladores y llega una familia de ${src.name}.`, 1, { set: s.id });
}
/** Se muda a otra ciudad con la gente que depende de esta persona. Devuelve false si no pudo salir. */
export function relocate(sim: Sim, p: Person, s: Settlement, best: Settlement, text: string, alone = false): boolean {
  const group = alone ? [p] : [p, sim.person(p.spouse), ...p.children.map((c) => sim.person(c)).filter((c) => c && !sim.adult(c))].filter((q): q is Person => !!q && !q.dead && q.set === s.id && !q.army && !q.exp);
  if (group.some((q) => sim.king(s.kingdom)?.ruler === q.id) || !goTo(sim, p, best.x, best.y)) return false;
  for (const q of group) {
    dropAll(sim, q); if (best.kingdom !== s.kingdom && !q.master) q.civ = has(sim.king(best.kingdom), 'ciud_universal') ? 1 : 0; if (q.office) q.office = ''; q.due = 0; q.owe = []; q.set = best.id; q.home = 0; q.path = null; q.job = 'ninguno'; q.happy = Math.max(q.happy, 45);
    q.task = { k: 'migrar', x: best.x, y: best.y, ph: 0, t: 0, id: best.id, a: 0, b: 0 };
    sim.bio(q, text); remember(sim, q, 'partida', { set: s, s: s.hungry > 40 ? 'huyendo del hambre' : '' }); s.left++;
  }
  return true;
}

/** Comportamiento de quien no pertenece a ningún asentamiento: unirse a los suyos o fundar. */
export function nomad(sim: Sim, p: Person): void {
  const { rng } = sim; let best: Settlement | null = null, bd = 45;
  for (const s of sim.st.settlements) {
    if (s.dead || (p.exiled && p.exiled === s.kingdom)) continue;
    const d = Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y)) + (s.sp === p.sp ? 0 : 22) + (p.culture && s.culture !== p.culture ? 8 : 0);
    if (d < bd) { bd = d; best = s; }
  }
  if (best && goTo(sim, p, best.x, best.y)) { p.task = { k: 'migrar', x: best.x, y: best.y, ph: 0, t: 0, id: best.id, a: 0, b: 0 }; return; }
  if (!sim.adult(p)) { p.task = { k: 'pasear', x: p.x, y: p.y, ph: 0, t: 8, id: 0, a: 0, b: 0 }; return; }
  const t = scout(sim, p.sp, p.x, p.y, 0, 13, 26);
  if (t && t.sc > 34 && rng.chance(0.6) && goTo(sim, p, t.x, t.y)) { p.task = { k: 'explorar', x: t.x, y: t.y, ph: 1, t: 0, id: 0, a: 0, b: 0 }; return; }
  for (let k = 0; k < 4; k++) { const x = p.x + rng.range(-16, 16), y = p.y + rng.range(-16, 16); if (inMap(sim.w, x, y) && goTo(sim, p, x, y)) { p.task = { k: 'explorar', x, y, ph: 0, t: 0, id: 0, a: 0, b: 0 }; return; } }
  p.task = { k: 'pasear', x: p.x, y: p.y, ph: 0, t: 10, id: 0, a: 0, b: 0 };
}
/** Fin de una exploración con intención de fundar. */
export function settleHere(sim: Sim, p: Person): void {
  if (siteScore(sim, p.sp, p.x, p.y) < 20 || p.set) return;
  // Si otros de su especie fundaron cerca mientras viajaba, se les une en vez de abrir un pueblo rival.
  const kin = sim.st.settlements.find((s) => !s.dead && s.sp === p.sp && !(p.culture && s.culture !== p.culture) && Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y)) <= 32);
  if (kin && goTo(sim, p, kin.x, kin.y)) { p.task = { k: 'migrar', x: kin.x, y: kin.y, ph: 0, t: 0, id: kin.id, a: 0, b: 0 }; return; }
  foundSettlement(sim, p.x, p.y, p, 0);
}
