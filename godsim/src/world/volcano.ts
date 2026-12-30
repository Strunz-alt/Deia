import { TPY } from '../core/calendar';
import { burnBuilding } from '../economy/buildings';
import { hurt } from '../entities/life';
import type { Sim } from '../sim/sim';
import { B, SEA_LEVEL, climatic, isSalt, isWater } from './biomes';
import { ignite } from './environment';
import { around, patches } from './patches';

/** Volcanes vivos: juntan presión durante años y un día la sueltan. La lava destruye; la ceniza, al asentarse, deja la mejor tierra. */
export interface Vent { i: number; /** 0-100. */ press: number; /** Presión por mes; en 0 está dormido. */ rate: number; last: number; n: number; /** Radio de sus coladas. */ r: number }
const NAMEF = (sim: Sim, x: number, y: number) => { let b, bd = 26; for (const s of sim.livingSetts()) { const d = Math.max(Math.abs(s.x - x), Math.abs(s.y - y)); if (d < bd) { bd = d; b = s; } } return b; };

export function ventsMonth(sim: Sim): void {
  const st = sim.st, { w, rng } = sim, seen = new Set<number>(); for (let i = w.biome.indexOf(B.VOLCANO); i >= 0; i = w.biome.indexOf(B.VOLCANO, i + 1)) seen.add(i);
  if (!seen.size && !st.eco.vents.length) return; st.eco.vents = st.eco.vents.filter((v) => seen.has(v.i)); 
  // Un cráter ocupa varias casillas y tiene una sola boca.
  const mouths = seen.size ? patches(w.w, w.h, (i) => (seen.has(i) ? 1 : -1), around).filter((p) => !st.eco.vents.some((v) => p.t.includes(v.i))).map((p) => p.t[p.t.length >> 1]) : [];
  for (const i of mouths) st.eco.vents.push({ i, press: rng.int(60), rate: rng.chance(0.3) ? 0 : rng.float(0.08, 0.3), last: 0, n: 0, r: rng.range(3, 5) });
  if (st.off.includes('desastres')) return;
  for (const v of st.eco.vents) {
    const was = v.press; v.press = Math.min(100, v.press + v.rate * rng.float(0.4, 1.6)); if (!v.rate && rng.chance(1 / (12 * 400))) v.rate = 0.3; const x = v.i % w.w, y = (v.i / w.w) | 0;
    if (was < 88 && v.press >= 88) { const s = NAMEF(sim, x, y); sim.fx.push({ k: 'temblor', x, y, r: 6 }); if (s) sim.log('catastrofe', `El volcán cercano a ${s.name} humea y hace temblar la tierra.`, 2, { x, y, set: s.id, k: [s.kingdom] }); }
    if (v.press >= 100) erupt(sim, v);
  }
}
/** La erupción: coladas que siguen la pendiente, ceniza alrededor y después suelo nuevo. */
export function erupt(sim: Sim, v: Vent): void {
  const { w, rng } = sim, st = sim.st, x = v.i % w.w, y = (v.i / w.w) | 0, s = NAMEF(sim, x, y); v.press = 0; v.last = sim.tick; v.n++; sim.fx.push({ k: 'explosion', x, y, r: v.r }); let lost = 0;
  const flow = (i: number) => { if (w.biome[i] === B.LAVA || w.biome[i] === B.VOLCANO) return; if (isSalt(w.biome[i])) w.elev[i] = SEA_LEVEL + 8; if (w.bld[i]) { lost++; burnBuilding(sim, w.bld[i], 999, 'lava'); } sim.setBiome(i, B.LAVA); w.crop[i] = 0; w.trees[i] = 0; w.grass[i] = 0; w.berry[i] = 0; w.ore[i] = 0; w.oreN[i] = 0; w.road[i] = 0; st.lava.push({ i, t: sim.tick + 40 + rng.int(160) }); sim.pgrid.near(i % w.w, (i / w.w) | 0, 0, (p) => { if (!p.dead) hurt(sim, p, 90, 'una erupción'); }); sim.agrid.near(i % w.w, (i / w.w) | 0, 0, (a) => { a.hp -= 90; }); };
  for (let k = 3 + rng.int(3); k > 0; k--) { let a = x, b = y; for (let n = v.r * 3; n > 0; n--) { let best = -1, be = 1e9; for (let q = 0; q < 8; q++) { const u = a + rng.range(-1, 1), z = b + rng.range(-1, 1); if (u < 0 || z < 0 || u >= w.w || z >= w.h) continue; const i = sim.idx(u, z), e = w.elev[i] + (w.biome[i] === B.LAVA ? 30 : 0) + rng.int(14); if (i !== v.i && e < be) { be = e; best = i; } } if (best < 0 || Math.max(Math.abs((best % w.w) - x), Math.abs(((best / w.w) | 0) - y)) > v.r + 2) break; flow(best); a = best % w.w; b = (best / w.w) | 0; } }
  const R = v.r + 4; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const d = Math.hypot(a, b), u = x + a, z = y + b; if (d > R || u < 0 || z < 0 || u >= w.w || z >= w.h) continue; const i = sim.idx(u, z); if (isWater(w.biome[i]) || w.biome[i] === B.LAVA) continue; if (d <= v.r + 1 && climatic(w.biome[i]) && rng.chance(0.5)) sim.setBiome(i, B.ASH); w.fert[i] = Math.min(100, w.fert[i] + 18); w.crop[i] = Math.min(w.crop[i], 1); if (d < v.r + 2 && rng.chance(0.2)) ignite(sim, i); sim.touch(i); }
  sim.invalidateRegions(); sim.log('catastrofe', `${v.n > 1 ? 'Vuelve a despertar' : 'Despierta'} el volcán${s ? ` cercano a ${s.name}` : ' en tierras sin dueño'}${lost ? ` y la lava se lleva ${lost} ${lost > 1 ? 'edificios' : 'edificio'}` : ''}. La ceniza dejará fértil lo que cubra.`, lost ? 4 : 3, { x, y, set: s?.id, k: s ? [s.kingdom] : [] });
}
export const ventWord = (sim: Sim, v: Vent): string => (!v.rate ? 'dormido' : v.press > 88 ? 'a punto de estallar' : v.last && sim.tick - v.last < TPY * 3 ? 'recién apagado' : v.press > 50 ? 'inquieto' : 'tranquilo');
