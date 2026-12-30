import { horsesMonth } from './horses';
import { practised } from '../lore/arts';
import { eduMonth } from '../lore/index';
import { adaptMonth } from '../entities/adapt';
import { broodMonth } from '../entities/brood';
import { inMap } from '../world/world';
import { shortage } from './jobs';
import { loreYear, memoirs } from '../mind/memory';
import { ornamentMonth } from '../culture/ornaments';
import { wallsMonth } from '../siege/walls';
import { fortMonth } from '../siege/fortify';
import { lastOf } from '../news/events';
import { partyMonth } from '../myth/parties';
import { guildBirth } from '../orgs/guilds';
import { yardMonth } from '../sea/ships';
import { magicMonth } from '../magic/spells';
import { has, hasIn } from '../law/legal';
import { holds } from '../law/principles';
import { jurisMonth } from '../law/thought';
import { usageMonth } from '../law/usage';
import { BIOMES, isDeepWater } from '../world/biomes';
import { landOf } from '../world/ecology';
import { SPECIES } from '../entities/species';
import { customs, schoolMonth } from '../law/schools';
import { plague } from '../history/prose';
import { MONTH_TEMP, TPY, monthOf } from '../core/calendar';
import { cityComfort, startEpidemic } from '../entities/life';
import { droughtAt, rainAt } from '../world/environment';
import { hasTech } from '../politics/tech';
import { settlementPolitics } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { NRES, R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { nearestFresh } from '../world/world';
import { manual } from '../player/me';
import { BUILDINGS, hasBuilding, HOUSE_CAP, buildingsOf, burnBuilding, destroyBuilding, maxHp, working } from './buildings';
import { claimLand, leaveRuin, growMonth, releaseLand, tryExpand } from './expansion';
import { assignJobs, foodYears, payWages } from './labor';
import { updatePrices } from '../econ/market';
import { econMonth } from '../econ/town';
import { assess, planWorks, setGoals } from './planning';
import { survey } from './sources';
import { updateCrises, updateStage } from './status';
import { drop, refreshStores } from './storage';
import { boon, heritageMonth } from '../culture/works';
import { civicMonth } from '../law';
import { cityMonth } from '../law/city';
import { ruled } from '../law/types';

/**
 * Consejo mensual de un pueblo. Cada paso es independiente y vive en su propio módulo:
 * relevar fuentes, medir reservas, decidir obras y repartir el trabajo.
 */
export function settlementMonth(sim: Sim, s: Settlement): void {
  const m = sim.mem(s.id).filter((p) => !p.dead);
  if (!m.length) { collapse(sim, s); return; }
  const adults = m.filter((p) => sim.adult(p)), month = monthOf(sim.tick);
  s.pop = m.length; s.adults = adults.length; s.peak = Math.max(s.peak, s.pop);
  adaptMonth(sim, s, m); broodMonth(sim, s, m);
  s.radius = Math.max(s.radius, Math.min(60, Math.round(4.5 + Math.sqrt(s.pop) * 0.85 + (s.eco.un > 0.1 && foodYears(s) < 1.5 ? 3 : 0) /* con brazos de sobra y poco pan se ocupa tierra más lejos */)));
  if (month % 3 === 0) claimLand(sim, s); if (month === 4) { loreYear(sim, s, m); for (const p of adults) if (p.skills[3] >= 42) memoirs(sim, p, s); }
  s.water = nearestFresh(sim.w, s.x, s.y, 18);
  const starving = m.reduce((a, p) => a + (p.hunger > 85 ? 1 : 0), 0) / m.length * 100, thirsty = m.reduce((a, p) => a + (p.thirst > 105 ? 1 : 0), 0) / m.length;
  s.hungry = s.hungry * 0.7 + starving * 0.3;
  for (let r = 0; r < NRES; r++) { s.prod[r] *= 0.917; s.cons[r] *= 0.917; } s.sold *= 0.917; s.bought *= 0.917;

  wallsMonth(sim, s); { const k = sim.king(s.kingdom); if (k && !k.dead) fortMonth(sim, s, k); } upkeep(sim, s); refreshStores(sim, s); spoil(sim, s);
  if (month % 2 === 0 || !s.near.trees.length) survey(sim, s);
  fieldsMonth(sim, s); foldHouses(sim, s, m); homes(sim, s, m); cityMonth(sim, s, adults, cityComfort(sim, s));
  setGoals(sim, s); updatePrices(sim, s); planWorks(sim, s); setGoals(sim, s); assess(sim, s);
  const own = sim.king(s.kingdom); if (own) { schoolMonth(sim, s, own, adults); guildBirth(sim, s); customs(sim, s, own, adults); heritageMonth(sim, s, own, m); ornamentMonth(sim, s); jurisMonth(sim, s, adults); usageMonth(sim, s, own); green(sim, s, own); magicMonth(sim, s, own, adults); partyMonth(sim, s, own); yardMonth(sim, s, own); eduMonth(sim, s, own, m, adults); }
  assignJobs(sim, s, adults); civicMonth(sim, s, adults); if (month % 3 === 1) payWages(sim, s, adults); { const k = sim.king(s.kingdom); if (k && !k.dead) econMonth(sim, s, k, adults.filter((p) => !p.dead)); }
  epidemics(sim, s, m); updateCrises(sim, s, thirsty); updateStage(sim, s);
  if (month === 0) { if (s.left >= 10) sim.log('migracion', `${s.left} habitantes abandonan ${s.name}${s.hungry > 25 ? ' empujados por el hambre' : ''}.`, 2, { set: s.id, why: s.hungry > 25 ? [lastOf(sim, TPY * 2, (e) => e.type === 'economia' && e.set === s.id && e.s.startsWith('El hambre'))] : [] }); s.left = 0; }
  settlementPolitics(sim, s, m);
  if (!s.dead) { horsesMonth(sim, s); tryExpand(sim, s); growMonth(sim, s, m); }
}

function epidemics(sim: Sim, s: Settlement, m: Person[]): void {
  // El hacinamiento y la falta de agua limpia multiplican el riesgo.
  const land = landOf(sim, s), med = hasTech(sim.king(s.kingdom), 'medicina'); // Los pantanos y la selva enferman; las hierbas del monte ayudan a quien sabe usarlas.
  const filth = (1 + land.sick * 1.6) * (1 - land.herb * (med ? 0.35 : 0.1)) * (s.pop > s.housing * 1.2 ? 2 : 1) * (s.stock[R.WATER] < s.pop * 0.05 ? 1.6 : 1) * (ruled(s, 'limpieza') ? 0.5 : 1) * (hasBuilding(sim, s, 'banos') ? 0.5 : 1) * (1 - Math.min(60, boon(sim, s, 'salud')) / 100) * (has(sim.king(s.kingdom), 'sanidad') ? 0.67 : 1);
  if (s.pop > 45 && !sim.st.off.includes('pestes') && !sim.st.diseases.some((d) => d.id === s.plague && !d.end) && sim.rng.chance(Math.min(0.004, 0.00022 * (s.pop / 60) * filth))) startEpidemic(sim, s);
  if (s.plague) {
    const d = sim.st.diseases.find((q) => q.id === s.plague);
    if (!d || !m.some((p) => p.sick === s.plague)) {
      s.plague = 0;
      if (d && !d.end && !sim.st.people.some((p) => p.sick === d.id)) { d.end = sim.tick; sim.log('epidemia', `Se extingue ${plague(d.name)}: ${d.deaths} muertes entre ${d.cases} enfermos.`, d.deaths > 20 ? 4 : 2, { set: s.id, th: `p${d.id}` }); }
    }
  } else { const sick = m.find((p) => p.sick); if (sick) { s.plague = sick.sick; const d = sim.st.diseases.find((q) => q.id === sick.sick); if (d) sim.log('epidemia', `${plague(d.name, true)} llega a ${s.name}.`, 2, { set: s.id, th: `p${d.id}` }); } }
}

/** Desgaste de los edificios, anegamiento de depósitos y casas vacías que se vienen abajo. */
function upkeep(sim: Sim, s: Settlement): void {
  const w = sim.w, worn = hasTech(sim.king(s.kingdom), 'arquitectura') ? 0.0025 : 0.004;
  for (const b of buildingsOf(sim, s)) {
    if (w.flood[sim.idx(b.x, b.y)]) { burnBuilding(sim, b.id, 9, 'la inundación'); continue; }
    if (!working(b) && sim.rng.chance(0.5)) { b.hp -= maxHp(b) * worn * 2; if (b.hp <= 0) burnBuilding(sim, b.id, 1, 'abandono'); }
  }
}
/** Cuando sobran techos, las familias se juntan en menos casas y la que queda vacía se desarma: el solar vuelve a estar libre y la mitad de la madera y la piedra queda ahí para acarrear. */
export function foldHouses(sim: Sim, s: Settlement, m: Person[]): void {
  const h = buildingsOf(sim, s, 'casa').filter((b) => b.lvl > 0); if (h.length < 2 || !sim.rng.chance(0.6)) return; const live = new Map<number, number>(); let cap = 0; for (const b of h) cap += HOUSE_CAP[Math.min(3, b.lvl)]; for (const p of m) if (p.home) live.set(p.home, (live.get(p.home) ?? 0) + (manual(sim, p.id) ? 1000 : 1));
  const b = h.filter((q) => !working(q) && (live.get(q.id) ?? 0) < 1000 && cap - HOUSE_CAP[Math.min(3, q.lvl)] >= m.length * 1.25 + 8 && !manual(sim, q.own ?? 0)).sort((x, y) => x.lvl - y.lvl || Number(!!x.own) - Number(!!y.own) || (live.get(x.id) ?? 0) - (live.get(y.id) ?? 0) || x.id - y.id)[0]; if (!b) return;
  for (const p of m) if (p.home === b.id) p.home = 0; const { x, y } = b; destroyBuilding(sim, b); for (const [r, n] of BUILDINGS.casa.cost) drop(sim, x, y, r, n * 0.5);
}
/** Lo perecedero se echa a perder; lo que excede la capacidad queda a la intemperie y se pierde de a poco. */
function spoil(sim: Sim, s: Settlement): void {
  const salt = practised(s, 'salazon') ? 0.8 : 1, silo = hasTech(sim.king(s.kingdom), 'almacenaje'), lose = (r: number, f: number) => { const n = s.stock[r] * f; s.stock[r] -= n; s.cons[r] += n; };
  lose(R.FOOD, (silo ? 0.006 : 0.013) * salt); lose(R.BREAD, (silo ? 0.012 : 0.022) * salt); lose(R.LEATHER, 0.002); lose(R.WOOL, 0.002); if (droughtAt(sim, sim.idx(s.x, s.y))) lose(R.WATER, 0.06);
  for (let r = 0; r < NRES; r++) if (s.stock[r] > s.cap[r]) lose(r, (1 - s.cap[r] / s.stock[r]) * 0.35);
}

function collapse(sim: Sim, s: Settlement): void {
  if (sim.st.expeditions.some((e) => e.men.length && sim.person(e.men[0])?.set === s.id)) return;
  s.dead = sim.tick; s.pop = 0; leaveRuin(sim, s); releaseLand(sim, s);
  const yrs = Math.floor((sim.tick - s.founded) / TPY);
  sim.log('caida', `${s.name} queda deshabitada ${yrs < 1 ? 'antes de cumplir un año' : `tras ${yrs} ${yrs === 1 ? 'año' : 'años'}`}; llegó a tener ${s.peak} ${s.peak === 1 ? 'habitante' : 'habitantes'}.`, s.peak > 40 ? 4 : 2, { set: s.id });
}

function fieldsMonth(sim: Sim, s: Settlement): void {
  const w = sim.w, dT = MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate, irr = hasTech(sim.king(s.kingdom), 'irrigacion'), turns = hasIn(sim, s, 'aguas'), rest = hasIn(sim, s, 'barbecho');
  s.fields = s.fields.filter((i) => w.crop[i] > 0 && w.owner[i] === s.id);
  for (const i of s.fields) {
    if (rest && w.fert[i] < 90 && sim.rng.chance(0.1)) w.fert[i]++;
    if (w.crop[i] < 2 || w.crop[i] >= 200) { if (w.crop[i] >= 200 && w.temp[i] + dT < -3 && sim.rng.chance(0.3)) { w.crop[i] = 1; sim.touch(i); } continue; }
    const T = w.temp[i] + dT, before = w.crop[i] >> 6;
    if (T < -5) { if (sim.rng.chance(0.4)) w.crop[i] = 1; }
    else {
      const dry = droughtAt(sim, i), g = 40 * (0.55 + w.fert[i] / 130) * (T < 4 ? 0.35 : T > 34 ? 0.5 : 1) * (dry ? (irr ? (turns ? 0.75 : 0.6) : turns ? 0.5 : 0.2) : 1) * (rainAt(sim, i % w.w, (i / w.w) | 0) ? 1.3 : 1);
      w.crop[i] = Math.min(210, w.crop[i] + Math.round(g));
    }
    if (w.crop[i] >> 6 !== before) sim.touch(i);
  }
}

/** Se repone lo talado: porque la ley lo manda o porque ya no queda leña cerca y el pueblo planta un monte propio en sus baldíos. Cada árbol tarda en crecer lo suyo. */
function green(sim: Sim, s: Settlement, k: Kingdom): void {
  const law = hasIn(sim, s, 'reforestar'), bare = s.pop > 25 && s.near.trees.length < 10 && shortage(s, R.WOOD) > 0.3, n = (law ? 14 : holds(k, 'precaucion') ? 4 : 0) + (bare ? Math.min(12, 3 + Math.floor(s.pop / 40)) : 0), w = sim.w, r = s.radius; for (let t = 0; t < n; t++) { const x = s.x + sim.rng.range(-r, r), y = s.y + sim.rng.range(-r, r); if (x < 0 || y < 0 || x >= w.w || y >= w.h) continue; let i = sim.idx(x, y); if (bare && !w.trees[i]) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (inMap(w, x + u, y + v)) { const j = sim.idx(x + u, y + v); if (w.trees[j] >= 40 && w.trees[j] < 100) i = j; } /* antes que plantar otro, se cuida el retoño que ya está */ if (w.owner[i] !== s.id || w.trees[i] > 99 || BIOMES[w.biome[i]].trees < (bare ? 10 : 60) || w.crop[i] || w.bld[i] || w.road[i] || w.oreN[i]) continue; w.trees[i] = Math.min(100, w.trees[i] + 45); sim.touch(i); }
}

/** Reparte viviendas por núcleo familiar. */
function homes(sim: Sim, s: Settlement, m: Person[]): void {
  const occ = new Map<number, number>(); let cap = 0, at = 0; const houses = buildingsOf(sim, s, 'casa').filter((b) => b.lvl > 0), fits = (l: number) => HOUSE_CAP[Math.min(3, l)];
  for (const b of houses) { occ.set(b.id, 0); cap += fits(b.lvl); }
  s.housing = cap;
  for (const p of m) { if (p.home && !occ.has(p.home)) p.home = 0; if (p.home) occ.set(p.home, occ.get(p.home)! + 1); }
  // Las casas levantadas en el agua sólo las usa quien nada.
  const wet = houses.filter((b) => isDeepWater(sim.w.biome[sim.idx(b.x, b.y)])), sea = new Set(wet.map((b) => b.id)), dry = wet.length ? houses.filter((b) => !sea.has(b.id)) : houses; let deep = 0;
  for (const p of m) {
    const swim = wet.length > 0 && SPECIES[p.sp].swim; if (p.home && !swim && sea.has(p.home)) p.home = 0; if (p.home) continue;
    const kinHome = [p.spouse, p.mother, p.father].map((id) => (id ? sim.person(id) : undefined)).find((q) => q && q.set === s.id && q.home)?.home;
    if (kinHome && occ.has(kinHome) && (swim || !sea.has(kinHome)) && occ.get(kinHome)! < fits(sim.buildings.get(kinHome)!.lvl) + 2) { p.home = kinHome; occ.set(kinHome, occ.get(kinHome)! + 1); continue; }
    if (swim) { while (deep < wet.length && occ.get(wet[deep].id)! >= fits(wet[deep].lvl)) deep++; if (deep < wet.length) { p.home = wet[deep].id; occ.set(p.home, occ.get(p.home)! + 1); continue; } }
    while (at < dry.length && occ.get(dry[at].id)! >= fits(dry[at].lvl)) at++;
    if (at < dry.length) { p.home = dry[at].id; occ.set(p.home, occ.get(p.home)! + 1); }
  }
}
