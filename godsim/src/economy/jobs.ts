import { seasonOf } from '../core/calendar';
import { ANIMALS } from '../entities/species';
import { convert, hurt } from '../entities/life';
import { mkTask, refresh } from '../ai/people';
import { goTo, stepToward, walk } from '../ai/move';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, R, S, type Person, type Settlement, type Task } from '../sim/state';
import { BIOMES, isDeepWater } from '../world/biomes';
import { ORE, coastal, inMap } from '../world/world';
import { finishBuilding, hasBuilding, working } from './buildings';
import { startTrade } from './trade';

/** Subtareas de 'trabajar' (campo `a` de la tarea). */
export const W = { GATHER: 1, SOW: 2, HARVEST: 3, CHOP: 4, MINE: 5, SMITH: 6, STUDY: 7, PRIEST: 8, CRAFT: 9, DRILL: 10, FISH: 11 } as const;
export const WORK_NAMES: Record<number, string> = { 1: 'recolectando', 2: 'sembrando', 3: 'cosechando', 4: 'talando', 5: 'picando piedra', 6: 'forjando', 7: 'estudiando', 8: 'oficiando el culto', 9: 'preparando materiales', 10: 'entrenando', 11: 'pescando' };

const skillF = (p: Person, k: number) => 1 + p.skills[k] / 130;
const learn = (sim: Sim, p: Person, k: number) => { if (p.skills[k] < 100 && sim.rng.chance(0.35 * (1 - p.skills[k] / 110))) p.skills[k]++; };
const toolF = (sim: Sim, p: Person) => { if (p.tool <= 0) return 1; p.tool -= 1; return hasTech(sim.kingOf(p), 'acero') ? 1.55 : 1.35; };

export function stockCap(sim: Sim, s: Settlement, r: number): number {
  let n = 0; for (const id of s.bld) { const b = sim.buildings.get(id); if (b && b.type === 'almacen' && b.lvl) n++; }
  const big = hasTech(sim.king(s.kingdom), 'almacenaje') ? 1.6 : 1;
  return (r === R.FOOD ? 130 + s.pop * 1.2 + n * 170 : 90 + n * 90) * big;
}

/** Punto de entrega más cercano: plaza central o almacén terminado. */
function depot(sim: Sim, s: Settlement, p: Person): [number, number] {
  let bx = s.x, by = s.y, bd = Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y));
  for (const id of s.bld) { const b = sim.buildings.get(id); if (!b || b.type !== 'almacen' || !b.lvl) continue; const d = Math.max(Math.abs(b.x - p.x), Math.abs(b.y - p.y)); if (d < bd) { bd = d; bx = b.x; by = b.y; } }
  return [bx, by];
}

function sample(sim: Sim, s: Settlement, r: number, n: number, score: (i: number) => number): number {
  let best = -1, bs = 0;
  for (let k = 0; k < n; k++) {
    const x = s.x + sim.rng.range(-r, r), y = s.y + sim.rng.range(-r, r); if (!inMap(sim.w, x, y)) continue;
    const i = sim.idx(x, y); if (sim.w.fire[i] || sim.w.flood[i] || !sim.regions()[i]) continue;
    const own = sim.w.owner[i]; if (own && own !== s.id && sim.king(sim.setts.get(own)!.kingdom)?.id !== s.kingdom) continue;
    const sc = score(i) - Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) * 4; if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}

/** Yacimiento explotable más cercano del tipo pedido. */
export function findOre(sim: Sim, s: Settlement, ore: number): number {
  const w = sim.w, max = Math.min(20, s.radius + 8);
  let best = -1, bd = 1e9;
  for (let dy = -max; dy <= max; dy++) for (let dx = -max; dx <= max; dx++) {
    const x = s.x + dx, y = s.y + dy; if (!inMap(w, x, y)) continue; const i = sim.idx(x, y);
    if (w.ore[i] !== ore || !w.oreN[i] || !sim.regions()[i]) continue;
    const d = dx * dx + dy * dy + BIOMES[w.biome[i]].cost * 12; if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function at(sim: Sim, p: Person, i: number, kind: number, t: number): boolean {
  const x = i % sim.w.w, y = (i / sim.w.w) | 0;
  if (!goTo(sim, p, x, y)) return false;
  p.task = mkTask('trabajar', x, y, t, 0, kind); return true;
}

export function startWork(sim: Sim, p: Person, s: Settlement): void {
  const { rng, w } = sim, k = sim.king(s.kingdom);
  if (p.energy > 0) p.energy -= 2;
  if (p.tool <= 0 && s.stock[R.TOOLS] >= 1 && p.job !== 'sacerdote' && p.job !== 'soldado') { s.stock[R.TOOLS]--; s.cons[R.TOOLS]++; p.tool = 26; }
  const center = sim.idx(s.x, s.y);
  switch (p.job) {
    case 'agricultor': {
      const season = seasonOf(sim.tick);
      if (s.fields.length) {
        const f = nextField(sim, s, p, season < 2);
        if (f >= 0 && at(sim, p, f, w.crop[f] >= 200 ? W.HARVEST : W.SOW, w.crop[f] >= 200 ? 3 : 2)) return;
      }
      return gather(sim, p, s);
    }
    case 'leñador': {
      const i = sample(sim, s, s.radius + 5, 18, (j) => (w.trees[j] > 70 && !w.bld[j] ? w.trees[j] : 0));
      if (i >= 0 && at(sim, p, i, W.CHOP, 7)) return;
      return gather(sim, p, s);
    }
    case 'minero': {
      const metal = hasTech(k, 'metalurgia');
      const wants = [[ORE.STONE, R.STONE, 1], ...(metal ? [[ORE.IRON, R.IRON, 1.5], [ORE.COAL, R.COAL, 1.3], [ORE.GOLD, R.GOLD, 1.2]] : [])].map(([o, r, f]) => ({ o, sc: s.price[r] * f * (0.6 + rng.next()) })).sort((a, b) => b.sc - a.sc);
      for (const q of wants) { const i = findOre(sim, s, q.o); if (i >= 0 && at(sim, p, i, W.MINE, 9)) return; }
      return gather(sim, p, s);
    }
    case 'albañil': {
      for (const id of s.bld) { const b = sim.buildings.get(id); if (b && working(b) && goTo(sim, p, b.x, b.y)) { p.task = mkTask('construir', b.x, b.y, 8, b.id); return; } }
      if (s.walls < s.wallsMax && s.stock[R.STONE] >= 2) { p.task = mkTask('construir', s.x, s.y, 8, -1); goTo(sim, p, s.x, s.y); return; }
      if (hasTech(k, 'construccion') && s.stock[R.STONE] >= 6 && s.stock[R.WOOD] >= 6 && s.stock[R.MATS] < 20 + s.pop * 0.4) { if (at(sim, p, center, W.CRAFT, 8)) return; }
      return gather(sim, p, s);
    }
    case 'herrero': {
      const f = hasBuilding(sim, s, 'herreria');
      if (f && s.stock[R.IRON] >= 2 && s.stock[R.COAL] + s.stock[R.WOOD] / 3 >= 2 && at(sim, p, sim.idx(f.x, f.y), W.SMITH, 10)) return;
      return gather(sim, p, s);
    }
    case 'cazador': return hunt(sim, p, s);
    case 'comerciante': { if (startTrade(sim, p, s)) return; return gather(sim, p, s); }
    case 'investigador': { const l = hasBuilding(sim, s, 'biblioteca'); if (at(sim, p, l ? sim.idx(l.x, l.y) : center, W.STUDY, 14)) return; break; }
    case 'sacerdote': { const t = hasBuilding(sim, s, 'templo'); if (at(sim, p, t ? sim.idx(t.x, t.y) : center, W.PRIEST, 14)) return; break; }
    case 'soldado': {
      const b = hasBuilding(sim, s, 'cuartel');
      if (rng.chance(0.5)) { const x = s.x + rng.range(-s.radius, s.radius), y = s.y + rng.range(-s.radius, s.radius); if (inMap(w, x, y) && goTo(sim, p, x, y)) { p.task = mkTask('pasear', x, y, 4); return; } }
      if (at(sim, p, b ? sim.idx(b.x, b.y) : center, W.DRILL, 10)) return; break;
    }
    default: return gather(sim, p, s);
  }
}

function nextField(sim: Sim, s: Settlement, p: Person, canSow: boolean): number {
  const w = sim.w, n = s.fields.length, off = sim.rng.int(n); let best = -1, bs = 1e9;
  for (let k = 0; k < Math.min(n, 40); k++) {
    const i = s.fields[(off + k) % n], ripe = w.crop[i] >= 200; if (!ripe && !(canSow && w.crop[i] === 1)) continue;
    const d = Math.max(Math.abs((i % w.w) - p.x), Math.abs(((i / w.w) | 0) - p.y)) + (ripe ? 0 : 8); if (d < bs) { bs = d; best = i; }
  }
  return best;
}

function gather(sim: Sim, p: Person, s: Settlement): void {
  const w = sim.w;
  if (hasBuilding(sim, s, 'puerto') && sim.rng.chance(0.5)) {
    const i = sample(sim, s, s.radius, 14, (j) => { const x = j % w.w, y = (j / w.w) | 0; return coastal(w, x, y, 1) ? 90 : 0; });
    if (i >= 0 && at(sim, p, i, W.FISH, 7)) return;
  }
  const i = sample(sim, s, s.radius + 4, 14, (j) => (w.crop[j] || w.bld[j] || w.rad[j] > 40 ? 0 : w.grass[j] + w.trees[j] * 0.25 + (w.biome[j] === 3 ? 90 : 0)));
  if (i >= 0) at(sim, p, i, w.biome[i] === 3 ? W.FISH : W.GATHER, 5);
}

/** Resuelve el final de una jornada de trabajo. Devuelve true si encadena otra sin volver. */
function yieldWork(sim: Sim, p: Person, t: Task, s: Settlement): boolean {
  const { w, rng } = sim, i = sim.idx(p.x, p.y), k = sim.king(s.kingdom);
  switch (t.a) {
    case W.GATHER: {
      const v = w.grass[i] + w.trees[i] * 0.25; if (v < 20) return false;
      w.grass[i] = Math.max(0, w.grass[i] - 42); learn(sim, p, S.FIELD);
      load(p, R.FOOD, Math.min(1.6, v / 65) * skillF(p, S.FIELD) * toolF(sim, p));
      if (p.carryN < 3.4 && ++t.b < 3) { const j = sample(sim, s, s.radius + 4, 8, (q) => (w.crop[q] || w.bld[q] ? 0 : w.grass[q])); return j >= 0 && at(sim, p, j, W.GATHER, 5) && ((p.task!.b = t.b), true); }
      return false;
    }
    case W.FISH: load(p, R.FOOD, 2.6 * skillF(p, S.FIELD) * (hasBuilding(sim, s, 'puerto') ? 1.5 : 1)); learn(sim, p, S.FIELD); return false;
    case W.SOW: case W.HARVEST: {
      if (w.crop[i] === 1) w.crop[i] = 2;
      else if (w.crop[i] >= 200) {
        const bonus = (hasTech(k, 'irrigacion') ? 1.25 : 1) * (k && sim.culture(s.culture)?.values.includes('agraria') ? 1.12 : 1);
        load(p, R.FOOD, (1.1 + w.fert[i] / 34) * skillF(p, S.FIELD) * toolF(sim, p) * bonus);
        w.crop[i] = 1; w.fert[i] = Math.max(15, w.fert[i] - (rng.chance(0.25) ? 1 : 0));
      }
      sim.touch(i); learn(sim, p, S.FIELD);
      if (p.carryN < 11 && ++t.b < 5) { const f = nextField(sim, s, p, seasonOf(sim.tick) < 2); if (f >= 0) { const b = t.b; if (at(sim, p, f, w.crop[f] >= 200 ? W.HARVEST : W.SOW, 2)) { p.task!.b = b; return true; } } }
      return false;
    }
    case W.CHOP: {
      if (w.trees[i] < 40) return false;
      w.trees[i] = Math.max(0, w.trees[i] - 75); sim.touch(i); learn(sim, p, S.CRAFT);
      load(p, R.WOOD, 3.4 * skillF(p, S.CRAFT) * toolF(sim, p)); return false;
    }
    case W.MINE: {
      if (!w.oreN[i]) return false;
      const n = Math.min(w.oreN[i], (w.ore[i] === ORE.STONE ? 3.4 : w.ore[i] === ORE.GOLD ? 1.2 : 2.4) * skillF(p, S.CRAFT) * toolF(sim, p));
      load(p, [0, R.STONE, R.IRON, R.COAL, R.GOLD][w.ore[i]], n);
      w.oreN[i] = Math.max(0, w.oreN[i] - 1); if (!w.oreN[i]) { w.ore[i] = 0; sim.touch(i); }
      learn(sim, p, S.CRAFT); if (rng.chance(0.0012)) hurt(sim, p, 90, 'derrumbe en la mina'); return false;
    }
    case W.SMITH: {
      if (s.stock[R.IRON] < 2) return false;
      if (s.stock[R.COAL] >= 1) s.stock[R.COAL]--; else if (s.stock[R.WOOD] >= 3) s.stock[R.WOOD] -= 3; else return false;
      s.stock[R.IRON] -= 2;
      const war = k && sim.st.wars.some((q) => !q.end && (q.a.includes(k.id) || q.d.includes(k.id)));
      const arms = s.stock[R.WEAPONS] < s.adults * (war ? 0.5 : 0.18) && (s.stock[R.TOOLS] > s.adults * 0.12 || war);
      const n = 1.5 * skillF(p, S.CRAFT) * (hasTech(k, 'acero') ? 1.3 : 1); s.stock[arms ? R.WEAPONS : R.TOOLS] += n; s.prod[arms ? R.WEAPONS : R.TOOLS] += n;
      learn(sim, p, S.CRAFT); return false;
    }
    case W.STUDY: {
      if (!k) return false;
      const lib = hasBuilding(sim, s, 'biblioteca');
      let n = 0.85 * (1 + p.skills[S.LORE] / 100) * (0.7 + p.pers[P.CUR] / 160) * (lib ? 1.8 : 1) * (hasTech(k, 'escritura') ? 1.5 : 1) * (hasTech(k, 'matematicas') ? 1.3 : 1) * (hasTech(k, 'imprenta') ? 2 : 1);
      if (sim.culture(s.culture)?.values.includes('erudita')) n *= 1.2; if (sim.religion(s.religion)?.virtue === 'sabiduría') n *= 1.15;
      k.know += n; k.knowTotal += n; learn(sim, p, S.LORE); p.fame = Math.min(35, p.fame + (rng.chance(0.03) ? 1 : 0)); return false;
    }
    case W.PRIEST: {
      const m = sim.mem(s.id), r = p.religion; learn(sim, p, S.LORE);
      for (let n = 0; n < 3; n++) {
        const q = rng.pick(m); if (q.dead) continue;
        if (r && q.religion !== r && rng.chance((q.religion ? 0.1 : 0.4) * (1 - q.pers[P.PIE] / 250) * (sim.religion(r)?.virtue === 'proselitismo' ? 1.7 : 1) * (hasTech(k, 'filosofia') && q.religion ? 0.5 : 1))) convert(sim, q, r);
        q.happy = Math.min(100, q.happy + 1); if (q.hp < 60) q.hp += 8;
      }
      return false;
    }
    case W.CRAFT: if (s.stock[R.STONE] >= 2 && s.stock[R.WOOD] >= 2) { s.stock[R.STONE] -= 2; s.stock[R.WOOD] -= 2; const n = 3 * skillF(p, S.CRAFT); s.stock[R.MATS] += n; s.prod[R.MATS] += n; learn(sim, p, S.CRAFT); } return false;
    case W.DRILL: learn(sim, p, S.COMBAT); if (hasBuilding(sim, s, 'cuartel')) learn(sim, p, S.COMBAT); if (rng.chance(0.1)) learn(sim, p, S.LEAD); if (!p.weapon && s.stock[R.WEAPONS] >= 1) { s.stock[R.WEAPONS]--; p.weapon = 1; } return false;
  }
  return false;
}
function load(p: Person, r: number, n: number): void { if (p.carry !== r) { p.carry = r; p.carryN = 0; } p.carryN += n; }

export function deliver(sim: Sim, p: Person, s: Settlement): void {
  if (p.carry >= 0 && p.carryN > 0) {
    const r = p.carry, room = Math.max(0, stockCap(sim, s, r) - s.stock[r]);
    s.stock[r] += Math.min(room, p.carryN); s.prod[r] += p.carryN;
    if (r === R.GOLD) p.gold += p.carryN * 0.1;
  }
  p.carry = -1; p.carryN = 0; refresh(p, s);
}

/** Fases de un trabajo: 0 ir, 1 hacer, 2 acarrear hasta el depósito. */
export function stepWork(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; }; if (!s) return quit();
  const r = t.ph === 1 ? 1 : walk(sim, p); if (r < 0) return quit(); if (!r) return;
  if (t.ph === 0) { t.ph = 1; return; }
  if (t.ph === 1) {
    p.energy -= 1.3;
    if (--t.t > 0) return;
    if (yieldWork(sim, p, t, s)) return;
    if (p.carry < 0 || !p.carryN) return quit();
    const [x, y] = depot(sim, s, p); if (!goTo(sim, p, x, y)) return quit(); t.ph = 2; t.x = x; t.y = y; return;
  }
  deliver(sim, p, s); quit();
}

export function stepBuild(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; }; if (!s) return quit();
  const r = walk(sim, p); if (r < 0) return quit(); if (!r) return;
  p.energy -= 1; if (--t.t > 0) return;
  const k = sim.king(s.kingdom), n = 12 * skillF(p, S.CRAFT) * toolF(sim, p) * (hasTech(k, 'ingenieria') ? 1.5 : 1) * (sim.culture(s.culture)?.values.includes('artesana') ? 1.2 : 1);
  learn(sim, p, S.CRAFT);
  if (t.id === -1) { if (s.stock[R.STONE] >= 2) { s.stock[R.STONE] -= 2; s.walls = Math.min(s.wallsMax, s.walls + n); } return quit(); }
  const b = sim.buildings.get(t.id); if (!b || !working(b)) return quit();
  b.prog = Math.min(b.need, b.prog + n); sim.touch(sim.idx(b.x, b.y));
  if (!working(b)) { finishBuilding(sim, b); return quit(); }
  t.t = 8; if (p.hunger > 60 || p.energy < 15) quit();
}

// ------------------------------------------------------------------ caza
function hunt(sim: Sim, p: Person, s: Settlement): void {
  const taboo = sim.religion(p.religion)?.taboo === 'cazar'; let best = 0, bs = 0;
  const tame = hasTech(sim.king(s.kingdom), 'domesticacion') && !!hasBuilding(sim, s, 'corral');
  if (!taboo || tame) sim.agrid.near(s.x, s.y, s.radius + 9, (a, d) => {
    if (a.hp <= 0 || a.owner) return; const def = ANIMALS[a.sp], wantTame = tame && def.tame !== '';
    if (taboo && !wantTame) return;
    const sc = def.meat * 4 - d * 1.2 - def.dmg * 0.8 + (wantTame ? 30 : 0) + (def.diet === 'c' && d < 7 ? 14 : 0) + (sim.st.wildlife[a.sp] < 45 ? -30 : 24) - Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)); if (sc > bs) { bs = sc; best = a.id; }
  });
  if (best) { const a = sim.animals.get(best)!; if (sim.regions()[sim.idx(a.x, a.y)] === sim.regions()[sim.idx(p.x, p.y)]) { p.task = mkTask('cazar', a.x, a.y, 70, best); return; } }
  gather(sim, p, s);
}
export function stepHunt(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const quit = () => { p.task = null; p.path = null; }; if (!s) return quit();
  if (t.ph === 1) { const r = walk(sim, p); if (r < 0) return quit(); if (r) { deliver(sim, p, s); quit(); } return; }
  const a = sim.animals.get(t.id); if (!a || a.hp <= 0 || a.owner || --t.t <= 0 || p.hunger > 95) return quit();
  const d = Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)), k = sim.king(s.kingdom), def = ANIMALS[a.sp], range = hasTech(k, 'arqueria') ? 5 : 3;
  if (d > range) { if (d > 26 || !stepToward(sim, p, a.x, a.y, 1.15) || isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) { if (++t.b > 6) quit(); } return; }
  if (p.cd) return; p.cd = 4; learn(sim, p, S.COMBAT); p.energy -= 1;
  if (def.tame && hasTech(k, 'domesticacion') && hasBuilding(sim, s, 'corral')) {
    if (d > 1) { stepToward(sim, p, a.x, a.y, 1.3); p.cd = 0; return; }
    if (sim.rng.chance(0.3 * skillF(p, S.FIELD))) { a.owner = s.id; a.cd = sim.tick + 60; quit(); } return;
  }
  if (sim.rng.chance(0.45 + p.skills[S.COMBAT] / 220)) {
    a.hp -= 15 * skillF(p, S.COMBAT) * (p.tool > 0 ? 1.3 : 1);
    if (a.hp <= 0) { load(p, R.FOOD, def.meat); if (def.dmg > 18) sim.bio(p, `Abatió ${def.name === 'Oso' ? 'un oso' : `un ${def.name.toLowerCase()}`} en una cacería.`); const [x, y] = depot(sim, s, p); if (!goTo(sim, p, x, y)) return quit(); t.ph = 1; return; }
  }
  if (def.dmg > 7 && d <= 2 && sim.rng.chance(0.35)) hurt(sim, p, def.dmg * sim.rng.float(0.4, 1), `el ataque de un ${def.name.toLowerCase()}`);
}
