import { MONTH_TEMP, TPY, monthOf } from '../core/calendar';
import { startEpidemic } from '../entities/life';
import { ANIMALS, SPECIES } from '../entities/species';
import { droughtAt, rainAt } from '../world/environment';
import { hasTech } from '../politics/tech';
import { atWarAny, settlementPolitics } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { NRES, P, R, S, type BuildingType, type Job, type Person, type Settlement } from '../sim/state';
import { ORE, coastal, nearestFresh } from '../world/world';
import { BUILDINGS, HOUSE_CAP, buildingsOf, canAfford, destroyBuilding, findField, hasBuilding, pay, planBuilding, working } from './buildings';
import { claimLand, releaseLand, tryExpand } from './expansion';
import { findOre, stockCap } from './jobs';

const BASE_PRICE = [1, 1, 1.2, 2.6, 1.8, 7, 5, 6, 2.6];
/** Consumo anual aproximado de alimento por habitante. */
export const FOOD_PER_HEAD = 2.4;

/** Administración mensual: censo, precios, oficios, obras, campos, ganado y política local. */
export function settlementMonth(sim: Sim, s: Settlement): void {
  const m = sim.mem(s.id).filter((p) => !p.dead);
  if (!m.length) { collapse(sim, s); return; }
  const adults = m.filter((p) => sim.adult(p));
  s.pop = m.length; s.adults = adults.length; s.peak = Math.max(s.peak, s.pop);
  s.radius = Math.max(s.radius, Math.min(17, Math.round(4.5 + Math.sqrt(s.pop) * 0.85)));
  if (monthOf(sim.tick) % 3 === 0) claimLand(sim, s);
  s.water = hasBuilding(sim, s, 'pozo') ? sim.idx(s.x, s.y) : nearestFresh(sim.w, s.x, s.y, 9);
  const starving = m.reduce((a, p) => a + (p.hunger > 85 ? 1 : 0), 0) / m.length * 100;
  s.hungry = s.hungry * 0.7 + starving * 0.3;
  for (let r = 0; r < NRES; r++) { s.prod[r] *= 0.917; s.cons[r] *= 0.917; const cap = stockCap(sim, s, r); if (s.stock[r] > cap) s.stock[r] = cap; }
  s.stock[R.FOOD] *= hasTech(sim.king(s.kingdom), 'almacenaje') ? 0.994 : 0.987;

  updatePrices(sim, s); fieldsMonth(sim, s); herdMonth(sim, s, m);
  // Las casas que nadie habita se vienen abajo.
  if (s.housing > s.pop * 1.7 + 12 && sim.rng.chance(0.25)) { const used = new Set(m.map((p) => p.home)), b = buildingsOf(sim, s, 'casa').find((q) => !used.has(q.id)); if (b) destroyBuilding(sim, b); }
  homes(sim, s, m); assignJobs(sim, s, adults); planWorks(sim, s);
  if (s.pop > 45 && !sim.st.diseases.some((d) => d.id === s.plague && !d.end) && sim.rng.chance(0.00022 * (s.pop / 60))) startEpidemic(sim, s);
  if (s.plague) {
    const d = sim.st.diseases.find((q) => q.id === s.plague);
    if (!d || !m.some((p) => p.sick === s.plague)) {
      s.plague = 0;
      if (d && !d.end && !sim.st.people.some((p) => p.sick === d.id)) { d.end = sim.tick; sim.log('epidemia', `Se extingue la ${d.name}: ${d.deaths} muertes entre ${d.cases} enfermos.`, d.deaths > 20 ? 4 : 2, { set: s.id }); }
    }
  } else { const sick = m.find((p) => p.sick); if (sick) { s.plague = sick.sick; const d = sim.st.diseases.find((q) => q.id === sick.sick); if (d) sim.log('epidemia', `La ${d.name} llega a ${s.name}.`, 2, { set: s.id }); } }
  if (monthOf(sim.tick) === 0) { if (s.left >= 10) sim.log('migracion', `${s.left} habitantes abandonan ${s.name}${s.hungry > 25 ? ' empujados por el hambre' : ''}.`, 2, { set: s.id }); s.left = 0; }
  settlementPolitics(sim, s, m);
  if (!s.dead) tryExpand(sim, s);
}

function collapse(sim: Sim, s: Settlement): void {
  if (sim.st.expeditions.some((e) => e.men.length && sim.person(e.men[0])?.set === s.id)) return;
  s.dead = sim.tick; s.pop = 0;
  releaseLand(sim, s);
  for (const b of buildingsOf(sim, s)) { sim.buildings.delete(b.id); const i = sim.idx(b.x, b.y); sim.w.bld[i] = 0; sim.touch(i); }
  sim.st.buildings = sim.st.buildings.filter((b) => b.set !== s.id); s.bld = [];
  const yrs = Math.floor((sim.tick - s.founded) / TPY);
  sim.log('caida', `${s.name} queda deshabitada tras ${yrs} ${yrs === 1 ? 'año' : 'años'}; llegó a tener ${s.peak} habitantes.`, s.peak > 40 ? 4 : 2, { set: s.id });
}

function updatePrices(sim: Sim, s: Settlement): void {
  const war = atWarAny(sim, s.kingdom);
  const want = [s.pop * 1.8, 12 + s.pop * 0.8, 10 + s.pop * 0.7, 4 + s.pop * 0.25, 4 + s.pop * 0.25, 2 + s.pop * 0.12, 2 + s.adults * 0.35, 1 + s.adults * (war ? 0.6 : 0.2), 4 + s.pop * 0.35];
  for (let r = 0; r < NRES; r++) { const goal = BASE_PRICE[r] * Math.max(0.3, Math.min(4, want[r] / (s.stock[r] + 1))); s.price[r] += (goal - s.price[r]) * 0.4; }
}

function fieldsMonth(sim: Sim, s: Settlement): void {
  const w = sim.w, dT = MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate, irr = hasTech(sim.king(s.kingdom), 'irrigacion');
  s.fields = s.fields.filter((i) => w.crop[i] > 0 && w.owner[i] === s.id);
  for (const i of s.fields) {
    if (w.crop[i] < 2 || w.crop[i] >= 200) { if (w.crop[i] >= 200 && w.temp[i] + dT < -3 && sim.rng.chance(0.3)) { w.crop[i] = 1; sim.touch(i); } continue; }
    const T = w.temp[i] + dT, before = w.crop[i] >> 6;
    if (T < -5) { if (sim.rng.chance(0.4)) w.crop[i] = 1; }
    else {
      const dry = droughtAt(sim, i), g = 40 * (0.55 + w.fert[i] / 130) * (T < 4 ? 0.35 : T > 34 ? 0.5 : 1) * (dry ? (irr ? 0.6 : 0.2) : 1) * (rainAt(sim, i % w.w, (i / w.w) | 0) ? 1.3 : 1);
      w.crop[i] = Math.min(210, w.crop[i] + Math.round(g));
    }
    if (w.crop[i] >> 6 !== before) sim.touch(i);
  }
}

function herdMonth(sim: Sim, s: Settlement, m: Person[]): void {
  if (!hasTech(sim.king(s.kingdom), 'domesticacion')) return;
  const herd = sim.st.animals.filter((a) => a.owner === s.id && a.hp > 0 && ANIMALS[a.sp].tame === 'ganado');
  if (!herd.length) return;
  s.stock[R.FOOD] += herd.length * 0.16; s.prod[R.FOOD] += herd.length * 0.16;
  const need = s.stock[R.FOOD] < m.length * 0.3, cap = 5 + s.pop * 0.3;
  if ((need && herd.length > 3) || herd.length > cap) { const a = herd.reduce((x, y) => (y.born < x.born ? y : x)); a.hp = 0; s.stock[R.FOOD] += ANIMALS[a.sp].meat * 1.4; s.prod[R.FOOD] += ANIMALS[a.sp].meat * 1.4; }
}

/** Reparte viviendas por núcleo familiar. */
function homes(sim: Sim, s: Settlement, m: Person[]): void {
  const occ = new Map<number, number>(); let cap = 0; const houses = buildingsOf(sim, s, 'casa').filter((b) => b.lvl > 0);
  for (const b of houses) { occ.set(b.id, 0); cap += HOUSE_CAP[Math.min(3, b.lvl)]; }
  s.housing = cap;
  for (const p of m) { if (p.home && !occ.has(p.home)) p.home = 0; if (p.home) occ.set(p.home, occ.get(p.home)! + 1); }
  for (const p of m) {
    if (p.home) continue;
    const kinHome = [p.spouse, p.mother, p.father].map((id) => (id ? sim.person(id) : undefined)).find((q) => q && q.set === s.id && q.home)?.home;
    if (kinHome && occ.has(kinHome) && (occ.get(kinHome)! < HOUSE_CAP[Math.min(3, sim.buildings.get(kinHome)!.lvl)] + 2)) { p.home = kinHome; occ.set(kinHome, occ.get(kinHome)! + 1); continue; }
    for (const b of houses) if (occ.get(b.id)! < HOUSE_CAP[Math.min(3, b.lvl)]) { p.home = b.id; occ.set(b.id, occ.get(b.id)! + 1); break; }
  }
}

const JOB_SKILL: Partial<Record<Job, number>> = { agricultor: S.FIELD, leñador: S.CRAFT, minero: S.CRAFT, albañil: S.CRAFT, herrero: S.CRAFT, cazador: S.COMBAT, comerciante: S.TRADE, soldado: S.COMBAT, sacerdote: S.LORE, investigador: S.LORE };
const JOB_PERS: Partial<Record<Job, number>> = { comerciante: P.SOC, soldado: P.COU, sacerdote: P.PIE, investigador: P.CUR, cazador: P.COU };

/** Traduce las necesidades del pueblo en vacantes y las cubre con los más aptos. */
function assignJobs(sim: Sim, s: Settlement, adults: Person[]): void {
  const k = sim.king(s.kingdom)!, A = adults.length, foodYears = s.stock[R.FOOD] / Math.max(1, s.pop * FOOD_PER_HEAD), st = s.stock;
  const val = sim.culture(s.culture)?.values ?? [], war = atWarAny(sim, s.kingdom), ruler = sim.person(k.ruler);
  const j: Partial<Record<Job, number>> = {};
  const foodShare = foodYears < 0.2 ? 0.78 : foodYears < 0.45 ? 0.6 : foodYears < 0.9 ? 0.45 : 0.3;
  const wild = sim.st.animals.length > 60 ? 0.22 : 0.08;
  const food = Math.max(1, Math.round(A * foodShare));
  j.cazador = Math.round(food * wild); j.agricultor = food - j.cazador;
  const sites = buildingsOf(sim, s).filter(working).length;
  j['albañil'] = sites ? Math.max(1, Math.round(A * 0.12)) : hasTech(k, 'construccion') || s.walls < s.wallsMax ? Math.round(A * 0.05) : 0;
  j.leñador = st[R.WOOD] < 14 + s.pop * 0.9 ? Math.max(1, Math.round(A * 0.14)) : Math.round(A * 0.03);
  const metal = hasTech(k, 'metalurgia');
  const mine = st[R.STONE] < 14 + s.pop * 0.7 || (metal && st[R.IRON] < 6 + s.pop * 0.3);
  j.minero = A > 6 && (findOre(sim, s, ORE.STONE) >= 0 || (metal && findOre(sim, s, ORE.IRON) >= 0)) ? Math.max(mine ? 1 : 0, Math.round(A * (mine ? 0.13 : 0.03) * (val.includes('artesana') ? 1.3 : 1))) : 0;
  j.herrero = metal && hasBuilding(sim, s, 'herreria') ? 1 + Math.floor(A / 40) : 0;
  j.comerciante = hasTech(k, 'comercio') && hasBuilding(sim, s, 'mercado') ? Math.max(1, Math.round(A * (val.includes('mercantil') ? 0.09 : 0.05))) : 0;
  j.sacerdote = s.religion && A > 12 ? Math.max(hasBuilding(sim, s, 'templo') ? 1 : 0, Math.round(A * 0.02)) : 0;
  j.investigador = foodYears > 0.15 && A > 10 ? Math.max(1, Math.round(A * (hasBuilding(sim, s, 'biblioteca') ? 0.07 : 0.035) * (val.includes('erudita') ? 1.4 : 1))) : 0;
  const aggr = ruler ? ruler.pers[P.AGR] : 50;
  j.soldado = A > 14 ? Math.round(A * ((war ? 0.16 : 0.05) + (aggr - 50) / 1400 + (val.includes('guerrera') ? 0.03 : 0))) : 0;

  const now: Partial<Record<Job, Person[]>> = {};
  for (const p of adults) { if (p.id === k.ruler || p.army || p.exp) continue; (now[p.job] ??= []).push(p); }
  const idle: Person[] = now['ninguno'] ?? [];
  for (const job of Object.keys(JOB_SKILL) as Job[]) {
    const have = now[job] ?? [], goal = j[job] ?? 0; s.jobs[job] = goal;
    const extra = have.length - goal; if (extra > 0) { have.sort((a, b) => a.skills[JOB_SKILL[job]!] - b.skills[JOB_SKILL[job]!] || a.id - b.id); idle.push(...have.splice(0, extra)); }
  }
  const order: Job[] = foodYears < 0.2 ? ['agricultor', 'cazador', 'albañil', 'leñador', 'soldado', 'minero', 'herrero', 'investigador', 'comerciante', 'sacerdote'] : ['albañil', 'leñador', 'investigador', 'herrero', 'soldado', 'agricultor', 'cazador', 'minero', 'comerciante', 'sacerdote'];
  for (const job of order) {
    let lack = (j[job] ?? 0) - (now[job]?.length ?? 0);
    while (lack-- > 0 && idle.length) {
      let bi = 0, bs = -1e9;
      for (let q = 0; q < idle.length; q++) { const p = idle[q], pe = JOB_PERS[job], sc = p.skills[JOB_SKILL[job]!] + (pe !== undefined ? p.pers[pe] * 0.6 : 0) + (p.job === job ? 25 : 0) - (job === 'soldado' ? (p.sex ? 0 : 14) + sim.age(p) / SPECIES[p.sp].life * 60 : 0); if (sc > bs) { bs = sc; bi = q; } }
      const p = idle.splice(bi, 1)[0]; if (p.job !== job) { p.job = job; if (p.bio.length < 40 && !p.bio.some((b) => b.s.startsWith('Empezó a trabajar como ' + job))) sim.bio(p, `Empezó a trabajar como ${job}.`); }
    }
  }
  for (const p of idle) p.job = 'agricultor';
}

/** Decide campos y obras según carencias. */
function planWorks(sim: Sim, s: Settlement): void {
  const k = sim.king(s.kingdom)!, all = buildingsOf(sim, s), open = all.filter(working).length;
  if (hasTech(k, 'agricultura')) {
    const goal = Math.min(150, Math.round(s.pop * (s.stock[R.FOOD] < s.pop ? 0.75 : 0.55)));
    for (let n = 0; n < 5 && s.fields.length < goal; n++) { const i = findField(sim, s); if (i < 0) break; sim.w.crop[i] = 1; sim.w.trees[i] = 0; sim.w.grass[i] = 0; s.fields.push(i); sim.touch(i); }
  }
  if (open >= 1 + Math.floor(s.pop / 45) || sim.tick - s.alarm < 20) return;
  const has = (t: BuildingType) => all.some((b) => b.type === t), can = (t: BuildingType) => (!BUILDINGS[t].tech || hasTech(k, BUILDINGS[t].tech!));
  const count = (t: BuildingType) => all.filter((b) => b.type === t).length;
  const plan = (t: BuildingType) => can(t) && canAfford(s, BUILDINGS[t].cost) && !!planBuilding(sim, s, t);
  if (s.housing + all.filter((b) => b.type === 'casa' && !b.lvl).length * 5 < s.pop + 3) {
    // Primero densificar: subir de nivel una casa ahorra suelo.
    const stone = hasTech(k, 'construccion'), tall = hasTech(k, 'arquitectura');
    const up = stone ? all.find((b) => b.type === 'casa' && !working(b) && b.lvl < (tall ? 3 : 2) && s.pop > 40) : undefined;
    const cost: [number, number][] = [[R.STONE, 8], [R.WOOD, 5]]; if (up && up.lvl === 2) cost.push([R.MATS, 8]);
    if (up && canAfford(s, cost)) { pay(s, cost); up.need += 35; return; }
    if (plan('casa')) return;
    return;
  }
  if (s.water < 0 || (!has('pozo') && s.pop > 35)) { if (!has('pozo') && plan('pozo')) return; }
  if (count('almacen') < Math.floor(s.pop / 45) + (s.pop > 18 ? 1 : 0) && plan('almacen')) return;
  if (!has('herreria') && plan('herreria')) return;
  if (s.religion && !has('templo') && s.pop > 28 && plan('templo')) return;
  if (!has('corral') && s.pop > 16 && plan('corral')) return;
  if (!has('mercado') && s.pop > 26 && plan('mercado')) return;
  if (!has('biblioteca') && s.pop > 36 && plan('biblioteca')) return;
  if (!has('puerto') && s.pop > 24 && coastal(sim.w, s.x, s.y, s.radius) && plan('puerto')) return;
  if (!has('cuartel') && s.pop > 32 && plan('cuartel')) return;
  if (!has('muralla') && s.pop > 40 && (s.alarm > 0 || atWarAny(sim, k.id) || s.id === k.capital) && plan('muralla')) return;
  const wall = all.find((b) => b.type === 'muralla' && !working(b) && b.lvl < 2);
  if (wall && hasTech(k, 'arquitectura') && s.stock[R.STONE] > 70 && s.stock[R.MATS] > 25) { pay(s, [[R.STONE, 55], [R.MATS, 20]]); wall.need += 180; return; }
  if (s.id === k.capital && !has('palacio') && s.pop > 70 && plan('palacio')) return;
}
