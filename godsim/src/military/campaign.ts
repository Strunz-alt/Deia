import { yieldGates } from '../siege/walls';
import { TPY } from '../core/calendar';
import { AT, attrBase, needsCare, treat } from '../entities/body';
import { cavalry, ranged } from '../entities/gear';
import { fullName, relate } from '../entities/life';
import { foundSettlement } from '../economy/expansion';
import { take } from '../economy/storage';
import { prose } from '../history/prose';
import { has } from '../law/legal';
import { fealty, launch } from '../politics/command';
import { wallLevel } from '../politics/defense';
import { led } from '../player/me';
import { retreat } from '../politics/war';
import type { Sim } from '../sim/sim';
import { P, R, S, type Army, type Camp, type Kingdom, type Person, type Settlement, type Unit, type War } from '../sim/state';
import { B, isFresh, walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { disburse } from './chest';
import { skyAt } from './sky';
import { payBands } from './bands';
import { meet } from './orders';
import { TAL, friction, officers, talents, temper } from './leaders';
import { ROLE, WAYS, type Goal } from './tables';
import { clamp, docOf, living, present } from './units';

/** La campaña: qué se busca, qué se sabe del enemigo, con qué se come y se tira, dónde se duerme y hasta cuándo aguanta la tropa. */
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const tell = (sim: Sim, a: Army, s: string): void => { a.log.push({ t: sim.tick, s: prose(s) }); if (a.log.length > 40) a.log.shift(); };
const craft = (units: Unit[], c: string): Unit[] => units.filter((u) => ROLE[u.role]?.craft === c);

// ------------------------------------------------------------------ estrategia
/** Con qué objetivo sale una hueste. Decide quien manda, con lo que cree saber del enemigo. */
export function strategy(sim: Sim, k: Kingdom, w: War, target: Settlement, gen: Person, n: number, engine: number): { goal: Goal; why: string } {
  const T = talents(sim, gen), t = temper(gen), d = docOf(k), foes = w.a.includes(k.id) ? w.d : w.a, off = 1 + sim.rng.bell() * (1 - T[TAL.REC] / 110) * 0.8, def = Math.max(3, target.adults * 0.32 * off), wall = target.walls > 0 ? wallLevel(target) : 0, base = sim.sett(k.capital)!;
  const known = sim.st.armies.find((a) => foes.includes(a.kingdom) && a.state !== 'retirada' && sim.person(a.general) && sim.livingSetts(k.id).some((s) => cheb(s, sim.person(a.general)!) < 26)), est = known ? known.men.length * off : 0, r = n / def, rich = base.stock[R.FOOD] > base.pop * 1.2;
  const l: [Goal, number, string][] = [
    ['asalto', 0.5 + Math.min(0.5, (r - 1) * 0.3) - wall * 0.14 + engine * 0.12 + (t[4] - 50) / 300, wall ? 'hay gente y máquinas para romper la muralla' : 'la plaza no tiene con qué frenarlos'],
    ['cerco', wall ? 0.28 + wall * 0.13 + (T[TAL.PLA] - 50) / 250 + (t[5] - 50) / 300 + d.camp * 0.05 + (rich ? 0.08 : -0.15) : -1, 'la muralla costaría demasiada sangre y el hambre hace el mismo trabajo'],
    ['correria', 0.12 + (d.id === 'guerrilla' || d.id === 'estepa' ? 0.4 : 0) + (r < 0.7 ? 0.35 : 0) + (rich ? 0 : 0.2) + (d.id === 'tribal' ? 0.12 : 0) - (has(k, 'derecho_guerra') ? 0.4 : 0) - (wall ? 0.45 : 0), r < 0.7 ? 'son muy pocos para tomarla, pero alcanzan para vaciarle los campos' : 'el reino necesita comida y el enemigo la tiene'],
    ['campal', known ? 0.32 + (n / Math.max(1, est) - 1) * 0.5 + (t[0] - 50) / 250 : -1, 'el ejército enemigo está cerca y vencerlo abre todas las puertas'],
    ['corte', known && known.food < known.men.length * 2.5 ? 0.3 + (T[TAL.LOG] - 40) / 200 + (d.id === 'guerrilla' ? 0.25 : 0) : -1, 'el enemigo come de lo que le mandan: sin convoyes se deshace solo'],
  ]; const lean = k.mil.bent; for (const q of l) { if (q[1] > -1) q[1] += (k.mil.war ? WAYS[k.mil.war.way].goals[q[0]] ?? 0 : 0) + sim.rng.bell() * 0.12 + (lean === 'ataque' && (q[0] === 'asalto' || q[0] === 'campal') ? 0.12 : lean === 'defensa' && q[0] !== 'asalto' ? 0.1 : 0); } l.sort((a, b) => b[1] - a[1]); return { goal: l[0][0], why: l[0][2] };
}
/** Cambia el objetivo en marcha: quien juega o quien manda. */
export function setGoal(sim: Sim, a: Army, goal: Goal, why: string): void { a.goal = goal; a.why = why; if (goal !== 'campal' && goal !== 'corte' && !a.aid) a.post = undefined; const g = sim.person(a.general); if (g) g.path = null; tell(sim, a, `Nuevo objetivo: ${why}.`); }

/** Lo que se carga antes de salir: flechas y vendas. */
export function kit(a: Army, base: Settlement, men: Person[]): void { const bows = men.filter(ranged).length, wood = take(base, R.WOOD, Math.min(base.stock[R.WOOD] * 0.3, bows * 0.5)); a.ammo = Math.round(bows * 6 + wood * 22); a.med = Math.round(4 + take(base, R.CLOTH, Math.min(base.stock[R.CLOTH] * 0.3, men.length * 0.08)) * 6); }
/** Paso de la columna: manda el más lento, pesan el hambre y el camino abierto. */
export const marchPace = (a: Army, units: Unit[]): number => { let v = 1.3; for (const u of units) v = Math.min(v, ROLE[u.role]?.pace ?? 1); return (units.length ? v : 1) * (a.dry > 5 ? 0.82 : 1) * (a.engine > 2 ? 0.82 : a.engine ? 0.9 : 1); };
/** El barro, la nieve y la tormenta frenan a cualquiera. */
export const skyPace = (sim: Sim, a: Army): number => { const g = sim.person(a.general); return g ? skyAt(sim, g.x, g.y).pace : 1; };

/** Lo que cuesta por mes, sobre el sueldo común, la tropa que se hace pagar aparte. */
export const extraCost = (sim: Sim, units: Unit[]): number => units.reduce((n, u) => n + (u.corps || u.dead ? 0 : (ROLE[u.role]?.cost ?? 0) * present(sim, u).length), 0);
function extraPay(sim: Sim, a: Army, k: Kingdom, units: Unit[]): void {
  for (const u of units) { const c = u.corps ? 0 : ROLE[u.role]?.cost ?? 0, l = c ? present(sim, u) : []; if (!l.length) continue; if (!disburse(sim, k, l, c, 'sobresueldos')) { if (u.mor > 40) tell(sim, a, `${u.name} no recibe el sobresueldo que le prometieron.`); u.mor = clamp(u.mor - 5); } }
}

// ------------------------------------------------------------------ exploración
/** Busca al ejército enemigo más cercano. Lo que se sabe envejece, y quien explora mal cuenta mal. */
export function recon(sim: Sim, a: Army, gen: Person, units: Unit[]): void {
  const T = talents(sim, gen), sc = craft(units, 'vista'), eye = units.length ? Math.max(0, ...units.map((u) => sim.units.get(sim.units.get(u.up)?.up ?? 0)?.staff[0] ?? 0).map((id) => { const p = sim.person(id); return p && p.army === a.id ? attrBase(p, AT.PER) / 12 : 0; })) : 0, reach = (14 + sc.length * 7 + eye + T[TAL.REC] / 12) * skyAt(sim, gen.x, gen.y).see;
  let best: Army | undefined, bd = reach; for (const o of sim.st.armies) if (o !== a && sim.atWar(o.kingdom, a.kingdom)) { const g = sim.person(o.general); if (!g) continue; const hide = sim.w.trees[sim.idx(g.x, g.y)] > 100 ? 0.55 : 1, d = cheb(g, gen) / hide; if (d < bd) { bd = d; best = o; } }
  if (!best) { if (a.eyes && (sim.tick - a.eyes.t > 60 || !sim.st.armies.some((o) => o.id === a.eyes!.id))) a.eyes = null; return; }
  const g = sim.person(best.general)!, err = (1 - T[TAL.REC] / 120) * (sc.length ? 0.4 : 1) * (0.3 + bd / reach), n = Math.max(1, Math.round(best.men.length * (1 + sim.rng.bell() * err))); if (a.eyes?.id !== best.id) { const e = n / best.men.length; tell(sim, a, `${sc.length ? 'Los exploradores' : 'Unos pastores'} avisan de una hueste de ${sim.king(best.kingdom)?.name ?? 'el enemigo'}: unos ${n}.`); if (e > 1.4 || e < 0.6) tell(sim, a, 'El informe resultará equivocado.'); }
  // Con gente que mire de cerca se sabe también de qué están hechos y qué hay detrás.
  const seen = sc.length > 0 || bd < 9; let bow = 0, cav = 0; if (seen) { for (const id of best.men) { const p = sim.person(id); if (p) { if (ranged(p)) bow++; if (cavalry(p)) cav++; } } const m = best.men.length, fuzz = () => 1 + sim.rng.bell() * err; bow = Math.max(0, Math.min(1, (bow / m) * fuzz())); cav = Math.max(0, Math.min(1, (cav / m) * fuzz())); }
  if (seen && a.eyes?.bow === undefined) tell(sim, a, `Lo que alcanzan a ver: ${cav > 0.3 ? 'muchos jinetes' : cav > 0.08 ? 'algunos jinetes' : 'casi todos a pie'}${bow > 0.35 ? ', tiradores de sobra' : bow > 0.1 ? ', algunos tiradores' : ''}.`);
  a.eyes = { id: best.id, n, t: sim.tick, x: g.x, y: g.y, ...(seen ? { bow, cav } : a.eyes?.id === best.id && a.eyes.bow !== undefined ? { bow: a.eyes.bow, cav: a.eyes.cav } : {}) };
}
/** Persigue el objetivo cuando no es una ciudad: ir por el ejército enemigo o ponerse en su camino de víveres. */
export function chase(sim: Sim, a: Army, gen: Person): void {
  if ((a.goal !== 'campal' && a.goal !== 'corte') || a.aid || led(sim, a) || a.state !== 'marcha') return; let e = a.eyes;
  if (!e || sim.tick - e.t > 40) { const o = sim.st.armies.find((q) => sim.atWar(q.kingdom, a.kingdom) && q.state !== 'retirada'), g = o && sim.person(o.general); if (!o || !g || sim.tick - a.since > TPY) { setGoal(sim, a, 'asalto', 'no hay ejército enemigo a la vista, así que marchan sobre la ciudad'); return; } e = { id: o.id, n: o.men.length, t: sim.tick - 41, x: g.x + sim.rng.int(9) - 4, y: g.y + sim.rng.int(9) - 4 }; if (!inMap(sim.w, e.x, e.y) || !walkable(sim.w.biome[sim.idx(e.x, e.y)])) return; }
  let x = e.x, y = e.y; if (a.goal === 'corte') { const o = sim.st.armies.find((q) => q.id === e!.id), h = o && sim.sett(o.from); if (h) { x = Math.round(e.x + (h.x - e.x) * 0.4); y = Math.round(e.y + (h.y - e.y) * 0.4); if (!walkable(sim.w.biome[sim.idx(x, y)])) { x = e.x; y = e.y; } } }
  if (!a.post || cheb(a.post, { x, y }) > 4) { a.post = { x, y }; gen.path = null; }
}

// ------------------------------------------------------------------ campamentos, caminos y puentes
const WORK = [24, 70, 160]; export const CAMP_NAMES = ['un vivac', 'un foso y un terraplén', 'una empalizada', 'un campamento con torres'];
export const campOf = (sim: Sim, a: Army): Camp | undefined => (a.camp ? sim.st.camps.find((c) => c.id === a.camp) : undefined);
/** Nivel de abrigo que tiene ahora un ejército. */
export const shelter = (sim: Sim, a: Army): number => { const c = campOf(sim, a), g = c && sim.person(a.general); return c && g && cheb(c, g) <= 5 ? c.lvl : 0; };
function campDay(sim: Sim, a: Army, k: Kingdom, gen: Person, men: Person[], units: Unit[]): void {
  const d = docOf(k), eng = craft(units, 'obra').length, max = Math.min(3, d.camp + (eng ? 1 : 0)); let c = campOf(sim, a); if (c && cheb(c, gen) > 8) { a.camp = 0; c = undefined; } if (!max || a.bat) return; const halt = a.state === 'asedio' || (a.state === 'marcha' && !!a.post && cheb(a.post, gen) <= 2); if (!halt) return;
  if (!c) { if (sim.tick - a.since < 3) return; c = sim.st.camps.find((q) => !q.dead && q.kingdom === k.id && cheb(q, gen) <= 6); if (!c) { const s = sim.sett(a.target), i = sim.idx(gen.x, gen.y); if (sim.w.bld[i] || (s && cheb(s, gen) < 3)) return; c = { id: sim.id(), kingdom: k.id, name: `Campamento de ${gen.name}`, x: gen.x, y: gen.y, lvl: 0, prog: 0, born: sim.tick, last: sim.tick, dead: 0, by: gen.id }; sim.st.camps.push(c); } else tell(sim, a, `Vuelven a ocupar el ${c.name[0].toLowerCase()}${c.name.slice(1)}.`); a.camp = c.id; }
  c.last = sim.tick; if (c.lvl >= max) return; const skill = 0.5 + talents(sim, gen)[TAL.PLA] / 100; c.prog += (men.length / 10) * skill * (eng ? 2 : 1);
  if (c.prog < WORK[c.lvl]) return; if (c.lvl) { let need = c.lvl * 60; const w = sim.w; for (let y = c.y - 7; y <= c.y + 7 && need > 0; y++) for (let x = c.x - 7; x <= c.x + 7 && need > 0; x++) if (inMap(w, x, y)) { const i = sim.idx(x, y), n = Math.min(w.trees[i], need); if (n > 0) { w.trees[i] -= n; need -= n; sim.touch(i); } } if (need > c.lvl * 40) { c.prog = WORK[c.lvl]; return; } }
  c.prog = 0; c.lvl++; tell(sim, a, `Levantan ${CAMP_NAMES[c.lvl]}.`); if (c.lvl === 3) sim.log('guerra', `La hueste de ${k.name} termina ${c.name.replace('Campamento', 'el campamento')}, con torres y empalizada.`, 1, { x: c.x, y: c.y, k: [k.id], who: [gen.id] });
}
/** Las tropas con ingenieros abren camino por donde pasan y tienden puentes con la madera de la orilla. */
function pave(sim: Sim, a: Army, k: Kingdom, gen: Person, men: Person[], units: Unit[]): void {
  if (a.state !== 'marcha' || men.length < 16 || !(docOf(k).road || craft(units, 'obra').length)) return; const w = sim.w, i = sim.idx(gen.x, gen.y); if (w.road[i] || w.bld[i] || w.crop[i] || !walkable(w.biome[i]) && w.biome[i] !== B.RIVER) return; const own = sim.setts.get(w.owner[i]); if (own && own.kingdom !== k.id) return;
  if (w.biome[i] === B.RIVER) { let need = 50; for (let dy = -5; dy <= 5 && need > 0; dy++) for (let dx = -5; dx <= 5 && need > 0; dx++) if (inMap(w, gen.x + dx, gen.y + dy)) { const j = sim.idx(gen.x + dx, gen.y + dy), n = Math.min(w.trees[j], need); if (n) { w.trees[j] -= n; need -= n; sim.touch(j); } } if (need > 0) return; w.road[i] = 1; sim.touch(i); tell(sim, a, 'Tienden un puente de madera.'); return; }
  w.traffic[i] = Math.min(60000, w.traffic[i] + 34); if (w.traffic[i] > 70) { w.road[i] = 1; w.trees[i] = 0; w.berry[i] = 0; sim.touch(i); }
}
/** Mensual: los campamentos vacíos se pudren. */
export function campsMonth(sim: Sim): void { for (const c of sim.st.camps) if (!c.dead && sim.tick - c.last > TPY * (0.5 + c.lvl) && !sim.st.armies.some((a) => a.camp === c.id)) { if (c.lvl > 1) { c.lvl--; c.last = sim.tick - TPY; } else c.dead = sim.tick; } if (sim.st.camps.some((c) => c.dead && sim.tick - c.dead > TPY)) sim.st.camps = sim.st.camps.filter((c) => !c.dead || sim.tick - c.dead <= TPY); }
/** Al irse, algunos veteranos pueden quedarse: un campamento viejo en tierra de nadie se vuelve pueblo. */
export function rootCamp(sim: Sim, a: Army, sure = false): Settlement | null {
  const c = campOf(sim, a), k = sim.king(a.kingdom); if (!c || !k || c.lvl < 2 || a.men.length < 30) return null; const i = sim.idx(c.x, c.y); if (sim.w.owner[i] || sim.w.bld[i] || sim.st.people.length >= sim.st.popCap || sim.livingSetts().some((s) => cheb(s, c) < 18) || (!sure && (sim.st.off.includes('colonias') || !sim.rng.chance(0.35)))) return null;
  const l = a.men.map((id) => sim.person(id)!).filter((p) => p && p.id !== a.general && !p.rank && !p.spouse && p.id !== k.ruler), pick = [...l.filter((p) => p.sex).slice(0, 6), ...l.filter((p) => !p.sex).slice(0, 6)]; if (pick.length < 6) return null;
  const s = foundSettlement(sim, c.x, c.y, pick[0], k.id, a.from), ids = new Set(pick.map((p) => p.id)), food = Math.min(a.food * 0.5, 40); a.food -= food; s.stock[R.FOOD] += food + 6; s.stock[R.WOOD] += 12; for (const p of pick) { const u = sim.squad.get(p.id); if (u) { u.men = u.men.filter((q) => q !== p.id); sim.squad.delete(p.id); } p.army = 0; p.unit = 0; p.set = s.id; p.home = 0; p.path = null; p.task = null; p.job = 'ninguno'; sim.bio(p, `Dejó las armas y se quedó a vivir en ${s.name}, donde había acampado.`); }
  a.men = a.men.filter((id) => !ids.has(id)); c.dead = sim.tick; a.camp = 0; sim.log('fundacion', `${s.name} nace del ${c.name[0].toLowerCase()}${c.name.slice(1)}: ${pick.length} veteranos de ${k.name} se quedan a vivir donde habían montado la empalizada.`, 3, { set: s.id, k: [k.id], who: [pick[0].id] }); return s;
}

// ------------------------------------------------------------------ logística y ánimo
/** Cada cinco días: agua, vendas, enfermedad, desertores, paga de mercenarios y motines. */
export function logistics(sim: Sim, a: Army, k: Kingdom, gen: Person, men: Person[], units: Unit[], fed: boolean): void {
  const { rng } = sim, T = talents(sim, gen), roof = shelter(sim, a); a.dry = fed ? Math.max(0, a.dry - 5) : a.dry + 5; if (a.dry === 5) tell(sim, a, 'Se acaban los víveres: la tropa empieza a pasar hambre.');
  // Agua: en el desierto, lejos de ríos y lagos, cada jornada cuesta.
  if (sim.w.biome[sim.idx(gen.x, gen.y)] === B.DESERT) { let wet = false; for (let y = -6; y <= 6 && !wet; y++) for (let x = -6; x <= 6; x++) if (inMap(sim.w, gen.x + x, gen.y + y) && isFresh(sim.w.biome[sim.idx(gen.x + x, gen.y + y)])) { wet = true; break; } if (!wet) { a.morale -= 1; for (const p of men) if (rng.chance(0.12)) p.hp = Math.max(12, p.hp - 5); if (rng.chance(0.1)) tell(sim, a, 'No hay agua cerca. Los más débiles se caen en la marcha.'); } }
  // Médicos: vendan a los peores heridos mientras queden vendas.
  let doc: Person | undefined, ds = -1; for (const p of men) { const v = (p.xp['médico'] ?? 0) / 20 + (p.sk?.medicina ?? 0) + p.skills[S.LORE] * 0.3; if (v > ds) { ds = v; doc = p; } } if (doc && a.med > 0 && !a.bat) { let n = 2 + Math.floor(ds / 25); for (const p of men) { if (n <= 0 || a.med <= 0) break; if (needsCare(p) > 12) { treat(sim, doc, p, Math.min(60, ds)); a.med--; n--; } } }
  // Un sitio largo sin letrinas ni foso enferma a la gente.
  if (a.state === 'asedio' && sim.tick - a.since > 30 && rng.chance(0.1 * (1 - roof * 0.28) * (1.3 - T[TAL.LOG] / 100))) { let n = 0; for (const p of men) if (rng.chance(0.06)) { p.hp = Math.max(8, p.hp - 14 - rng.int(12)); n++; } if (n) { a.morale -= 1.5; tell(sim, a, `Fiebres en el campamento: ${n} ${n === 1 ? 'enfermo' : 'enfermos'}.`); } }
  if (a.dry > 5) { for (const u of units) { u.disc = clamp(u.disc - 0.8); u.fat = clamp(u.fat + 4); } if (rng.chance(0.3)) for (const p of men) if (rng.chance(0.08)) p.wear = Math.min(95, (p.wear ?? 0) + 12); }
  // Desertores: los que menos quieren al reino se van primero, y más si nadie los cuida.
  if ((a.dry > 5 || a.morale < 34) && !led(sim, a)) { let n = 0; for (const u of units) { const l = present(sim, u); if (l.length < 4) continue; for (const p of l) if (p.id !== a.general && p.id !== u.lead && p.loyal + u.coh * 0.4 + u.disc * 0.2 < 46 + a.dry * 0.8 && rng.chance(0.1)) { quit(p); n++; } if (n) u.coh = clamp(u.coh - 1); } if (n) { a.men = a.men.filter((id) => sim.person(id)?.army === a.id); tell(sim, a, `Desertan ${n} en la noche.`); } }
  if (sim.tick % 10 < 5) { payBands(sim, a, k, gen, units, (t) => tell(sim, a, t)); extraPay(sim, a, k, units); }
  if (a.state === 'marcha' || a.state === 'asedio') mutiny(sim, a, k, gen, men);
}
const quit = (p: Person): void => { p.army = 0; p.unit = 0; p.path = null; p.task = null; };
/** Motín: hambre, sueldos atrasados y un jefe al que nadie quiere. Termina en otro general, en la vuelta a casa o en una marcha contra la capital. */
export function mutiny(sim: Sim, a: Army, k: Kingdom, gen: Person, men: Person[], sure = false): '' | 'depuesto' | 'vuelta' | 'golpe' {
  const owed = men.reduce((s, p) => s + Math.min(12, p.unpaid), 0) / Math.max(1, men.length), heat = (a.dry > 10 ? 0.3 : 0) + Math.min(0.4, owed * 0.06) + (a.morale < 36 ? 0.3 : 0) - talents(sim, gen)[TAL.LID] / 260; if (!sure && (led(sim, a) || heat < 0.25 || !sim.rng.chance(heat * 0.12))) return '';
  const l = officers(sim, a).filter((p) => p !== gen), head = l.sort((x, y) => friction(y, gen) + y.pers[P.AMB] * 0.3 - friction(x, gen) - x.pers[P.AMB] * 0.3 || x.id - y.id)[0], why = a.dry > 10 ? 'el hambre' : owed > 3 ? 'los sueldos que nadie paga' : 'el hartazgo', ruler = sim.person(k.ruler);
  if (ruler && gen !== ruler && fealty(sim, k, gen) < 30 && !sim.st.off.includes('rebeliones')) { k.mil.plot = { head: gen.id, in: head ? [head.id] : [], t: sim.tick, heat: 80, why: why === 'el hambre' ? 'el hambre de la tropa' : why, sure: true }; launch(sim, k, ruler, gen); if ((a.state as string) === 'golpe') { tell(sim, a, `La tropa se amotina por ${why} y ${fullName(gen)} se pone al frente: marchan contra ${fullName(ruler)}.`); return 'golpe'; } }
  if (head && gen !== ruler && friction(head, gen) > 12) { quit(gen); a.men = a.men.filter((id) => id !== gen.id); a.general = head.id; a.morale = Math.min(100, a.morale + 14); relate(gen, head.id, -50); gen.loyal = clamp(gen.loyal - 10); tell(sim, a, `Motín por ${why}: ${fullName(head)} depone a ${fullName(gen)} y toma el mando.`); sim.bio(gen, `Su propia tropa ${gen.sex ? 'lo' : 'la'} depuso en campaña.`); sim.log('rebelion', `Motín en la hueste de ${k.name} por ${why}: ${fullName(head)} depone a ${fullName(gen)}.`, 3, { k: [k.id], who: [head.id, gen.id], x: head.x, y: head.y }); return 'depuesto'; }
  tell(sim, a, `Motín por ${why}: la tropa se niega a seguir y da media vuelta.`); sim.log('rebelion', `La hueste de ${k.name} se amotina por ${why} y vuelve a casa sin permiso.`, 3, { k: [k.id], who: [gen.id], x: gen.x, y: gen.y }); retreat(sim, a, ''); k.legit = clamp(k.legit - 3); return 'vuelta';
}
/** Un día de campaña. */
export function campaignDay(sim: Sim, a: Army, k: Kingdom, gen: Person, men: Person[], units: Unit[]): void { if (sim.tick % 5 === (a.id + 2) % 5) { recon(sim, a, gen, units); chase(sim, a, gen); } campDay(sim, a, k, gen, men, units); pave(sim, a, k, gen, men, units); if (!a.bat) meet(sim, a); }
/** Plaza rodeada: sin entrar ni salir, el hambre abre las puertas. Devuelve true si se rinde. */
export function starve(sim: Sim, a: Army, t: Settlement, close: number): boolean {
  if (sim.tick % 5 || close < 8) return false; const days = sim.tick - a.since, food = t.stock[R.FOOD] + t.stock[R.BREAD]; t.stock[R.FOOD] *= 0.97; if (days > 130) { setGoal(sim, a, 'asalto', 'el cerco no los rinde y hay que entrar por la fuerza'); return false; }
  if (days < 25 || !sim.rng.chance((food < t.pop * 0.25 ? 0.3 : food < t.pop * 0.7 ? 0.06 : 0.004) + (t.loyalty < 35 ? 0.05 : 0))) return false; yieldGates(sim, t); tell(sim, a, `${t.name} abre las puertas después de ${days} días de cerco.`); sim.log('batalla', `${t.name} abre las puertas tras ${days} días de cerco: ya no quedaba qué comer.`, 3, { set: t.id, k: [a.kingdom, t.kingdom], who: [a.general] }); return true;
}
export const reserves = (sim: Sim, k: Kingdom): number => living(sim, k.id).filter((u) => !u.kind && !u.levy && !u.army).reduce((n, u) => n + u.men.length, 0);
