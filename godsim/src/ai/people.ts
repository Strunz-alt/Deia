import { mineral, rations, want } from '../entities/adapt';
import { fightDay } from '../combat/duel';
import { bodyDay } from '../entities/body';
import { stands } from '../politics/defense';
import { post } from '../politics/line';
import { fightBeast } from '../myth/creatures';
import { SIGHT, armed, joins, hostAt, hostile, mobNear, reachOf } from '../myth/mob';
import { maxLife } from '../entities/items';
import { partyStep, renegadeStep } from '../myth/parties';
import { ARMS, arm } from '../entities/gear';
import { W, startWork, stepWork, stepBuild, stepHunt, waterSource } from '../economy/jobs';
import { depot, dropAll, laden, take } from '../economy/storage';
import { enemyNear } from '../economy/planning';
import { stepTrade } from '../economy/trade';
import { nomad, settleHere } from '../economy/expansion';
import { hurt, meet } from '../entities/life';
import { SPECIES } from '../entities/species';
import { hasTech } from '../politics/tech';
import { fightStep, soldierStep } from '../politics/war';
import { sallyStep } from '../siege/machines';
import { holderOf } from '../military/captives';
import type { Sim } from '../sim/sim';
import { P, R, type Person, type Settlement, type Task, type TaskKind } from '../sim/state';
import { B, isDeepWater, isFresh } from '../world/biomes';
import { hasBuilding, nearestBuilding } from '../economy/buildings';
import { inMap, nearestFresh } from '../world/world';
import { goTo, stepToward, walk } from './move';
import { has, hasIn } from '../law/legal';
import { bandStep, playerDay } from '../player/control';
import { manual } from '../player/me';
import { inside, shelterOf } from './inside';

export const mkTask = (k: TaskKind, x: number, y: number, t = 0, id = 0, a = 0): Task => ({ k, x, y, ph: 0, t, id, a, b: 0 });

/** Come y bebe en el asentamiento, si hay con qué. */
export function refresh(p: Person, s: Settlement): boolean {
  if (mineral(p)) { while (p.hunger > 30 && s.stock[R.STONE] >= 1) { take(s, R.STONE, 1); p.hunger = Math.max(0, p.hunger - 60); } return p.hunger < 60; }
  if (p.thirst > 25 && s.stock[R.WATER] >= 1) { take(s, R.WATER, 1); p.thirst = 0; }
  // Primero lo propio; después, la despensa común.
  while (p.hunger > 30 && p.grain >= 1) { p.grain--; p.hunger = Math.max(0, p.hunger - 60); }
  while (p.hunger > 30) { const r = s.stock[R.BREAD] >= 1 ? R.BREAD : R.FOOD; if (s.stock[r] < 1) break; take(s, r, 1); p.hunger = Math.max(0, p.hunger - rations(p, r)); if (s.work.fiado && !p.master && p.job !== 'ninguno') p.tab += 0.4; } // Parte de lo que se come de la despensa queda fiado.
  return p.hunger < 60;
}

/**
 * Un día en la vida de una persona. Orden de prioridad:
 * necesidades corporales -> ejército/expedición -> tarea en curso -> decidir una nueva.
 */
export function updatePerson(sim: Sim, p: Person): void {
  const { w, rng } = sim, d = SPECIES[p.sp], age = sim.age(p), kid = age < d.adult, i = sim.idx(p.x, p.y);
  if (sim.st.off.length && sim.st.off.includes('hambre')) p.hunger = p.thirst = 0; else { p.hunger += (kid ? 0.75 : 1.25) * d.eat; p.thirst += 1.4 * d.drink; } if (p.cd > 0) p.cd--;
  if (p.hunger > 100) hurt(sim, p, mineral(p) ? 0.35 : 1.1, want(p)); else if ((sim.tick + p.id) % 4 === 0 && !p.sick && !p.bleed && p.hp < maxLife(p)) p.hp += 4 * (hasTech(sim.kingOf(p), 'medicina') ? 0.4 : 0.2) * (p.traits.length ? (p.traits.includes('regenerativo') ? 3 : p.traits.includes('licántropo') ? 2 : 1) : 1);
  if (p.dead) return;
  if (p.bleed) { p.bleed--; hurt(sim, p, 1.3, 'heridas mal curadas'); if (p.dead) return; } // sangrado, veneno o infección
  if (p.thirst > 130) { hurt(sim, p, 1.2, 'sed'); if (p.dead) return; }
  const b = w.biome[i];
  if (b === B.LAVA) { hurt(sim, p, 60, 'lava'); if (p.dead) return; }
  else if (isDeepWater(b) && !d.swim && !d.fly && !p.path && !p.army && !p.exp && !(p.task?.k === 'trabajar' && p.task.a === W.FISH)) { hurt(sim, p, 12, 'ahogamiento'); if (p.dead) return; escapeWater(sim, p); }
  else if (w.flood[i] && rng.chance(0.03)) { hurt(sim, p, 25, 'ahogamiento'); if (p.dead) return; }

  if (p.body && !bodyDay(sim, p)) { if (p.exp || p.army) p.path = null; return; } if (p.fight && (p.fight.foe ? !sim.person(p.fight.foe) : sim.tick - p.fight.last > 20)) p.fight = undefined;
  if (sim.st.player && playerDay(sim, p)) return;
  if (p.exp) return; // La expedición mueve a sus miembros.
  if (p.army) { if (p.fight) p.fight = undefined; soldierStep(sim, p); return; }
  if (p.fight && fightDay(sim, p)) return;
  if (p.party) { if (p.party < 0) { renegadeStep(sim, p); return; } if (partyStep(sim, p)) return; }
  const s = sim.sett(p.set);
  if (!s && p.set) { p.set = 0; p.home = 0; p.job = 'ninguno'; p.task = null; }

  if (p.jail > sim.tick || p.held > sim.tick || p.task?.k === 'preso' || p.task?.k === 'retenido') { confined(sim, p, s); return; }
  if (sim.st.player?.band.length && bandStep(sim, p)) return;
  if (s && age < d.adult * 0.35 && p.task?.k !== 'migrar') { toddler(sim, p, s); return; }
  // Lejos de casa se abandona la carga y se huye si aparece una hueste enemiga.
  if (s && p.task && (sim.tick + p.id) % 4 === 0 && (p.task.k === 'trabajar' || p.task.k === 'construir' || p.task.k === 'cazar') && Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) > s.radius && sim.st.armies.length && enemyNear(sim, s, p.x, p.y, 7)) { dropAll(sim, p); p.task = null; if (goTo(sim, p, s.x, s.y)) p.task = mkTask('huir', s.x, s.y, 4); }
  if (s && !kid && sim.st.creatures.length && (sim.tick + p.id) % 2 === 0 && mobWatch(sim, p, s)) return;
  // Vigía: ninguna tarea dura para siempre.
  if (p.task) { p.task.s ??= sim.tick; if (sim.tick - p.task.s > 260 && p.task.k !== 'comerciar' && p.task.k !== 'migrar') { dropAll(sim, p); p.task = null; p.path = null; } }
  if (p.task) act(sim, p, p.task, s); else decide(sim, p, s, kid);
}

/** Quien ve venir una criatura hostil deja lo que hacía: la enfrenta si entre los que hay alcanzan; si no, corre al pueblo y avisa. */
function mobWatch(sim: Sim, p: Person, s: Settlement): boolean {
  const k = p.task?.k; if (k === 'defender' || k === 'huir' || k === 'migrar' || k === 'comerciar' || p.hunger > 88 || p.thirst > 88 || manual(sim, p.id) || isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) return false;
  const c = mobNear(sim, p, SIGHT); if (!c || hostAt(sim, s)) return false; const d = Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y)), home = Math.max(Math.abs(c.x - s.x), Math.abs(c.y - s.y));
  if (home <= s.radius + reachOf(c) && joins(sim, p, c, home <= s.radius)) { if (laden(p)) dropAll(sim, p); if ((!p.weapon || !p.armor) && home <= s.radius) arm(sim, p, s); p.path = null; p.task = mkTask('defender', s.x, s.y, 0, c.id); return true; }
  if (d > 4 || Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) < 3) return false;
  if (laden(p)) dropAll(sim, p); if (home <= s.radius + 3) s.alarm = sim.tick; if (!goTo(sim, p, s.x, s.y)) return false; p.task = mkTask('huir', s.x, s.y, 4); return true;
}

/** Encierro: va a la celda o adonde lo retienen y vive de la ración que le llega. */
function confined(sim: Sim, p: Person, s?: Settlement): void {
  const t = p.task; if (!s || (p.jail <= sim.tick && p.held <= sim.tick)) { if (p.jail && t?.k === 'preso') sim.bio(p, 'Cumplió su condena y salió de la cárcel.'); p.jail = 0; p.held = 0; p.pow = undefined; p.task = null; p.path = null; return; }
  if (!t || (t.k !== 'preso' && t.k !== 'retenido')) { const at = holderOf(sim, p) ?? s, b = sim.ofType(at, 'carcel').find((q) => q.lvl); p.task = mkTask(p.jail > sim.tick ? 'preso' : 'retenido', b?.x ?? at.x, b?.y ?? at.y); p.path = null; return; }
  if (p.x !== t.x || p.y !== t.y) { if (!p.path && !goTo(sim, p, t.x, t.y)) { p.x = t.x; p.y = t.y; } walk(sim, p, 0.8); }
  if (p.hunger > 60 || p.thirst > 60) { refresh(p, holderOf(sim, p) ?? s); if (p.thirst > 60) p.thirst = 30; } if (p.energy < 90) p.energy++;
}

function escapeWater(sim: Sim, p: Person): void {
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = p.x + dx, y = p.y + dy; if (inMap(sim.w, x, y) && !isDeepWater(sim.w.biome[sim.idx(x, y)]) && sim.regions()[sim.idx(x, y)]) { p.x = x; p.y = y; return; }
  }
}

/** Los más pequeños no trabajan: los alimenta la despensa común y se quedan en casa. */
function toddler(sim: Sim, p: Person, s: Settlement): void {
  if (p.hunger > 50 || p.thirst > 60) refresh(p, s);
  if (!p.home && !p.path && inside(sim, p)) return; const [hx, hy] = shelterOf(sim, p, s);
  if (p.x !== hx || p.y !== hy) { if (!p.path) { if (!goTo(sim, p, hx, hy)) { p.x = hx; p.y = hy; } } walk(sim, p); }
  else p.path = null;
}

export function homeSpot(sim: Sim, p: Person, s: Settlement): [number, number] { const b = p.home ? sim.buildings.get(p.home) : undefined; return b ? [b.x, b.y] : [s.x, s.y]; }

function decide(sim: Sim, p: Person, s: Settlement | undefined, kid: boolean): void {
  const { rng, w } = sim;
  if (p.hunger > 62 || p.thirst > 70) { if (satisfy(sim, p, s)) return; }
  if (!s) { nomad(sim, p); return; }
  if (sim.tick - s.alarm < 14) {
    // Bajo ataque de una hueste pelean los soldados y los vecinos se refugian; contra una criatura sale cualquiera que se anime.
    if (!kid && stands(sim, p)) { p.task = mkTask('defender', s.x, s.y); return; }
    if (goTo(sim, p, s.x, s.y)) { p.task = mkTask('huir', s.x, s.y, 8); return; }
  }
  if (p.energy < 22) { const [x, y] = homeSpot(sim, p, s); if (goTo(sim, p, x, y)) { p.task = mkTask('descansar', x, y); return; } }
  if (kid) {
    // Si hay escuela y quien enseñe, van a clase; si no, los chicos grandes juegan entre sí y así nacen las amistades de toda la vida.
    if (s.jobs.maestro && rng.chance(0.4)) { const b = hasBuilding(sim, s, 'escuela'); if (b && goTo(sim, p, b.x, b.y)) { p.task = mkTask('pasear', b.x, b.y, 14 + rng.int(8)); return; } }
    if (rng.chance(0.12)) { socialize(sim, p); if (p.task) return; }
    if (rng.chance(0.75) && stayIn(sim, p, s)) return;
    const x = s.x + rng.range(-4, 4), y = s.y + rng.range(-4, 4);
    if (inMap(w, x, y) && goTo(sim, p, x, y)) { p.task = mkTask('pasear', x, y, 6 + rng.int(12)); return; }
  } else {
    const r = rng.next(), festive = isFestival(sim, s);
    if (r < 0.03 + p.pers[P.SOC] / 900) { socialize(sim, p); if (p.task) return; }
    if (p.religion && r > 1 - (0.01 + p.pers[P.PIE] / 1400) * (festive ? 6 : 1) * (hasIn(sim, s, 'deberes_rel') ? 2 : 1)) {
      const t = nearestBuilding(sim, s, 'templo', p.x, p.y), x = t?.x ?? s.x, y = t?.y ?? s.y;
      if (goTo(sim, p, x, y)) { p.task = mkTask('rezar', x, y, 5); return; }
    }
    startWork(sim, p, s); if (p.task) return;
    if (rng.chance(0.88) && stayIn(sim, p, s)) return; // Sin tarea que hacer se queda puertas adentro; sólo alguno sale a dar una vuelta.
  }
  p.task = mkTask('pasear', p.x, p.y, 5 + rng.int(6));
}
/** Se mete en su casa, o bajo el techo público más cercano, hasta que haya algo que hacer. */
function stayIn(sim: Sim, p: Person, s: Settlement): boolean { const [x, y] = shelterOf(sim, p, s); if ((p.x !== x || p.y !== y) && !goTo(sim, p, x, y)) return false; p.task = mkTask('pasear', x, y, sim.adult(p) ? 5 + sim.rng.int(7) : 14 + sim.rng.int(16)); return true; }
export const isFestival = (sim: Sim, s: Settlement) => { const r = s.religion ? sim.religion(s.religion) : undefined; return !!r && Math.floor((sim.tick % 120) / 10) === r.festival; };

/** Resuelve hambre y sed: despensa, agua cercana o forrajeo personal. */
export function satisfy(sim: Sim, p: Person, s?: Settlement): boolean {
  const { w, rng } = sim;
  if (mineral(p)) { // Quien es de piedra se repara en la cantera o en la despensa; si no hay, con la roca del camino.
    if (p.hunger <= 62) return false; if (s && s.stock[R.STONE] >= 1) { const [x, y] = depot(sim, s, p, R.STONE); if (goTo(sim, p, x, y)) { p.task = mkTask('comer', x, y); return true; } }
    const b = w.biome[sim.idx(p.x, p.y)]; if ((b === B.HILLS || b === B.MOUNTAIN || b === B.WASTE || b === B.PEAK) && rng.chance(0.08)) p.hunger -= 40; return false;
  }
  if (p.hunger > 62 && (p.carry === R.FOOD || p.carry === R.BREAD) && p.carryN >= 1) { p.carryN--; p.hunger -= 60; if (p.thirst <= 70) return false; }
  if (p.hunger > 62 && p.grain >= 1 && s && Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= s.radius) { p.grain--; p.hunger -= 60; if (p.thirst <= 70) return false; }
  if (s) {
    const r = p.hunger > 62 && s.stock[R.BREAD] >= 1 ? R.BREAD : p.hunger > 62 && s.stock[R.FOOD] >= 1 ? R.FOOD : p.thirst > 70 && s.stock[R.WATER] >= 1 ? R.WATER : -1;
    if (r >= 0) { const [x, y] = depot(sim, s, p, r); if (goTo(sim, p, x, y)) { p.task = mkTask('comer', x, y); return true; } }
  }
  if (p.thirst > 70 && (p.thirst > p.hunger || p.hunger < 62)) {
    const src = s ? waterSource(sim, s, p.x, p.y) : -1, near = src >= 0 && Math.max(Math.abs((src % w.w) - p.x), Math.abs(((src / w.w) | 0) - p.y)) < 24 ? src : nearestFresh(w, p.x, p.y, 16);
    if (near >= 0) { let x = near % w.w, y = (near / w.w) | 0;
      if (!sim.regions()[near]) { // Orilla del lago.
        let bd = 99, bx = -1, by = -1; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inMap(w, x + dx, y + dy) && sim.regions()[sim.idx(x + dx, y + dy)]) { const dd = Math.hypot(x + dx - p.x, y + dy - p.y); if (dd < bd) { bd = dd; bx = x + dx; by = y + dy; } }
        x = bx; y = by;
      }
      if (x >= 0 && goTo(sim, p, x, y)) { p.task = mkTask('beber', x, y, 2); return true; }
    } else if (w.grass[sim.idx(p.x, p.y)] > 40 && rng.chance(0.3)) { p.thirst = 40; }
  }
  if (p.hunger > 62) {
    let bs = 25, bx = -1, by = -1;
    for (let k = 0; k < 12; k++) {
      const x = p.x + rng.range(-7, 7), y = p.y + rng.range(-7, 7); if (!inMap(w, x, y)) continue;
      const i = sim.idx(x, y), sc = w.grass[i] + w.trees[i] / 4 - Math.hypot(x - p.x, y - p.y) * 5; if (!w.crop[i] && sc > bs) { bs = sc; bx = x; by = y; }
    }
    if (bx >= 0 && goTo(sim, p, bx, by)) { p.task = mkTask('forrajear', bx, by, 4); return true; }
  }
  return false;
}

function socialize(sim: Sim, p: Person): void {
  const m = sim.mem(p.set); if (m.length < 2) return;
  for (let k = 0; k < 4; k++) {
    // Se tiende a volver con quien ya se conoce, sea para bien o para mal.
    const q = k < 2 && p.rel.length && sim.rng.chance(0.6) ? sim.person(sim.rng.pick(p.rel).id) : sim.rng.pick(m);
    if (!q || q === p || q.dead || q.army || q.exp || q.set !== p.set || sim.age(q) < 3 || Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) > 12) continue;
    if (goTo(sim, p, q.x, q.y)) { p.task = mkTask('socializar', q.x, q.y, 4, q.id); return; }
  }
}

export function act(sim: Sim, p: Person, t: Task, s?: Settlement): void {
  const { w, rng } = sim, done = () => { p.task = null; p.path = null; };
  if (s && sim.tick - s.alarm < 3 && !manual(sim, p.id) && t.k !== 'defender' && t.k !== 'huir' && t.k !== 'comerciar' && t.k !== 'migrar' && t.k !== 'comer' && p.hunger < 80 && p.thirst < 80 /* quien no da más sale igual por comida o agua */ && Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= s.radius + 9) { if (laden(p)) dropAll(sim, p); return done(); }
  // Cualquier labor se interrumpe por una necesidad seria; la carga sigue en las manos y se entrega después.
  if ((p.thirst > 88 || p.hunger > 88) && (t.k === 'trabajar' || t.k === 'construir' || t.k === 'cazar' || t.k === 'pasear' || t.k === 'socializar') && (sim.tick + p.id) % 5 === 0) { const path = p.path, pi = p.pi; p.task = null; if (satisfy(sim, p, s) && p.task) return; p.task = t; p.path = path; p.pi = pi; }
  switch (t.k) {
    case 'comer': { const r = walk(sim, p); if (r) { if (r > 0 && s) refresh(p, s); done(); } return; }
    case 'beber': { const r = walk(sim, p); if (r < 0) return done(); if (r && --t.t <= 0) { p.thirst = 0; done(); } return; }
    case 'forrajear': {
      const r = walk(sim, p); if (r < 0) return done();
      if (r && --t.t <= 0) { const i = sim.idx(p.x, p.y); if (w.grass[i] + w.trees[i] / 4 > 15) { w.grass[i] = Math.max(0, w.grass[i] - 28); p.hunger = Math.max(0, p.hunger - 42); p.thirst = Math.max(0, p.thirst - 30); if (w.rad[i] > 40) p.hp -= 5; } done(); }
      return;
    }
    case 'descansar': { const r = walk(sim, p); if (r < 0) return done(); if (r) { p.energy += p.home ? 9 : 6; if (p.energy >= 95) { p.energy = 100; done(); } } return; }
    case 'socializar': {
      const r = walk(sim, p); if (r < 0) return done();
      if (r && --t.t <= 0) { const q = sim.person(t.id); if (q && !q.dead) meet(sim, p, q); done(); }
      return;
    }
    case 'rezar': { const r = walk(sim, p); if (r < 0) return done(); if (r && --t.t <= 0) { p.happy = Math.min(100, p.happy + 3); p.pers[P.PIE] = Math.min(100, p.pers[P.PIE] + (rng.chance(0.1) ? 1 : 0)); done(); } return; }
    case 'huir': { const r = walk(sim, p, 1.2); if (r < 0) return done(); if (r) { if (s) refresh(p, s); if (--t.t <= 0) done(); } return; }
    case 'defender': {
      if (!s || p.hp < 18) return done();
      if (!manual(sim, p.id) && !armed(p) && hostAt(sim, s)) { done(); if (goTo(sim, p, s.x, s.y)) p.task = mkTask('huir', s.x, s.y, 8); return; } // Llegó una hueste: esto ya no es asunto de vecinos.
      if (t.id) { // Salió contra una criatura que vio venir.
        const c = sim.st.creatures.find((q) => q.id === t.id); if (!c || !hostile(c) || p.hp < 35 || Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y)) > 14 || Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) > s.radius + reachOf(c) + 4) return done();
        if (!fightBeast(sim, p, 14, c.id, (x, y) => { if (!stepToward(sim, p, x, y, 1.2)) t.b++; }) || t.b > 8) done(); return;
      }
      if (sim.tick - s.alarm > 14) return done();
      if (Math.abs(p.x - s.x) + Math.abs(p.y - s.y) < 8) {
        if (!p.weapon || !p.armor) arm(sim, p, s);
      }
      if (p.hunger > 60) refresh(p, s);
      if (sim.st.creatures.length && fightBeast(sim, p, 14, 0, (x, y) => stepToward(sim, p, x, y, 1.1))) return;
      if (s.sally && sallyStep(sim, p, s)) return;
      const q = post(sim, p, s); // En la línea se espera al enemigo en el puesto: sólo tira quien puede tirar.
      if (q) { const d = Math.max(Math.abs(p.x - q[0]), Math.abs(p.y - q[1])); if (fightStep(sim, p, s.kingdom, d > 1 ? 2 : s.walls > 0 ? 9 : Math.max(2, ARMS[p.arm].reach), s) || !d) return; if (d > 6 && !p.path) goTo(sim, p, q[0], q[1]); if (p.path && d > 3) walk(sim, p, 1.1); else { p.path = null; stepToward(sim, p, q[0], q[1], 1.1); } return; }
      if (!fightStep(sim, p, s.kingdom, 11, s) && (Math.abs(p.x - s.x) > 4 || Math.abs(p.y - s.y) > 4)) { if (!p.path) goTo(sim, p, s.x, s.y); walk(sim, p); }
      return;
    }
    case 'migrar': {
      const r = walk(sim, p); if (r < 0 || (r === 0 && p.hunger > 105)) return done();
      if (p.hunger > 60 && w.grass[sim.idx(p.x, p.y)] > 30) { w.grass[sim.idx(p.x, p.y)] -= 20; p.hunger -= 35; } if (p.thirst > 80 && (w.grass[sim.idx(p.x, p.y)] > 30 || isFresh(w.biome[sim.idx(p.x, p.y)]))) p.thirst = 20;
      const dst = sim.sett(t.id); if (!dst) return done();
      if (!r) return;
      if (!p.path && (Math.abs(p.x - dst.x) > 2 || Math.abs(p.y - dst.y) > 2)) { if (!goTo(sim, p, dst.x, dst.y)) done(); return; }
      if (p.exiled && p.exiled === dst.kingdom) return done();
      if (p.set !== dst.id || p.exiled) { const k = sim.king(dst.kingdom); if (!p.set || p.exiled) { p.civ = p.master ? 0 : has(k, 'ciud_universal') ? 1 : 0; if (!p.culture && !p.fame && k && sim.tick - k.founded < 240) p.civ = 1; } p.set = dst.id; if (!p.culture) p.culture = dst.culture; sim.bio(p, `Se estableció en ${dst.name}.`); }
      refresh(p, dst); return done();
    }
    case 'explorar': {
      if (p.hunger > 70 || p.thirst > 90) return done();
      const r = walk(sim, p); if (r) { done(); if (r > 0 && t.ph === 1) settleHere(sim, p); }
      return;
    }
    case 'pasear': { const r = walk(sim, p, 0.7); if (r) { p.energy = Math.min(100, p.energy + 1); if (--t.t <= 0 || r < 0 || p.hunger > 75) done(); } return; }
    case 'comerciar': return stepTrade(sim, p, t, s);
    case 'construir': return stepBuild(sim, p, t, s);
    case 'cazar': return stepHunt(sim, p, t, s);
    case 'trabajar': return stepWork(sim, p, t, s);
    default: return done();
  }
}
