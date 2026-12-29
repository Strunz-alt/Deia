import { MONTH_TEMP, monthOf } from '../core/calendar';
import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';
import { SPECIES } from '../entities/species';
import { eco } from '../world/ecology';
import { B } from '../world/biomes';

/** El cielo y el suelo que le tocan a cada uno: cuánto se ve, cuánto rinde un arco y qué pie hace cada gente en su propio terreno. */
export interface Sky { /** Puntería de los arcos, orden que se pierde, paso y cuánto se ve, frente a un día claro. */ bow: number; mud: number; pace: number; see: number; word: string }
const CLEAR: Sky = { bow: 0, mud: 0, pace: 1, see: 1, word: 'despejado' };
export function skyAt(sim: Sim, x: number, y: number): Sky {
  const e = eco(sim.w.biome[sim.idx(Math.round(x), Math.round(y))]), k = 1 - (e.hide ?? 0) * 0.7, seen = (q: Sky): Sky => (e.hide ? { ...q, see: q.see * k } : q); // El monte tapa; la llanura abierta deja ver de lejos.
  for (const s of sim.st.storms) if ((s.x - x) ** 2 + (s.y - y) ** 2 <= s.r * s.r) return seen(s.kind === 'nieve' ? { bow: -0.08, mud: 9, pace: 0.78, see: 0.65, word: 'nieva' } : s.kind === 'lluvia' ? { bow: -0.1, mud: 6, pace: 0.9, see: 0.75, word: 'llueve' } : { bow: -0.18, mud: 12, pace: 0.78, see: 0.5, word: 'hay tormenta' });
  const t = sim.w.temp[sim.idx(Math.round(x), Math.round(y))] + MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate; return seen(t < -8 ? { bow: -0.02, mud: 3, pace: 0.9, see: 1, word: 'hiela' } : t > 34 ? { bow: 0, mud: 2, pace: 0.94, see: 1, word: 'el calor aplasta' } : CLEAR);
}
/** Qué parte de lo quebrado del suelo sufre una tropa: quien vuela, nada; quien nació ahí, la mitad; quien trepa mal, más. */
export function footing(sim: Sim, l: Person[], x: number, y: number): number {
  if (!l.length) return 1; const w = sim.w, i = sim.idx(Math.round(x), Math.round(y)), b = w.biome[i], wet = b === B.RIVER || b === B.SWAMP || b === B.LAKE || b === B.BEACH; let v = 0; for (const p of l) { const d = SPECIES[p.sp]; v += d.fly ? 0.12 : wet && d.swim ? 0.15 : d.likes.includes(b) ? (b === B.PLAINS || b === B.SAVANNA ? 1 : 0.55) : b === B.HILLS || b === B.MOUNTAIN ? Math.min(1.2, 0.4 + d.climb * 0.6) : 1; } return v / l.length;
}
