import { W } from '../economy/jobs';
import type { Sim } from '../sim/sim';
import type { Person, Settlement } from '../sim/state';

/** Lo que se hace a cielo abierto aunque haya un edificio en la misma casilla. */
const OUTDOORS = new Set(['construir', 'defender', 'huir', 'cazar', 'migrar', 'explorar', 'colonizar', 'comerciar']);
/** Oficios de banco, mesa o altar: se ejercen bajo techo aunque la persona figure en la casilla de al lado. */
const bench = (a: number): boolean => a === W.SMITH || a === W.STUDY || a === W.PRIEST || a === W.BRICK || a === W.COOK || a === W.SMELT || a === W.SAW || a === W.WEAVE || a === W.HEAL || a === W.RULE || a === W.JUDGE || a === W.TEACH || a === W.COPY;
/** Idas y vueltas de todos los días dentro del pueblo. */
const ERRAND = new Set(['comer', 'descansar', 'pasear', 'socializar', 'rezar']);
const roof = (sim: Sim, x: number, y: number): boolean => { const w = sim.w; if (x < 0 || y < 0 || x >= w.w || y >= w.h) return false; const id = w.bld[sim.idx(x, y)]; return !!id && (sim.buildings.get(id)?.lvl ?? 0) > 0; };

/** ¿Está puertas adentro? Sale de dónde está parado y de lo que hace; no se guarda nada. */
export function inside(sim: Sim, p: Person): boolean {
  const t = p.task; if (p.path || p.army || p.exp || p.party || p.fight || (t && OUTDOORS.has(t.k))) return false; if (roof(sim, p.x, p.y)) return true;
  if (t?.k !== 'trabajar' || !bench(t.a)) return false; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (roof(sim, p.x + u, p.y + v)) return true; return false;
}
/**
 * A quién no se dibuja: al que está bajo techo y, dentro del pueblo, a los que sólo van de una puerta a otra (a comer, a dormir, al taller, de visita, camino al
 * trabajo). Se ve a quien cultiva, a quien está haciendo una tarea al aire libre, al que anda armado, a todos los que salen del pueblo y a uno de cada ocho vecinos,
 * que alcanza para que las calles no parezcan vacías.
 */
export function unseen(sim: Sim, p: Person): boolean {
  if (inside(sim, p)) return true; if (p.army || p.exp || p.party || p.fight || p.id % 8 === 0 || p.job === 'soldado' || p.job === 'guardia' || p.job === 'agricultor' && p.task?.k === 'trabajar') return false; const s = sim.sett(p.set), t = p.task; if (!s) return false;
  const walks = !!p.path && (t?.k === 'trabajar' || t?.k === 'construir'); return (walks || !t || ERRAND.has(t.k) || (t.k === 'trabajar' && bench(t.a))) && Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= s.radius;
}
/** Adónde va quien no tiene nada que hacer: a su casa y, si no tiene, al techo público más cercano. */
export function shelterOf(sim: Sim, p: Person, s: Settlement): [number, number] {
  const h = p.home ? sim.buildings.get(p.home) : undefined; if (h) return [h.x, h.y]; let x = s.x, y = s.y, bd = 1e9;
  for (const id of s.bld) { const b = sim.buildings.get(id); if (!b || b.lvl < 1 || b.type === 'casa' || b.type === 'muralla' || b.type === 'campamento') continue; const d = Math.max(Math.abs(b.x - p.x), Math.abs(b.y - p.y)); if (d < bd) { bd = d; x = b.x; y = b.y; } }
  return [x, y];
}
