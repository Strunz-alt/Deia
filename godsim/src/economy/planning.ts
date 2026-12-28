import { RIPE } from '../culture/cosmos';
import { cosmosOf, ripeOf } from '../culture/culture';
import { HERITAGE, heritageOf } from './heritage';
import { threat } from '../politics/defense';
import { atWarAny } from '../politics/kingdom';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { NRES, R, type BuildingType, type Settlement } from '../sim/state';
import { coastal } from '../world/world';
import { BUILDINGS, buildingName, buildingsOf, costOf, destroyBuilding, findFields, lacking, planBuilding, upgrade, working, type Cost } from './buildings';
import { foodYears } from './labor';
import { portProject } from '../sea/demand';
import { shipsOf } from '../sea/ships';
import { shortage, herdCap, mineable, unknownNeeds } from './jobs';
import { campLoad, knows, oreDistance, outpost, riskAt } from './sources';
import { full } from './storage';
import { has, has as rule, hasIn, under } from '../law/legal';
import { hasTaxes } from '../law/taxes';

export const BASE_PRICE = [1, 1, 1.2, 2.2, 1.8, 7, 6, 7, 2.6, 2.4, 3.4, 1.1, 1.8, 4.2, 9, 2.4, 2, 5, 0.2, 1.1];
const metal = (sim: Sim, s: Settlement) => hasTech(sim.king(s.kingdom), 'metalurgia');

/** Instituciones del reino que se reúnen en el Senado. */ const SEATED: string[] = ['senado', 'asamblea', 'magistrados', 'tribunado'];
/** Reservas que el pueblo quiere tener. De acá salen los precios, el trabajo y lo que se comercia. */
export function setGoals(sim: Sim, s: Settlement): void {
  const k = sim.king(s.kingdom), war = atWarAny(sim, s.kingdom), m = metal(sim, s), c = hasTech(k, 'construccion'), A = s.adults, P = s.pop, g = s.goal, has = (t: BuildingType) => s.bld.some((id) => { const b = sim.buildings.get(id); return b?.type === t && b.lvl > 0; });
  let arms = 0; for (const p of sim.mem(s.id)) if (p.job === 'soldado' || p.job === 'guardia') arms++;
  g.fill(0);
  g[R.FOOD] = 20 + P * 1.6; g[R.WATER] = 10 + P * 0.35; g[R.WOOD] = 26 + P * 0.35 + (coastal(sim.w, s.x, s.y, 9) ? shipsOf(sim, s).length * 3 : 0); g[R.STONE] = 12 + P * 0.25; g[R.CLAY] = c ? 8 + P * 0.06 : 0; g[R.MATS] = c ? 6 + P * 0.1 : 0; g[R.PLANKS] = c ? 8 + P * 0.1 : 0;
  g[R.IRON] = m ? 8 + A * 0.1 : 0; g[R.COAL] = m ? 6 + A * 0.1 : 0; g[R.COPPER] = m ? 5 + A * 0.05 : 0; g[R.TIN] = m ? 2 + A * 0.02 : 0; g[R.INGOTS] = m ? 6 + A * 0.08 : 0; g[R.TOOLS] = 2 + A * 0.22;
  g[R.WEAPONS] = 1 + arms * 0.4 + A * (war ? 0.3 : 0.05); g[R.ARMOR] = m ? 1 + arms * (war ? 0.5 : 0.25) : 0; g[R.LEATHER] = 3 + P * 0.05; g[R.WOOL] = 3 + P * 0.05; g[R.CLOTH] = 2 + A * 0.18; g[R.GOLD] = 2 + P * 0.12; g[R.BREAD] = has('molino') ? P * 0.5 : 0;
  if (war && c && (has('cuartel') || has('taller'))) { g[R.PLANKS] += 14 + P * 0.05; g[R.LEATHER] += arms * 0.2; } // Arietes, escudos y corazas de cuero.
  for (const n of s.next.slice(0, 2)) for (const [r, q] of n.lack) g[r] += q * 1.15;
  // Quien no puede comprar no encarga: el consumo de ropa, pan y herramientas sigue al poder de compra.
  for (const r of [R.CLOTH, R.BREAD, R.TOOLS]) g[r] *= s.work.spend;
  if (rule(k, 'ec_taller')) for (const r of [R.TOOLS, R.CLOTH, R.PLANKS, R.INGOTS]) g[r] *= 1.5; if (rule(k, 'ec_guerra')) { g[R.WEAPONS] *= 3; g[R.ARMOR] *= 3; } if (rule(k, 'ec_autarq')) for (let r = 0; r < NRES; r++) g[r] *= 1.25; if (rule(k, 'ec_plan')) g[R.FOOD] *= 1.25;
  for (let r = 0; r < NRES; r++) if (r !== R.FOOD) g[r] = Math.min(g[r], s.cap[r] * 0.95);
}
/** El precio sigue a la escasez. La ley puede ponerle techo o dejarlo suelto. */
export function updatePrices(sim: Sim, s: Settlement): void { const law = under(sim, s), infl = sim.king(s.kingdom)?.legal.infl ?? 1, fixed = rule(law, 'precios_reg') || rule(law, 'ec_plan'), loose = !fixed && (rule(law, 'precios_lib') || rule(law, 'ec_laissez')), top = fixed ? 1.5 : rule(law, 'libre_comp') ? 3 : loose ? 6 : 4, quick = loose ? 0.6 : 0.4; for (let r = 0; r < NRES; r++) { const goal = BASE_PRICE[r] * Math.max(0.3, Math.min(top, (s.goal[r] + 2) / (s.stock[r] + 2))) * (r === R.GOLD ? 1 : infl); s.price[r] += (goal - s.price[r]) * quick; } }

/** Mide las necesidades del pueblo, de 0 a 100, y las ordena por urgencia. */
export function assess(sim: Sim, s: Settlement): void {
  const fy = foodYears(s), war = atWarAny(sim, s.kingdom), n: [string, number][] = [], add = (k: string, v: number) => { if (v >= 8) n.push([k, Math.min(100, Math.round(v))]); };
  add('Alimentos', 95 - fy * 110 + s.hungry); add('Agua', s.water < 0 && s.stock[R.WATER] < s.pop * 0.1 ? 90 : 60 * shortage(s, R.WATER)); add('Vivienda', ((s.pop + 3 - s.housing) / Math.max(6, s.pop)) * 160);
  add('Depósitos', Math.max(...[R.FOOD, R.WOOD, R.STONE, R.TOOLS].map((r) => (s.stock[r] / s.cap[r] - 0.8) * 250)));
  add('Herramientas', metal(sim, s) ? shortage(s, R.TOOLS) * 55 : 0); add('Madera', shortage(s, R.WOOD) * 65); add('Piedra y minerales', Math.max(...mineable(sim, s).map((r) => shortage(s, r))) * 45); add('Ropa', shortage(s, R.CLOTH) * 32);
  add('Defensa', (sim.tick - s.alarm < 240 ? 55 : 0) + (war ? 25 : 0) - (s.walls > 0 ? 20 : 0) + shortage(s, R.WEAPONS) * 12); add('Salud', s.plague ? 70 : 0); add('Obras', buildingsOf(sim, s).filter(working).length * 9);
  s.needs = n.sort((a, b) => b[1] - a[1]).slice(0, 7);
}

interface Project { t: string; score: number; cost: Cost; run: () => boolean }
/**
 * Consejo mensual: propone proyectos con un puntaje según el contexto (frontera, minas, comercio,
 * hambre...) y ejecuta el mejor que pueda pagar entero. Si el mejor no alcanza, lo que le falta
 * pasa a ser meta de producción, y mientras tanto no se gastan esos materiales en otra cosa.
 */
export function planWorks(sim: Sim, s: Settlement): void {
  const k = sim.king(s.kingdom)!, all = buildingsOf(sim, s), open = all.filter(working).length, fy = foodYears(s), w = sim.w;
  if (hasTech(k, 'agricultura') && sim.tick - s.alarm > 20) {
    const goal = Math.round(s.pop * (fy < 0.4 ? 0.8 : fy < 1 ? 0.65 : 0.5) * (s.pop > 300 ? 1.35 : 1) * (rule(k, 'ec_agro') ? 1.15 : 1) * (hasIn(sim, s, 'barbecho') ? 0.9 : 1)), step = 5 + Math.floor(s.pop / 60);
    for (const i of findFields(sim, s, Math.min(step, Math.ceil(goal - s.fields.length)))) { w.crop[i] = 1; w.trees[i] = 0; w.grass[i] = 0; w.berry[i] = 0; s.fields.push(i); sim.touch(i); }
  }
  s.next = []; if (sim.tick - s.alarm < 20) return;
  const count = (t: BuildingType) => { let n = 0; for (const b of all) if (b.type === t) n++; return n; }, can = (t: BuildingType) => !BUILDINGS[t].tech || hasTech(k, BUILDINGS[t].tech!), list: Project[] = [];
  const add = (t: BuildingType, score: number) => { if (score > 0 && can(t) && (t === 'casa' || all.reduce((n, b) => n + (b.type === t && working(b) ? 1 : 0), 0) < 1 + Math.floor(s.pop / 1500))) list.push({ t: BUILDINGS[t].name, score, cost: costOf(sim, s, t), run: () => !!planBuilding(sim, s, t) }); };
  const P = s.pop, war = atWarAny(sim, k.id), front = sim.tick - s.alarm < 1200 || war, sat = (r: number) => s.stock[r] / s.cap[r], mines = s.ores.length > 12, c = hasTech(k, 'construccion');

  let roomy = s.housing; for (const b of all) if (b.type === 'casa' && !b.lvl) roomy += 5; const ahead = fy > 0.35 && s.hungry < 10 ? P * 0.08 : 0, short = P + 3 + ahead - roomy; // Con la despensa llena se edifica para los que vienen.
  if (short > 0) {
    const sc = 62 + Math.min(34, (short / P) * 90), tall = hasTech(k, 'arquitectura'), up = c && P > 40 ? all.find((b) => b.type === 'casa' && !working(b) && b.lvl < (tall ? 3 : 2)) : undefined, cost: Cost = up?.lvl === 2 ? [[R.MATS, 10], [R.PLANKS, 6]] : [[R.STONE, 8], [R.PLANKS, 6]];
    if (up) list.push({ t: 'Ampliar viviendas', score: sc + (lacking(sim, s, cost).length ? -14 : 3), cost, run: () => (upgrade(sim, up, cost, 35), true) });
    add('casa', sc);
  }
  add('pozo', s.water < 0 ? 92 : count('pozo') < Math.floor(P / 180) + (P > 30 ? 1 : 0) ? 48 : 0);
  add('granero', count('granero') < 1 + Math.floor(P / 130) && P > 14 ? 40 + Math.max(0, sat(R.FOOD) - 0.55) * 110 : sat(R.FOOD) > 0.93 && fy < 1.6 ? 52 : 0);
  add('deposito', Math.max(sat(R.WOOD), sat(R.STONE)) > 0.85 || s.next.length ? 46 : count('deposito') < Math.floor(P / 90) + (P > 45 ? 1 : 0) ? 36 : 0);
  add('almacen', count('almacen') < Math.floor(P / 110) + (P > 20 ? 1 : 0) ? 41 : Math.max(sat(R.TOOLS), sat(R.PLANKS), sat(R.CLOTH)) > 0.93 && count('almacen') < P / 40 ? 34 : 0);
  add('granja', s.fields.length > 12 && count('granja') < s.fields.length / 45 ? 33 + (fy < 0.5 ? 14 : 0) : 0);
  add('corral', P > 14 && !count('corral') ? 37 : 0); add('establo', P > 30 && count('establo') < 1 + Math.floor(P / 400) ? 20 + (front ? 14 : 0) : 0);
  add('aserradero', P > 16 && count('aserradero') < 1 + Math.floor(P / 500) ? 43 : 0);
  add('horno', P > 18 && count('horno') < 1 + Math.floor(P / 350) && knows(sim, s, R.CLAY) ? 38 + (mines ? 8 : 0) : 0);
  add('herreria', P > 14 && count('herreria') < 1 + Math.floor(P / 350) && (mineable(sim, s).some((r) => (r === R.IRON || r === R.COPPER) && knows(sim, s, r)) || s.stock[R.IRON] + s.stock[R.INGOTS] > 6) ? 42 + (mines ? 6 : 0) + (war ? 10 : 0) : 0);
  add('taller', P > 18 && count('taller') < 1 + Math.floor(P / 500) && s.stock[R.WOOL] + s.stock[R.LEATHER] > 3 ? 32 : 0);
  add('molino', P > 40 && count('molino') < 1 + Math.floor(P / 350) && fy > 0.25 ? 30 : 0);
  add('mercado', P > 26 && !count('mercado') ? 34 : 0); add('taberna', P > 60 && count('taberna') < 1 + Math.floor(P / 500) ? 22 : 0);
  add('templo', s.religion && P > 28 && count('templo') < 1 + Math.floor(P / 700) ? 30 : 0); add('esc_derecho', P > 60 && !count('esc_derecho') ? 21 : 0); add('academia', P > 70 && !count('academia') ? 19 : 0); add('torre_arcana', P > 70 && !count('torre_arcana') && !sim.st.off.includes('magia') && sim.mem(s.id).filter((p) => !p.dead && p.job === 'hechicero').length > 1 ? 20 : 0); add('biblioteca', P > 36 && count('biblioteca') < 1 + Math.floor(P / 900) ? 27 : 0);
  add('puerto', P > 24 && !count('puerto') && coastal(w, s.x, s.y, s.radius) ? 27 : 0); add('astillero', P > 30 && count('puerto') && !count('astillero') ? 28 : 0); add('casa_avent', sim.st.orgs.some((o) => !o.dead && o.kind === 'aventureros' && (o.set === s.id || o.branches.includes(s.id))) && !count('casa_avent') ? 29 : 0); add('ayuntamiento', P > 70 && !count('ayuntamiento') ? 26 : 0); add('hospital', P > 60 && count('hospital') < 1 + Math.floor(P / 800) ? 24 + (s.plague ? 25 : 0) : 0);
  add('armeria', P > 40 && !count('armeria') ? 19 + (front ? 18 : 0) + (sat(R.WEAPONS) > 0.85 ? 12 : 0) : 0); add('cuartel', P > 40 && !count('cuartel') ? 18 + (front ? 20 : 0) : 0); add('torre', P > 34 && count('torre') < 1 + Math.floor(P / 250) + (s.fort ? 1 : 0) ? 15 + (front ? 22 : 0) + (s.fort ? 26 : 0) : 0);
  add('juzgado', P > 80 && s.judges.length && !count('juzgado') ? 31 + Math.min(14, sim.docket(s.id).length) : 0); add('tribunal', P > 260 && s.judges.length && count('juzgado') && !count('tribunal') ? 26 + Math.min(14, sim.docket(s.id).length) : 0);
  const magic = !sim.st.off.includes('magia') && !has(k, 'magia_prohib'); add('concejo', P > 48 && s.city.council.length > 1 && !count('concejo') ? 29 : 0); add('senado', s.id === k.capital && P > 120 && !count('senado') && k.legal.inst.some((q) => SEATED.includes(q.k)) ? 25 : 0);
  add('esc_magia', magic && P > 85 && !count('esc_magia') && sim.mem(s.id).some((p) => !p.dead && p.gift > 0) ? 18 : 0); add('esc_militar', P > 90 && count('cuartel') && !count('esc_militar') && sim.mem(s.id).filter((p) => !p.dead && p.job === 'soldado').length > 5 ? 17 + (front ? 6 : 0) : 0);
  add('gremio', P > 75 && !count('gremio') && count('herreria') + count('taller') + count('aserradero') > 1 ? 21 : 0); add('banos', P > 95 && !count('banos') ? 20 + (s.plague ? 12 : 0) : 0); add('teatro', P > 130 && !count('teatro') ? 17 : 0); add('aduana', P > 65 && count('mercado') && !count('aduana') ? 20 : 0);
  add('carcel', P > 70 && hasIn(sim, s, 'prision') && count('carcel') < 1 + Math.floor(P / 1200) ? 33 + Math.min(12, k.legal.crime) : 0); add('tesoreria', P > 80 && hasTaxes(under(sim, s)) && count('tesoreria') < 1 + Math.floor(P / 900) ? 32 + Math.min(14, s.fisc[R.FOOD] / 12) : 0);
  // Lo propio de la cultura: primero el edificio de todos los días; la obra mayor pide una cultura madura y una ciudad grande.
  const cos = cosmosOf(sim, s), ripe = ripeOf(sim, s.culture); if (cos) for (const h of heritageOf(cos.id)) { const g = HERITAGE[h].great; if (!count(h) && (g ? P > 110 && ripe >= RIPE.ley : P > 45 && ripe >= 15)) add(h, (g ? 23 : 24) + ripe * 0.06 + (s.id === k.capital ? 4 : 0)); }
  const peril = threat(sim, s, k) * 34 + (front ? 12 : 0) + (s.fort ? 40 : 0) + (s.id === k.capital ? 6 : 0); add('muralla', P > 22 && !count('muralla') ? 20 + peril : 0); add('palacio', s.id === k.capital && P > 70 && !count('palacio') ? 21 : 0);
  const wall = all.find((b) => b.type === 'muralla' && !working(b) && b.lvl > 0 && b.lvl < 3); if (wall && P > 34 && hasTech(k, wall.lvl === 1 ? 'fortificacion' : 'arquitectura')) { const cost: Cost = wall.lvl === 1 ? [[R.STONE, 45], [R.MATS, 10]] : [[R.STONE, 55], [R.MATS, 20], [R.INGOTS, 6]]; list.push({ t: wall.lvl === 1 ? 'Muralla de piedra' : 'Puertas fortificadas', score: 16 + peril, cost, run: () => (upgrade(sim, wall, cost, 180), true) }); }

  { const p = portProject(sim, s, k); if (p) list.push(p); }
  list.sort((a, b) => b.score - a.score || (a.t < b.t ? -1 : 1));
  // Sólo se reserva material para una obra que puede completarse: esperar tablas sin aserradero trabaría todo.
  const done = (t: BuildingType) => all.some((b) => b.type === t && b.lvl), makes = (r: number) => (r === R.PLANKS ? done('aserradero') : r === R.MATS ? done('horno') : r === R.INGOTS || r === R.TOOLS || r === R.WEAPONS ? done('horno') || done('herreria') : r === R.CLAY || r === R.IRON || r === R.GOLD ? knows(sim, s, r) : true);
  const held = new Set<number>(), slots = 1 + Math.floor(P / 45) + (has(k, 'ec_obras') ? 1 : 0); let busy = open;
  for (const p of list) {
    const lack = lacking(sim, s, p.cost);
    if (!lack.length) { if (busy < slots && !p.cost.some(([r]) => held.has(r)) && p.run()) busy++; else if (s.next.length < 3 && busy >= slots) s.next.push({ t: p.t, lack: [] }); }
    else if (s.next.length < 3) { s.next.push({ t: p.t, lack }); if (!held.size && lack.every(([r]) => makes(r))) for (const [r] of p.cost) held.add(r); }
  }
  // Fuentes lejanas: si falta un material y no hay cerca, se abre un puesto de extracción.
  if (P > 22 && busy <= slots) { if (shortage(s, R.WOOD) > 0.2 && s.near.trees.length < 8) { if (outpost(sim, s, R.WOOD)) return; } for (const r of mineable(sim, s)) if (shortage(s, r) > 0.3 && knows(sim, s, r) && oreDistance(sim, s, r) > 14 && outpost(sim, s, r)) return; }
  // Puestos agotados: se desmontan cuando ya no queda nada que llevarse.
  s.escort = 0; for (const b of all) if (b.type === 'campamento' && b.lvl) { if (riskAt(sim, s, sim.idx(b.x, b.y)) > 0 || (war && enemyNear(sim, s, b.x, b.y))) { if (!guarded(sim, s, b.x, b.y)) s.escort = b.id; } if (campLoad(b) < 1 && !around(sim, b.x, b.y, b.res) && sim.tick - b.born > 240) { b.hp = 0; } }
  for (const b of all) if (b.type === 'campamento' && b.hp <= 0) { sim.log('economia', `${s.name} abandona un puesto agotado: ${buildingName(b).toLowerCase()}.`, 1, { set: s.id, x: b.x, y: b.y }); destroyBuilding(sim, b); }
}
function around(sim: Sim, x: number, y: number, res: number): boolean { const w = sim.w; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w.w || b >= w.h) continue; const i = sim.idx(a, b); if (res === R.WOOD ? w.trees[i] >= 100 : w.oreN[i] > 0) return true; } return false; }
const guarded = (sim: Sim, s: Settlement, x: number, y: number) => { let g = 0; sim.pgrid.near(x, y, 7, (p) => { if (p.set === s.id && p.job === 'soldado') g++; }); return g >= 2; };
export const enemyNear = (sim: Sim, s: Settlement, x: number, y: number, r = 9) => { let e = false; sim.pgrid.near(x, y, r, (p) => { if (p.army && !p.dead) { const a = sim.st.armies.find((q) => q.id === p.army); if (a && sim.atWar(a.kingdom, s.kingdom)) { e = true; return true; } } }); return e; };
export { full, herdCap, unknownNeeds };
