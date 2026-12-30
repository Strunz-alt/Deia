import { PEOPLE } from '../culture/peoples';
import { ARMS, ranged } from '../entities/gear';
import { ANIMALS, SPECIES } from '../entities/species';
import { hasBuilding } from '../economy/buildings';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, S, type Kingdom, type Person, type Settlement, type Unit } from '../sim/state';
import { B } from '../world/biomes';
import { DOC, ROLE, ROLES, baseRole, type Doctrine, type Role } from './tables';

/**
 * Qué tropa forma cada pueblo. Pesan cuatro cosas: la doctrina, lo que da la tierra (monte, llano con caballos, hierro, puerto), el carácter
 * de su cultura y lo que ya sabe hacer. Lo que todavía no sabe lo hace en una versión más simple: un cazador con su arco antes que un arquero de línea.
 */
/** Con qué se arregla quien aún no puede formar una clase. Se prueba en orden. */
export const EARLY: Record<string, string[]> = { arqueros: ['cazadores'], ballesteros: ['arqueros', 'cazadores'], cab_pesada: ['cab_ligera', 'carros', 'pesada'], cab_arquera: ['cab_ligera', 'carros', 'cazadores'], cab_ligera: ['carros', 'exploradores'], carros: ['ligera'], piqueros: ['lanceros'], espadachines: ['hacheros'], ingenieros: ['escuderos'], zapadores: ['hacheros'], artilleria: ['escuderos'], guardia: ['pesada'], marina: ['ligera'] };
/** Lo que cada cultura prefiere, además de lo que diga su doctrina. Las que no nacieron de la historia usan su manera de vivir. */
const TASTE: Record<string, [string, number][]> = {
  roma: [['pesada', 0.35], ['hostigadores', 0.08]], atenas: [['lanceros', 0.3], ['marina', 0.12]], esparta: [['lanceros', 0.3], ['pesada', 0.2]], egipto: [['arqueros', 0.28], ['carros', 0.18]], mesopotamia: [['arqueros', 0.2], ['escuderos', 0.15], ['zapadores', 0.1]], persia: [['arqueros', 0.25], ['cab_arquera', 0.2]], india: [['arqueros', 0.2], ['carros', 0.18]], china: [['ballesteros', 0.25], ['lanceros', 0.15], ['carros', 0.08]],
  hebrea: [['honderos', 0.3], ['ligera', 0.18]], germania: [['hacheros', 0.3], ['ligera', 0.12]], mexica: [['espadachines', 0.25], ['hostigadores', 0.2]], andina: [['honderos', 0.32], ['hacheros', 0.12]], japon: [['arqueros', 0.28], ['cab_arquera', 0.12], ['espadachines', 0.12]], otomana: [['cab_ligera', 0.2], ['arqueros', 0.18], ['zapadores', 0.1]],
  imperio: [['ballesteros', 0.15], ['pesada', 0.15]], reino: [['lanceros', 0.2], ['cab_pesada', 0.1]], feudal: [['cab_pesada', 0.22], ['arqueros', 0.12]], casas: [['espadachines', 0.22], ['arqueros', 0.1]], mercantil: [['ballesteros', 0.2], ['escuderos', 0.12]], clan: [['hacheros', 0.25], ['ligera', 0.12]], nomada: [['cab_ligera', 0.25], ['cab_arquera', 0.25], ['cazadores', 0.12]], academia: [['ballesteros', 0.18], ['ingenieros', 0.12]], gremio: [['ingenieros', 0.12], ['ballesteros', 0.16], ['pesada', 0.1]], sagrado: [['arqueros', 0.15], ['escuderos', 0.18]], agrario: [['lanceros', 0.18], ['honderos', 0.18]],
  marino: [['marina', 0.3], ['hostigadores', 0.12]], caverna: [['escuderos', 0.18], ['zapadores', 0.18]], guerrero: [['espadachines', 0.2], ['pesada', 0.15], ['hacheros', 0.1]], oculto: [['ligera', 0.25], ['exploradores', 0.15]], comuna: [['lanceros', 0.12], ['cazadores', 0.2]], orden: [['pesada', 0.25], ['cab_pesada', 0.1]], colmena: [['lanceros', 0.35]], bosque: [['arqueros', 0.35], ['exploradores', 0.12]], fiesta: [['ligera', 0.18], ['honderos', 0.15]], taller: [['zapadores', 0.12], ['ballesteros', 0.18], ['escuderos', 0.1]], legion: [['pesada', 0.35], ['ingenieros', 0.08]],
};
/** Hay cuerpos que no van a caballo y otros que no tensan un arco. */
export const canRide = (p: Person): boolean => { const d = SPECIES[p.sp]; return d.size < 1.3 && !d.fly && d.key !== 'centauro'; };
const NO_BOW = new Set(['golem', 'gargola', 'ogro', 'gigante', 'titan', 'minotauro', 'ciclope']);
export const canShoot = (p: Person): boolean => !NO_BOW.has(SPECIES[p.sp].key);

/** Clase de una persona dentro de su unidad: una compañía mixta tiene dos. */
export const classIn = (u: Unit, id: number): string => (u.subs.length && u.subs.includes(id) ? u.sub : u.role);
export const classOf = (sim: Sim, p: Person): Role | undefined => { const u = sim.squad.get(p.id); return u && ROLE[classIn(u, p.id)]; };
/** Cuántos hay de cada clase, contando las dos mitades de una compañía mixta. */
export function headcount(units: Unit[], base = true): Map<string, number> { const m = new Map<string, number>(), add = (r: string, n: number) => { if (n) { const q = base ? baseRole(r) : r; m.set(q, (m.get(q) ?? 0) + n); } }; for (const u of units) { const s = u.men.filter((id) => u.subs.includes(id)).length; add(u.role, u.men.length - s); if (s) add(u.sub, s); } return m; }

export const stable = (sim: Sim, k: Kingdom): number => { let n = 0; for (const x of sim.st.animals) if (x.owner && x.hp > 0 && ANIMALS[x.sp].tame === 'montura' && sim.setts.get(x.owner)?.kingdom === k.id) n++; return n; };
/** Monturas que ya tienen destino: una por cada jinete encuadrado. */
const spoken = (sim: Sim, k: Kingdom): number => { let n = 0; for (const u of sim.st.units) if (u.kingdom === k.id && !u.dead && !u.kind && !u.levy) for (const id of u.men) if (ROLE[classIn(u, id)]?.unit === 2) n++; return n; };
export const spareMounts = (sim: Sim, k: Kingdom): number => stable(sim, k) - spoken(sim, k);
/** Menos que esto no es una partida de jinetes. */
export const RIDERS = 3;
/** Qué le falta a un reino para formar una clase. '' si puede. */
export function formWhy(sim: Sim, k: Kingdom, s: Settlement | undefined, id: string, horses = spareMounts(sim, k)): string {
  const r = ROLE[id]; if (!r) return 'no existe'; if (r.kin && !r.kin.includes(SPECIES[sim.person(k.ruler)?.sp ?? k.sp].key) && !k.mil.arts.includes(`r:${id}`)) return 'es de otra gente'; if (r.tech && !hasTech(k, r.tech)) return 'falta saber'; if (r.unit === 2 && horses < RIDERS) return 'faltan caballos'; if (baseRole(id) === 'marina' && s && !hasBuilding(sim, s, 'puerto')) return 'falta un puerto'; return '';
}
/** La tierra que rodea a un pueblo, en partes: monte, llano y lomas. */
export function lay(sim: Sim, s: Settlement): { wood: number; plain: number; hill: number } {
  const w = sim.w; let n = 0, wood = 0, plain = 0, hill = 0; for (let dy = -10; dy <= 10; dy += 2) for (let dx = -10; dx <= 10; dx += 2) { const x = s.x + dx, y = s.y + dy; if (x < 0 || y < 0 || x >= w.w || y >= w.h) continue; const i = sim.idx(x, y), b = w.biome[i]; n++; if (w.trees[i] > 40 || b === B.FOREST || b === B.JUNGLE || b === B.TAIGA) wood++; else if (b === B.PLAINS || b === B.SAVANNA || b === B.STEPPE) plain++; else if (b === B.HILLS || b === B.MOUNTAIN) hill++; } n ||= 1; return { wood: wood / n, plain: plain / n, hill: hill / n };
}
/** Cuánto quiere el reino de cada clase, sobre 1, con lo que hoy puede formar en este pueblo. */
export function wants(sim: Sim, k: Kingdom, s: Settlement | undefined, cosmos: string, horses = spareMounts(sim, k)): Map<string, number> {
  const out = new Map<string, number>(), d: Doctrine = DOC[k.mil.doc] ?? DOC.tribal, can = (id: string) => (id === 'milicia' && d.id !== 'tribal' ? 'no es tropa de carrera' : formWhy(sim, k, s, id, horses)), add = (id: string, v: number): void => { for (const q of [id, ...(EARLY[id] ?? [])]) if (!can(q)) { out.set(q, (out.get(q) ?? 0) + v); return; } };
  for (const [id, v] of d.mix) add(id, v); for (const [id, v] of DOC[k.mil.mix]?.mix ?? []) add(id, v * 0.3); for (const [id, v] of TASTE[cosmos] ?? TASTE[PEOPLE[cosmos]?.way ?? ''] ?? []) add(id, v * 1.4);
  add('lanceros', 0.12); if (s) {
    const l = lay(sim, s), iron = hasTech(k, 'metalurgia') && s.stock[R.WEAPONS] + s.stock[R.INGOTS] + s.stock[R.IRON] > 4; add('arqueros', 0.1 + l.wood * 0.35); if (l.wood > 0.4) add('exploradores', 0.06); add('honderos', l.hill * 0.3); if (horses >= RIDERS) { add('cab_ligera', 0.3 + l.plain * 0.4) /* Quien tiene caballos los usa: con dos o tres monturas ya vale la pena una partida. */; if (hasTech(k, 'arqueria')) add('cab_arquera', l.plain * 0.12); }
    if (iron) { add('pesada', 0.18); add('espadachines', 0.08); } if (!formWhy(sim, k, s, 'marina', horses)) add('marina', 0.16); if (s.walls > 0) add('escuderos', 0.05); if (hasBuilding(sim, s, 'herreria')) add('ingenieros', 0.04);
  }
  let t = 0; for (const v of out.values()) t += v; for (const [q, v] of out) out.set(q, v / t); return out;
}
/** Cada pueblo hace a su modo la tropa que le toca: su clase propia, o una ajena que aprendió. No todas: por cada dos propias queda una de las comunes, así conviven. */
export function kinRole(sim: Sim, k: Kingdom, base: string, have: Unit[]): string {
  const same = have.filter((u) => baseRole(u.role) === base), mine = same.filter((u) => u.role !== base).length; if (same.length && mine >= Math.ceil((same.length + 1) * 0.67)) return base;
  const l = ROLES.filter((r) => r.like === base && !formWhy(sim, k, undefined, r.id, 99)); return l.length ? l[(same.length + k.id) % l.length].id : base;
}
/** La clase que más falta, entre las que pasan el filtro. */
export function lacking(want: Map<string, number>, have: Map<string, number>, ok: (r: Role) => boolean, plus = 1): { id: string; gap: number } {
  let all = plus, best = '', gap = -1e9; for (const n of have.values()) all += n; for (const [id, v] of want) { if (!ok(ROLE[id])) continue; const g = v - (have.get(id) ?? 0) / all; if (g > gap + 1e-9) { gap = g; best = id; } } return { id: best, gap };
}
const eye = (p: Person): number => (p.sk?.arcos ?? 0) * 1.5 + (p.xp.cazador ?? 0) / 20 + (ranged(p) ? 12 : 0) + (p.job === 'cazador' ? 20 : 0) - p.skills[S.COMBAT] * 0.1;
/** Los de mejor puntería de un grupo, entre quienes pueden tensar un arco. */
export const marksmen = (l: Person[], n: number): Person[] => l.filter(canShoot).sort((a, b) => eye(b) - eye(a) || a.id - b.id).slice(0, n);
/** Una compañía de infantería que pasa de cinco suma tiradores; una de tiradores, quien la cubra. Un tercio, más o menos. */
export function blend(u: Unit, l: Person[], id: string): boolean {
  const r = ROLE[id], m = ROLE[u.role]; if (!r || !m || r.unit === 2 || m.unit === 2 || l.length < 5) return false; if (u.sub && u.sub !== id && u.subs.length) id = u.sub; const goal = Math.max(2, Math.round(l.length * 0.34)), had = l.filter((p) => u.subs.includes(p.id)); if (had.length >= goal - 1 && had.length) { u.subs = had.map((p) => p.id); return false; }
  const rest = l.filter((p) => !u.subs.includes(p.id) && p.id !== u.lead && p.id !== u.sign), more = ROLE[id].unit === 1 ? marksmen(rest, goal - had.length) : [...rest].sort((a, b) => b.skills[S.COMBAT] - a.skills[S.COMBAT] || a.id - b.id).slice(0, goal - had.length); if (had.length + more.length < 2) return false; const fresh = !u.subs.length; u.sub = id; u.subs = [...had, ...more].map((p) => p.id); return fresh;
}
/** Lugar en la compañía: el frente adelante y los tiradores detrás. */
export function ranks(u: Unit, l: Person[]): Person[] { if (!u.subs.length) return l; const sub = new Set(u.subs), back = (id: string) => (ROLE[id]?.unit === 1 ? 1 : 0), a = back(u.role), b = back(u.sub); return a === b ? l : [...l.filter((p) => (sub.has(p.id) ? b : a) === 0), ...l.filter((p) => (sub.has(p.id) ? b : a) === 1)]; }
/** ¿El arma va con el puesto? El tirador lleva con qué tirar y el infante, con qué chocar. */
export const armed = (r: Role | undefined, p: Person): boolean => !r || (r.unit === 1 ? ranged(p) : r.unit === 2 ? true : ARMS[p.arm].reach <= 2);
/** Lo que cuesta sostener a una persona de cada clase frente a un infante común: comida, armadura y montura. Para comparar gastos iguales. */
export const cost = (r: Role): number => r.eat + (r.unit === 2 ? 0.4 : r.unit === 3 ? 0.2 : 0) + ((r.mail ?? (r.unit === 1 ? 1 : r.unit === 3 ? 3 : 2)) - 2) * 0.08;
