import { goTo, stepToward, walk } from '../ai/move';
import { findPath } from '../ai/path';
import { TPY } from '../core/calendar';
import { burnBuilding, buildingsOf } from '../economy/buildings';
import { put, take } from '../economy/storage';
import { ranged } from '../entities/gear';
import { fullName, hurt } from '../entities/life';
import { tell } from '../military/campaign';
import { ROLE } from '../military/tables';
import { wallLevel } from '../politics/defense';
import { gap, inside, openings, sealed, span } from '../politics/ring';
import { fightStep, toll } from '../politics/war';
import type { Sim } from '../sim/sim';
import { R, S, type Army, type Kingdom, type Machine, type Person, type Settlement } from '../sim/state';
import { isDeepWater, walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { ARIETE, BITE, CATAPULTA, ENGINES, TORRE, TRABUQUETE, canMake, def, lobs, make, strength, the, trainOf } from './engines';
import { hitPart, isGate, partName, ringNow, shore, turrets } from './walls';

type At = { x: number; y: number };
const cheb = (a: At, b: At) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const at = (sim: Sim, i: number): At => ({ x: i % sim.w.w, y: (i / sim.w.w) | 0 });
const craftOf = (sim: Sim, p: Person): string => ROLE[sim.squad.get(p.id)?.role ?? '']?.craft ?? '';

// ------------------------------------------------------------------ armarlas y perderlas
/** Cuántas máquinas puede llevar una hueste. */
export const berths = (n: number): number => Math.min(4, 1 + Math.floor(n / 30));
/** Qué conviene armar, en orden: primero algo que abra la puerta, después artillería, y con mucha gente una torre. */
function wish(k: Kingdom, n: number): number[] { const big = canMake(k, TRABUQUETE) ? TRABUQUETE : canMake(k, CATAPULTA) ? CATAPULTA : ARIETE; return [ARIETE, big, n >= 60 && canMake(k, TORRE) ? TORRE : big, big].filter((e) => canMake(k, e)); }
/** El tren de sitio con que sale una hueste, según los tablones de la base. */
export function buildTrain(sim: Sim, a: Army, k: Kingdom, base: Settlement): Machine[] {
  const l: Machine[] = []; for (const e of wish(k, a.men.length)) { if (l.length >= berths(a.men.length)) break; const n = ENGINES[e].planks; if (base.stock[R.PLANKS] < n) continue; take(base, R.PLANKS, n); l.push(make(sim, e, k.id, base.x, base.y, { army: a.id })); } a.engine = strength(l); return l;
}
/** Por qué la hueste no puede armar una máquina donde está; '' si puede. */
export function fieldLock(sim: Sim, a: Army, e: number): string {
  const k = sim.king(a.kingdom), t = trainOf(sim, a), g = sim.person(a.general); return !canMake(k, e) || ENGINES[e].city ? 'el reino no sabe cómo' : a.state !== 'asedio' ? 'sólo durante un sitio' : t.length >= berths(a.men.length) ? 'no hay gente para servir otra' : t.some((m) => m.work > 0) ? 'ya están armando una' : !g || groves(sim, a, g, e).length < timber(e) ? 'no hay árboles cerca' : '';
}
const timber = (e: number): number => Math.ceil(ENGINES[e].planks / 10);
/** Árboles grandes a mano, fuera de la muralla. */
function groves(sim: Sim, a: Army, g: At, e: number): number[] {
  const l: number[] = [], t = sim.sett(a.target); for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const u = g.x + x, v = g.y + y; if (!inMap(sim.w, u, v)) continue; const i = sim.idx(u, v); if (sim.w.trees[i] >= 90 && !(t && inside(sim, t, { x: u, y: v }))) { l.push(i); if (l.length >= timber(e)) return l; } } return l;
}
/** Lugar para la artillería: cerca del campamento pero lejos de los arqueros de la muralla. */
const SAFE = 7;
function clear(sim: Sim, t: Settlement, g: At): At {
  let b: At = g, bd = 1e9; for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const q = { x: g.x + x, y: g.y + y }; if (!inMap(sim.w, q.x, q.y) || !walkable(sim.w.biome[sim.idx(q.x, q.y)])) continue; const d = cheb(q, g) + Math.max(0, SAFE - gap(sim, t, q)) * 6; if (d < bd) { bd = d; b = q; } } return b;
}
/** Se tala alrededor del campamento y se arma ahí mismo. */
export function fieldBuild(sim: Sim, a: Army, e: number): boolean {
  if (fieldLock(sim, a, e)) return false; const g = sim.person(a.general)!; for (const i of groves(sim, a, g, e)) { sim.w.trees[i] = 0; sim.touch(i); } const t = sim.sett(a.target)!, q = ENGINES[e].far > 1 ? clear(sim, t, g) : g, m = make(sim, e, a.kingdom, q.x, q.y, { army: a.id, work: ENGINES[e].work });
  tell(sim, a, `Talan los árboles de alrededor y empiezan a armar ${def(m).fem ? 'una' : 'un'} ${def(m).name.toLowerCase()}.`); return true;
}
/** Daño a una máquina. `by`: quién la golpeó; `how`: con qué. */
export function hitMachine(sim: Sim, m: Machine, dmg: number, by?: Person, how = 'fuego'): void {
  if (m.hp <= 0) return; m.hp -= dmg; if (m.hp > 0) return; m.hp = 0; m.dock = -1; const a = sim.st.armies.find((q) => q.id === m.army), t = sim.sett(m.set || (a?.target ?? 0)), d = def(m), its = sim.king(m.k)?.name ?? '';
  sim.fx.push({ k: 'explosion', x: m.x, y: m.y, r: 1 }, { k: 'humo', x: m.x, y: m.y }); if (a) { a.morale -= 6; tell(sim, a, `Pierden ${the(m)}: ${how}.`); a.engine = strength(trainOf(sim, a).filter((q) => q !== m)); }
  if (by) { by.fame += 5; sim.bio(by, `Destruyó ${the(m)} de ${its}${t ? ` ante ${t.name}` : ''}.`); }
  sim.log('batalla', `${d.fem ? 'Destruida' : 'Destruido'} ${the(m)} de ${its}${t ? (m.set ? ` en la muralla de ${t.name}` : ` ante ${t.name}`) : ''}: ${how}${by ? `, por mano de ${fullName(by)}` : ''}.`, 2, { x: m.x, y: m.y, set: t?.id, k: [m.k, ...(t && t.kingdom !== m.k ? [t.kingdom] : [])], who: by ? [by.id] : [] });
}
/** Explosiones y fuego de quien juega. */
export function scorch(sim: Sim, x: number, y: number, r: number, dmg: number, how: string): void { for (const m of sim.st.machines) { const d = Math.hypot(m.x - x, m.y - y); if (d <= r) hitMachine(sim, m, dmg * (1 - d / (r + 2)), undefined, how); } }
/** Una hueste que huye deja las máquinas; una que se va en orden se las lleva. */
export function abandon(sim: Sim, a: Army): void { for (const m of trainOf(sim, a)) { m.army = 0; m.crew = []; m.dock = -1; m.left = sim.tick; } a.engine = 0; }
/** De vuelta en casa se desarman y los tablones vuelven al depósito. */
export function park(sim: Sim, a: Army, home: Settlement | undefined): void {
  for (const m of trainOf(sim, a)) if (home && cheb(m, home) < 12) { put(sim, home, R.PLANKS, ENGINES[m.e].planks * 0.6 * (m.hp / ENGINES[m.e].hp), home.x, home.y, false); m.hp = -1; } abandon(sim, a);
}
/** Cada día: limpieza, máquinas sin dueño y capturas. */
export function machinesDay(sim: Sim): void {
  const st = sim.st; if (!st.machines.length) return;
  for (const m of st.machines) {
    if (m.hp <= 0) continue; if (m.set) { const s = sim.sett(m.set); if (!s) m.hp = -1; else m.k = s.kingdom; continue; }
    if (m.army) { if (!st.armies.some((a) => a.id === m.army)) { m.army = 0; m.crew = []; m.dock = -1; m.left = sim.tick; } continue; }
    if (!m.left) m.left = sim.tick; if (sim.tick - m.left < 6) continue; const s = st.settlements.find((q) => !q.dead && cheb(q, m) <= span(q) + 14 && sim.tick - q.alarm > 3);
    if (s) { put(sim, s, R.PLANKS, ENGINES[m.e].planks * 0.5 * (m.hp / ENGINES[m.e].hp), s.x, s.y, false); m.hp = -1; sim.log('batalla', s.kingdom === m.k ? `La gente de ${s.name} recupera ${the(m)} que su ejército dejó atrás.` : `La gente de ${s.name} desarma ${the(m)} que dejó ${sim.king(m.k)?.name ?? 'el enemigo'} y guarda la madera.`, 1, { set: s.id, x: m.x, y: m.y }); } else if (sim.tick - m.left > TPY) m.hp = -1;
  }
  if (st.machines.some((m) => m.hp <= 0)) st.machines = st.machines.filter((m) => m.hp > 0);
}

// ------------------------------------------------------------------ dotación
/** Cubre los puestos vacíos: primero artilleros e ingenieros, después quien esté más cerca. */
function manCrew(sim: Sim, a: Army, l: Machine[], men: Person[]): void {
  const busy = new Set<number>(); for (const m of l) { m.crew = m.crew.filter((id) => { const p = sim.person(id); return !!p && !p.dead && p.army === a.id && p.hp > 25 && id !== a.general; }); for (const id of m.crew) busy.add(id); }
  for (const m of l) { const lack = def(m).crew - m.crew.length; if (lack <= 0) continue; const c = men.filter((p) => !busy.has(p.id) && p.id !== a.general && p.hp > 45 && !manualOf(sim, p)).map((p) => ({ p, v: cheb(p, m) - (craftOf(sim, p) === 'maquina' ? 60 : craftOf(sim, p) === 'obra' ? 30 : 0) + (ranged(p) ? 12 : 0) + (p.unit === 2 ? 20 : 0) })).sort((x, y) => x.v - y.v || x.p.id - y.p.id).slice(0, Math.min(lack, Math.floor(men.length * 0.4))); for (const q of c) { m.crew.push(q.p.id); busy.add(q.p.id); q.p.path = null; } }
}
const manualOf = (sim: Sim, p: Person): boolean => sim.st.player?.id === p.id;
const hands = (sim: Sim, m: Machine, r = 1): Person[] => m.crew.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead && cheb(p, m) <= r);

/** El día del tren de sitio: lo arrastra su gente en la marcha y trabaja durante el asedio. */
export function trainDay(sim: Sim, a: Army, k: Kingdom, men: Person[]): void {
  const l = trainOf(sim, a).filter((m) => m.hp > 0); if (!l.length) { a.engine = 0; if (a.state === 'asedio') improvise(sim, a, k); return; } if ((sim.tick + a.id) % 4 === 0 || l.some((m) => !m.crew.length)) manCrew(sim, a, l, men); a.engine = strength(l);
  const t = a.state === 'asedio' ? sim.sett(a.target) : undefined;
  if (!t) { for (const m of l) { m.dock = -1; m.aim = -1; const h = hands(sim, m, 3); if (h.length * 2 >= def(m).crew || (h.length && h.length === m.crew.length)) { m.x = h[0].x; m.y = h[0].y; } } return; }
  improvise(sim, a, k); for (const m of l) if (m.hp > 0) work(sim, a, m, t);
}
/** Sin nada con qué abrir la muralla, o con lugar para más, la hueste arma máquinas ahí mismo. */
function improvise(sim: Sim, a: Army, k: Kingdom): void {
  const t = sim.sett(a.target); if ((sim.tick + a.id) % 10 || a.goal === 'cerco' || a.goal === 'correria' || !t || !sealed(sim, t) || sim.tick - a.since < 8 || sim.st.player?.id === a.general) return; const l = trainOf(sim, a); for (const e of wish(k, a.men.length)) if (!l.some((m) => m.e === e) || (l.length < 2 && a.men.length > 50)) { if (fieldBuild(sim, a, e)) return; }
}

// ------------------------------------------------------------------ trabajo durante el sitio
/** Casilla de afuera pegada a un tramo de la muralla. */
function outside(sim: Sim, t: Settlement, i: number, near: At): At | undefined {
  const c = at(sim, i); let b: At | undefined, bd = 1e9; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const q = { x: c.x + x, y: c.y + y }; if (!inMap(sim.w, q.x, q.y) || !walkable(sim.w.biome[sim.idx(q.x, q.y)]) || inside(sim, t, q)) continue; const d = cheb(q, near) + (x && y ? 0.5 : 0); if (d < bd) { bd = d; b = q; } } return b;
}
const route = (sim: Sim, t: Settlement, m: At, g: At): number[] | null => { const r = findPath(sim.w, m.x, m.y, g.x, g.y, false, 1, 5000, (i) => (inside(sim, t, at(sim, i)) ? 60 : 0)); return r && !r.some((i) => inside(sim, t, at(sim, i))) ? r : null; };
/** Elige el tramo que va a atacar: el más cercano al que se pueda llegar, con preferencia por lo ya dañado. */
function choose(sim: Sim, a: Army, m: Machine, t: Settlement): number {
  const g = ringNow(sim, t), hurtAt = new Map(t.holes.map((h) => [h.i, h.hp])), gates = m.e === ARIETE || (lobs(m) && a.focus === 'puerta'), pool = (gates ? g.g : g.t.filter((i) => m.e === TORRE || !isGate(t, i))).filter((i) => (hurtAt.get(i) ?? 1) > 0);
  const l = pool.map((i) => ({ i, d: cheb(m, at(sim, i)) - (hurtAt.has(i) ? 5 : 0) })).sort((x, y) => x.d - y.d || x.i - y.i); let n = 0;
  for (const q of l) { const o = outside(sim, t, q.i, m); if (!o) continue; if (cheb(m, at(sim, q.i)) <= def(m).far || route(sim, t, m, o)) return q.i; if (++n > 3) break; } return gates && m.e === ARIETE && g.t.length ? g.t.reduce((b, i) => (cheb(m, at(sim, i)) < cheb(m, at(sim, b)) ? i : b)) : -1;
}
function work(sim: Sim, a: Army, m: Machine, t: Settlement): void {
  const d = def(m), h = hands(sim, m), skill = 1 + h.filter((p) => craftOf(sim, p) === 'maquina').length / d.crew * 0.35;
  if (m.work > 0) { m.work -= h.reduce((n, p) => n + (craftOf(sim, p) ? 2 : 1), 0); if (m.work <= 0) { m.work = 0; tell(sim, a, `Queda ${d.fem ? 'armada' : 'armado'} ${the(m)}.`); } return; }
  const fixers = h.filter((p) => craftOf(sim, p) === 'obra').length; if (fixers && m.hp < d.hp) m.hp = Math.min(d.hp, m.hp + fixers * 0.8);
  if (a.goal === 'cerco' || t.walls <= 0 || h.length * 2 < d.crew) return; if (m.cd > 0) m.cd--;
  if (m.dock >= 0) return; if (openings(sim, t).length && !lobs(m)) return;
  if (m.aim < 0 || !t.ring.t.includes(m.aim) || (t.holes.find((q) => q.i === m.aim)?.hp ?? 1) <= 0) { if ((sim.tick + m.id) % 3) return; m.aim = choose(sim, a, m, t); if (m.aim < 0) return; }
  const aim = at(sim, m.aim), far = cheb(m, aim);
  if (lobs(m) && gap(sim, t, m) < SAFE - 1 && m.cd <= 0) { // Demasiado cerca de los arqueros: se la lleva atrás antes de tirar.
    if ((sim.tick + m.id) % d.slow) return; const o = clear(sim, t, m), r = cheb(o, m) ? route(sim, t, m, o) : null; if (r?.length && gap(sim, t, o) > gap(sim, t, m)) { const q = at(sim, r[0]); m.x = q.x; m.y = q.y; return; }
  }
  if (far > (lobs(m) ? d.far - 1 : 1)) { if ((sim.tick + m.id) % d.slow) return; const o = outside(sim, t, m.aim, m), r = o && route(sim, t, m, o); if (!r?.length) { m.aim = -1; return; } const q = at(sim, r[0]); m.x = q.x; m.y = q.y; return; }
  if (m.cd > 0) return; m.cd = d.every; const f = (h.length / d.crew) * skill, lvl = wallLevel(t), gate = isGate(t, m.aim), bite = BITE[gate ? 'gate' : 'wall'][lvl];
  if (m.e === TORRE) { m.dock = m.aim; m.hits++; sim.fx.push({ k: 'humo', ...aim }); t.breached = true; tell(sim, a, `La torre toca la muralla y la tropa empieza a entrar por arriba.`); sim.log('batalla', `Una torre de asedio de ${sim.king(a.kingdom)!.name} tiende su puente sobre ${partName(sim, t, m.aim).replace('un lienzo', 'el muro')} de ${t.name}.`, 3, { set: t.id, k: [a.kingdom, t.kingdom], who: [a.general] }); return; }
  if (m.e === ARIETE) { m.hits++; sim.fx.push({ k: 'humo', ...aim }); strikeWall(sim, a, m, t, m.aim, (gate ? d.gate : d.wall) * f * bite * sim.rng.float(0.8, 1.2)); return; }
  // Artillería: a veces contesta a las balistas de los sitiados.
  const foe = turrets(sim, t).find((q) => q.hp > 0 && !q.work && cheb(q, m) <= d.far + 1); if (foe && sim.rng.chance(0.3)) { sim.fx.push({ k: 'roca', x: m.x, y: m.y, x2: foe.x, y2: foe.y }); if (sim.rng.chance(0.35 * skill)) hitMachine(sim, foe, d.wall, undefined, `una piedra de ${d.name.toLowerCase()}`); return; }
  const ok = sim.rng.chance(Math.min(0.9, 0.58 * skill)), x2 = ok ? aim.x : aim.x + sim.rng.int(7) - 3, y2 = ok ? aim.y : aim.y + sim.rng.int(7) - 3; sim.fx.push({ k: 'roca', x: m.x, y: m.y, x2, y2 });
  if (ok) { m.hits++; const n = (gate ? d.gate : d.wall) * (h.length / d.crew) * bite * sim.rng.float(0.7, 1.3); t.walls = Math.max(1, t.walls - n * 0.3); strikeWall(sim, a, m, t, m.aim, n); }
  else if (sim.rng.chance(0.3)) { const b = buildingsOf(sim, t).filter((q) => q.lvl); if (b.length) { const q = sim.rng.pick(b); sim.fx.push({ k: 'humo', x: q.x, y: q.y }); burnBuilding(sim, q.id, 30, `una piedra de ${d.name.toLowerCase()}`); } }
}
function strikeWall(sim: Sim, a: Army, m: Machine, t: Settlement, i: number, dmg: number): void {
  if (!hitPart(sim, t, i, dmg)) return; a.morale = Math.min(100, a.morale + 8); const k = sim.king(a.kingdom)!, gate = isGate(t, i), name = partName(sim, t, i); for (const q of trainOf(sim, a)) if (q.aim === i) q.aim = -1;
  tell(sim, a, `${gate ? 'Cae' : 'Se derrumba'} ${name} de ${t.name}. Hay por dónde entrar.`); sim.log('batalla', `${the(m)[0].toUpperCase()}${the(m).slice(1)} de ${k.name} ${gate ? 'echa abajo' : 'derrumba'} ${name} de ${t.name}: queda abierta una brecha.`, 3, { set: t.id, x: i % sim.w.w, y: (i / sim.w.w) | 0, k: [a.kingdom, t.kingdom], who: [a.general] });
}

/** Un día de quien sirve una máquina. Devuelve true si eso ocupó su día. */
export function crewStep(sim: Sim, p: Person, a: Army, m: Machine, t: Settlement | undefined): boolean {
  if (m.hp <= 0 || !m.crew.includes(p.id) || p.id === a.general || a.state === 'golpe') return false; const d = cheb(p, m);
  if (a.state !== 'asedio') { if (a.bat || d <= 2 || d > 40 || isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) return false; reachTo(sim, p, m); return true; }
  if (t && !sealed(sim, t) && !lobs(m)) return false; // Abierto el paso, el ariete ya no hace falta: entran con los demás.
  if (fightStep(sim, p, a.kingdom, 2, undefined, t)) { p.path = null; return true; } if (d > (m.id + p.id) % 2) { if (d > 1) reachTo(sim, p, m); else stepToward(sim, p, m.x, m.y); } else p.path = null; return true;
}
function reachTo(sim: Sim, p: Person, g: At, f = 1.1): void { const end = p.path?.length ? at(sim, p.path[p.path.length - 1]) : undefined; if (p.path && end && cheb(end, g) <= 2) { if (walk(sim, p, f) < 0) p.path = null; return; } p.path = null; if (cheb(p, g) <= 3 && stepToward(sim, p, g.x, g.y, f)) return; if ((sim.tick + p.id) % 2 === 0) goTo(sim, p, g.x, g.y); }
/** Escolta: uno de cada tres se queda junto a las máquinas para que nadie las queme. */
export function escort(sim: Sim, p: Person, a: Army): boolean {
  if (p.id % 3 || a.goal === 'cerco' || p.id === a.general) return false; const l = trainOf(sim, a).filter((m) => m.hp > 0); if (!l.length) return false; const m = l[Math.floor(p.id / 3) % l.length]; if (cheb(p, m) > 2) reachTo(sim, p, m); else p.path = null; return true;
}
/** Ya hay por dónde entrar: se va a la brecha y de ahí a la plaza. */
export function storm(sim: Sim, p: Person, t: Settlement): void {
  if (inside(sim, t, p)) { if (cheb(p, t) > 1 + (p.id % 3)) reachTo(sim, p, t, 1); else p.path = null; return; }
  let b: At | undefined; for (const i of openings(sim, t)) { const q = at(sim, i); if (!b || cheb(p, q) < cheb(p, b)) b = q; } if (b) reachTo(sim, p, b);
}

// ------------------------------------------------------------------ defensa contra las máquinas
/** Máquinas que amenazan una ciudad, de la más peligrosa a la menos: la que ya golpea, la que se acerca, la que tira de lejos. */
export function menaces(sim: Sim, s: Settlement): Machine[] {
  return sim.st.machines.filter((m) => { if (!m.army || m.hp <= 0) return false; const a = sim.st.armies.find((q) => q.id === m.army); return !!a && a.state === 'asedio' && a.target === s.id && gap(sim, s, m) <= 14; }).sort((x, y) => peril(sim, s, y) - peril(sim, s, x) || x.id - y.id);
}
const peril = (sim: Sim, s: Settlement, m: Machine): number => { const g = gap(sim, s, m); return (m.dock >= 0 ? 60 : g <= 1 && !lobs(m) ? 40 : 0) + (lobs(m) ? 12 : 20) - g + (m.work ? -8 : 0) + (m.aim >= 0 ? (1 - (s.holes.find((h) => h.i === m.aim)?.hp ?? 400) / 400) * 10 : 0); };
const WATCH = new WeakMap<Settlement, { t: number; l: Machine[] }>();
/** Lo mismo, calculado una vez por día. */
export const watch = (sim: Sim, s: Settlement): Machine[] => { const c = WATCH.get(s); if (c?.t === sim.tick) return c.l.filter((m) => m.hp > 0); const l = menaces(sim, s); WATCH.set(s, { t: sim.tick, l }); return l; };
/** Sobre un mismo tramo no entran todos: por día alcanzan a tirarle a una máquina tres defensores, y el resto pelea. */
const AIMED = new WeakMap<Machine, { t: number; n: number }>(), FRONT = 3;
/** Desde la muralla, antes que a nadie se le tira a la máquina que la golpea: piedras y aceite de cerca, flechas encendidas de lejos. */
export function pelt(sim: Sim, p: Person, s: Settlement, reach: number): boolean {
  const m = watch(sim, s).find((q) => cheb(p, q) <= reach); if (!m) return false; let c = AIMED.get(m); if (c?.t !== sim.tick) AIMED.set(m, (c = { t: sim.tick, n: 0 })); if (c.n >= FRONT) return false; if (p.cd > 0) return true; c.n++; p.cd = 4; const far = cheb(p, m) > 2;
  // La mitad de los arqueros busca a la dotación: sin gente, la máquina no se mueve.
  if (ranged(p) && (p.id + sim.tick) % 2) { const v = hands(sim, m, 2); if (v.length) { const q = sim.rng.pick(v), roof = m.e === ARIETE || m.e === TORRE ? 0.45 : 1; sim.fx.push({ k: 'flecha', x: p.x, y: p.y, x2: q.x, y2: q.y }); if (sim.rng.chance((0.42 + p.skills[S.COMBAT] / 300) * roof)) { hurt(sim, q, sim.rng.float(12, 24), 'un tiro desde la muralla', p.id); if (q.dead) toll(sim, p, q); } return true; } }
  sim.fx.push({ k: far ? 'fuego' : 'roca', x: p.x, y: p.y, x2: m.x, y2: m.y }); if (sim.rng.chance(far ? 0.4 : 0.6)) hitMachine(sim, m, (far ? 2.2 : 3) * (1 + p.skills[S.COMBAT] / 200), p, far ? 'le prenden fuego con flechas encendidas' : 'le tiran piedras y aceite hirviendo'); return true;
}
/** Torres y balistas de la plaza. `men`: sitiadores a tiro. */
export function batteries(sim: Sim, s: Settlement, def0: Person[], towers: At[]): number {
  const l = watch(sim, s); let used = 0; if (l.length && def0.length) for (const b of towers) { if (sim.tick % 2 || used >= def0.length) continue; const m = l.find((q) => cheb(q, b) <= 11); if (!m || !sim.rng.chance(0.7)) continue; const p = def0[used++]; sim.fx.push({ k: 'fuego', x: b.x, y: b.y, x2: m.x, y2: m.y }); if (sim.rng.chance(0.45 + p.skills[S.COMBAT] / 300)) hitMachine(sim, m, sim.rng.float(4, 9), p, 'le prenden fuego desde una torre'); }
  for (const q of turrets(sim, s)) {
    if (q.work > 0 || q.hp <= 0) continue; const c = def0.filter((p) => cheb(p, q) <= 6); if (q.cd > 0) q.cd--; const m = l.find((o) => cheb(o, q) <= def(q).far), top = l[0];
    if (!m && top && sim.tick % 2 === 0) { const r = findPath(sim.w, q.x, q.y, top.x, top.y, false, 1, 1500), n = r?.length ? at(sim, r[0]) : undefined; if (n && inside(sim, s, n)) { q.x = n.x; q.y = n.y; } continue; }
    if (c.length < 2 || q.cd > 0) continue; q.cd = def(q).every;
    if (m) { sim.fx.push({ k: 'flecha', x: q.x, y: q.y, x2: m.x, y2: m.y }); if (sim.rng.chance(0.55 + c[0].skills[S.COMBAT] / 400)) { q.hits++; hitMachine(sim, m, sim.rng.float(14, 26), c[0], 'un dardo de balista le parte el eje'); } continue; }
    const v = sim.st.armies.filter((a) => a.state === 'asedio' && a.target === s.id).flatMap((a) => a.men.map((id) => sim.person(id))).filter((p): p is Person => !!p && !p.dead && cheb(p, q) <= def(q).far); if (!v.length) continue; const f = sim.rng.pick(v); sim.fx.push({ k: 'flecha', x: q.x, y: q.y, x2: f.x, y2: f.y }); if (sim.rng.chance(0.45)) { q.hits++; hurt(sim, f, sim.rng.float(30, 55), 'un dardo de balista', c[0].id); if (f.dead) toll(sim, c[0], f); }
  } return used;
}

/** Salida: un grupo cruza la puerta para quemar la máquina que está por abrirla. */
export function sallyDay(sim: Sim, s: Settlement, def0: Person[]): void {
  const y = s.sally; if (y) { const m = sim.st.machines.find((q) => q.id === y.m && q.hp > 0 && q.army), up = y.men.filter((id) => { const p = sim.person(id); return p && !p.dead && p.hp > 25 && p.task?.k === 'defender'; }); y.men = up; if (!m || up.length < 2 || sim.tick - y.t > 16) s.sally = null; return; }
  if (s.walls <= 0 || def0.length < 9 || (sim.tick + s.id) % 5) return; const m = watch(sim, s).find((q) => gap(sim, s, q) <= 6); if (!m) return; let foes = 0; sim.pgrid.near(m.x, m.y, 3, (q) => { if (!q.dead && q.army === m.army) foes++; });
  const l = def0.filter((p) => !ranged(p) && p.hp > 65 && p.job !== 'juez' && !manualOf(sim, p)).sort((a, b) => b.skills[S.COMBAT] - a.skills[S.COMBAT] || a.id - b.id).slice(0, Math.min(14, Math.floor(def0.length * 0.4))); if (l.length < 4) return;
  const worst = Math.min(1, ...s.holes.filter((h) => h.hp > 0).map((h) => h.hp / 290)), nerve = l.length >= foes * 0.9 ? 0.5 : worst < 0.5 && l.length >= foes * 0.5 ? 0.3 : 0; if (!nerve || !sim.rng.chance(nerve)) return;
  s.sally = { m: m.id, men: l.map((p) => p.id), t: sim.tick }; for (const p of l) p.path = null; sim.log('batalla', `Salida de ${s.name}: ${l.length} defensores cruzan la puerta para quemar ${the(m)} de ${sim.king(m.k)?.name ?? 'los sitiadores'}.`, 2, { set: s.id, k: [s.kingdom, m.k], who: [l[0].id] });
}
/** Un día de quien salió. Devuelve true mientras dure la salida. */
export function sallyStep(sim: Sim, p: Person, s: Settlement): boolean {
  const y = s.sally; if (!y?.men.includes(p.id)) return false; const m = sim.st.machines.find((q) => q.id === y.m && q.hp > 0); if (!m) return false;
  if (cheb(p, m) <= 1) { if (p.cd <= 0) { p.cd = 2; sim.fx.push({ k: 'fuego', x: p.x, y: p.y, x2: m.x, y2: m.y }); hitMachine(sim, m, 5 + p.skills[S.COMBAT] / 14, p, 'le prenden fuego en una salida'); } return true; }
  if (fightStep(sim, p, s.kingdom, 1)) return true; reachTo(sim, p, m, 1.25); return true;
}
/** Lo que hacen los sitiados cada día además de pelear. */
export function holdDay(sim: Sim, s: Settlement, def0: Person[], foes: Person[]): void { ringNow(sim, s); shore(sim, s, def0.length, foes); sallyDay(sim, s, def0); }
