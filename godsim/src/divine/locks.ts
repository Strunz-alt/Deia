import { BIOMES, climatic, farmable, isDeepWater, isSalt, isWater, SEA_LEVEL, walkable } from '../world/biomes';
import { maxHp, working } from '../economy/buildings';
import { ornamentAt } from '../culture/ornaments';
import { betters } from '../siege/fortify';
import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';
import { pickPerson, type PowerId } from './powers';
import { canFolk, NOMAN, styleOf, townFor, type Folk, type Rework } from './works';

/**
 * Por qué un poder o una herramienta no haría nada en ese lugar, o vacío si algo va a cambiar.
 * Sólo pregunta. Los menús lo muestran antes de gastar el clic y el mundo lo vuelve a comprobar al cumplir la orden.
 */
const some = (sim: Sim, x: number, y: number, r: number, ok: (i: number, x: number, y: number) => boolean): boolean => {
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) <= r + 0.4 && x + a >= 0 && y + b >= 0 && x + a < sim.w.w && y + b < sim.w.h && ok(sim.idx(x + a, y + b), x + a, y + b)) return true; return false;
};
const folk = (sim: Sim, x: number, y: number, r: number, ok: (p: Person) => boolean = () => true): boolean => { let n = false; sim.pgrid.near(x, y, r, (p) => { if (!p.dead && ok(p)) n = true; }); return n; };
const beasts = (sim: Sim, x: number, y: number, r: number): boolean => { let n = false; sim.agrid.near(x, y, r, (a) => { if (a.hp > 0) n = true; }); return n || sim.st.creatures.some((c) => c.hp > 0 && Math.hypot(c.x - x, c.y - y) <= r); };
export const ornaments = (sim: Sim, x: number, y: number, r: number): boolean => some(sim, x, y, r, (i) => !!ornamentAt(sim, i));
/** El agua llega si el suelo está bajo; el mar sólo sube cerca de la costa. */
export const drowns = (sim: Sim, id: PowerId, i: number, d: number): boolean => !isDeepWater(sim.w.biome[i]) && sim.w.elev[i] <= (id === 'tsunami' ? SEA_LEVEL + 22 : 165) - d * 0.6;
export const seaNear = (sim: Sim, x: number, y: number): boolean => some(sim, x, y, 5, (i) => isSalt(sim.w.biome[i]));

export function powerLock(sim: Sim, id: PowerId, x: number, y: number, r: number, target?: number): string {
  const { w } = sim, one = () => (target ? sim.person(target) : undefined) ?? pickPerson(sim, x, y, 3), burns = (i: number) => walkable(w.biome[i]) && !w.fire[i] && (w.trees[i] >= 30 || w.grass[i] >= 60 || !!w.crop[i] || !!w.bld[i]);
  switch (id) {
    case 'rayo': return burns(sim.idx(x, y)) || folk(sim, x, y, 1) || beasts(sim, x, y, 1) ? '' : 'Ahí el rayo no alcanza a nadie ni a nada que arda.';
    case 'fuego': return some(sim, x, y, r, burns) || folk(sim, x, y, r) ? '' : 'Ahí no hay nada que pueda arder.';
    case 'tsunami': case 'inundacion': return id === 'tsunami' && !seaNear(sim, x, y) ? 'Un tsunami nace del mar: elegí un punto a menos de cinco casillas del agua salada.' : some(sim, x, y, r, (i, a, b) => drowns(sim, id, i, Math.hypot(a - x, b - y))) ? '' : id === 'tsunami' ? 'Ahí no hay costa baja que el mar pueda cubrir.' : 'El agua no llega a tierras tan altas.';
    case 'sequia': return some(sim, x, y, r, (i) => !isWater(w.biome[i])) ? '' : 'Ahí no hay tierra que se pueda secar.';
    case 'plaga': { const town = sim.livingSetts().some((s) => Math.hypot(s.x - x, s.y - y) < s.radius + 3 && Math.hypot(s.x - x, s.y - y) <= r + 8), p = one(); return town || (p && sim.sett(p.set)) ? '' : p ? 'Quien está ahí no tiene ciudad: la enfermedad no llegaría a nadie más.' : 'Ahí no hay nadie a quien enfermar.'; }
    case 'corrupcion': return some(sim, x, y, r, (i) => !isDeepWater(w.biome[i])) ? '' : 'La corrupción no prende en mar abierto.';
    case 'acido': return some(sim, x, y, r, (i) => !isWater(w.biome[i])) || folk(sim, x, y, r) ? '' : 'Ahí no hay nada que el ácido pueda corroer.';
    case 'fuerza': case 'vacio': return folk(sim, x, y, r) || beasts(sim, x, y, r) ? '' : 'Ahí no hay personas ni animales.';
    case 'cordura': return folk(sim, x, y, r, (p) => p.traits.includes('loco') || p.traits.includes('maldito')) ? '' : 'Ahí nadie perdió la razón ni carga una maldición.';
    case 'curacion': return folk(sim, x, y, r) ? '' : 'Ahí no hay nadie a quien sanar.';
    case 'bendicion': return folk(sim, x, y, r, (p) => !p.traits.includes('bendito')) || some(sim, x, y, r, (i) => walkable(w.biome[i]) && w.fert[i] < 100) ? '' : 'Ahí no hay gente ni suelo que falte bendecir.';
    case 'purificar': return some(sim, x, y, r, (i) => w.rad[i] > 0 || w.corr[i] > 0) ? '' : 'Ese suelo ya está limpio.';
    case 'locura': case 'inmortalidad': case 'maldicion': { const p = one(), t = { locura: 'loco', inmortalidad: 'inmortal', maldicion: 'maldito' }[id]; return !p ? 'Señalá a una persona.' : p.traits.includes(t) ? `${p.name} ya ${id === 'locura' ? 'perdió la razón' : id === 'maldicion' ? 'carga una maldición' : 'no puede morir'}.` : ''; }
    case 'resurreccion': return (target && sim.graves.has(target)) || sim.st.graves.some((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= Math.max(4, r)) ? '' : 'Ahí no murió nadie que se recuerde.';
    default: return '';
  }
}
export function landLock(sim: Sim, op: string, x: number, y: number, r: number): string {
  const w = sim.w;
  switch (op) {
    case 'bosque': return some(sim, x, y, r, (i) => BIOMES[w.biome[i]].trees > 30 && !w.crop[i] && !w.bld[i] && !w.road[i]) ? '' : 'En ese suelo no crecen árboles.';
    case 'talar': return some(sim, x, y, r, (i) => w.trees[i] > 0) ? '' : 'Ahí no hay árboles.';
    case 'borrar': return some(sim, x, y, r, (i) => !!w.bld[i] || !!w.road[i] || !!w.crop[i]) || ornaments(sim, x, y, r) ? '' : 'Ahí no hay nada construido ni sembrado.';
    case 'calor': case 'frio': return some(sim, x, y, r, (i) => climatic(w.biome[i])) ? '' : 'Ahí el clima no cambia el suelo: probá sobre tierra firme.';
    default: return '';
  }
}
export function reworkLock(sim: Sim, op: Rework, x: number, y: number, r: number, arq = ''): string {
  const w = sim.w, on = (ok: (b: import('../sim/state').Building) => boolean) => some(sim, x, y, r, (i) => { const b = w.bld[i] ? sim.buildings.get(w.bld[i]) : undefined; return !!b && ok(b); });
  const wall = (o: 'subir' | 'arreglar' | 'terminar') => some(sim, x, y, r, (i) => { const s = sim.sett(w.owner[i]); return !!s && betters(s, i, o); });
  switch (op) {
    case 'camino': return some(sim, x, y, r, (i) => walkable(w.biome[i]) && !w.bld[i] && !w.road[i]) ? '' : 'Ahí no entra un camino nuevo.';
    case 'campo': return some(sim, x, y, r, (i, a, b) => { const s = townFor(sim, a, b); return !!s && !w.bld[i] && !w.crop[i] && !w.oreN[i] && farmable(w.biome[i]) && !(a === s.x && b === s.y); }) ? '' : townFor(sim, x, y) ? 'Ese suelo no se puede sembrar o ya está sembrado.' : 'No hay ninguna ciudad cerca que lo trabaje.';
    case 'terminar': return wall(op) || on(working) ? '' : 'Ahí no hay obras abiertas.';
    case 'arreglar': return wall(op) || on((b) => b.lvl > 0 && b.hp < maxHp(b)) ? '' : 'Ahí no hay nada dañado.';
    case 'subir': return wall(op) || on((b) => working(b) || ((b.type === 'casa' || b.type === 'puerto') && b.lvl < 3)) ? '' : 'Ahí no hay viviendas, puertos ni murallas que puedan mejorar.';
    case 'estilo': return !on(() => true) ? 'Ahí no hay edificios.' : on((b) => b.arq !== styleOf(sim, b, arq)) ? '' : 'Esos edificios ya tienen ese estilo.';
  }
}
export function folkLock(sim: Sim, op: Folk, x: number, y: number, r: number): string {
  if (!folk(sim, x, y, r)) return 'Ahí no hay nadie.'; return folk(sim, x, y, r, (p) => canFolk(sim, op, p)) ? '' : { joven: 'Ahí nadie puede ser más joven: ya lo son, o tienen hijos de casi su edad.', viejo: 'Ahí nadie puede envejecer más.', armar: 'Ahí no hay adultos.', entrenar: 'Ahí no hay adultos.', reclutar: 'Ahí no hay nadie que pueda ser soldado.' }[op];
}
export function borderLock(sim: Sim, set: number, x: number, y: number, r: number): string {
  const w = sim.w, far = (o: { x: number; y: number } | undefined, a: number, b: number) => !o || Math.max(Math.abs(o.x - a), Math.abs(o.y - b)) >= 3;
  if (set) { const s = sim.sett(set); return some(sim, x, y, r, (i, a, b) => { const o = sim.sett(w.owner[i]); return o !== s && !(o && (w.bld[i] || !far(o, a, b))); }) ? '' : 'Todo eso ya es suyo.'; }
  return some(sim, x, y, r, (i, a, b) => !w.bld[i] && !!w.owner[i] && w.owner[i] !== NOMAN && far(sim.sett(w.owner[i]), a, b)) ? '' : 'Ahí no hay fronteras que borrar.';
}
