import { TPY } from '../core/calendar';
import { ANIMALS, oneOf } from '../entities/species';
import type { Sim } from '../sim/sim';
import type { Animal, Settlement } from '../sim/state';
import { tempNow } from '../world/environment';
import { SCARCE, go, marine, roams, suits, wildNow } from './animals';

/**
 * Migraciones: cuando un lugar deja de dar de comer o el clima aprieta, la manada elige otro y viaja hasta ahí. Los cazadores siguen a la presa;
 * si ya no queda presa salvaje, lo que encuentran es el ganado de los pueblos.
 */
const cheb = (a: number, b: number, c: number, d: number) => Math.max(Math.abs(a - c), Math.abs(b - d));

/** Un paso del viaje. Devuelve true si gastó su turno. */
export function trek(sim: Sim, a: Animal, steps: number): boolean {
  const W = sim.w.w, x = a.way! % W, y = (a.way! / W) | 0, d0 = cheb(a.x, a.y, x, y); if (d0 <= 2) { a.way = undefined; return false; }
  for (let k = 0; k < steps + 1; k++) go(sim, a, x - a.x, y - a.y); if (cheb(a.x, a.y, x, y) >= d0 && sim.rng.chance(0.2)) a.way = undefined; return true;
}
const prey = (sim: Sim, a: Animal, x: number, y: number, r: number): { wild: number; tame: number; set: number } => {
  const d = ANIMALS[a.sp], n = wildNow(sim).n, o = { wild: 0, tame: 0, set: 0 }; sim.agrid.near(x, y, r, (q) => { const e = ANIMALS[q.sp]; if (q.hp <= 0 || q.sp === a.sp || e.diet === 'c' || e.size > d.size + 1 || !roams(a.sp, sim.w.biome[sim.idx(q.x, q.y)])) return; if (q.owner) { o.tame++; o.set = q.owner; } else if (n[q.sp] > SCARCE) o.wild++; }); return o;
};
const forage = (sim: Sim, a: Animal, x: number, y: number): number => { const w = sim.w, l = marine(a.sp) ? w.fish : w.grass; let n = 0, q = 0; for (let v = -4; v <= 4; v += 2) for (let u = -4; u <= 4; u += 2) { const i = x + u, j = y + v; if (i < 0 || j < 0 || i >= w.w || j >= w.h) continue; q++; n += l[sim.idx(i, j)]; } return n / Math.max(1, q); };

/** Mes de las manadas: un tercio revisa si le conviene quedarse. */
export function herdsMonth(sim: Sim): void {
  const { w, rng } = sim, m = Math.floor(sim.tick / 10), reg = sim.regions(), wild = wildNow(sim);
  for (const a of sim.st.animals) {
    if (a.owner || a.hp <= 0 || a.way !== undefined || (a.id + m) % 3) continue; const d = ANIMALS[a.sp], hunts = d.diet === 'c' && !marine(a.sp), T = tempNow(sim, sim.idx(a.x, a.y)), harsh = T < d.tmin || T > d.tmax;
    // El hacinamiento trae enfermedad: una especie que se pasa de lo que la tierra sostiene empieza a morir.
    if (wild.n[a.sp] > wild.q[a.sp] * 1.35 && rng.chance(0.08)) { a.hp -= d.hp * 0.6; if (a.hp <= 0) { a.hp = 0; continue; } }
    const here = hunts ? prey(sim, a, a.x, a.y, 14) : undefined, poor = here ? a.hunger > 55 && !here.wild && !here.tame : a.hunger > 45 && forage(sim, a, a.x, a.y) < 26; if (!poor && !harsh) continue;
    let best = -1, bs = harsh ? -40 : 8, town = 0; for (let k = 0; k < 30; k++) {
      const x = a.x + rng.range(-46, 46), y = a.y + rng.range(-46, 46); if (x < 1 || y < 1 || x >= w.w - 1 || y >= w.h - 1) continue; const i = sim.idx(x, y), D = cheb(x, y, a.x, a.y); if (D < 8 || !roams(a.sp, w.biome[i]) || (!d.env && reg[i] !== reg[sim.idx(a.x, a.y)])) continue;
      const t = tempNow(sim, i); if (t < d.tmin || t > d.tmax) continue; const p = hunts ? prey(sim, a, x, y, 8) : undefined, home = suits(sim, a.sp, i) ? 18 : 0; if (!home && !p?.tame) continue;
      const sc = home - D * 0.35 + (p ? p.wild * 12 + p.tame * 5 : forage(sim, a, x, y) * 0.35); if (sc > bs) { bs = sc; best = i; town = p && !p.wild && p.tame ? p.set : 0; }
    }
    if (best < 0) continue; let n = 0; sim.agrid.near(a.x, a.y, 7, (q) => { if (q.sp === a.sp && !q.owner && q.hp > 0 && q.way === undefined) { q.way = best; n++; } }); a.way = best; const s = sim.sett(town); if (s) lean(sim, a, s, n);
  }
}
/** Sin presas en el monte, los cazadores bajan hacia el ganado. Se cuenta con lo que falta de verdad. */
function lean(sim: Sim, a: Animal, s: Settlement, n: number): void {
  const d = ANIMALS[a.sp], told = sim.st.eco.told, key = `${a.sp}:${s.id}`; if (sim.tick - (told[key] ?? -9999) < TPY * 3) return; told[key] = sim.tick; const was = sim.st.eco.game[s.id], now = nearby(sim, s), gone = was ? ANIMALS.filter((e, k) => e.diet !== 'c' && !e.env && e.size > 1 && e.size <= d.size + 1 && was[k] && !now[k]).map((e) => e.plural.toLowerCase()) : [];
  const f = d.fem || d.name === 'Águila', one = oneOf(a.sp); sim.log('extincion', `${n > 1 ? `${f ? 'Las' : 'Los'} ${d.plural.toLowerCase()} bajan` : `${one[0].toUpperCase()}${one.slice(1)} baja`} hacia el ganado de ${s.name}: ${gone.length ? `en sus montes ya no quedan ${gone.slice(0, 2).join(' ni ')}` : 'no les queda presa en el monte'}.`, 2, { set: s.id, k: [s.kingdom], x: a.x, y: a.y });
}
const nearby = (sim: Sim, s: Settlement): number[] => { const c = ANIMALS.map(() => 0); sim.agrid.near(s.x, s.y, s.radius + 14, (a) => { if (a.hp > 0 && !a.owner) c[a.sp]++; }); return c; };

/** Una vez por año, cada pueblo nota qué animales dejaron de verse en sus tierras. */
export function gameYear(sim: Sim): void {
  const g = sim.st.eco.game, next: Record<number, number[]> = {}; for (const s of sim.livingSetts()) {
    const now = nearby(sim, s), was = g[s.id]; next[s.id] = now.map((n, k) => (n ? n : was && was[k] ? -1 : 0)); if (!was) continue;
    const lost = ANIMALS.map((_, k) => k).filter((k) => was[k] >= 3 && !now[k] && !ANIMALS[k].env && sim.st.wildlife[k] > 0); if (lost.length) sim.log('extincion', `En las tierras de ${s.name} ya no se ven ${lost.slice(0, 2).map((k) => ANIMALS[k].plural.toLowerCase()).join(' ni ')}.`, 1, { set: s.id, k: [s.kingdom] });
  }
  sim.st.eco.game = next;
}
