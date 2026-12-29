import { ARMS } from '../entities/gear';
import { TPY } from '../core/calendar';
import { ANIMALS, SPECIES, oneOf } from '../entities/species';
import { hurt } from '../entities/life';
import { hale } from '../myth/mob';
import { herdCap, mountCap } from '../economy/jobs';
import type { Sim } from '../sim/sim';
import type { Animal } from '../sim/state';
import { tempNow } from '../world/environment';
import { B, BIOMES, isDeepWater, isSalt, walkable } from '../world/biomes';
import { trek } from './migrate';

/** Cada animal piensa cada PACE días (escalonado por id): reparte la carga sin depender de la cámara. */
const PACE = 3;

export function spawnAnimal(sim: Sim, sp: number, x: number, y: number, owner = 0, adult = true): Animal {
  const d = ANIMALS[sp], rng = sim.rng;
  const a: Animal = { id: sim.id(), sp, x, y, hp: d.hp, hunger: rng.int(30), born: sim.tick - (adult ? Math.round((d.adult + rng.next() * d.life * 0.45) * TPY) : 0), sex: rng.chance(0.5) ? 1 : 0, owner, cd: sim.tick + rng.int(TPY), ripe: 0, rider: 0 };
  sim.st.animals.push(a); sim.animals.set(a.id, a);
  return a;
}

/** ¿Puede estar parado ahí? Cada especie se mueve por su medio. */
export function roams(sp: number, b: number): boolean { const e = ANIMALS[sp].env; return e === 'mar' ? isSalt(b) : e === 'costa' ? isSalt(b) || b === B.BEACH || b === B.CLIFF : e === 'aire' ? b !== B.LAVA : walkable(b); }
export const marine = (sp: number): boolean => ANIMALS[sp].env === 'mar' || ANIMALS[sp].env === 'costa';
/** Está en tierra, al alcance de quien caza a pie. */
export const onLand = (sim: Sim, a: Animal): boolean => ANIMALS[a.sp].env !== 'mar' && !isDeepWater(sim.w.biome[sim.idx(a.x, a.y)]);

/** Cuántos animales salvajes sostiene el mapa. Pocos a propósito: que se los vea es un hallazgo, no un estorbo. Los del mar van aparte. */
export const wildCap = (sim: Sim): number => Math.min(190, Math.max(24, Math.round(sim.w.w * sim.w.h / 380)));
const seaCap = (sim: Sim): number => Math.min(60, Math.max(8, Math.round(sim.w.w * sim.w.h / 900)));
/** Parte de cada especie en el total: los herbívoros son más y los cazadores, contados; los enormes comen por varios. */
const SHARE = (k: number): number => { const d = ANIMALS[k]; return (d.diet === 'c' ? 0.5 : d.diet === 'o' ? 0.65 : d.size < 2 ? 1.2 : 1) * (d.size > 4 ? 0.7 : 1); };
/** Menos que esto y la especie está en peligro: nadie la caza y vuelve a criar aunque ande sola. */
export const SCARCE = 3;
/** Cuánto del mapa le sirve a cada especie, en casillas. */
export function habitat(sim: Sim): number[] { const n = BIOMES.map(() => 0), b = sim.w.biome; for (let i = 0; i < b.length; i++) n[b[i]]++; return ANIMALS.map((d) => d.biomes.reduce((a, q) => a + n[q], 0)); }
/** Cupo de cada especie entre las que viven hoy en el mundo: sube con la tierra que le sirve, y baja si esa tierra se pierde. */
export function wildQuota(sim: Sim, alive: (k: number) => boolean = (k) => sim.st.wildlife[k] > 0): number[] {
  const land = habitat(sim), v = ANIMALS.map((_, k) => (alive(k) ? SHARE(k) * Math.sqrt(land[k] + 1) : 0)), sum = [0, 0]; v.forEach((q, k) => { sum[marine(k) ? 1 : 0] += q; });
  return ANIMALS.map((_, k) => Math.max(SCARCE + 1, Math.round(((marine(k) ? seaCap(sim) : wildCap(sim)) * v[k]) / (sum[marine(k) ? 1 : 0] || 1))));
}
/** Salvajes por especie, contados una vez por día. */
const COUNT = new WeakMap<Sim, { t: number; n: number[]; q: number[] }>();
export function wildNow(sim: Sim): { n: number[]; q: number[] } { let c = COUNT.get(sim); if (!c || c.t !== sim.tick) { const n = ANIMALS.map(() => 0); for (const a of sim.st.animals) if (a.hp > 0 && !a.owner) n[a.sp]++; COUNT.set(sim, (c = { t: sim.tick, n, q: wildQuota(sim) })); } return c; }
export const suits = (sim: Sim, k: number, i: number): boolean => ANIMALS[k].biomes.includes(sim.w.biome[i]) && sim.w.temp[i] > ANIMALS[k].tmin + 6 && sim.w.temp[i] < ANIMALS[k].tmax - 6;

/**
 * Puebla el mundo recién generado. Primero elige qué especies hay: cada bioma, del más grande al más chico, trae un herbívoro propio, después un cazador
 * y después lo que quepa. Así ningún bioma queda vacío, y dos mundos distintos no tienen la misma fauna. Luego suelta una manada de cada una.
 */
export function seedWildlife(sim: Sim): void {
  const { w, rng } = sim, N = w.w * w.h, n = ANIMALS.map(() => 0), spots: number[][] = ANIMALS.map(() => []), area = BIOMES.map(() => 0); for (let i = 0; i < N; i++) area[w.biome[i]]++;
  for (let t = 0; t < 7000; t++) { const i = rng.int(N); for (let k = 0; k < ANIMALS.length; k++) if (ANIMALS[k].biomes.includes(w.biome[i]) && roams(k, w.biome[i]) && suits(sim, k, i)) spots[k].push(i); }
  const can = (k: number) => spots[k].length > 4, chosen = new Set<number>(), rank = area.map((q, b) => ({ q, b })).filter(({ q, b }) => q > N * 0.0015 && ANIMALS.some((d) => d.sign?.includes(b))).sort((a, b) => b.q - a.q).map(({ b }) => b), room = Math.max(12, Math.round(wildCap(sim) / 5.5)), sea = Math.max(3, Math.round(seaCap(sim) / 6)); let land = 0, wet = 0;
  const pick = (l: number[], must = false): void => { l = l.filter((k) => can(k) && !chosen.has(k) && (must || (marine(k) ? wet < sea : land < room))); if (!l.length) return; const k = rng.pick(l); chosen.add(k); if (marine(k)) wet++; else land++; }, all = ANIMALS.map((_, k) => k);
  pick(all.filter((k) => ANIMALS[k].tame === 'ganado')); pick(all.filter((k) => ANIMALS[k].tame === 'montura'));
  for (const diet of ['h', 'c', 'o', '']) for (const b of rank) { const own = all.filter((k) => ANIMALS[k].sign!.includes(b)); if (diet === 'h' ? own.some((k) => chosen.has(k)) : diet && own.some((k) => chosen.has(k) && ANIMALS[k].diet === diet)) continue; const l = own.filter((k) => !diet || ANIMALS[k].diet === diet); pick(l.some(can) ? l : own, diet === 'h'); }
  const quota = wildQuota(sim, (k) => chosen.has(k));
  for (const k of [...chosen].sort((a, b) => a - b)) while (n[k] < quota[k] * 0.62) {
    const d = ANIMALS[k], herd = Math.max(3, Math.ceil(d.herd * 0.45)), home = spots[k].filter((i) => d.sign!.includes(w.biome[i])), c = rng.pick(home.length ? home : spots[k]), x = c % w.w, y = (c / w.w) | 0; n[k] += 0.5; // Un lugar imposible no traba la siembra.
    for (let q = 0; q < herd; q++) for (let t = 0; t < 4; t++) { const u = x + rng.range(-2, 2), v = y + rng.range(-2, 2); if (u < 0 || v < 0 || u >= w.w || v >= w.h || !suits(sim, k, sim.idx(u, v)) || !roams(k, w.biome[sim.idx(u, v)])) continue; const o = spawnAnimal(sim, k, u, v); o.sex = q % 2 ? 1 : 0; n[k]++; break; }
  }
}

export function censusWildlife(sim: Sim): void {
  const st = sim.st, c = ANIMALS.map(() => 0);
  for (const a of st.animals) if (a.hp > 0) c[a.sp]++;
  for (let k = 0; k < c.length; k++) {
    if (!c[k] && st.wildlife[k] > 0) { st.extinct[k] = sim.tick; sim.log('extincion', `Se extinguen ${ANIMALS[k].fem || ANIMALS[k].name === 'Águila' ? 'las' : 'los'} ${ANIMALS[k].plural.toLowerCase()}: ya no quedan en el mundo.`, 4); }
    if (c[k]) st.extinct[k] = 0;
  }
  st.wildlife = c;
}

export function go(sim: Sim, a: Animal, dx: number, dy: number): boolean {
  const w = sim.w, x = a.x + Math.sign(dx), y = a.y + Math.sign(dy);
  for (const [nx, ny] of [[x, y], [x, a.y], [a.x, y]]) {
    if ((nx === a.x && ny === a.y) || nx < 0 || ny < 0 || nx >= w.w || ny >= w.h) continue;
    const i = sim.idx(nx, ny);
    if (roams(a.sp, w.biome[i]) && (!w.fire[i] || ANIMALS[a.sp].env === 'aire') && (!w.flood[i] || ANIMALS[a.sp].env)) { a.x = nx; a.y = ny; return true; }
  }
  return false;
}

export function updateAnimals(sim: Sim): void {
  const { st, rng, w } = sim, wild = wildNow(sim);
  for (let n = 0, len = st.animals.length; n < len; n++) {
    const a = st.animals[n]; if (a.hp <= 0 || (sim.tick + a.id) % PACE) continue;
    const d = ANIMALS[a.sp], i = sim.idx(a.x, a.y), age = (sim.tick - a.born) / TPY;
    a.hunger += d.diet === 'c' ? 0.62 : 1.9;
    if (a.hunger > 100) a.hp -= 3; else if (a.hp < d.hp) a.hp += 0.5;
    if (w.rad[i] > 60) a.hp -= 1;
    const T = tempNow(sim, i); if (T < d.tmin - 8 || T > d.tmax + 8) a.hp -= 0.6;
    if (age > d.life * 0.75 && rng.chance(0.012)) a.hp = 0;
    if (a.hp <= 0) continue;
    if (!roams(a.sp, w.biome[i])) { a.hp -= 6; }
    if (a.owner) { domestic(sim, a, age); continue; }

    const steps = d.speed * PACE * 0.5 > 1 && rng.chance(d.speed * PACE * 0.5 - 1) ? 2 : 1;
    // 1. Huir de depredadores (y de cazadores humanos cercanos).
    if (d.size < 5 && d.diet !== 'c') {
      let fx = 0, fy = 0;
      sim.agrid.near(a.x, a.y, 4, (o) => { if (o.hp > 0 && ANIMALS[o.sp].diet !== 'h' && ANIMALS[o.sp].size > d.size && o.sp !== a.sp && o.hunger > 45) { fx = a.x - o.x; fy = a.y - o.y; return true; } });
      if (fx || fy) { for (let k = 0; k < steps; k++) go(sim, a, fx || rng.range(-1, 1), fy || rng.range(-1, 1)); continue; }
    }
    // 2. Alimentarse.
    if (a.hunger > 38 && d.diet !== 'c' && w.grass[i] >= 24) { w.grass[i] -= 18; a.hunger -= 34; continue; }
    if (d.env === 'mar' || d.env === 'costa') { // El mar da de comer mientras haya peces: los mismos que buscan los pescadores.
      if (a.hunger > 38 && w.fish[i] >= 20) { w.fish[i] -= Math.min(w.fish[i], d.size * 2); a.hunger -= 34; continue; }
    }
    if (a.hunger > 42 && d.diet !== 'h') {
      // Entre presa y presa vive de ratones, peces y carroña: alcanza para durar, no para criar.
      if (a.hunger > 60 && rng.chance(w.owner[i] ? 0.1 : 0.16)) { a.hunger -= 30; continue; }
      let prey: Animal | null = null, bd = 99;
      sim.agrid.near(a.x, a.y, 11, (o, dist) => { const od = ANIMALS[o.sp]; if (o.hp > 0 && o.sp !== a.sp && (od.diet !== 'c' || (marine(a.sp) && od.size < d.size)) && od.size <= d.size + 1 && dist < bd && roams(a.sp, w.biome[sim.idx(o.x, o.y)]) && (d.env !== 'aire' || od.size < 2) && (o.owner || wild.n[o.sp] > SCARCE)) { bd = dist; prey = o; } });
      const pr = prey as Animal | null;
      if (pr) {
        if (bd <= 1) { pr.hp -= d.dmg * rng.float(0.8, 2); if (pr.hp <= 0) { a.hunger = Math.max(0, a.hunger - 25 - ANIMALS[pr.sp].meat * 2.4); } }
        else for (let k = 0; k < steps + (rng.chance(0.4) ? 1 : 0); k++) go(sim, a, pr.x - a.x, pr.y - a.y);
        continue;
      }
      // Hambriento y sin presas: puede atacar gente, si no lo escarmentaron ya.
      if (a.hunger > 82 && d.dmg > 10 && !marine(a.sp) && a.hp > d.hp * 0.5 && rng.chance(0.35)) {
        let done = false;
        sim.pgrid.near(a.x, a.y, 6, (p, dist) => {
          if (p.dead || p.army) return;
          done = true;
          if (dist <= 1) {
            hurt(sim, p, d.dmg * rng.float(0.5, 1), `el ataque de ${oneOf(a.sp)}`);
            a.hp -= SPECIES[p.sp].str * (0.4 + (p.weapon ? p.weapon * 0.4 * ARMS[p.arm].dmg : 0) + p.skills[2] / 80) * rng.float(0.6, 1.6);
            sim.pgrid.near(a.x, a.y, 3, (q) => { if (q !== p && !q.army && hale(sim, q)) a.hp -= SPECIES[q.sp].str * (0.3 + (q.weapon ? q.weapon * 0.4 * ARMS[q.arm].dmg : 0) + q.skills[2] / 80) * rng.float(0.6, 1.6); }); // Los que están al lado no miran: ayudan.
            if (p.dead) a.hunger = 10;
          } else go(sim, a, p.x - a.x, p.y - a.y);
          return true;
        });
        if (done) continue;
      }
    }
    // 3. Reproducirse, con freno por densidad local y global.
    const few = wild.n[a.sp] <= SCARCE;
    if ((!a.sex || few) && age > d.adult && (a.hunger < 55 || few) && sim.tick > a.cd && wild.n[a.sp] < wild.q[a.sp]) {
      let mate = few, dens = 0;
      sim.agrid.near(a.x, a.y, d.diet === 'h' ? 14 : 22, (o) => { if (o.sp === a.sp && o.hp > 0) { dens++; if (o.sex) mate = true; } });
      a.cd = sim.tick + 18;
      if (mate && dens < Math.max(SCARCE + 1, d.herd * 0.8) && (d.diet !== 'c' || a.hunger < 45 || few) && rng.chance(d.breed * 0.36 * (few ? 2.6 : 1 - (wild.n[a.sp] / wild.q[a.sp]) * 0.6))) { spawnAnimal(sim, a.sp, a.x, a.y, 0, false); wild.n[a.sp]++; a.cd = sim.tick + TPY * 0.4; a.hunger += 10; }
    }
    if (a.way !== undefined && trek(sim, a, steps)) continue;
    // 4. Desplazarse: mejor pasto, bioma y temperatura (esto produce las migraciones estacionales).
    let bx = 0, by = 0, bs = -1e9;
    const pinch = T < d.tmin + 4 ? 1 : T > d.tmax - 4 ? -1 : 0;
    for (let k = 0; k < 5; k++) {
      const x = a.x + rng.range(-6, 6), y = a.y + rng.range(-6, 6); if (x < 0 || y < 0 || x >= w.w || y >= w.h) continue;
      const j = sim.idx(x, y); if (!roams(a.sp, w.biome[j])) continue;
      const sc = (marine(a.sp) ? w.fish[j] * 0.3 : d.diet === 'c' ? 0 : w.grass[j] * (a.hunger > 30 ? 0.5 : 0.1)) + (d.biomes.includes(w.biome[j]) ? 45 : 0) + pinch * w.temp[j] * 14 - (w.owner[j] ? 35 : 0) - w.rad[j] + rng.int(30);
      if (sc > bs) { bs = sc; bx = x - a.x; by = y - a.y; }
    }
    if (bs > -1e9) for (let k = 0; k < steps; k++) go(sim, a, bx, by);
  }
}

/** Ganado: pasta cerca del poblado; si el dueño desaparece vuelve a ser salvaje. */
function domestic(sim: Sim, a: Animal, age: number): void {
  const s = sim.sett(a.owner), { w, rng } = sim, d = ANIMALS[a.sp];
  if (!s) { a.owner = 0; a.rider = 0; return; }
  if (a.rider) { const p = sim.person(a.rider); if (p && !p.dead && p.army) { a.x = p.x; a.y = p.y; if (a.hunger > 40) { const j = sim.idx(a.x, a.y); if (w.grass[j] >= 20) w.grass[j] -= 12; a.hunger -= 30; } return; } a.rider = 0; }
  const i = sim.idx(a.x, a.y);
  if (a.hunger > 35 && w.grass[i] >= 24 && d.diet !== 'c') { w.grass[i] -= 14; a.hunger -= 36; return; }
  // Sin pasto (invierno, sequía) come forraje del granero; los guardianes, siempre.
  if (a.hunger > (d.diet === 'c' ? 50 : 72) && s.stock[0] > s.pop * 0.25) { const n = d.diet === 'c' ? 0.3 : 0.08 * d.size; s.stock[0] -= n; s.cons[0] += n; a.hunger = d.diet === 'c' ? 0 : 30; }
  const dist = Math.max(Math.abs(a.x - s.x), Math.abs(a.y - s.y));
  if (dist > s.radius) go(sim, a, s.x - a.x, s.y - a.y);
  else if (rng.chance(0.7)) go(sim, a, rng.range(-1, 1), rng.range(-1, 1));
  if (!a.sex && age > d.adult && a.hunger < 70 && sim.tick > a.cd) {
    a.cd = sim.tick + TPY;
    const kind = (o: Animal) => ANIMALS[o.sp].tame === d.tame, herd = sim.herd(s.id).filter(kind).length, room = d.tame === 'montura' ? mountCap(sim, s) : d.tame === 'guardian' ? 4 : herdCap(sim, s) * 1.15;
    if (herd < room && herd > 1 && rng.chance(d.breed)) spawnAnimal(sim, a.sp, a.x, a.y, s.id, false);
  }
}
