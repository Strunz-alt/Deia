import { wildHorse } from './horses';
import { mastered } from '../lore/arts';
import { lesson, lore } from '../lore/index';
import { PAGES, desk } from '../lore/tomes';
import { offered } from '../econ/market';
import { SCARCE, onLand, wildNow } from '../ai/animals';
import { remember } from '../mind/memory';
import { kindAt, mend } from '../siege/walls';
import { clear, quarryAt, raiseSeg, wallTasks } from '../siege/fortify';
import { KINDS } from '../siege/forts';
import { practice, sk } from '../entities/practice';
import { toll } from '../entities/adapt';
import { AT, edge, grip, injure, needsCare, treat } from '../entities/body';
import { maxLife } from '../entities/body';
import { idle, marchTo } from '../politics/revolt';
import { cradle } from '../culture/ancient';
import { giftOf } from '../culture/culture';
import { openTrial } from '../player/ballots';
import { manual } from '../player/me';
import { arm, ranged } from '../entities/gear';
import { MONTH_TEMP, monthOf, seasonOf } from '../core/calendar';
import { ANIMALS, SPECIES, oneOf } from '../entities/species';
import { convert, hurt } from '../entities/life';
import { mkTask, refresh } from '../ai/people';
import { goTo, stepToward, walk } from '../ai/move';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, R, S, type Animal, type Building, type BuildingType, type Drop, type Job, type Person, type Settlement, type Task } from '../sim/state';
import { isDeepWater, walkable } from '../world/biomes';
import { felled } from '../world/ecology';
import { trespass } from '../regions/life';
import { PORTS, portLevel } from '../sea/ports';
import { blockaded, freeShips, pier, waters } from '../sea/ships';
import { PER_BERRY, PER_FISH, PER_WOOD } from '../world/deposits';
import { ORE, inMap } from '../world/world';
import { droughtAt } from '../world/environment';
import { postFor, turnOf, yardSpot } from '../military/watch';
import { SKILLED, draught, gearing, haulCap, soil } from './yield';
import { buildingsOf, finishBuilding, hasBuilding, maxHp, nearestBuilding, supplied, working } from './buildings';
import { ORE_RES, bankOf, campFor, campToEmpty, cheb, discover, findBush, findOre, findShoal, findTree, knows } from './sources';
import { CART, carryCap, depot, drop, dropAll, free, full, laden, load, put, take, unload } from './storage';
import { startTrade } from './trade';
import { probe, courtroom, sentence, toProbe, toTry, trialDays } from '../law/justice';
import { has, hasIn, under } from '../law/legal';
import { onStrike, toil } from '../law/labour';
import { reap, rent, shareOut } from '../law/property';
import { accrue, collect, collector, handIn, hasTaxes, owesLoad, startRemit, taxPoint, toCollect } from '../law/taxes';

/** Subtareas de 'trabajar' (campo `a` de la tarea). */
export const W = { GATHER: 1, SOW: 2, HARVEST: 3, CHOP: 4, MINE: 5, SMITH: 6, STUDY: 7, PRIEST: 8, BRICK: 9, DRILL: 10, FISH: 11, WATER: 12, COOK: 13, SMELT: 14, SAW: 15, WEAVE: 16, HEAL: 17, HERD: 18, RULE: 19, PICK: 20, CART: 21, GUARD: 22, EXPLORE: 23, HAUL: 24, TAX: 25, INQUIRE: 26, JUDGE: 27, ROAD: 28, SHOUT: 29, TEACH: 30, COPY: 31 } as const;
export const WORK_NAMES: Record<number, string> = { 29: 'protesta', 30: 'da clase', 31: 'copia un libro', 1: 'recoge frutos', 2: 'siembra', 3: 'cosecha', 4: 'tala un árbol', 5: 'pica la roca', 6: 'forja', 7: 'estudia', 8: 'oficia el culto', 9: 'cuece ladrillos', 10: 'entrena', 11: 'pesca', 12: 'saca agua', 13: 'amasa y hornea', 14: 'funde mineral', 15: 'asierra tablas', 16: 'cose ropa', 17: 'atiende a un enfermo', 18: 'cuida el ganado', 19: 'gobierna', 20: 'recoge bienes del suelo', 21: 'carga la carretilla', 22: 'monta guardia', 23: 'explora', 24: 'lleva lo que carga', 25: 'lleva o cobra impuestos', 26: 'investiga un delito', 27: 'juzga una causa', 28: 'repara caminos' };
/** Fases de 'trabajar' y 'construir'. */
export const PH = { GO: 0, WORK: 1, HAUL: 2, PICK: 3, UNLOAD: 4, FETCH: 5, SITE: 6 } as const;

// ------------------------------------------------------------------ rendimiento
export const JOB_SKILL: Partial<Record<Job, number>> = { agricultor: S.FIELD, pastor: S.FIELD, pescador: S.FIELD, leñador: S.CRAFT, minero: S.CRAFT, 'albañil': S.CRAFT, herrero: S.CRAFT, carpintero: S.CRAFT, artesano: S.CRAFT, cocinero: S.CRAFT, cazador: S.COMBAT, comerciante: S.TRADE, 'médico': S.LORE, gobernante: S.LEAD, guardia: S.COMBAT, soldado: S.COMBAT, sacerdote: S.LORE, investigador: S.LORE, juez: S.LORE, funcionario: S.LORE, jurista: S.LORE, 'filósofo': S.LORE, hechicero: S.LORE, aventurero: S.COMBAT, maestro: S.LORE, escriba: S.LORE };
const LEVELS: [number, string][] = [[1500, 'maestro'], [500, 'oficial'], [120, 'aprendiz'], [0, 'novato']];
export const levelOf = (p: Person, j: Job = p.job): string => LEVELS.find(([n]) => (p.xp[j] ?? 0) >= n)![1];
export const elder = (sim: Sim, p: Person) => sim.age(p) > SPECIES[p.sp].life * 0.82;
export const learn = (sim: Sim, p: Person, k: number, days = 0) => { if (p.skills[k] < 100 && sim.rng.chance(0.35 * (1 - p.skills[k] / 110) * (CRAFTS.has(p.job) && hasIn(sim, sim.sett(p.set)!, 'gremios') ? 1.4 : 1) * (1 + edge(p, AT.INT) + (p.traits.length ? (p.traits.includes('talentoso') ? 0.33 : 0) - (p.traits.includes('torpe') ? 0.25 : 0) : 0)))) p.skills[k]++; if (days) p.xp[p.job] = Math.round((p.xp[p.job] ?? 0) + days); };
/** Ritmo de trabajo: habilidad × experiencia en el oficio × herramienta × edad. Quien cambia de oficio arranca más lento. */
/** En los oficios de fuerza, el brazo cuenta: un ogro tala más que un goblin. */
const HEAVY = new Set<string>(['minero', 'leñador', 'albañil', 'agricultor', 'herrero', 'pescador']);
export const brawn = (p: Person): number => (p.sp && HEAVY.has(p.job) ? Math.max(0.85, Math.min(1.55, 1 + (SPECIES[p.sp].str - 10) * 0.032)) : 1);
const CRAFTS = new Set<string>(['herrero', 'carpintero', 'artesano']);
export function pace(sim: Sim, p: Person, k: number, spend = true): number {
  let f = (1 + p.skills[k] / 130) * mastered(p) * (0.85 + 0.35 * Math.min(1, (p.xp[p.job] ?? 0) / 1200)); if (p.body) f *= 0.55 + grip(p) * 0.45; if (p.job === 'herrero') f *= 1 + sk(p, 'herreria') / 600;
  if (p.tool > 0) { if (spend) p.tool--; f *= hasTech(sim.kingOf(p), 'acero') ? 1.55 : 1.35; }
  // Rinde según el capital por trabajador, la obra pública y las ganas de trabajar (econ/town.ts), y según la ley y las condiciones de trabajo.
  const s = sim.sett(p.set); if (s) {
    const law = under(sim, s), craft = CRAFTS.has(p.job); if (has(law, 'descanso')) f *= 0.96;
    f *= s.eco.eff[k === S.FIELD ? 0 : craft || p.job === 'cocinero' ? 1 : 2]; if (has(law, 'oficio_cuna') && cradle(sim, p) === p.job) f *= 1.08; f *= toil(p, s) * giftOf(sim, p) * toll(s, p.sp) * brawn(p);
  }
  if (elder(sim, p)) f *= 0.65; return f;
}
/** Días de labor. A la intemperie, la helada y la falta de abrigo pesan. */
export function days(sim: Sim, p: Person, base: number, k: number, out = false): number {
  let d = base / pace(sim, p, k); if (out) { const i = sim.idx(p.x, p.y), T = sim.w.temp[i] + MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate; if (T < -3) d *= p.cloth > 0 ? 1.15 : 1.5; if (sim.w.flood[i]) d *= 1.3; }
  return Math.max(1, Math.round(d));
}
/** Carga hasta su límite; el resto queda en el suelo para otro viaje. */
function heap(sim: Sim, p: Person, r: number, n: number, cap = carryCap(p, r)): void { const room = Math.max(0, cap - (p.carry === r ? p.carryN : 0)), m = Math.min(n, room); load(p, r, m); if (n - m > 0.3) drop(sim, p.x, p.y, r, n - m); }

// ------------------------------------------------------------------ talleres
export interface Recipe { a: number; at: BuildingType; alt?: BuildingType; job: Job; in: [number, number][]; fuel: number; out: [number, number]; days: number }
/** Transformaciones. Las cantidades son fijas: la destreza acorta el tiempo, nunca crea materia. `fuel` se paga en carbón o el doble en madera. */
export const RECIPES: Recipe[] = [
  { a: W.SAW, at: 'aserradero', job: 'carpintero', in: [[R.WOOD, 6]], fuel: 0, out: [R.PLANKS, 6], days: 9 },
  { a: W.BRICK, at: 'horno', job: 'albañil', in: [[R.CLAY, 5]], fuel: 1, out: [R.MATS, 5.5], days: 10 },
  { a: W.SMELT, at: 'horno', alt: 'herreria', job: 'herrero', in: [[R.IRON, 4]], fuel: 1.5, out: [R.INGOTS, 3], days: 11 },
  { a: W.SMELT, at: 'horno', alt: 'herreria', job: 'herrero', in: [[R.COPPER, 3], [R.TIN, 1]], fuel: 1, out: [R.INGOTS, 3], days: 9 },
  { a: W.SMITH, at: 'herreria', job: 'herrero', in: [[R.INGOTS, 2]], fuel: 0.5, out: [R.TOOLS, 2.5], days: 10 },
  { a: W.SMITH, at: 'herreria', job: 'herrero', in: [[R.INGOTS, 2], [R.PLANKS, 1]], fuel: 0.5, out: [R.WEAPONS, 2], days: 11 },
  { a: W.SMITH, at: 'herreria', job: 'herrero', in: [[R.INGOTS, 3], [R.LEATHER, 1]], fuel: 0.5, out: [R.ARMOR, 1.5], days: 15 },
  { a: W.WEAVE, at: 'taller', job: 'artesano', in: [[R.WOOL, 3]], fuel: 0, out: [R.CLOTH, 3], days: 11 },
  { a: W.WEAVE, at: 'taller', job: 'artesano', in: [[R.LEATHER, 2.5]], fuel: 0, out: [R.CLOTH, 2.5], days: 11 },
  { a: W.COOK, at: 'molino', job: 'cocinero', in: [[R.FOOD, 8]], fuel: 0.5, out: [R.BREAD, 11], days: 7 },
];
const fuelOf = (sim: Sim, s: Settlement, n: number): [number, number] | null => (!n ? null : free(sim, s, R.COAL) >= n ? [R.COAL, n] : [R.WOOD, n * 2]);
/** ¿Hay insumos libres y falta el producto? Un taller sin materiales no trabaja. */
export function canMake(sim: Sim, s: Settlement, q: Recipe): boolean {
  if (full(s, q.out[0]) || s.stock[q.out[0]] >= s.goal[q.out[0]] * 1.25 * offered(s, q.out[0])) return false; if (!nearestBuilding(sim, s, q.at, s.x, s.y) && !(q.alt && nearestBuilding(sim, s, q.alt, s.x, s.y))) return false;
  if (q.a === W.COOK && s.stock[R.FOOD] < s.pop * 0.35) return false; if (q.out[0] === R.ARMOR && !hasTech(sim.king(s.kingdom), 'metalurgia')) return false;
  const f = fuelOf(sim, s, q.fuel); return q.in.every(([r, n]) => free(sim, s, r) >= n) && (!f || free(sim, s, f[0]) >= f[1]);
}
export function startCraft(sim: Sim, p: Person, s: Settlement): boolean {
  let bi = -1, bs = 1e9; RECIPES.forEach((q, i) => { if (q.job !== p.job || !canMake(sim, s, q)) return; const v = s.stock[q.out[0]] / Math.max(1, s.goal[q.out[0]]) + sim.rng.next() * 0.15; if (v < bs) { bs = v; bi = i; } });
  if (bi < 0) return false; const [x, y] = depot(sim, s, p, RECIPES[bi].in[0][0]); if (!goTo(sim, p, x, y)) return false;
  p.task = mkTask('trabajar', x, y, 1, bi, RECIPES[bi].a); p.task.ph = PH.FETCH; return true;
}

// ------------------------------------------------------------------ elegir trabajo
export function at(sim: Sim, p: Person, i: number, kind: number, t: number, id = 0): boolean {
  const x = i % sim.w.w, y = (i / sim.w.w) | 0, s = sim.sett(p.set);
  // Antes de una salida larga se come y se bebe: nadie parte a la mina con el estómago vacío.
  if (s && !p.task && (p.thirst > 35 || p.hunger > 45) && Math.max(Math.abs(x - p.x), Math.abs(y - p.y), Math.abs(x - s.x), Math.abs(y - s.y)) > 9) {
    const r = p.thirst > 35 && s.stock[R.WATER] >= 1 ? R.WATER : p.hunger <= 45 ? -1 : s.stock[R.BREAD] >= 1 ? R.BREAD : s.stock[R.FOOD] >= 1 ? R.FOOD : -1;
    if (r >= 0) { const [a, b] = depot(sim, s, p, r); if (goTo(sim, p, a, b)) { p.task = mkTask('comer', a, b); return true; } }
  }
  // El trabajo diario no cruza el mar: una orilla ajena enfrente está cerca a vuelo de pájaro, no a pie.
  const reg = sim.regions(), land = reg[i]; if (s && land && land !== reg[sim.idx(s.x, s.y)] && land !== reg[sim.idx(p.x, p.y)]) return false;
  if (!goTo(sim, p, x, y)) return false;
  p.task = mkTask('trabajar', x, y, t, id, kind); sim.claim(i); return true;
}
/** Lleva lo cargado al depósito adecuado, o al campamento si queda mucho más cerca. */
export function haul(sim: Sim, p: Person, s: Settlement): boolean {
  // Lo del Estado, y lo que ya se le debe, va al depósito público y no al común.
  const state = collector(p) || owesLoad(p), camp = state || p.bag.length ? undefined : campFor(sim, s, p, p.carry), [x, y] = state ? taxPoint(sim, s, p) : camp ? [camp.x, camp.y] : depot(sim, s, p, p.carry); if (!goTo(sim, p, x, y)) return false;
  const a = state ? W.TAX : p.task?.k === 'trabajar' && p.task.a !== W.TAX ? p.task.a : W.HAUL; p.task = mkTask('trabajar', x, y, 1, camp?.id ?? 0, a); p.task.ph = PH.HAUL; return true;
}
const SCOUTS: Job[] = ['cazador', 'guardia', 'minero', 'leñador', 'ninguno', 'soldado'];
/** Minerales que el pueblo sabría usar y todavía no encontró. */
export const unknownNeeds = (sim: Sim, s: Settlement): number[] => { const k = sim.king(s.kingdom); return [R.STONE, ...(hasTech(k, 'construccion') ? [R.CLAY] : []), ...(hasTech(k, 'metalurgia') ? [R.COAL, ...(knows(sim, s, R.COPPER) && knows(sim, s, R.TIN) ? [] : [R.IRON]), R.GOLD] : [])].filter((r) => !knows(sim, s, r)); };
export function scouting(sim: Sim, p: Person, s: Settlement): boolean {
  for (let k = 0; k < 6; k++) { const r = s.radius + 5 + sim.rng.int(24), a = sim.rng.next() * Math.PI * 2, x = Math.round(s.x + Math.cos(a) * r), y = Math.round(s.y + Math.sin(a) * r); if (inMap(sim.w, x, y) && sim.regions()[sim.idx(x, y)] === sim.regions()[sim.idx(s.x, s.y)] && at(sim, p, sim.idx(x, y), W.EXPLORE, 2)) { s.scouted = sim.tick; return true; } } return false;
}

export function nearDrop(sim: Sim, p: Person, s: Settlement): Drop | undefined {
  let b: Drop | undefined, bd = 12; for (const d of sim.st.drops) { if (d.n < 0.8) continue; const e = Math.max(Math.abs(d.x - p.x), Math.abs(d.y - p.y)); if (e >= bd || Math.max(Math.abs(d.x - s.x), Math.abs(d.y - s.y)) > s.radius + 12 || full(s, d.r) || sim.claimed(sim.idx(d.x, d.y))) continue; bd = e; b = d; } return b;
}
/** Agua: del pozo si no está seco; si no, del río o lago más cercano. */
export function waterSource(sim: Sim, s: Settlement, x: number, y: number): number {
  const b = nearestBuilding(sim, s, 'pozo', x, y); if (b && !(droughtAt(sim, sim.idx(b.x, b.y)) && !hasTech(sim.king(s.kingdom), 'irrigacion') && b.id % 2)) return sim.idx(b.x, b.y);
  return s.water >= 0 && !sim.w.bld[s.water] ? bankOf(sim, s.water, sim.regions()[sim.idx(s.x, s.y)]) : -1;
}

/** Repone lo que gastó: herramienta, ropa. Quien tiene oro lo paga y ese oro vuelve al pueblo. */
export function equip(sim: Sim, p: Person, s: Settlement): void {
  if (p.tool <= 0 && s.stock[R.TOOLS] >= 1 && !['sacerdote', 'soldado', 'gobernante', 'juez', 'funcionario', 'jurista', 'filósofo', 'hechicero', 'aventurero'].includes(p.job)) { take(s, R.TOOLS, 1); p.tool = 40; pay(p, s, 0.05); }
  if (p.cloth <= 0 && s.stock[R.CLOTH] >= 1 && (p.tab < 2.5 || p.master > 0)) { take(s, R.CLOTH, 1); p.cloth = 40; pay(p, s, 0.05); }
  if ((p.job === 'soldado' || p.job === 'guardia') && (!p.weapon || !p.armor || (p.weapon === 1 && sim.tick % 40 === p.id % 40) || (p.job === 'soldado' && sim.tick % 20 === p.id % 20 && (p.unit === 1) !== ranged(p)))) arm(sim, p, s, p.job === 'soldado' ? 'todo' : 'arma');
}
const pay = (p: Person, s: Settlement, n: number) => { const m = Math.min(n, p.gold); p.gold -= m; s.stock[R.GOLD] += m; };

export function startWork(sim: Sim, p: Person, s: Settlement): void {
  const { rng, w } = sim;
  if (s.riot && idle(sim, s, p)) { marchTo(sim, p, s); return; } // En la calle, o bajo toque de queda.
  if (onStrike(sim, s, p)) return; // Los oficios pararon.
  if (p.energy > 0) p.energy -= 2;
  equip(sim, p, s);
  if (laden(p) && haul(sim, p, s)) return;
  const old = elder(sim, p); if (old && rng.chance(0.55)) return;
  const manual = !['sacerdote', 'investigador', 'gobernante', 'soldado', 'médico', 'comerciante', 'juez', 'funcionario'].includes(p.job);
  if (p.forced > sim.tick) { if (rng.chance(0.3) && startBuild(sim, p, s)) return; }
  else if (p.corvee > 0 && !old && rng.chance(0.3) && service(sim, p, s)) return;
  if (manual) {
    if (s.stock[R.WATER] < s.goal[R.WATER] * 0.6 && rng.chance(s.stock[R.WATER] < s.goal[R.WATER] * 0.2 ? 0.5 : 0.18)) { const i = waterSource(sim, s, p.x, p.y); if (i >= 0 && at(sim, p, i, W.WATER, 2)) return; }
    if (sim.st.drops.length && rng.chance(0.4)) { const d = nearDrop(sim, p, s); if (d && at(sim, p, sim.idx(d.x, d.y), W.PICK, 1)) return; }
  }
  if (!old && SCOUTS.includes(p.job) && sim.tick - s.scouted > (unknownNeeds(sim, s).length ? 50 : 420) / (1 + s.pop / 200) && rng.chance(0.3) && scouting(sim, p, s)) return;
  const center = sim.idx(s.x, s.y);
  switch (p.job) {
    case 'agricultor': {
      if (s.fields.length) { const f = nextField(sim, s, p, seasonOf(sim.tick) < 2); if (f >= 0 && at(sim, p, f, w.crop[f] >= 200 ? W.HARVEST : W.SOW, w.crop[f] >= 200 ? 3 : 2)) return; }
      return gather(sim, p, s);
    }
    case 'pastor': if (startHerd(sim, p, s)) return; return hunt(sim, p, s);
    case 'pescador': if (fish(sim, p, s)) return; return gather(sim, p, s);
    case 'leñador': {
      if (cart(sim, p, s)) return;
      if (!full(s, R.WOOD)) { const i = findTree(sim, s, p); if (i >= 0 && at(sim, p, i, W.CHOP, days(sim, p, 11.5, S.CRAFT, true))) return; }
      return gather(sim, p, s);
    }
    case 'minero': {
      if (cart(sim, p, s)) return;
      const wants = mineable(sim, s).map((r) => ({ r, v: shortage(s, r) * (0.7 + rng.next() * 0.6) })).filter((q) => q.v > 0).sort((a, b) => b.v - a.v);
      for (const q of wants) { const i = findOre(sim, s, q.r, p); if (i >= 0 && at(sim, p, i, W.MINE, days(sim, p, q.r === R.STONE || q.r === R.CLAY ? 9 : 11.5, S.CRAFT, true))) return; }
      return gather(sim, p, s);
    }
    case 'albañil': if (startBuild(sim, p, s) || startCraft(sim, p, s)) return; return gather(sim, p, s);
    case 'carpintero': case 'herrero': case 'artesano': case 'cocinero': if (startCraft(sim, p, s)) return; return gather(sim, p, s);
    case 'cazador': return hunt(sim, p, s);
    case 'comerciante': { const k = sim.king(s.kingdom)!; if (has(k, 'recaud_priv') && hasTaxes(k) && rng.chance(0.3)) { const q = toCollect(sim, s, p); if (q && at(sim, p, sim.idx(q.x, q.y), W.TAX, 4)) { p.office = 'recaudador'; return; } } if (startTrade(sim, p, s) || cart(sim, p, s)) return; return gather(sim, p, s); }
    case 'médico': { const q = patient(sim, s, p); if (q && at(sim, p, sim.idx(q.x, q.y), W.HEAL, 4, q.id)) return; const h = hasBuilding(sim, s, 'hospital'); if (at(sim, p, h ? sim.idx(h.x, h.y) : center, W.STUDY, 10)) return; break; }
    case 'jurista': case 'filósofo': { const l = nearestBuilding(sim, s, p.job === 'jurista' ? 'esc_derecho' : 'academia', p.x, p.y) ?? nearestBuilding(sim, s, 'biblioteca', p.x, p.y); if (at(sim, p, l ? sim.idx(l.x, l.y) : center, W.STUDY, 14)) return; break; }
    case 'hechicero': { const l = nearestBuilding(sim, s, 'torre_arcana', p.x, p.y) ?? nearestBuilding(sim, s, 'esc_magia', p.x, p.y) ?? nearestBuilding(sim, s, 'biblioteca', p.x, p.y); if (at(sim, p, l ? sim.idx(l.x, l.y) : center, W.STUDY, 14)) return; break; }
    case 'investigador': { const l = nearestBuilding(sim, s, 'biblioteca', p.x, p.y); if (at(sim, p, l ? sim.idx(l.x, l.y) : center, W.STUDY, 14)) return; break; }
    case 'maestro': { const l = hasBuilding(sim, s, 'universidad') && p.id % 2 ? hasBuilding(sim, s, 'universidad') : hasBuilding(sim, s, 'escuela') ?? hasBuilding(sim, s, 'universidad'); if (l && at(sim, p, sim.idx(l.x, l.y), W.TEACH, 10)) return; if (at(sim, p, center, W.STUDY, 14)) return; break; }
    case 'escriba': { const l = desk(sim, s); if (l && at(sim, p, sim.idx(l.x, l.y), W.COPY, 12)) return; if (at(sim, p, center, W.STUDY, 14)) return; break; }
    case 'juez': if (hearing(sim, p, s)) return; { const [x, y] = courtroom(sim, s, sim.king(s.kingdom)!); if (at(sim, p, sim.idx(x, y), W.STUDY, 12)) return; break; }
    case 'funcionario': if (levyRound(sim, p, s)) return; { const [x, y] = taxPoint(sim, s, p); if (at(sim, p, sim.idx(x, y), W.RULE, 12)) return; break; }
    case 'sacerdote': { if (s.judges.includes(p.id) && hearing(sim, p, s)) return; const t = nearestBuilding(sim, s, 'templo', p.x, p.y); if (at(sim, p, t ? sim.idx(t.x, t.y) : center, W.PRIEST, 14)) return; break; }
    case 'gobernante': { if ((!s.judges.length || p.id === sim.king(s.kingdom)?.ruler) && hearing(sim, p, s)) return; if (s.jobs.funcionario === 0 && rng.chance(0.4) && levyRound(sim, p, s)) return; const h = hasBuilding(sim, s, 'palacio') ?? hasBuilding(sim, s, 'ayuntamiento'); if (at(sim, p, h ? sim.idx(h.x, h.y) : center, W.RULE, 14)) return; break; }
    case 'guardia': if (onDuty(sim, p)) { const c = toProbe(sim, s); if (c && at(sim, p, sim.idx(c.x, c.y), W.INQUIRE, 6, c.id)) { c.guard = p.id; return; } if (s.fields.length && rng.chance(0.35) && hasIn(sim, s, 'prot_cultivos') && at(sim, p, rng.pick(s.fields), W.GUARD, 4)) return; const i = guardPost(sim, s); if (i >= 0 && at(sim, p, i, W.GUARD, 5)) return; } return drill(sim, p, s);
    case 'soldado': {
      const c = s.escort ? sim.buildings.get(s.escort) : undefined; if (c && rng.chance(0.6) && at(sim, p, sim.idx(c.x, c.y), W.GUARD, 25)) return;
      if (rng.chance(0.3) && has(sim.king(s.kingdom), 'caminos_mil') && !sim.st.wars.some((q) => !q.end && (q.a.includes(s.kingdom) || q.d.includes(s.kingdom))) && roadWork(sim, p, s)) return;
      const turn = turnOf(sim, p), i = turn === 'patio' ? -1 : postFor(sim, s, p, turn); if (i >= 0 && at(sim, p, i, W.GUARD, turn === 'camino' ? 2 : 7)) return; return drill(sim, p, s);
    }
    default: return gather(sim, p, s);
  }
}
/** Tomar una causa: el juez va a la sala y le dedica los días que pide el procedimiento. */
function hearing(sim: Sim, p: Person, s: Settlement): boolean { const k = sim.king(s.kingdom)!, c = toTry(sim, p, s, k); if (!c) return false; const [x, y] = courtroom(sim, s, k); if (!at(sim, p, sim.idx(x, y), W.JUDGE, trialDays(sim, s, k), c.id)) return false; c.judge = p.id; return true; }
/** Ronda del recaudador: caravana a la capital o visita a quienes deben. */
function levyRound(sim: Sim, p: Person, s: Settlement): boolean { const k = sim.king(s.kingdom)!; if ((p.job === 'funcionario' || (p.job === 'gobernante' && p.id !== k.ruler)) && startRemit(sim, p, s, k)) return true; const q = toCollect(sim, s, p); return !!q && at(sim, p, sim.idx(q.x, q.y), W.TAX, 4); }
/** Prestación personal: obras del pueblo o caminos. */
function service(sim: Sim, p: Person, s: Settlement): boolean { if (sim.rng.chance(0.5) && startBuild(sim, p, s)) { p.corvee = Math.max(0, p.corvee - 6); return true; } return roadWork(sim, p, s); }
/** Tramo por reparar: camino gastado o senda muy transitada. */
export function roadWork(sim: Sim, p: Person, s: Settlement): boolean { const w = sim.w; let b = -1, bs = 8; for (let n = 0; n < 24; n++) { const x = s.x + sim.rng.range(-s.radius, s.radius), y = s.y + sim.rng.range(-s.radius, s.radius); if (!inMap(w, x, y)) continue; const i = sim.idx(x, y); if (w.crop[i] || w.bld[i] || !walkable(w.biome[i]) || w.traffic[i] < 8 || sim.claimed(i)) continue; const v = w.road[i] ? 30 - w.traffic[i] / 4 : w.traffic[i]; if (v > bs) { bs = v; b = i; } } return b >= 0 && at(sim, p, b, W.ROAD, 5); }
/** Turnos de guardia: dos de cada tres quincenas. */
export const onDuty = (sim: Sim, p: Person) => (Math.floor(sim.tick / 15) + p.id) % 3 !== 0;
export function drill(sim: Sim, p: Person, s: Settlement): void { const b = nearestBuilding(sim, s, 'cuartel', p.x, p.y); at(sim, p, yardSpot(sim, p, b ? b.x : s.x, b ? b.y : s.y), W.DRILL, 8); }
export function guardPost(sim: Sim, s: Settlement): number {
  const { rng, w } = sim, list = s.stores.length && rng.chance(0.5) ? s.stores : s.bld; if (list.length && rng.chance(0.6)) { const b = sim.buildings.get(rng.pick(list)); if (b && Math.max(Math.abs(b.x - s.x), Math.abs(b.y - s.y)) <= s.radius) return sim.idx(b.x, b.y); }
  const x = s.x + rng.range(-s.radius, s.radius), y = s.y + rng.range(-s.radius, s.radius); return inMap(w, x, y) && walkable(w.biome[sim.idx(x, y)]) ? sim.idx(x, y) : -1;
}
export const shortage = (s: Settlement, r: number): number => (full(s, r) ? 0 : Math.max(0, 1 - s.stock[r] / Math.max(1, s.goal[r] * 1.2)) * offered(s, r));
/** Lo que los mineros saben extraer con la técnica del reino. */
export const mineable = (sim: Sim, s: Settlement): number[] => { const k = sim.king(s.kingdom); return [R.STONE, ...(hasTech(k, 'construccion') ? [R.CLAY] : []), ...(hasTech(k, 'metalurgia') ? [R.IRON, R.COAL, R.COPPER, R.TIN, R.GOLD] : [])]; };

export function nextField(sim: Sim, s: Settlement, p: Person, canSow: boolean): number {
  const w = sim.w, n = s.fields.length, off = sim.rng.int(n), noRoom = full(s, R.FOOD); let best = -1, bs = 1e9;
  // Primero lo que está a mano, en anillos; después, una muestra del resto del ejido.
  for (let r = 0; r <= 12 && bs > r; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r || 1) {
    const x = p.x + dx, y = p.y + dy; if (!inMap(w, x, y)) continue; const i = sim.idx(x, y), c = w.crop[i]; if (!c || w.owner[i] !== s.id || sim.claimed(i)) continue;
    if (c >= 200 ? noRoom : !canSow || c !== 1) continue; const d = r + (c >= 200 ? 0 : 5); if (d < bs) { bs = d; best = i; }
  }
  if (best >= 0) return best;
  for (let k = 0; k < Math.min(n, 60); k++) {
    const i = s.fields[(off + k) % n], ripe = w.crop[i] >= 200; if ((!ripe && !(canSow && w.crop[i] === 1)) || (ripe && full(s, R.FOOD)) || sim.claimed(i)) continue;
    const d = cheb(w.w, i, p.x, p.y) + (ripe ? 0 : 8); if (d < bs) { bs = d; best = i; }
  }
  return best;
}
/** Bodega de un pesquero. */
const HOLD = 26;
/** La casilla con más peces a tiro de red. */
function richest(sim: Sim, i: number): number { const w = sim.w, x = i % w.w, y = (i / w.w) | 0; let b = i; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (inMap(w, x + u, y + v)) { const j = sim.idx(x + u, y + v); if (isDeepWater(w.biome[j]) && w.fish[j] > w.fish[b]) b = j; } return b; }
/** Bancos de pesca del puerto, del más rico al más pobre. */
export function grounds(sim: Sim, s: Settlement): number[] {
  const p = pier(sim, s), lvl = portLevel(sim, s), out: [number, number][] = [], w = sim.w; if (p && lvl) { const r = PORTS[lvl].reach, sea = waters(sim), mine = sea[sim.idx(p.x, p.y)]; for (let y = p.y - r; y <= p.y + r; y += 2) for (let x = p.x - r; x <= p.x + r; x += 2) { if (!inMap(w, x, y)) continue; const i = sim.idx(x, y); if (sea[i] !== mine) continue; let n = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (inMap(w, x + u, y + v)) n += w.fish[sim.idx(x + u, y + v)]; if (n > 200) out.push([i, n - Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) * 22]); } }
  return out.sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 14).map((q) => q[0]);
}
export function fish(sim: Sim, p: Person, s: Settlement): boolean {
  if (full(s, R.FOOD)) return false;
  // Con un pesquero libre se sale al banco más rico que alcanza el puerto; sin barco, se pesca desde la orilla.
  if (hasTech(sim.king(s.kingdom), 'navegacion') && !blockaded(sim, s) && (sim.sailing.get(p.id)?.[0]?.kind === 'barca' || freeShips(sim, s, 'barca').length)) for (const g of grounds(sim, s)) if (!sim.claimed(g) && at(sim, p, g, W.FISH, days(sim, p, 6, S.FIELD), g)) return true;
  const i = findShoal(sim, s, p); if (i < 0) return false;
  const j = bankOf(sim, i, sim.regions()[sim.idx(s.x, s.y)]); if (j < 0) return false; if (j !== i) sim.claim(i); return at(sim, p, j, W.FISH, days(sim, p, 8, S.FIELD), i);
}
export function gather(sim: Sim, p: Person, s: Settlement): void {
  if (full(s, R.FOOD)) return; if (sim.rng.chance(0.25) && fish(sim, p, s)) return;
  const i = findBush(sim, s, p); if (i >= 0 && at(sim, p, i, W.GATHER, days(sim, p, 5, S.FIELD, true))) return; fish(sim, p, s);
}
export function cart(sim: Sim, p: Person, s: Settlement): boolean { const b = campToEmpty(sim, s); return !!b && Math.max(Math.abs(b.x - p.x), Math.abs(b.y - p.y)) < 70 && sim.rng.chance(0.6) && at(sim, p, sim.idx(b.x, b.y), W.CART, 2, b.id); }
function patient(sim: Sim, s: Settlement, doc: Person): Person | undefined { let b: Person | undefined, bv = 0; for (const q of sim.mem(s.id)) { if (q.dead || q === doc || q.army || q.exp || !(q.sick || needsCare(q) > 30 || q.hp < maxLife(q) * 0.45)) continue; const v = 60 - Math.max(Math.abs(q.x - doc.x), Math.abs(q.y - doc.y)) + (q.sick ? 20 : 0) + needsCare(q) * 0.3; if (v > bv && !sim.claimed(sim.idx(q.x, q.y))) { bv = v; b = q; } } return b; }

// ------------------------------------------------------------------ resultado de cada jornada
/** Resuelve el final de una labor. 'mas' si encadena otra sin volver, 'suelo' si dejó algo para recoger, 'fin' si no. */
function yieldWork(sim: Sim, p: Person, t: Task, s: Settlement): 'mas' | 'suelo' | 'fin' {
  const { w, rng } = sim, i = sim.idx(p.x, p.y), k = sim.king(s.kingdom);
  switch (t.a) {
    case W.GATHER: {
      const n = Math.min(4, w.berry[i] / PER_BERRY); if (n < 0.5) return 'fin'; w.berry[i] = Math.max(0, w.berry[i] - Math.ceil(n * PER_BERRY)); sim.touch(i); heap(sim, p, R.FOOD, n); learn(sim, p, S.FIELD, 5);
      if (p.carryN < 7 && ++t.b < 3) { const j = findBush(sim, s, p), b = t.b; if (j >= 0 && cheb(w.w, j, p.x, p.y) < 7 && at(sim, p, j, W.GATHER, days(sim, p, 5, S.FIELD, true))) { p.task!.b = b; return 'mas'; } } return 'fin';
    }
    case W.FISH: {
      const q = isDeepWater(w.biome[i]) ? sim.sailing.get(p.id)?.[0] : undefined, j = q ? richest(sim, i) : t.id || i, n = Math.min((q ? 8 : 4) * (hasTech(k, 'redes') ? 1.33 : 1), (w.fish[j] / PER_FISH) * 0.5); w.fish[j] = Math.max(0, w.fish[j] - Math.ceil(n * PER_FISH)); learn(sim, p, S.FIELD, 7);
      // A bordo se queda trabajando el banco hasta llenar la bodega o dejarlo pobre; después vuelve a descargar.
      if (q) { load(p, R.FOOD, n); q.fish += n; if (++t.b < 6 && (p.carry === R.FOOD ? p.carryN : 0) < HOLD && w.fish[richest(sim, i)] > 24) { t.ph = PH.WORK; t.t = days(sim, p, 6, S.FIELD); return 'mas'; } return 'fin'; }
      heap(sim, p, R.FOOD, n);
      if (++t.b < 3 && p.carryN < 7 && w.fish[j] > 30) { t.ph = PH.WORK; t.t = days(sim, p, 7, S.FIELD); return 'mas'; } return 'fin';
    }
    case W.SOW: case W.HARVEST: {
      const oxen = draught(sim, s), more = gearing(sim, s); // Con animales se siembra y se cosecha más surco antes de volver.
      if (w.crop[i] === 1) w.crop[i] = 2;
      else if (w.crop[i] >= 200) {
        const farm = nearestBuilding(sim, s, 'granja', p.x, p.y), bonus = (hasTech(k, 'irrigacion') ? 1.25 : 1) * (k && sim.culture(s.culture)?.values.includes('agraria') ? 1.12 : 1) * (farm && Math.max(Math.abs(farm.x - p.x), Math.abs(farm.y - p.y)) <= 6 ? 1.2 : 1);
        const had = p.carry === R.FOOD ? p.carryN : 0; heap(sim, p, R.FOOD, soil(w.fert[i]) * Math.min(SKILLED, pace(sim, p, S.FIELD)) * bonus * (1 + 0.12 * oxen), carryCap(p, R.FOOD) * more);
        const got = Math.max(0, (p.carry === R.FOOD ? p.carryN : 0) - had); reap(sim, p, s, i, got); accrue(sim, p, s, R.FOOD, got, 'cosecha');
        w.crop[i] = 1; w.fert[i] = Math.max(15, w.fert[i] - (rng.chance(0.25) ? 1 : 0));
      }
      sim.touch(i); learn(sim, p, S.FIELD, 3);
      if (p.carryN < 9 * more && ++t.b < 4 * more + 1) { const f = nextField(sim, s, p, seasonOf(sim.tick) < 2), b = t.b; if (f >= 0 && at(sim, p, f, w.crop[f] >= 200 ? W.HARVEST : W.SOW, 2)) { p.task!.b = b; return 'mas'; } }
      return 'fin';
    }
    case W.CHOP: {
      if (w.trees[i] < 40) return 'fin'; const n = Math.min(Math.floor(haulCap(sim, s, p, R.WOOD)), Math.floor(w.trees[i] / PER_WOOD)); const left = w.trees[i] - n * PER_WOOD; w.trees[i] = left < 45 ? 6 : left; if (left < 45) { felled(sim, i); trespass(sim, i, sim.kingOf(p)?.id ?? 0, 1.2); } sim.touch(i); learn(sim, p, S.CRAFT, 12);
      drop(sim, p.x, p.y, R.WOOD, n); rent(sim, p, s, i, R.WOOD, n); return 'suelo';
    }
    case W.MINE: {
      const r = ORE_RES[w.ore[i]] ?? -1; if (r < 0 || !w.oreN[i]) return 'fin'; const n = Math.min(w.oreN[i], r === R.GOLD ? 2 : Math.max(3, Math.floor(haulCap(sim, s, p, r)))), before = w.oreN[i] >> 5; w.oreN[i] -= n; if (!w.oreN[i]) w.ore[i] = ORE.PIT; if (w.oreN[i] >> 5 !== before || !w.oreN[i]) sim.touch(i);
      learn(sim, p, S.CRAFT, 12); drop(sim, p.x, p.y, r, n); accrue(sim, p, s, r, n, 'mineral'); rent(sim, p, s, i, r, n); return 'suelo';
    }
    case W.WATER: load(p, R.WATER, carryCap(p, R.WATER)); return 'fin';
    case W.PICK: return sim.dropAt(p.x, p.y) ? 'suelo' : 'fin';
    case W.CART: { const b = sim.buildings.get(t.id); if (!b || b.res < 0) return 'fin'; const n = Math.min(CART, b.inv[b.res]); b.inv[b.res] -= n; load(p, b.res, n); sim.touch(sim.idx(b.x, b.y)); return 'fin'; }
    case W.EXPLORE: { const n = discover(sim, s, p.x, p.y); if (p.skills[S.LORE] < 60 && rng.chance(0.3)) p.skills[S.LORE]++; if (++t.b < 4 && p.hunger < 55) { const b = t.b; for (let q = 0; q < 4; q++) { const x = p.x + rng.range(-11, 11), y = p.y + rng.range(-11, 11); if (inMap(w, x, y) && at(sim, p, sim.idx(x, y), W.EXPLORE, 1)) { p.task!.b = b; return 'mas'; } } } if (n > 2 && p.bio.length < 40 && !p.bio.some((b) => b.s.startsWith('Descubrió'))) sim.bio(p, `Descubrió un yacimiento lejos de ${s.name}.`); return 'fin'; }
    case W.SMITH: case W.SMELT: case W.SAW: case W.BRICK: case W.WEAVE: case W.COOK: {
      // Los insumos se trajeron a mano: se consumen acá, y sale exactamente lo que dice la receta.
      const q = RECIPES[t.id], had = unload(p); if (had.length < q.in.length) { for (const [r, n] of had) load(p, r, n); return 'fin'; } load(p, q.out[0], q.out[1]); accrue(sim, p, s, q.out[0], q.out[1], 'taller'); learn(sim, p, S.CRAFT, q.days * (hasBuilding(sim, s, 'gremio') ? 1.4 : 1)); return 'fin';
    }
    case W.HEAL: {
      const q = sim.person(t.id); learn(sim, p, S.LORE, 5); if (!q || q.dead || Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) > 3) return 'fin';
      const med = sk(p, 'medicina'); if (q.body || q.bleed) treat(sim, p, q, med * (hasBuilding(sim, s, 'hospital') ? 1.4 : 1)); practice(sim, p, 'medicina', 0.8); const f = (0.2 + p.skills[S.LORE] / 280 + med / 400) * mastered(p) * (hasTech(k, 'medicina') ? 1.4 : 0.8) * (hasBuilding(sim, s, 'hospital') ? 1.6 : 1); q.hp = Math.min(maxLife(q), q.hp + 20 * (1 + f)); if (q.sick && rng.chance(f)) { q.immune.push(q.sick); if (q.immune.length > 8) q.immune.shift(); q.sick = 0; sim.bio(q, `Un médico de ${s.name} le salvó la vida.`); remember(sim, q, 'favor', { a: p, s: 'los cuidados que le salvaron la vida', f: 1.2 }); p.fame = Math.min(40, p.fame + 1); } return 'fin';
    }
    case W.TAX: if (k) collect(sim, p, s, k); learn(sim, p, S.LORE, 4); return 'fin';
    case W.INQUIRE: { const c = sim.docket(s.id).find((q) => q.id === t.id); if (c && k) probe(sim, c, s, k, p); learn(sim, p, S.LORE, 6); return 'fin'; }
    case W.JUDGE: { const c = sim.st.cases.find((q) => q.id === t.id); if (c && k && !(manual(sim, p.id) && openTrial(sim, c, k))) sentence(sim, c, p, k); learn(sim, p, S.LORE, 10); if (rng.chance(0.2)) p.fame = Math.min(45, p.fame + 1); return 'fin'; }
    case W.ROAD: { p.corvee = Math.max(0, p.corvee - 5); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inMap(w, p.x + dx, p.y + dy)) { const j = sim.idx(p.x + dx, p.y + dy); if (w.traffic[j] >= 8) w.traffic[j] = Math.min(60000, w.traffic[j] + (dx || dy ? 10 : 45)); } return 'fin'; }
    case W.HERD: return shear(sim, p, t, s);
    case W.RULE: learn(sim, p, S.LEAD, 14); s.loyalty = Math.min(100, s.loyalty + 0.25 + p.skills[S.LEAD] / 300); return 'fin';
    case W.GUARD: { learn(sim, p, S.COMBAT, 5); for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (inMap(w, p.x + dx, p.y + dy)) { const j = sim.idx(p.x + dx, p.y + dy); if (w.fire[j] > 1) w.fire[j] = 1; } return 'fin'; }
    case W.TEACH: lesson(sim, p, s); learn(sim, p, S.LORE, 10); return 'fin';
    case W.COPY: s.edu.pages = Math.min(PAGES * 3, s.edu.pages + (0.7 + lore(p, 'escritura') / 160) * mastered(p)); learn(sim, p, S.LORE, 12); return 'fin';
    case W.STUDY: {
      if (!k) return 'fin';
      const lib = hasBuilding(sim, s, 'biblioteca');
      let n = (p.job === 'médico' || p.job === 'juez' || p.job === 'jurista' || p.job === 'hechicero' ? 0.3 : p.job === 'filósofo' ? 0.6 * (s.thought === 'naturalista' ? 1.5 : 1) * (has(k, 'catedra_libre') ? 1.5 : 1) : 0.85) * (1 + p.skills[S.LORE] / 100) * (0.7 + p.pers[P.CUR] / 160) * (lib ? 1.8 : 1) * (hasTech(k, 'escritura') ? 1.5 : 1) * (hasTech(k, 'matematicas') ? 1.3 : 1) * (hasTech(k, 'imprenta') ? 2 : 1) * mastered(p);
      if (sim.culture(s.culture)?.values.includes('erudita')) n *= 1.2; if (sim.religion(s.religion)?.virtue === 'sabiduría') n *= 1.15;
      k.know += n; k.knowTotal += n; learn(sim, p, S.LORE, 14); p.fame = Math.min(35, p.fame + (rng.chance(0.03) ? 1 : 0)); return 'fin';
    }
    case W.PRIEST: {
      const m = sim.mem(s.id), r = p.religion; learn(sim, p, S.LORE, 14);
      for (let n = 0; n < 3; n++) {
        const q = rng.pick(m); if (q.dead) continue;
        if (r && q.religion !== r && rng.chance((q.religion ? 0.1 : 0.4) * (1 - q.pers[P.PIE] / 250) * (sim.religion(r)?.virtue === 'proselitismo' ? 1.7 : 1) * (hasTech(k, 'filosofia') && q.religion ? 0.5 : 1))) convert(sim, q, r);
        q.happy = Math.min(100, q.happy + 1); if (q.hp < 60) q.hp += 8;
      }
      return 'fin';
    }
    case W.DRILL: if (p.job !== 'soldado' && p.job !== 'guardia') { learn(sim, p, S.COMBAT); practice(sim, p, 'instruccion', hasBuilding(sim, s, 'cuartel') ? 3 : 2); return 'fin'; } learn(sim, p, S.COMBAT, 10); if (hasBuilding(sim, s, 'cuartel')) learn(sim, p, S.COMBAT); if (rng.chance(0.1)) learn(sim, p, S.LEAD); return 'fin';
  }
  return 'fin';
}

export function deliver(sim: Sim, p: Person, s: Settlement, camp?: Building): void {
  // Lo que ya junta como para valer el viaje se aparta y sigue, a pie, hasta el depósito del Estado.
  const keep: [number, number][] = [];
  for (const [r, all] of unload(p)) { const debt = camp ? 0 : p.owe.find((q) => q[0] === r)?.[1] ?? 0, k = debt >= (monthOf(sim.tick) >= 8 ? 0.35 : 1.2) ? Math.min(all, debt) : 0, n0 = all - k; if (k) keep.push([r, k]); if (n0 <= 0) continue; const n = r === R.FOOD && !camp && p.lots.length ? shareOut(sim, p, s, n0) : n0; if (camp && camp.res === r) { camp.inv[r] += n; sim.touch(sim.idx(camp.x, camp.y)); } else put(sim, s, r, n, p.x, p.y); }
  for (const [r, n] of keep) load(p, r, n);
  if (!camp) refresh(p, s);
}

/** Máquina de un trabajo: buscar insumos → ir → hacer → recoger → acarrear → descargar. */
export function stepWork(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; }; if (!s) { dropAll(sim, p); return quit(); }
  const go = t.ph === PH.GO || t.ph === PH.HAUL || t.ph === PH.FETCH, r = go ? walk(sim, p, p.carryN > 14 ? 0.72 : p.carryN > 4 ? 0.88 : 1) : 1; if (r < 0) return quit(); if (!r) return;
  switch (t.ph) {
    case PH.FETCH: {
      const q = RECIPES[t.id], f = fuelOf(sim, s, q.fuel), need = f ? [...q.in, f] : q.in; if (!canMake(sim, s, q)) return quit();
      const b = nearestBuilding(sim, s, q.at, p.x, p.y) ?? (q.alt && nearestBuilding(sim, s, q.alt, p.x, p.y)); if (!b || !goTo(sim, p, b.x, b.y)) return quit();
      for (const [x, n] of need) load(p, x, take(s, x, n)); t.x = b.x; t.y = b.y; t.ph = PH.GO; t.t = days(sim, p, q.days * (b.type === q.at ? 1 : 1.5), S.CRAFT); return;
    }
    case PH.GO: t.ph = PH.WORK; return;
    case PH.WORK: {
      p.energy -= 1.3; if (--t.t > 0) return;
      const out = yieldWork(sim, p, t, s); if (p.dead || out === 'mas') return;
      if (out === 'suelo') { t.ph = PH.PICK; t.t = 2; return; }
      break;
    }
    case PH.PICK: {
      if (--t.t > 0) return;
      for (let n = 0; n < 3; n++) { const d = sim.dropAt(p.x, p.y); if (!d) break; const m = Math.min(d.n, Math.max(0, haulCap(sim, s, p, d.r) - (p.carry === d.r ? p.carryN : 0))); if (m <= 0 || (p.carry >= 0 && p.carry !== d.r && p.carryN > 0)) break; load(p, d.r, m); d.n -= m; }
      break;
    }
    case PH.HAUL: t.ph = PH.UNLOAD; t.t = 1 + Math.round(p.carryN / 12); return;
    case PH.UNLOAD: if (--t.t > 0) return; if (t.a === W.TAX) { handIn(sim, p, s); refresh(p, s); } else deliver(sim, p, s, t.id ? sim.buildings.get(t.id) : undefined); return quit();
  }
  if (!laden(p) || !haul(sim, p, s)) quit();
}

// ------------------------------------------------------------------ obras
/** Lo que otros ya están llevando a una obra. */
const inTransit = (sim: Sim, id: number, r: number): number => sim.brought(id, r);
const wants = (b: Building): [number, number][] => b.mat.filter((m) => m[1] > 0.01);
export function fetchFor(sim: Sim, p: Person, s: Settlement, id: number, r: number, repair = 0): boolean {
  if (s.stock[r] < 0.1) return false; const [x, y] = depot(sim, s, p, r); if (!goTo(sim, p, x, y)) return false; p.task = mkTask('construir', x, y, 1, id, r); p.task.ph = PH.FETCH; p.task.b = repair; if (id !== -1 && !repair) sim.bring(id, r, Math.floor(carryCap(p, r))); return true;
}
export function goBuild(sim: Sim, p: Person, b: Building): boolean { if (!goTo(sim, p, b.x, b.y)) return false; p.task = mkTask('construir', b.x, b.y, 8, b.id); return true; }
/** Un albañil busca: obra con materiales pendientes, obra ya abastecida, reparaciones, murallas dañadas. */
export function startBuild(sim: Sim, p: Person, s: Settlement): boolean {
  // Uno de cada tres mira primero la muralla; si la ciudad vive con miedo, más.
  if (((p.id + (sim.tick >> 5)) % 3 === 0 || (s.def.fear > 50 && p.id % 2)) && startWall(sim, p, s)) return true;
  const open = buildingsOf(sim, s).filter(working).sort((a, b) => Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)) - Math.max(Math.abs(b.x - p.x), Math.abs(b.y - p.y)) || a.id - b.id);
  for (const b of open) { for (const [r, n] of wants(b)) if (s.stock[r] >= 0.5 && n > inTransit(sim, b.id, r) + 0.01 && fetchFor(sim, p, s, b.id, r)) return true; if (b.prog < b.need * supplied(b) - 0.01 && goBuild(sim, p, b)) return true; }
  if (startWall(sim, p, s)) return true;
  let worst: Building | undefined, bw = 0.62; for (const id of s.bld) { const b = sim.buildings.get(id); if (!b || working(b)) continue; const f = b.hp / maxHp(b); if (f < bw && !sim.claimed(sim.idx(b.x, b.y))) { bw = f; worst = b; } }
  if (worst) { const r = worst.lvl > 1 || ['horno', 'herreria', 'templo', 'cuartel', 'torre', 'pozo', 'palacio', 'ayuntamiento'].includes(worst.type) ? R.STONE : R.WOOD, q = free(sim, s, r) >= 2 ? r : r === R.STONE ? R.WOOD : R.STONE; if (free(sim, s, q) >= 2 && fetchFor(sim, p, s, worst.id, q, 1)) { sim.claim(sim.idx(worst.x, worst.y)); return true; } }
  if (shortage(s, R.STONE) > 0.15) { const i = quarryAt(sim, s); if (i >= 0 && !sim.mem(s.id).some((q) => q.task?.id === -2 - i) && toWall(sim, p, i, 5)) { p.task!.ph = PH.SITE; p.task!.b = 2; sim.claim(i); return true; } }
  return false;
}
/** Manda a alguien a un tramo. La tarea lleva `-2 - tile`; -1 es cavar el foso. */
function toWall(sim: Sim, p: Person, i: number, t: number, id = -2 - i): boolean { const x = i % sim.w.w, y = (i / sim.w.w) | 0; if (!goTo(sim, p, x, y)) return false; p.task = mkTask('construir', x, y, t, id); return true; }
/** Lo que hay para hacer en el recinto: reparar lo gastado, llevar material a los tramos en obra, levantarlos y cavar el foso. */
function startWall(sim: Sim, p: Person, s: Settlement): boolean {
  if (s.capProg || sim.tick - s.alarm < 2) return false; const { hurt, busy } = wallTasks(s); if (!busy) return false;
  const taken = (i: number) => sim.claimed(i) || sim.mem(s.id).some((q) => q.task?.id === -2 - i), patch = () => { for (const i of hurt.slice(0, 6)) { const r = KINDS[kindAt(s, i)].fix; if (r >= 0 && s.stock[r] >= 1 && !taken(i) && fetchFor(sim, p, s, -2 - i, r, 1)) { sim.claim(i); return true; } } return false; };
  // Mientras hay obra, una persona de cada tres repara y las demás levantan.
  if ((s.def.st !== 'obra' || p.id % 3 === 0) && patch()) return true;
  if (s.def.st === 'obra') { for (const g of s.def.works) { for (const [r, n] of g.mat) if (s.stock[r] >= 0.1 && n > inTransit(sim, -2 - g.i, r) + 0.01 && fetchFor(sim, p, s, -2 - g.i, r)) return true; if (!g.mat.length && toWall(sim, p, g.i, 8)) return true; } if (patch()) return true; }
  return s.def.dig && s.ring.t.length > 0 && toWall(sim, p, s.ring.t[(p.id * 7 + (sim.tick >> 4)) % s.ring.t.length], 10, -1);
}
/** Trabajo que rinde un albañil en ocho jornadas. */
const strength = (sim: Sim, p: Person, s: Settlement): number => 11 * pace(sim, p, S.CRAFT) * (hasIn(sim, s, 'mita') ? 1.25 : 1) * (hasTech(sim.king(s.kingdom), 'ingenieria') ? 1.5 : 1) * (sim.culture(s.culture)?.values.includes('artesana') ? 1.2 : 1);
/** Obra en el recinto: llevar el material hasta el tramo y levantarlo ahí mismo; reparar; sacar piedra de lo viejo; cavar. */
function stepWall(sim: Sim, p: Person, t: Task, s: Settlement, quit: () => void): void {
  const i = -2 - t.id, W = sim.w.w, g = s.def.works.find((q) => q.i === i);
  if (t.id === -1) { p.energy -= 1; if (--t.t > 0) return; s.def.moat = Math.min(1, s.def.moat + strength(sim, p, s) / (s.ring.t.length * 24 + 1)); learn(sim, p, S.CRAFT, 5); if (s.def.dig && s.def.moat >= 1) { s.def.dig = false; sim.log('economia', `El foso ya rodea las murallas de ${s.name}.`, 2, { set: s.id }); } return quit(); }
  if (t.b === 2) { p.energy -= 1; if (--t.t > 0) return; const n = clear(sim, s, i); if (n > 0) { if (p.carry >= 0 && p.carry !== R.STONE) deliver(sim, p, s); load(p, R.STONE, n); } return quit(); }
  if (t.ph === PH.FETCH) {
    const n = Math.min(carryCap(p, t.a), t.b ? 2 : g?.mat.find((m) => m[0] === t.a)?.[1] ?? 0, s.stock[t.a]); if (n < 0.01) return quit(); if (p.carry >= 0 && p.carry !== t.a) { if (collector(p)) handIn(sim, p, s); else deliver(sim, p, s); } load(p, t.a, take(s, t.a, n));
    if (!goTo(sim, p, i % W, (i / W) | 0)) return quit(); t.x = i % W; t.y = (i / W) | 0; t.ph = PH.SITE; t.t = 2; return;
  }
  if (t.ph === PH.SITE) {
    if (--t.t > 0) return; if (t.b) { const n = p.carryN; if (n > 0 && s.holes.some((h) => h.i === i)) { unload(p); mend(s, n, i, sim.tick - s.alarm > 10); } learn(sim, p, S.CRAFT, 5); return quit(); } if (!g) return quit();
    const m = g.mat.find((q) => q[0] === p.carry); if (m) { const n = Math.min(m[1], p.carryN); m[1] -= n; p.carryN -= n; if (p.carryN < 0.01) { p.carry = -1; p.carryN = 0; } g.mat = g.mat.filter((q) => q[1] > 0.005); sim.touch(i); } if (laden(p)) return quit();
    for (const [r, n] of g.mat) if (s.stock[r] >= 0.1 && n > inTransit(sim, t.id, r) + 0.01 && fetchFor(sim, p, s, t.id, r)) return; if (g.mat.length) return quit(); t.ph = PH.GO; t.t = 8; return;
  }
  p.energy -= 1; if (--t.t > 0) return; if (!g) return quit(); g.prog += strength(sim, p, s); learn(sim, p, S.CRAFT, 8);
  if (g.prog >= g.need) { s.def.works = s.def.works.filter((q) => q !== g); raiseSeg(sim, s, g); return quit(); } t.t = 8; if (p.hunger > 60 || p.energy < 15) quit();
}
/** Obra física: buscar material en el depósito, llevarlo, descargarlo y recién entonces construir. */
export function stepBuild(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; }; if (!s) { dropAll(sim, p); return quit(); }
  const r = walk(sim, p, p.carryN > 4 ? 0.88 : 1); if (r < 0) return quit(); if (!r) return;
  if (t.id < 0) return stepWall(sim, p, t, s, quit); const b = sim.buildings.get(t.id); if (!b) return quit();
  if (t.ph === PH.FETCH) {
    const cap = Math.floor(carryCap(p, t.a)), want = t.b ? 2 : (b!.mat.find((m) => m[0] === t.a)?.[1] ?? 0) - inTransit(sim, t.id, t.a) + cap, n = Math.min(cap, want, s.stock[t.a]); if (n < 0.05) return quit();
    if (p.carry >= 0 && p.carry !== t.a) { if (collector(p)) handIn(sim, p, s); else deliver(sim, p, s); } load(p, t.a, take(s, t.a, n));
    const x = b.x, y = b.y; if (!goTo(sim, p, x, y) && !goTo(sim, p, s.x, s.y)) return quit(); t.x = x; t.y = y; t.ph = PH.SITE; t.t = 2; return;
  }
  if (t.ph === PH.SITE) {
    if (--t.t > 0) return;
    if (t.b) { const n = unload(p)[0]?.[1] ?? 0; b!.hp = Math.min(maxHp(b!), b!.hp + maxHp(b!) * 0.25 * n); learn(sim, p, S.CRAFT, 5); return quit(); }
    const m = b!.mat.find((q) => q[0] === p.carry); if (m) { const n = Math.min(m[1], p.carryN); m[1] -= n; p.carryN -= n; if (p.carryN < 0.01) { p.carry = -1; p.carryN = 0; } b!.mat = b!.mat.filter((q) => q[1] > 0.01); sim.touch(sim.idx(b!.x, b!.y)); }
    if (laden(p)) return quit(); // Sobró: lo devuelve al depósito.
    for (const [q, n] of wants(b!)) if (s.stock[q] >= 0.5 && n > inTransit(sim, b!.id, q) + 0.01 && fetchFor(sim, p, s, b!.id, q)) return;
    t.ph = PH.GO; t.t = 8; return;
  }
  p.energy -= 1; if (--t.t > 0) return;
  if (!working(b!)) return quit();
  const n = strength(sim, p, s), top = b!.need * supplied(b!); learn(sim, p, S.CRAFT, 8);
  if (b!.prog >= top - 0.01) return quit();
  b!.prog = Math.min(top, b!.prog + n); if (b!.prog > b!.need - 0.01) b!.prog = b!.need; sim.touch(sim.idx(b!.x, b!.y));
  if (!working(b!)) { finishBuilding(sim, b!); return quit(); }
  t.t = 8; if (p.hunger > 60 || p.energy < 15) quit();
}

// ------------------------------------------------------------------ ganado
export const herdCap = (sim: Sim, s: Settlement): number => (hasBuilding(sim, s, 'corral') ? (3 + s.pop * 0.1) * (hasIn(sim, s, 'pastos_com') ? 1.33 : 1) : 0);
export const mountCap = (sim: Sim, s: Settlement): number => buildingsOf(sim, s, 'establo').filter((b) => b.lvl).length * 10;
export function startHerd(sim: Sim, p: Person, s: Settlement): boolean {
  const herd = sim.herd(s.id).filter((a) => a.hp > 0 && ANIMALS[a.sp].tame === 'ganado'); if (!herd.length) return false; let best: Animal | undefined, bd = 1e9;
  const spare = herd.length > herdCap(sim, s) * 0.85 || (herd.length > 3 && s.stock[R.FOOD] < s.pop * 0.3);
  if (spare && !full(s, R.FOOD)) { const old = herd.reduce((a, b) => (b.born < a.born ? b : a)); if (at(sim, p, sim.idx(old.x, old.y), W.HERD, 2, old.id)) { p.task!.b = 1; return true; } }
  for (const a of herd) { if (a.ripe > sim.tick || sim.claimed(sim.idx(a.x, a.y))) continue; const d = Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)); if (d < bd) { bd = d; best = a; } }
  return !!best && at(sim, p, sim.idx(best.x, best.y), W.HERD, 2, best.id);
}
function shear(sim: Sim, p: Person, t: Task, s: Settlement): 'mas' | 'suelo' | 'fin' {
  const a = sim.animals.get(t.id); if (!a || a.hp <= 0 || a.owner !== s.id) return 'fin';
  if (Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)) > 2) { const b = t.b; if (b < 8 && at(sim, p, sim.idx(a.x, a.y), W.HERD, 1, a.id)) { p.task!.b = b + 2; return 'mas'; } return 'fin'; }
  const d = ANIMALS[a.sp]; learn(sim, p, S.FIELD, 4);
  if (t.b % 2) { a.hp = 0; carcass(sim, p, a.sp); return 'fin'; }
  if (a.ripe <= sim.tick) { a.ripe = sim.tick + 40; const fed = a.hunger < 60 ? 1 : 0.4; if (d.milk) { heap(sim, p, R.FOOD, d.milk * fed); accrue(sim, p, s, R.FOOD, d.milk * fed, 'ganado'); } if (d.wool) { load(p, R.WOOL, d.wool * fed); accrue(sim, p, s, R.WOOL, d.wool * fed, 'ganado'); } }
  if (p.carryN < 7 && startHerd(sim, p, s)) return 'mas'; return 'fin';
}
/** De un animal se aprovechan la carne y el cuero. */
function carcass(sim: Sim, p: Person, sp: number): void { const m = ANIMALS[sp].meat; heap(sim, p, R.FOOD, m); if (m >= 12) load(p, R.LEATHER, m / 6); }

// ------------------------------------------------------------------ caza
export function hunt(sim: Sim, p: Person, s: Settlement): void {
  const m = monthOf(sim.tick); if (m >= 2 && m < 7 && hasIn(sim, s, 'veda')) return gather(sim, p, s); const taboo = sim.religion(p.religion)?.taboo === 'cazar'; let best = 0, bs = 0;
  const wild = wildNow(sim), own = sim.herd(s.id), horses = own.filter((a) => ANIMALS[a.sp].tame === 'montura').length, tameG = hasTech(sim.king(s.kingdom), 'domesticacion') && own.length - horses < herdCap(sim, s), tameM = horses < mountCap(sim, s);
  const wantTame = (sp: number) => (ANIMALS[sp].tame === 'montura' ? tameM : ANIMALS[sp].tame !== '' && tameG);
  if (!taboo || tameG || tameM) sim.agrid.near(s.x, s.y, s.radius + 9, (a, d) => {
    if (a.hp <= 0 || a.owner || wild.n[a.sp] <= SCARCE || !onLand(sim, a)) return; const def = ANIMALS[a.sp], tame = wantTame(a.sp); if ((taboo || full(s, R.FOOD)) && !tame) return;
    const sc = def.meat * 1.35 - d * 1.2 - def.dmg * 0.8 + (tame ? 30 : 0) + (def.diet === 'c' && d < 7 ? 14 : 0) + (wild.n[a.sp] < wild.q[a.sp] * 0.6 ? -30 : 24) - Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)); if (sc > bs) { bs = sc; best = a.id; }
  });
  // Por un caballo se camina varios días: quien falta es el primero de la cría.
  if (tameM && horses < 6 && (!best || !ANIMALS[sim.animals.get(best)!.sp].tame) && !sim.mem(s.id).some((o) => o !== p && o.task?.k === 'cazar' && o.task.t > 70)) { const h = wildHorse(sim, s); if (h) { p.task = mkTask('cazar', h.x, h.y, 190, h.id, 1); return; } }
  if (best) { const a = sim.animals.get(best)!; if (sim.regions()[sim.idx(a.x, a.y)] === sim.regions()[sim.idx(p.x, p.y)]) { p.task = mkTask('cazar', a.x, a.y, 70, best, wantTame(a.sp) ? 1 : 0); return; } }
  gather(sim, p, s);
}
export function stepHunt(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; }; if (!s) return quit();
  const a = sim.animals.get(t.id); if (!a || a.hp <= 0 || a.owner || --t.t <= 0 || p.hunger > 95) return quit();
  const d = Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)), k = sim.king(s.kingdom), def = ANIMALS[a.sp], range = hasTech(k, 'arqueria') ? 5 : 3;
  if (d > (t.a ? 1 : range)) { if (d > (t.a && def.tame === 'montura' ? 75 : 26) || !stepToward(sim, p, a.x, a.y, t.a ? 1.3 : 1.15) || isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) { if (++t.b > 6) quit(); } return; }
  if (p.cd) return; p.cd = 4; learn(sim, p, S.COMBAT, 5); practice(sim, p, 'caza', 0.6); p.energy -= 1;
  if (t.a) { if (sim.rng.chance(0.3 * (1 + p.skills[S.FIELD] / 130))) { a.owner = s.id; a.cd = sim.tick + 60; a.ripe = sim.tick + 40; quit(); } return; }
  if (d > 1) sim.fx.push({ k: 'flecha', x: p.x, y: p.y, x2: a.x, y2: a.y });
  if (sim.rng.chance(0.4 + p.skills[S.COMBAT] / 320 + sk(p, 'caza') / 260 + edge(p, AT.PER) * 0.3)) {
    a.hp -= 15 * pace(sim, p, S.COMBAT);
    if (a.hp <= 0) { if (def.dmg > 18) sim.bio(p, `Abatió ${oneOf(a.sp)} en una cacería.`); drop(sim, a.x, a.y, R.FOOD, def.meat); if (def.meat >= 12) drop(sim, a.x, a.y, R.LEATHER, def.meat / 6); if (!at(sim, p, sim.idx(a.x, a.y), W.PICK, 2)) return quit(); return; }
  }
  if (def.dmg > 7 && d <= 2 && sim.rng.chance(0.35)) { const n = def.dmg * sim.rng.float(0.4, 1), why = `el ataque de ${oneOf(a.sp)}`; hurt(sim, p, n, why); injure(sim, p, n, 'mordida', why); }
}
