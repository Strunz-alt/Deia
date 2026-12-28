import type { Sim } from '../sim/sim';
import { R, type Person, type Settlement } from '../sim/state';
import { B, isDeepWater } from '../world/biomes';
import { inMap } from '../world/world';
import { SPECIES } from './species';

/** Desde acá la raza está a gusto; por debajo, el lugar le pesa. */
export const AT_HOME = 0.6;
/** Qué tan apto es un lugar para una raza, 0-1: cuánto de la tierra se le parece, si el clima le va y, para la gente del agua, si la tiene cerca. */
export function fitness(sim: Sim, sp: number, x: number, y: number, r = 9): number {
  const w = sim.w, d = SPECIES[sp]; let n = 0, like = 0, water = 0;
  for (let v = -r; v <= r; v += 3) for (let u = -r; u <= r; u += 3) { if (!inMap(w, x + u, y + v)) continue; const b = w.biome[sim.idx(x + u, y + v)]; n++; if (d.likes.includes(b)) like++; if (isDeepWater(b) || b === B.RIVER) water++; }
  if (!n) return 0; const T = w.temp[sim.idx(x, y)] + sim.st.climate, off = Math.max(0, d.tmin - T, T - d.tmax), air = Math.max(0.15, 1 - off * 0.07), sea = d.swim ? 0.45 + 0.55 * Math.min(1, water / n / 0.12) : 1;
  return Math.round((0.4 + 0.6 * Math.min(1, like / n / 0.4)) * air * sea * 100) / 100;
}
/** Mide el lugar para cada raza que vive en el pueblo y cuántas bocas pesan de verdad: un gigante come por dos, un esqueleto por ninguno. */
export function adaptMonth(sim: Sim, s: Settlement, m: Person[]): void {
  const n: Record<number, number> = {}; let eat = 0; for (const p of m) { n[p.sp] = (n[p.sp] ?? 0) + 1; const d = SPECIES[p.sp]; if (d.food !== 'piedra') eat += d.eat; }
  const due = Math.floor(sim.tick / 10) % 12 === s.id % 12, fit: Record<number, number> = {}; for (const k of Object.keys(n)) fit[+k] = due || s.fit[+k] === undefined ? fitness(sim, +k, s.x, s.y, Math.min(18, s.radius + 3)) : s.fit[+k];
  s.fit = fit; s.mouths = Math.round((eat / Math.max(1, m.length)) * 1000) / 1000;
}
/** Cuánto le falta al lugar para que la raza esté a gusto, 0 a 0,6. */
export const strain = (s: Settlement, sp: number): number => Math.max(0, AT_HOME - (s.fit[sp] ?? AT_HOME));
/** Lo que esa incomodidad le quita al trabajo y a la salud. */
export const toll = (s: Settlement, sp: number): number => 1 - strain(s, sp) * 0.5;
export const fitWord = (v: number): string => (v >= 0.85 ? 'como en su tierra' : v >= AT_HOME ? 'a gusto' : v >= 0.4 ? 'les cuesta' : 'lugar hostil');

/** Qué come: el pan le rinde la mitad a quien vive de carne, y la piedra repara a quien está hecho de ella. */
export const rations = (p: Person, r: number): number => (SPECIES[p.sp].food === 'carne' && r === R.BREAD ? 30 : 60);
export const mineral = (p: Person): boolean => SPECIES[p.sp].food === 'piedra';
/** Nombre de morir por falta de lo que lo sostiene. */
export const want = (p: Person): string => (mineral(p) ? 'desgaste' : 'hambre');
