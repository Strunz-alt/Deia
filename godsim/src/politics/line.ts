import { ranged } from '../entities/gear';
import { holdMen } from './defense';
import type { Sim } from '../sim/sim';
import { S, type Army, type Person, type Settlement } from '../sim/state';
import { inMap } from '../world/world';
import { inside, openings, rim, sealed, span } from './ring';
import { lobs } from '../siege/engines';
import { watch } from '../siege/machines';
import { walkable } from '../world/biomes';

/**
 * La línea de defensa de una ciudad. Un ataque se repele porque hay algo que le cierra el paso: la muralla, o gente formada
 * entre el enemigo y las casas que mantiene su puesto y pelea ahí. Mientras aguante, nadie ocupa la plaza; cuando se rompe, la plaza cae.
 */
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
interface Line { t: number; at: Map<number, [number, number]> }
const seen = new WeakMap<Settlement, Line>();
/** Gente de la ciudad que está peleando por ella. */
export const guards = (sim: Sim, s: Settlement, r = s.walls > 0 ? span(s) : 8): Person[] => sim.mem(s.id).filter((p) => !p.dead && p.task?.k === 'defender' && cheb(p, s) < r);

/** Se arma una vez por día, mirando a la hueste enemiga más cercana. Sin enemigo cerca, o si son muchos menos que los de adentro, no hay línea: salen a buscarlos. */
function lineOf(sim: Sim, s: Settlement): Map<number, [number, number]> {
  const old = seen.get(s); if (old?.t === sim.tick) return old.at; const at = new Map<number, [number, number]>(); seen.set(s, { t: sim.tick, at });
  let foe: Army | undefined, g: Person | undefined, bd = Math.max(20, span(s) + 8); for (const a of sim.st.armies) { if (a.state === 'retirada' || !sim.atWar(a.kingdom, s.kingdom)) continue; const q = sim.person(a.general), d = q ? cheb(q, s) : 99; if (d < bd) { bd = d; foe = a; g = q; } }
  if (!foe || !g) return at; const l = guards(sim, s, Math.max(16, span(s))); if (l.length < 3 || (s.walls <= 0 && l.length > foe.men.length * 2)) return at;
  // De dieciséis rumbos, para que la línea no gire con cada paso del enemigo.
  // Con la muralla en pie, la línea se planta donde está la brecha o la máquina que está por abrirla.
  const W = sim.w.w, holes = s.walls > 0 ? openings(sim, s).sort((a, b) => cheb(g!, { x: a % W, y: (a / W) | 0 }) - cheb(g!, { x: b % W, y: (b / W) | 0 })) : [], hole = holes[0], ram = hole === undefined && s.walls > 0 ? watch(sim, s).find((m) => !lobs(m) && m.aim >= 0) : undefined, key = hole ?? ram?.aim ?? (s.walls > 0 && foe.mark >= 0 && s.ring.t.includes(foe.mark) ? foe.mark : undefined), aim = key === undefined ? undefined : { x: key % W, y: (key / W) | 0 };
  const wall = s.walls > 0, base = aim ? Math.atan2(aim.y - s.y, aim.x - s.x) : (Math.round((Math.atan2(g.y - s.y, g.x - s.x) / Math.PI) * 8) / 8) * Math.PI;
  // Con varias brechas la gente se reparte: la mitad en la que tiene más cerca al enemigo y el resto en las otras dos que siguen, sin contar las pegadas.
  const angs = [base]; if (aim) for (const h of holes.slice(1)) { const v = Math.atan2(((h / W) | 0) - s.y, (h % W) - s.x); if (angs.length < 3 && l.length >= 6 * (angs.length + 1) && angs.every((q) => Math.abs(Math.atan2(Math.sin(q - v), Math.cos(q - v))) > 0.35)) angs.push(v); }
  const split = (q: Person[], n: number) => q.filter((_, i) => (angs.length < 2 ? 0 : i % 2 === 0 ? 0 : angs.length < 3 ? 1 : 1 + ((i >> 1) & 1)) === n);
  const rank = (p: Person) => (p.job === 'soldado' ? 200 : p.job === 'guardia' ? 100 : 0) + p.skills[S.COMBAT], sort = (q: Person[]) => q.sort((a, b) => rank(b) - rank(a) || a.id - b.id), allFoot = sort(l.filter((p) => !ranged(p))), allBows = sort(l.filter(ranged));
  angs.forEach((ang, n) => {
  const foot = split(allFoot, n), bows = split(allBows, n), fx = Math.cos(ang), fy = Math.sin(ang), far = wall ? Math.max(2, rim(sim, s, fx, fy) - 1) : Math.max(2, Math.min(5, Math.hypot(g!.x - s.x, g!.y - s.y) - 1)), wide = Math.max(3, Math.min(11, Math.ceil(foot.length / 2)));
  const put = (q: Person[], deep: number) => q.forEach((p, i) => { const c = i % wide, side = (c + 1 >> 1) * (c % 2 ? 1 : -1), row = Math.min(2, Math.floor(i / wide)); let d = deep - row, x = 0, y = 0; const at_ = () => { x = Math.round(s.x + fx * d - fy * side); y = Math.round(s.y + fy * d + fx * side); }; at_(); /* La línea sigue la curva de la muralla. */ while (wall && d > 1 && (!inMap(sim.w, x, y) || !inside(sim, s, { x, y }))) { d--; at_(); } if (!inMap(sim.w, x, y) || !walkable(sim.w.biome[sim.idx(x, y)])) { x = s.x; y = s.y; } at.set(p.id, [x, y]); });
  put(foot, far); put(bows, far - 2); }); return at;
}
/** El puesto de alguien en la línea, si hoy hay línea. */
export const post = (sim: Sim, p: Person, s: Settlement): [number, number] | undefined => lineOf(sim, s).get(p.id);
/** Está en su puesto, hombro con hombro: cuesta mucho más acertarle. */
export function firm(sim: Sim, p: Person): boolean { if (p.army || p.task?.k !== 'defender') return false; const s = sim.sett(p.set), q = s && post(sim, p, s); return !!q && Math.max(Math.abs(p.x - q[0]), Math.abs(p.y - q[1])) <= 1; }

export type Grip = 'dentro' | 'disputa' | 'afuera';
/** Quién domina la plaza: para ocuparla hay que estar adentro y ser tres veces los que todavía resisten. */
export function grip(s: Settlement, def: number, close: number, need: number, shut = s.walls > 0): Grip { return shut || close < need ? 'afuera' : def * 3 <= close ? 'dentro' : def <= close ? 'disputa' : 'afuera'; }
/** Una hueste que ya ocupa la plaza no la suelta por cansancio ni por una paz firmada a sus espaldas. */
export const taking = (sim: Sim, a: Army): Settlement | undefined => { const t = a.state === 'asedio' ? sim.sett(a.target) : undefined; return t && t.capProg > 0 && !sealed(sim, t) && sim.atWar(t.kingdom, a.kingdom) ? t : undefined; };
/** La hueste está a las puertas de una ciudad sin muralla en pie y sin nadie que alcance a frenarla: puede tomarla ya. */
export function open(sim: Sim, a: Army): Settlement | undefined {
  const t = sim.sett(a.target), g = sim.person(a.general); if (!t || !g || sealed(sim, t) || !sim.atWar(t.kingdom, a.kingdom) || cheb(g, t) > Math.max(10, t.wallsMax > 0 ? span(t) + 3 : 0)) return undefined;
  const r = Math.max(12, t.wallsMax > 0 ? span(t) + 3 : 0); let n = 0; for (const id of a.men) { const p = sim.person(id); if (p && cheb(p, t) <= r) n++; } let def = guards(sim, t, r).length; for (const o of sim.st.armies) { const q = sim.atWar(o.kingdom, a.kingdom) && o.state !== 'retirada' ? sim.person(o.general) : undefined; if (q && cheb(q, t) < r + 2) def += o.men.length; }
  return grip(t, def, n, holdMen(t), false) === 'dentro' ? t : undefined;
}
