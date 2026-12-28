import { MOVES, act as hitMove, endFight, hitPerson, pauseOf, spend, sta, startFight, windup, type MoveId } from '../combat/duel';
import { AT, edge, maxLife, out } from '../entities/body';
import { practice } from '../entities/practice';
import { guard } from './fight';
import { act, mkTask, refresh, satisfy } from '../ai/people';
import { crossStep, planCrossing } from '../sea/crossing';
import { follow, goTo, stepToward, walk } from '../ai/move';
import { feedNear, touch } from './touch';
import { ASSIGNABLE } from '../economy/labor';
import { ARMS } from '../entities/gear';
import { fullName, relate } from '../entities/life';
import { SPECIES } from '../entities/species';
import { fightBeast } from '../myth/creatures';
import { partyOf } from '../myth/parties';
import { GOVS } from '../politics/kingdom';
import { hasTech } from '../politics/tech';
import { fightStep } from '../politics/war';
import type { Sim } from '../sim/sim';
import type { Army, Job, Person, Settlement, Task } from '../sim/state';
import { ACTION, lockOf } from './actions';
import { ballotsDay, vote } from './ballots';
import { after, isFoe } from './harm';
import { NO, actor, avatar, dist, manual, say } from './me';
import { arrived } from './meetings';
import { stillDay } from './still';
import type { Args, Avatar, PlayerCommand } from './types';

export const armyOf = (sim: Sim, p: Person): Army | undefined => (p.army ? sim.st.armies.find((a) => a.id === p.army) : undefined);
/** Por qué no se puede jugar con alguien, o ''. */
export function playLock(sim: Sim, p?: Person): string { return !p || p.dead ? 'Elegí a una persona con vida.' : sim.age(p) < SPECIES[p.sp].adult * 0.35 ? `${p.name} todavía es demasiado chico para jugarlo.`.replace('chico', p.sex ? 'chico' : 'chica') : ''; }

export function take(sim: Sim, id: number): void {
  const st = sim.st, old = actor(sim); if (old && st.player) old.fix = st.player.fix as Job | ''; st.player = null; const p = sim.person(id); if (!p || playLock(sim, p)) return;
  st.player = { id, since: sim.tick, dx: 0, dy: 0, goal: null, foe: null, auto: false, loop: null, still: null, cds: {}, fervor: 0, band: [], ballots: [], fix: p.fix, heard: p.set, hp: p.hp, n: 0, log: [] };
  if (ASSIGNABLE.includes(p.job) && p.job !== 'aventurero') p.fix = p.job; if (p.task && p.task.k !== 'preso' && p.task.k !== 'retenido') { p.task = null; p.path = null; }
  const k = sim.kingOf(p); say(sim, `Ahora sos ${fullName(p)}${p.title ? `, ${p.title.toLowerCase()}` : k?.ruler === p.id ? `, ${(p.sex ? GOVS[k.gov].m : GOVS[k.gov].f).toLowerCase()}` : p.job !== 'ninguno' ? `, de oficio ${p.job}` : ''}.`);
}
/** Corta lo que estuviera haciendo. */
export function halt(p: Person, a: Avatar): void { a.goal = null; a.foe = null; a.mv = undefined; a.loop = null; a.still = null; if (p.task && p.task.k !== 'preso' && p.task.k !== 'retenido') p.task = null; p.path = null; }

export function playerCommand(sim: Sim, c: PlayerCommand): void {
  if (c.k === 'jugar') { if (c.id && c.id === sim.st.player?.id) { sim.st.player.auto = false; return; } take(sim, c.id); return; }
  const a = sim.st.player, p = actor(sim); if (!a || !p) return;
  if (c.k === 'piloto') { a.auto = c.on; a.dx = a.dy = 0; halt(p, a); a.band = c.on ? [] : a.band; say(sim, c.on ? `${p.name} vuelve a decidir por su cuenta.` : `Retomás las riendas de ${p.name}.`); return; }
  if (a.auto) return;
  if (c.k === 'andar') { a.dx = Math.sign(c.dx); a.dy = Math.sign(c.dy); if (a.dx || a.dy) halt(p, a); return; }
  if (c.k === 'votar') { vote(sim, c.b, c.v, !!c.habla); return; }
  if (busy(sim, p)) { say(sim, busy(sim, p), false); return; }
  if (c.k === 'tocar') { halt(p, a); reply(sim, touch(sim, p, a, c)); return; }
  start(sim, p, a, c.a, { v: c.v ?? '', x: c.x ?? -1, y: c.y ?? -1, id: c.id ?? 0, on: c.on ?? '' });
}
const busy = (sim: Sim, p: Person): string => (p.jail > sim.tick ? 'Estás en la cárcel: hasta cumplir la condena no podés hacer nada.' : p.held > sim.tick ? 'Te tienen retenido contra tu voluntad.' : p.exp ? (sim.st.fleets.some((f) => f.id === p.exp) ? 'Vas embarcado en una flota: manda su capitán.' : 'Vas con una expedición colonizadora: la lleva quien la guía.') : '');
const reply = (sim: Sim, s: string) => { if (s) say(sim, s.startsWith(NO) ? s.slice(1) : s, !s.startsWith(NO)); };
export function start(sim: Sim, p: Person, a: Avatar, id: string, args: Args, again = false): boolean {
  const d = ACTION(id); if (!d || !d.show(sim, p)) return false; const why = lockOf(sim, p, d); if (why) { say(sim, why, false); a.loop = null; return false; }
  if (d.aim && d.range && (args.x < 0 || dist(p, args.x, args.y) > d.range)) { say(sim, args.x < 0 ? d.ask ?? 'Hay que señalar un lugar.' : 'Está demasiado lejos.', false); return false; }
  if (!again && !d.keep && !d.id.startsWith('orden-')) halt(p, a); const s = d.run(sim, p, args), ok = !s.startsWith(NO);
  if (ok) { if (d.cd) a.cds[d.id] = sim.tick; if (d.mana) p.mana = Math.max(0, p.mana - d.mana); if (!d.keep) a.loop = d.loop ? { a: id, args: { ...args }, again: false } : again ? a.loop : null; if (!again) reply(sim, s); } else { if (!d.keep) a.loop = null; reply(sim, again ? `${s.slice(1)} Dejás la tarea.` : s); } return ok;
}

// ------------------------------------------------------------------ un día del personaje
/** Mueve al personaje. Devuelve false cuando le toca decidir a la IA: piloto automático, cárcel, o tropa que sigue a su superior. */
export function playerDay(sim: Sim, p: Person): boolean {
  const a = sim.st.player; if (!a || a.id !== p.id) return false; ballotsDay(sim); if (a.auto) return false;
  if (p.jail > sim.tick || p.held > sim.tick || p.exp || p.task?.k === 'preso' || p.task?.k === 'retenido') { a.dx = a.dy = 0; a.goal = null; a.foe = null; a.loop = null; a.still = null; return false; }
  const s = sim.sett(p.set); if (!s && p.set) { p.set = 0; p.home = 0; p.job = 'ninguno'; p.task = null; } const h = armyOf(sim, p), boss = h?.general === p.id; if (p.army && !h) { p.army = 0; p.unit = 0; }
  upkeep(sim, p, a, s); if (h?.state === 'reunion' && !a.dx && !a.dy && !a.goal && !a.foe && !p.task) return false;
  const sail = hasTech(sim.kingOf(p), 'navegacion'), fast = !!a.run && sta(p) > 6, pace = (p.army ? 0.85 : 1.25) * (fast ? 1.6 : 1), puff = () => { if (fast) { spend(p, 3.6); practice(sim, p, 'velocidad', 0.03); if (sta(p) <= 6) say(sim, 'Te quedaste sin aliento.', false); } };
  // Si lo atacan mientras no hace otra cosa urgente, se planta.
  if (p.fight && p.fight.foe && !a.foe && !p.fight.flee && a.duel !== p.fight.foe) { const q = sim.person(p.fight.foe); if (q) { a.duel = q.id; a.cds.defensa = q.id; say(sim, `${fullName(q)} te ataca${p.fight.why ? `: ${p.fight.why}` : ''}.`, false); if (!a.dx && !a.dy && !a.goal) { halt(p, a); a.foe = { on: 'persona', id: q.id }; } } }
  // En pleno cruce del mar va con su hueste: camina al muelle, y a bordo lo lleva el barco.
  if (h?.sea && (!sim.regions()[sim.idx(p.x, p.y)] || (!a.dx && !a.dy && !a.foe))) { a.dx = a.dy = 0; crossStep(sim, p, h); return true; }
  if (a.dx || a.dy) { if (p.task) halt(p, a); p.path = null; puff(); stepToward(sim, p, p.x + a.dx, p.y + a.dy, pace); return true; }
  if (a.foe) { chase(sim, p, a); return true; }
  if (a.still) { stillDay(sim, p, a, s); return true; }
  if (p.task) { const t = p.task; act(sim, p, t, s); if (!p.dead && !p.task) ended(sim, p, a, t); return true; }
  if (a.goal) {
    if (h && h.state !== 'retirada' && fightStep(sim, p, h.kingdom, 1)) return true;
    if (h && boss) { const r = sim.regions(), x = r[sim.idx(p.x, p.y)], y = r[sim.idx(a.goal.x, a.goal.y)]; if (x && y && x !== y) { const no = planCrossing(sim, h, a.goal.x, a.goal.y); say(sim, no ? `No se puede cruzar el mar: ${no}.` : 'La hueste va a embarcar.', !no); if (no) a.goal = null; return true; } }
    if (!p.path) { if (dist(p, a.goal.x, a.goal.y) === 0) { a.goal = null; return true; } if (!goTo(sim, p, a.goal.x, a.goal.y, sail)) { say(sim, 'No hay camino hasta ahí.', false); a.goal = null; return true; } }
    puff(); const r = walk(sim, p, pace); if (r) { a.goal = r < 0 ? a.goal : null; p.path = null; } return true;
  }
  if (a.loop && !p.army) {
    if (p.energy < 14 && ACTION(a.loop.a)?.id !== 'descansar') { const l = a.loop; if (rest(sim, p)) { say(sim, 'Paraste a descansar. Después seguís.'); a.loop = l; return true; } }
    const l = a.loop; if (l.again) { l.args.x = l.args.y = -1; } start(sim, p, a, l.a, l.args, true); return true;
  }
  if (h && boss) { if (h.state !== 'retirada') { if (fightStep(sim, p, h.kingdom, 3)) return true; } else { const q = sim.sett(h.from) ?? s; if (q) a.goal = { x: q.x, y: q.y }; } if (h.state === 'golpe') { const c = sim.sett(sim.king(h.kingdom)?.capital ?? 0); if (c) a.goal = { x: c.x, y: c.y }; } return true; }
  if (p.army) return false; // Sin orden propia, se marcha con la columna.
  const g = partyOf(sim, p); if (g && g.goal !== 'descanso') return false;
  if (sim.st.creatures.length && fightBeast(sim, p, 2)) return true;
  if ((p.hunger > 62 || p.thirst > 70) && (sim.tick + p.id) % 4 === 0 && satisfy(sim, p, s)) return true;
  p.energy = Math.min(100, p.energy + 0.6); return true;
}
/** Lo elemental corre solo: come y bebe cuando tiene con qué a mano. */
function upkeep(sim: Sim, p: Person, a: Avatar, s?: Settlement): void {
  if (p.hp < a.hp - 9 && sim.tick - (a.cds.herida ?? -99) > 12) { a.cds.herida = sim.tick; say(sim, p.hp < maxLife(p) * 0.35 ? `Estás muy malherid${p.sex ? 'o' : 'a'}: alejate o te matan.` : 'Te hirieron.', false); } a.hp = p.hp;
  if (p.magic && p.mana < p.gift) p.mana = Math.min(p.gift, p.mana + 0.35 * (1 + edge(p, AT.SAB))); if (p.energy < 0) p.energy = 0; if (a.fervor > 0 && sim.tick % 10 === 0) a.fervor = Math.max(0, a.fervor - 1);
  if (p.party < 0) { p.hunger = Math.min(p.hunger, 30); p.thirst = Math.min(p.thirst, 30); } if (p.army || p.party > 0) p.thirst = Math.min(p.thirst, 40);
  if (s && (p.hunger > 55 || p.thirst > 55) && dist(p, s.x, s.y) <= s.radius) refresh(p, s); else if (p.thirst > 50 || p.hunger > 62) feedNear(sim, p);
  if (a.heard !== p.set) { a.heard = p.set; if (s) say(sim, `Ahora vivís en ${s.name}.`); }
}
export function rest(sim: Sim, p: Person): boolean { const b = p.home ? sim.buildings.get(p.home) : undefined, s = sim.sett(p.set), x = b?.x ?? (s && dist(p, s.x, s.y) < 30 ? s.x : p.x), y = b?.y ?? (s && dist(p, s.x, s.y) < 30 ? s.y : p.y); if (!goTo(sim, p, x, y)) return false; p.task = mkTask('descansar', x, y); return true; }
/** Terminó una tarea: cuenta qué salió de ella y, si estaba en bucle, sigue. */
function ended(sim: Sim, p: Person, a: Avatar, t: Task): void {
  if (t.k === 'socializar') { const s = arrived(sim, p, t); if (s) reply(sim, s); } else if (t.k === 'rezar') say(sim, 'Rezaste en calma. Te sentís mejor.'); else if (t.k === 'comerciar' && !a.loop) say(sim, 'Volviste del viaje de comercio.');
  if (a.loop && t.k !== 'comer' && t.k !== 'beber' && t.k !== 'descansar' && t.k !== 'forrajear') a.loop.again = true;
}
/** Persigue y golpea hasta que caiga o se escape. */
function chase(sim: Sim, p: Person, a: Avatar): void {
  const f = a.foe!, step = (x: number, y: number) => { if (p.path) { walk(sim, p, 1.25); return; } if (!stepToward(sim, p, x, y, 1.25) && sim.tick % 3 === 0) goTo(sim, p, x, y); };
  if (f.on === 'criatura') { const c = sim.st.creatures.find((q) => q.id === f.id && q.hp > 0); if (!c) { a.foe = null; return; } if (dist(p, c.x, c.y) > 26) { a.foe = null; say(sim, 'Se te escapó.', false); return; } if (dist(p, c.x, c.y) > 12) { step(c.x, c.y); return; } guard(sim, p); const g = p.fight!; if (g.wind) { if (g.wind > sim.tick) return; g.wind = undefined; p.cd = 0; } else if (a.mv === 'fuerte' && p.cd <= 0 && dist(p, c.x, c.y) <= Math.max(1, ARMS[p.arm].reach)) { g.wind = sim.tick + 3; return; } else if (!a.mv && (g.until ?? 0) >= sim.tick) return; const m = MOVES[(a.mv as MoveId) ?? 'golpe'] ?? MOVES.golpe; if (p.cd <= 0 && dist(p, c.x, c.y) <= Math.max(1, ARMS[p.arm].reach)) a.mv = undefined; if (!fightBeast(sim, p, 14, c.id, step, m)) { a.foe = null; say(sim, 'Es demasiado para vos: hace falta saber pelear, o ir con una partida o un ejército.', false); } return; }
  const q = sim.person(f.id); if (!q || q.dead || q === p) { a.foe = null; return; } const d = dist(p, q.x, q.y); if (d > 26) { a.foe = null; say(sim, `${q.name} se te escapó.`, false); return; }
  // La pelea se abre al acercarse. Si el otro se rinde o se va, se cierra sola.
  if (!p.fight || p.fight.foe !== q.id) { if (a.duel === q.id && !q.army && !q.exp) { a.foe = null; a.duel = undefined; say(sim, d > 5 ? `${q.name} huyó.` : `${q.name} se rinde.`); return; } if (d <= 9) { const helpless = out(sim, q); if (q.army || q.exp) p.fight = { foe: q.id, to: 'muerte', t: sim.tick, last: sim.tick, why: 'la guerra', first: 1 }; else startFight(sim, p, q, helpless || isFoe(sim, p, q) ? 'muerte' : 'sangre', 'una pelea'); a.duel = q.id; } }
  const g = p.fight, hp = q.hp, z = a.z ?? -1; if (g) g.last = sim.tick; if (g?.wind) { if (g.wind > sim.tick) return; windup(sim, p, q, z); landed(sim, p, q, a, hp); return; }
  if (d > Math.max(1, ARMS[p.arm].reach)) { step(q.x, q.y); return; } p.path = null; if (p.cd > 0 || !g) return; if (!a.mv && (g.until ?? 0) >= sim.tick) return;
  if (out(sim, q) && g.to !== 'muerte') { endFight(sim, p, q, 'vencido'); a.foe = null; a.duel = undefined; say(sim, `${fullName(q)} queda sin sentido. Podés irte, atender sus heridas o atacar de nuevo para rematar.`); return; }
  hitMove(sim, p, q, (a.mv as MoveId) ?? 'golpe', z); a.mv = undefined; landed(sim, p, q, a, hp);
}
function landed(sim: Sim, p: Person, q: Person, a: Avatar, hp: number): void {
  if (q.dead) { a.foe = null; a.duel = undefined; p.fight = undefined; say(sim, `${fullName(q)} cayó por tu mano.`); } if (q.dead || q.hp < hp) { if (a.cds.defensa === q.id) { if (!q.dead) relate(q, p.id, -10); } else after(sim, p, q); }
}

// ------------------------------------------------------------------ séquito
/** Quien sigue al personaje: camina con él y pelea contra lo que él ataque. */
export function bandStep(sim: Sim, p: Person): boolean {
  const a = sim.st.player; if (!a || !a.band.includes(p.id)) return false; const me = actor(sim), out = () => { a.band = a.band.filter((q) => q !== p.id); return false; };
  if (!me || !avatar(sim) || p.army || p.exp || p.party || p.jail > sim.tick || p.held > sim.tick || manual(sim, p.id) || dist(p, me.x, me.y) > 40) return out(); const s = sim.sett(p.set); p.task = null;
  if (s && (p.hunger > 45 || p.thirst > 45) && dist(p, s.x, s.y) <= s.radius) refresh(p, s); else if (p.hunger > 60 || p.thirst > 50) feedNear(sim, p); if (p.hunger > 96 || p.hp < 18) return out();
  if (p.energy < 30) p.energy++; const step = (x: number, y: number) => { p.path = null; stepToward(sim, p, x, y, 1.2); };
  if (a.foe?.on === 'criatura' && fightBeast(sim, p, 9, a.foe.id, step)) return true; if (sim.st.creatures.length && fightBeast(sim, p, 5, 0, step)) return true;
  if (a.foe?.on === 'persona') { const q = sim.person(a.foe.id); if (q && !q.dead && q !== p && dist(p, q.x, q.y) < 9) { if (dist(p, q.x, q.y) > Math.max(1, ARMS[p.arm].reach)) step(q.x, q.y); else if (p.cd <= 0) { p.cd = pauseOf(p); hitPerson(sim, p, q, MOVES.golpe); } return true; } }
  const k = sim.kingOf(p); if (k && fightStep(sim, p, k.id, 6)) return true;
  follow(sim, p, me, 1 + (p.id % 3)); return true;
}
