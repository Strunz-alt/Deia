import { retake, serious } from './secession';
import { berth, trackDay } from '../military/ranks';
import { lore } from '../lore/learn';
import { bereave, ordeal, remember } from '../mind/memory';
import { knows } from '../juris/concepts';
import { resolve, woundKind } from '../combat/duel';
import { armSkill, practice } from '../entities/practice';
import { AT, disarm, edge, injure } from '../entities/body';
import { firm, grip, guards, open, taking } from './line';
import { barred, gap, inside, sealed, span } from './ring';
import { abandon, buildTrain, crewStep, escort, machinesDay, massOn, park, pelt, storm, trainDay } from '../siege/machines';
import { tally } from '../siege/walls';
import { aidStep, holdDays, holdMen, reserve, siegeDay } from './defense';
import { crossDay, crossStep, lift, maroon, planCrossing } from '../sea/crossing';
import { led, manual, say } from '../player/me';
import { fightBeast } from '../myth/creatures';
import { battleCast, magicOn } from '../magic/spells';
import { TPY, roman } from '../core/calendar';
import { feedGroup, follow, goTo, stepToward, walk } from '../ai/move';
import { fullName, hurt, kill } from '../entities/life';
import { ANIMALS, SPECIES } from '../entities/species';
import { canRide, classIn, classOf } from '../military/classes';
import { slips } from '../military/clash';
import type { Sim } from '../sim/sim';
import { P, R, S, type Army, type Battle, type Kingdom, type Person, type Settlement, type Unit, type War } from '../sim/state';
import { B, isDeepWater } from '../world/biomes';
import { hardship } from '../military/ground';
import { leaveRuin, releaseLand } from '../economy/expansion';
import { campLoad } from '../economy/sources';
import { A, ARMS, arm, blow, chooseForm, dull, loot as strip, ranged, suitOf } from '../entities/gear';
import { carryCap, dropAll, laden, load, put, take, unload } from '../economy/storage';
import { startConvoy } from '../economy/trade';
import { buildingsOf, burnBuilding } from '../economy/buildings';
import { CAUSE_TEXT, makePeace, meetKingdoms, relOf } from './diplomacy';
import { arrive, cohesion, column, superior } from './command';
import { kingdomFall } from './kingdom';
import { hasTech } from './tech';
import { enlist, hands, purse } from '../military/chest';
import { aftermath, battleDay, bled, edgeOf, headless, leash, place, surprise } from '../military/battle';
import { campaignDay, campsMonth, kit, logistics, marchPace, reserves, rootCamp, shelter, setGoal, skyPace, starve, strategy, tell } from '../military/campaign';
import { TAL, talents } from '../military/leaders';
import { lesson } from '../military/reform';
import { ROLE } from '../military/tables';
import { bandsMonth, hire, pledged } from '../military/bands';
import { captivesMonth, seize } from '../military/captives';
import { parley, wayOf } from '../military/policy';
import { reservist, wave } from '../military/reserve';
import { ban, drilled, fit, SOLDADA } from '../military/service';
import { deploy, honour, keepUnits, outfit, stand } from '../military/units';
import { has } from '../law/legal';
import { onConquest, spoils } from '../law/empire';

export const UNITS = ['Infantería', 'Arquería', 'Caballería', 'Élite'];
const clamp = (v: number) => Math.max(0, Math.min(100, v));

// ================================================================== guerras
/** `own`: la decide quien juega, por una orden directa o gobernando a su personaje. */
export function startWar(sim: Sim, a: Kingdom, d: Kingdom, key: string, own = key === 'divina'): War | null {
  const held = sim.st.off.includes('pactos'); if (a === d || a.dead || d.dead || sim.atWar(a.id, d.id) || (key !== 'divina' && sim.st.off.includes('guerras')) || (held && !own)) return null;
  meetKingdoms(sim, a, d);
  const n = sim.st.wars.filter((w) => (w.a[0] === a.id && w.d[0] === d.id) || (w.a[0] === d.id && w.d[0] === a.id)).length;
  const kind = own || serious(sim, a, d) ? 'Guerra' : 'Contienda', base = key === 'independencia' ? `${kind} de Independencia de ${a.base}` : key === 'sucesion' ? `${kind} de Sucesión de ${d.base}` : key === 'religion' ? `${kind} Santa de ${a.base}` : key === 'venganza' ? `${kind} de los Agravios de ${a.base}` : key === 'recursos' ? `${kind} del Hambre de ${a.base}` : `${kind} de ${a.base} y ${d.base}`;
  const same = sim.st.wars.filter((w) => w.name.startsWith(base)).length;
  const w: War = { id: sim.id(), name: base + (same || n ? ` ${roman(Math.max(same, 0) + 1)}`.replace(/ I$/, '') : ''), a: [a.id], d: [d.id], start: sim.tick, end: 0, cause: CAUSE_TEXT[key](a.name, d.name), causeKey: key, score: 0, lossA: 0, lossD: 0, battles: [], result: '' };
  for (const [side, main, foe] of [[w.a, a, d], [w.d, d, a]] as [number[], Kingdom, Kingdom][]) for (const o of sim.livingKings()) {
    if (held || o === a || o === d || w.a.includes(o.id) || w.d.includes(o.id)) continue; // Con la regla activa nadie se suma por su cuenta.
    const bound = o.overlord === main.id && key !== 'independencia';
    if ((bound || (relOf(o, main.id).ally && !relOf(o, foe.id).ally)) && !sim.st.wars.some((q) => !q.end && (q.a.includes(o.id) || q.d.includes(o.id))) && sim.rng.chance(bound || has(o, 'alianza') ? 0.9 : 0.65)) side.push(o.id);
  }
  sim.st.wars.push(w); sim.refreshWars();
  for (const x of w.a) for (const y of w.d) { const r = relOf(sim.king(x)!, y), q = relOf(sim.king(y)!, x); r.war = q.war = w.id; r.met ||= sim.tick; q.met ||= sim.tick; r.trade = q.trade = r.ally = q.ally = false; r.op = Math.min(r.op, -45); q.op = Math.min(q.op, -45); }
  const al = [...w.a.slice(1), ...w.d.slice(1)].map((id) => sim.king(id)!.name);
  sim.log('guerra', `Estalla la ${w.name}. La causa: ${w.cause}.${al.length ? ` También entran en ella ${al.join(', ')}.` : ''}`, 5, { k: [...w.a, ...w.d], set: d.capital, who: [a.ruler, d.ruler].filter(Boolean) });
  return w;
}

export function endWarsOf(sim: Sim, k: Kingdom): void {
  for (const w of sim.st.wars) {
    if (w.end) continue;
    if (w.a[0] === k.id || w.d[0] === k.id) { w.score = w.d[0] === k.id ? 99 : -99; makePeace(sim, w); }
    else { w.a = w.a.filter((x) => x !== k.id); w.d = w.d.filter((x) => x !== k.id); }
  }
  sim.refreshWars();
}

/** Mensual: levas nuevas, desgaste, cierre de batallas y negociación de paz. */
export function warMonth(sim: Sim): void {
  const st = sim.st;
  for (const b of st.battles) if (!b.closed && sim.tick - b.last > 18) closeBattle(sim, b);
  for (const w of st.wars) {
    if (w.end) continue;
    const A = sim.king(w.a[0])!, D = sim.king(w.d[0])!;
    for (const id of [...w.a, ...w.d]) {
      const k = sim.king(id)!; if (k.dead) continue;
      k.exhaustion += 0.85; const foes = w.a.includes(id) ? w.d : w.a;
      const out = st.armies.filter((a) => a.kingdom === id).length, way = wayOf(k), bent = (k.mil.bent === 'ataque' ? 1.3 : k.mil.bent === 'defensa' ? 0.6 : 1) * (0.4 + way.out * 0.6) * (way.raid && !st.armies.some((a) => { const g = foes.includes(a.kingdom) && a.state !== 'retirada' ? sim.person(a.general) : undefined; return !!g && sim.livingSetts(id).some((s) => Math.hypot(s.x - g.x, s.y - g.y) < 28); }) ? way.raid : 1); // Quien se defiende espera en casa hasta que vienen. Con tropa de sobra se abre otro frente.
      if ((!out || (out < Math.max(way.hosts, k.mil.bent === 'ataque' ? 3 : 2) && k.exhaustion < 50 && reserves(sim, k) >= (way.hosts > 2 ? 14 : 40))) && k.exhaustion < 85 && sim.rng.chance((w.a[0] === id ? 0.5 : 0.28) * bent)) muster(sim, k, w, foes);
    }
    const last = w.battles.length ? st.battles.find((b) => b.id === w.battles[w.battles.length - 1])?.last ?? w.start : w.start;
    const stale = sim.tick - Math.max(last, w.start) > TPY * 4, ex = Math.max(A.exhaustion, D.exhaustion), both = Math.min(A.exhaustion, D.exhaustion);
    if (st.off.includes('pactos')) { for (const id of [...w.a, ...w.d]) { const k = sim.king(id)!; k.exhaustion = Math.min(80, k.exhaustion); } continue; } // Nadie la cierra: el cansancio pesa, pero no llega a impedir que sigan peleando.
    if (st.armies.some((a) => a.war === w.id && taking(sim, a))) continue; // Con una plaza a punto de caer nadie firma nada.
    if ((ex > 75 && sim.rng.chance(0.12)) || (both > 45 && sim.rng.chance(0.07)) || (stale && sim.rng.chance(0.12)) || ex > 130) makePeace(sim, w);
  }
  supply(sim); campsMonth(sim); captivesMonth(sim); bandsMonth(sim);
  if (st.wars.length > 400) st.wars = st.wars.filter((w, i) => !w.end || i > st.wars.length - 300);
}

// ================================================================== ejércitos
/** Parte de su llamado que manda quien no encabeza la guerra: el vasallo está obligado, el aliado cumple. */
const CONTINGENT = { vassal: 0.6, ally: 0.4 };
function contingents(sim: Sim, k: Kingdom, w: War, base: Settlement): [Settlement, Person[]][] {
  const out: [Settlement, Person[]][] = []; for (const id of w.a.includes(k.id) ? w.a : w.d) {
    const o = sim.king(id); if (!o || o.dead || o === k || sim.st.player?.id === o.ruler) continue; const f = o.overlord === k.id ? CONTINGENT.vassal : CONTINGENT.ally, rg = sim.regions();
    for (const s of sim.livingSetts(o.id)) { if (Math.hypot(s.x - base.x, s.y - base.y) > 45 || rg[sim.idx(s.x, s.y)] !== rg[sim.idx(base.x, base.y)] || sim.tick - s.alarm < TPY / 2 || s.riot) continue; const m = sim.mem(s.id).filter((p) => p.job === 'soldado' && !p.army && !p.oath && fit(sim, p)).sort((a, b) => b.rank - a.rank || a.id - b.id), b = ban(sim, o, s).list, l = [...m.slice(0, Math.floor(m.length * f)), ...b.slice(0, Math.floor(b.length * f))]; if (l.length) out.push([s, l]); }
  } return out;
}
/** Recluta soldados y civiles, los arma con lo que haya en los depósitos y fija un objetivo. */
export function muster(sim: Sim, k: Kingdom, w: War, foes: number[], aid?: Settlement): Army | null {
  const setts = sim.livingSetts(k.id).filter((s) => sim.tick - s.alarm > 20); if (!setts.length) return null;
  const base = setts.find((s) => s.id === k.capital) ?? setts.reduce((a, b) => (b.adults > a.adults ? b : a));
  const hulls = lift(sim, k, sim.regions()[sim.idx(base.x, base.y)]); // Tropa que cabe en las galeras libres de esa costa.
  // Un reino entero de nadadores o de gente alada no necesita barcos.
  const amph = setts.every((s) => { const l = Object.keys(s.fit); return l.length > 0 && l.every((q) => SPECIES[+q].swim || SPECIES[+q].fly); });
  const target = aid ?? pickTarget(sim, k, base.x, base.y, foes, hulls > 0 || amph); if (!target) return null;
  const over = sim.regions()[sim.idx(target.x, target.y)] !== sim.regions()[sim.idx(base.x, base.y)]; if (over && !hulls && !amph) return null;
  const reach = has(k, 'recl_imperial') ? 1e9 : 45, men: Person[] = [], home = !!aid || sim.livingSetts(k.id).some((s) => sim.tick - s.alarm < TPY / 2), from: [Settlement, number][] = []; let wages = Math.max(0, purse(sim, k) - 2) * 0.5; const eager = new Set<Person>(); // Hasta media arca libre en soldadas.
  // Los vecinos salen en tandas: primero los reservistas; el resto, si la guerra se alarga, va mal o llega a casa. Un reino chico no puede elegir.
  const part = setts.reduce((n, s) => n + s.adults, 0) < 80 ? 1 : wave(home, (sim.tick - w.start) / TPY, (w.a.includes(k.id) ? w.score : -w.score) < -5);
  for (const s of setts) {
    if (Math.hypot(s.x - base.x, s.y - base.y) > reach) continue;
    const had = men.length, m = sim.mem(s.id).filter((p) => !p.army && fit(sim, p));
    const sol = m.filter((p) => p.job === 'soldado' && p.oath?.k !== 'plaza' && (p.oath?.k !== 'real' || !!aid || sim.person(k.ruler)?.army)); sol.sort((a, b) => b.rank - a.rank || a.id - b.id); men.push(...sol.slice(0, Math.ceil(sol.length * (1 - Math.min(0.9, reserve(s) * (aid ? 0.6 : 1) * wayOf(k).stay * (k.mil.bent === 'ataque' ? 0.6 : k.mil.bent === 'defensa' ? 1.5 : 1)))))); // Una parte se queda a cuidar la plaza.
     if (magicOn(sim)) men.push(...m.filter((p) => p.magic && p.job !== 'soldado' && p.job !== 'aventurero').slice(0, 8));
    { const q = ban(sim, k, s, home, hands(sim, k, s, wages)), b = q.list, go = b.slice(0, Math.ceil(b.length * Math.min(part, s.fort ? 0.6 : 1))).filter((p) => !men.includes(p)); men.push(...go); for (const p of go) if (q.paid.includes(p)) { eager.add(p); wages = Math.max(0, wages - SOLDADA.gold); } } from.push([s, men.length - had]);
  }
  // Quien encabeza la guerra marcha con los suyos y con los contingentes de sus vasallos y aliados cercanos: gente y víveres salen de cada pueblo.
  const sent = !over && k.id === (w.a.includes(k.id) ? w.a : w.d)[0] && men.length >= 6 ? contingents(sim, k, w, base) : []; for (const [s, l] of sent) { men.push(...l); from.push([s, l.length]); }
  if (men.length < 6) return null; const paid = over ? [] : pledged(sim, k, base).filter((p) => !men.includes(p)); men.push(...paid); if (!over && purse(sim, k) > 2 && men.length < target.adults * 0.6) { const l = hire(sim, k, base, Math.ceil(target.adults * 0.6 - men.length)).filter((p) => !men.includes(p)); paid.push(...l); men.push(...l); }
  // Nadie moviliza más gente de la que puede alimentar: cada pueblo aporta víveres para los suyos. Si hay que dejar a alguien, se quedan los que menos saben.
  { const rank = (p: Person) => (p.job === 'soldado' ? 1000 + p.rank * 100 : p.magic || p.band ? 900 : 0) + drilled(p) + p.skills[S.COMBAT] * 0.5, max = Math.min(300, Math.floor(from.reduce((n, [s]) => n + s.stock[R.FOOD] * 0.4, 0)), over && !amph ? hulls * 4 : 1e9); if (men.length > max) { men.sort((a, b) => rank(b) - rank(a) || a.id - b.id); men.length = max; } }
  // La soldada se cobra al salir. Si al final no alcanza, quien iba por ella se queda en su casa.
  const signed = men.length < 6 ? [] : men.filter((p) => eager.has(p) && enlist(sim, k, p)), took = new Set(signed); if (eager.size) men.splice(0, men.length, ...men.filter((p) => !eager.has(p) || took.has(p))); if (men.length < 6) return null;
  const ruler = sim.person(k.ruler);
  // Un gobernante temerario marcha al frente, con todo lo que eso arriesga.
  if (ruler && !ruler.army && sim.adult(ruler) && ruler.pers[P.COU] + ruler.pers[P.AGR] > 135 && ruler.hp > 60) men.push(ruler);
  const gen = men.includes(ruler!) ? ruler! : men.reduce((a, b) => (b.rank * 400 + b.skills[S.LEAD] * 1.5 + b.skills[S.COMBAT] > a.rank * 400 + a.skills[S.LEAD] * 1.5 + a.skills[S.COMBAT] ? b : a)); // Manda el de más grado; entre iguales, el más capaz.
  const a: Army = { id: sim.id(), kingdom: k.id, war: w.id, general: gen.id, from: base.id, target: target.id, state: 'reunion', men: column(men).map((p) => p.id), start: sim.tick, since: sim.tick, morale: 0, food: 0, battle: 0, lastFight: 0, size0: men.length, ambushed: false, engine: 0, mark: -1, form: 5, duel: 0, goal: aid ? 'socorro' : 'asalto', why: aid ? `hay que romper el cerco de ${aid.name}` : '', eyes: null, ammo: 0, med: 0, dry: 0, camp: 0, bat: null, orderly: false, log: [] }; if (aid) { const f = sim.st.armies.find((q) => q.target === aid.id && q.state === 'asedio'), g = f && sim.person(f.general); a.aid = aid.id; a.post = { x: g?.x ?? aid.x, y: g?.y ?? aid.y }; }
  a.morale = Math.min(100, 48 + cohesion(men) + gen.skills[S.LEAD] * 0.3 + (hasTech(k, 'estrategia') ? 10 : 0) + (sim.religion(k.religion)?.virtue === 'guerra' ? 8 : 0) + (k.legit - 50) * 0.15);
  a.food = 0; for (const [s] of from) a.food += take(s, R.FOOD, Math.min(s.stock[R.FOOD] * 0.3, men.length * 2.2 - a.food)); // Primero la base; después, los demás.
  if (target.walls > 0 && !aid) buildTrain(sim, a, k, base);
  const mounts = hasTech(k, 'equitacion') ? sim.st.animals.filter((x) => x.owner && !x.rider && x.hp > 0 && ANIMALS[x.sp].tame === 'montura' && sim.setts.get(x.owner)?.kingdom === k.id) : [];
  // Los caballos que no usa la tropa de carrera los montan vecinos, si son bastantes para cabalgar juntos.
  const riders = new Set<Person>(); { let left = mounts.length - men.filter((p) => p.job === 'soldado' && canRide(p) && classOf(sim, p)?.unit === 2).length; for (const s of setts) { if (left < 4) break; const l = men.filter((p) => p.set === s.id && p.job !== 'soldado' && !p.band && !p.res && canRide(p) && p.skills[S.COMBAT] > 18 && p !== gen).sort((x, y) => y.skills[S.COMBAT] - x.skills[S.COMBAT] || x.id - y.id).slice(0, Math.min(left, 12)); if (l.length >= 4) { for (const p of l) riders.add(p); left -= l.length; } } }
  if (!aid) Object.assign(a, strategy(sim, k, w, target, gen, men.length, a.engine)); for (const p of men) { p.army = a.id; if (amph && !paid.includes(p)) p.ford = 1; else p.ford = undefined; } deploy(sim, a, k, men, riders); const hired = new Set(paid);
  men.forEach((p) => {
    dropAll(sim, p); p.task = null; p.path = null; p.cd = 0; const u = sim.squad.get(p.id), cls = hired.has(p) ? undefined : classOf(sim, p), pro = hasTech(k, 'acero') && p.skills[S.COMBAT] > 55;
    // El puesto sale de la clase, y de nada más: quien es jinete y no tiene caballo forma a pie, con los lanceros de su compañía.
    if (cls?.unit === 2 && u) { const h = canRide(p) ? mounts.pop() : undefined; if (h) { h.rider = p.id; p.unit = 2; } else { p.unit = 0; if (!u.sub || u.sub === 'lanceros') { u.sub = 'lanceros'; if (!u.subs.includes(p.id)) u.subs.push(p.id); } } } else p.unit = hired.has(p) ? (ranged(p) ? 1 : 0) : cls?.unit === 1 ? 1 : cls?.unit === 3 || pro ? 3 : 0;
    if (!hired.has(p)) { arm(sim, p, sim.sett(p.set) ?? base); outfit(sim, k, p, u); } p.charge = 0;
    if (p.bio.length < 45) sim.bio(p, `Marchó a la ${w.name}${p === gen ? ', al mando de la hueste' : ''}.`);
  });
  kit(a, base, men); gen.fame += 8; sim.st.armies.push(a); tell(sim, a, `${fullName(gen)} sale de ${base.name} con ${men.length}. Lo que busca: ${a.why}.`);
  sim.log('guerra', `${k.name} reúne ${men.length} combatientes en ${base.name}, al mando de ${fullName(gen)}. ${aid ? `Van a romper el cerco de ${target.name}` : `Su objetivo: ${target.name}`}.${signed.length ? ` ${signed.length} van por la soldada.` : ''}${((n) => (n ? ` ${n} ${n === 1 ? 'es reservista' : 'son reservistas'}.` : ''))(men.filter(reservist).length)}${sent.length ? ` Se suman ${sent.reduce((n, [, l]) => n + l.length, 0)} de ${[...new Set(sent.map(([s]) => sim.king(s.kingdom)!.name))].join(' y ')}.` : ''}${paid.length ? ` Con ellos van ${paid.length} mercenarios.` : ''}`, 2, { k: [k.id, target.kingdom], set: base.id, who: [gen.id] });
  return a;
}

function pickTarget(sim: Sim, k: Kingdom, x: number, y: number, foes: number[], ships = true): Settlement | null {
  const reg = sim.regions(), home = reg[sim.idx(x, y)], sail = ships && hasTech(k, 'navegacion'); let best: Settlement | null = null, bs = -1e9;
  for (const s of sim.st.settlements) {
    if (s.dead || !foes.includes(s.kingdom)) continue; const sea = reg[sim.idx(s.x, s.y)] !== home; if (sea && !sail) continue;
    const sc = -Math.hypot(s.x - x, s.y - y) - s.adults * 0.35 - s.walls * 0.035 - (sea ? 20 : 0) + s.stock[0] * 0.03 + (s.origin && s.conquered ? 12 : 0); if (sc > bs) { bs = sc; best = s; }
  }
  return best;
}

export function disbandArmy(sim: Sim, a: Army): void {
  const home = sim.sett(a.from) ?? sim.sett(sim.king(a.kingdom)?.capital ?? 0), men = new Set(a.men);
  if (a.state === 'retirada') park(sim, a, home); else abandon(sim, a);
  for (const id of a.men) {
    const p = sim.person(id); if (!p) continue; if (p.id === a.men[0]) stand(sim, a); p.army = 0; p.unit = 0; p.charge = 0; p.path = null; p.task = null; maroon(sim, p, sim.king(a.kingdom), home);
    if (laden(p) && home && Math.max(Math.abs(p.x - home.x), Math.abs(p.y - home.y)) < 10) for (const [r, n] of unload(p)) put(sim, home, r, n, p.x, p.y, false); // Botín.
  }
  for (const h of sim.st.animals) if (h.rider && men.has(h.rider)) h.rider = 0;
  if (home && a.food > 1 && a.state === 'retirada') put(sim, home, R.FOOD, a.food, home.x, home.y, false); a.food = 0; a.men = [];
}

/** Estado colectivo de cada ejército. El movimiento y el combate son individuales (soldierStep). */
export function updateArmies(sim: Sim): void {
  const st = sim.st; machinesDay(sim); if (!st.armies.length) return;
  for (const a of st.armies) {
    a.men = a.men.filter((id) => { const p = sim.person(id); return p && !p.dead && p.army === a.id; });
    const k = sim.king(a.kingdom)!; if (!a.men.length) continue;
    let gen = sim.person(a.general); const was = gen, war = st.wars.find((w) => w.id === a.war);
    if (!gen || gen.dead || gen.army !== a.id) {
      const men = a.men.map((id) => sim.person(id)!); gen = men.reduce((x, y) => (y.rank * 200 + y.skills[S.LEAD] > x.rank * 200 + x.skills[S.LEAD] ? y : x)); a.general = gen.id;
      // Con un segundo de carrera el mando pasa sin quebrar la columna.
      a.morale -= (hasTech(k, 'estrategia') ? 8 : 16) * (gen.rank >= 2 ? 0.4 : gen.rank ? 0.7 : 1); if (a.state === 'golpe') { a.state = 'retirada'; a.since = sim.tick; k.mil.plot = null; } sim.bio(gen, `Tomó el mando de la tropa en plena campaña.`); headless(sim, a, was ?? sim.anyone(0), gen);
    }
    let men = a.men.map((id) => sim.person(id)!); if (men.some((p) => p !== gen && sim.squad.get(p.id)?.army !== a.id && (p.job === 'soldado' || p.id !== k.ruler))) deploy(sim, a, k, men);
    const units = keepUnits(sim, a, k);
    if (sim.tick % 5 === a.id % 5) {
      a.form = led(sim, a) ? a.formFix ?? a.form : a.bat && units.length ? common(units.map((u) => u.form)) : chooseForm(sim, a, gen, men); if (a.bat && units.length) a.morale += (units.reduce((x, u) => x + u.mor, 0) / units.length - a.morale) * 0.15; if (sim.tick - a.lastFight > TPY) a.duel = 0;
      const i = sim.idx(gen.x, gen.y), own = sim.setts.get(sim.w.owner[i]);
      if (own && sim.atWar(own.kingdom, a.kingdom)) { // Vivir sobre el terreno enemigo.
        for (const p of men) { const j = sim.idx(p.x, p.y); if (sim.w.crop[j] > 60) { a.food += 2; sim.w.crop[j] = 1; sim.touch(j); } }
        ambush(sim, a, gen, own, men, units); plunder(sim, a, gen, own, men);
      }
      for (const s of st.settlements) if (!s.dead && sim.atWar(s.kingdom, a.kingdom) && Math.max(Math.abs(s.x - gen.x), Math.abs(s.y - gen.y)) < Math.max(12, s.walls > 0 ? span(s) + 6 : 0)) { s.alarm = sim.tick; }
      const eat = units.length ? units.reduce((x, u) => x + (ROLE[u.role]?.eat ?? 1), 0) / units.length : 1, fed = feedGroup(men, a, eat * hardship(sim, men, gen.x, gen.y) * (1.1 - talents(sim, gen)[TAL.LOG] / 400)); if (!fed) a.morale -= 1.4; else if (a.morale < 60) a.morale += 0.08;
      if (a.state !== 'reunion') { logistics(sim, a, k, gen, men, units, fed); if (gen.army !== a.id || !a.men.length) continue; men = a.men.map((id) => sim.person(id)!); }
    }
    if (a.sea) { crossDay(sim, a, k, men); if (a.sea) continue; }
    if (a.state === 'golpe') { const c = sim.sett(k.capital); if (!c || gen.id === k.ruler) { a.state = 'retirada'; a.since = sim.tick; k.mil.plot = null; } else { a.target = c.id; if (Math.max(Math.abs(gen.x - c.x), Math.abs(gen.y - c.y)) <= 4 || sim.tick - a.since > TPY) arrive(sim, k, a); } continue; }
    { const t0 = a.state === 'asedio' ? sim.sett(a.target) : undefined; battleDay(sim, a, k, gen, units, t0); if (a.state !== 'reunion' && a.state !== 'retirada') campaignDay(sim, a, k, gen, men, units); }
    trainDay(sim, a, k, men); trackDay(sim, a, gen);
    if (a.state !== 'retirada' && (!war || war.end)) { rootCamp(sim, a); retreat(sim, a, ''); }
    else if (a.state !== 'retirada' && !taking(sim, a) && (a.morale < 22 || men.length < a.size0 * 0.32)) retreat(sim, a, 'huye');
    const t = sim.sett(a.target), home = sim.sett(a.from) ?? sim.sett(k.capital);
    if (a.state === 'reunion') {
      const near = men.filter((p) => home && Math.max(Math.abs(p.x - home.x), Math.abs(p.y - home.y)) < 5).length;
      if (near >= men.length * 0.8 || sim.tick - a.since > 70) { a.state = 'marcha'; a.since = sim.tick; gen.path = null; }
    } else if (a.state === 'marcha' && led(sim, a)) {
      // Con el personaje al mando, la hueste va adonde él camina; sitia lo que tenga delante.
      for (const q of st.settlements) { const d = Math.max(Math.abs(gen.x - q.x), Math.abs(gen.y - q.y)); if (!q.dead && sim.atWar(q.kingdom, a.kingdom) && (q.walls > 0 ? gap(sim, q, gen) <= 2 : d <= 3)) { a.target = q.id; a.state = 'asedio'; a.since = sim.tick; say(sim, `${q.walls > 0 ? 'Empieza el sitio de' : 'Tus tropas entran en'} ${q.name}. Quedate cerca hasta que caiga.`); break; } }
    } else if (a.state === 'marcha' && a.post) {
      if (a.aid && aidStep(sim, a, gen) === 'vuelve') { retreat(sim, a, ''); continue; }
      if (sim.tick - a.since > TPY * 2) { a.post = undefined; retreat(sim, a, ''); }
    } else if (a.state === 'marcha') {
      if (!t || !sim.atWar(t.kingdom, a.kingdom)) { const w = war; const n = w && pickTarget(sim, k, gen.x, gen.y, w.a.includes(k.id) ? w.d : w.a); if (n) { a.target = n.id; gen.path = null; } else retreat(sim, a, ''); continue; }
      const d = Math.max(Math.abs(gen.x - t.x), Math.abs(gen.y - t.y));
      if (t.walls > 0 ? gap(sim, t, gen) <= 3 : d <= 3) { a.state = 'asedio'; a.since = sim.tick; gen.path = null; if (t.walls > 0) sim.log('batalla', `${k.name} pone sitio a ${t.name}${a.goal === 'cerco' ? ' y se dispone a rendirla por hambre' : ''}.`, 2, { set: t.id, k: [k.id, t.kingdom], who: [gen.id] }); }
      else if (sim.tick - a.since > TPY * 2) retreat(sim, a, '');
    } else if (a.state === 'asedio') {
      if (!t || !sim.atWar(t.kingdom, a.kingdom) || (led(sim, a) && Math.max(Math.abs(gen.x - t.x), Math.abs(gen.y - t.y)) > Math.max(11, t.wallsMax > 0 ? span(t) + 5 : 0))) { a.state = 'marcha'; a.since = sim.tick; continue; }
      t.alarm = sim.tick; if (parley(sim, a, t) && a.state !== 'asedio') continue; const held = !!taking(sim, a); if (!held) a.morale -= (sim.tick - a.since > 60 ? 0.14 : 0.05) * (1 - shelter(sim, a) * 0.22); // Un sitio largo cansa.
      else if (a.food < men.length) a.food += take(t, R.FOOD, Math.min(t.stock[R.FOOD] * 0.1, men.length * 0.3)); // Quien ya está adentro come de los graneros de la ciudad.
      const near8 = (p: Person) => Math.max(Math.abs(p.x - t.x), Math.abs(p.y - t.y)) < 8, shut = sealed(sim, t), foot = t.walls > 0 ? men.filter((p) => gap(sim, t, p) <= 2) : [], close = shut ? foot : men.filter(near8);
      if (a.goal === 'correria' && sim.tick - a.since > 20 && !led(sim, a)) { if (grip(t, guards(sim, t).length, close.length, holdMen(t), shut) !== 'dentro') { raid(sim, a, t, k); continue; } setGoal(sim, a, 'asalto', `nadie les cierra el paso en ${t.name}, así que se quedan a tomarla`); } if (a.goal === 'cerco' && !shut && t.walls > 0 && !led(sim, a)) setGoal(sim, a, 'asalto', `la muralla de ${t.name} está abierta y no hay por qué esperar`); const ring = a.goal === 'cerco' && shut; if (ring) { siegeDay(sim, a, t, []); starve(sim, a, t, men.filter((p) => gap(sim, t, p) <= 6).length); } else siegeDay(sim, a, t, t.walls > 0 ? foot : close);
      if (t.wallsMax > 0 && (sealed(sim, t) || (t.walls <= 0 && !t.breached))) { t.breached = t.walls <= 0; if (!t.walls) sim.log('batalla', `Ceden las murallas de ${t.name}.`, 2, { set: t.id, k: [k.id, t.kingdom] }); }
      else {
        let def = guards(sim, t).length;
        for (const o of st.armies) if (o !== a && sim.atWar(o.kingdom, a.kingdom)) { const og = sim.person(o.general); if (og && Math.max(Math.abs(og.x - t.x), Math.abs(og.y - t.y)) < 9) def += o.men.length; }
        const how = grip(t, def, close.length, holdMen(t), false); if (how === 'dentro') { if (++t.capProg >= holdDays(t)) { if (t.wallsMax > 0) for (const u of units) honour(sim, u, 'muralla', `entró en ${t.name}`); conquer(sim, a, t, gen, war!); } } else if (how === 'afuera') t.capProg = Math.max(0, t.capProg - 3);
      }
    } else if (a.state === 'retirada') {
      if (!home || Math.max(Math.abs(gen.x - home.x), Math.abs(gen.y - home.y)) < 4 || sim.tick - a.since > TPY * 1.5) { disbandArmy(sim, a); }
    }
  }
  if (st.armies.some((a) => !a.men.length)) st.armies = st.armies.filter((a) => a.men.length);
}

export const armyRank = (n: number): string => (n >= 150 ? 'Ejército' : n >= 60 ? 'Regimiento' : n >= 30 ? 'Compañía' : 'Escuadra');
/** Orden directa del jugador a una hueste en campaña. */
export function orderArmy(sim: Sim, a: Army, op: 'retirar' | 'objetivo', set = 0): void {
  if (a.state === 'golpe') return; // Ya no obedece.
  if (op === 'retirar') { if (a.state !== 'retirada') retreat(sim, a, ''); return; }
  const t = sim.sett(set); if (!t || !sim.atWar(t.kingdom, a.kingdom)) return; a.target = t.id; a.post = undefined; a.state = 'marcha'; a.since = sim.tick; const g = sim.person(a.general); if (g) g.path = null;
}
/** Convoyes: cada mes, la base manda víveres a pie a las huestes que se quedan cortas. */
function supply(sim: Sim): void {
  for (const a of sim.st.armies) {
    if (a.state === 'retirada' || a.state === 'reunion' || a.state === 'golpe' || a.food > a.men.length * 0.9) continue; const s = sim.sett(a.from); if (!s || sim.tick - s.alarm < 20) continue;
    let n = 0; const max = 1 + Math.floor(a.men.length / 40); for (const p of sim.mem(s.id)) { if (n >= max) break; if (p.dead || p.army || p.exp || p.task || laden(p) || !sim.adult(p) || p.hunger > 50 || !['comerciante', 'ninguno', 'soldado', 'agricultor'].includes(p.job)) continue; if (!startConvoy(sim, p, s, a)) break; n++; }
  }
}
/** En tierra enemiga se vacían los campamentos y, sin murallas de por medio, se saquean e incendian los depósitos. */
function plunder(sim: Sim, a: Army, gen: Person, own: Settlement, men: Person[]): void {
  const hold = men.filter((p) => !laden(p)); if (!hold.length || has(sim.king(a.kingdom), 'derecho_guerra')) return;
  for (const b of buildingsOf(sim, own)) {
    const d = Math.max(Math.abs(b.x - gen.x), Math.abs(b.y - gen.y)); if (d > 3 || !b.lvl) continue; const camp = b.type === 'campamento'; if (!camp && (own.walls > 0 || !own.stores.includes(b.id) || !sim.rng.chance(0.06))) continue;
    const src = camp ? b.inv : own.stock; let got = 0;
    for (const p of hold.slice(0, 12)) { let r = -1, bv = 0.5; for (let q = 0; q < src.length; q++) if (q !== R.WATER && src[q] * own.price[q] > bv) { bv = src[q] * own.price[q]; r = q; } if (r < 0) break; const n = Math.min(src[r], carryCap(p, r)); src[r] -= n; got += n; if (r === R.FOOD || r === R.BREAD) a.food += n; else load(p, r, n); }
    if (got > 8 || campLoad(b) > 0) sim.log('batalla', `La hueste de ${sim.king(a.kingdom)!.name} saquea ${camp ? 'un campamento' : 'un depósito'} de ${own.name}.`, 2, { x: b.x, y: b.y, k: [a.kingdom, own.kingdom], set: own.id });
    burnBuilding(sim, b.id, 45, 'saqueo'); return;
  }
}

/** Media vuelta. Devuelve false si no se van: con la ciudad abierta y nadie que la cierre, el miedo se pasa y vuelven sobre ella. */
export function retreat(sim: Sim, a: Army, why: string): boolean {
  if (why && !led(sim, a) && open(sim, a)) { a.state = 'asedio'; a.since = sim.tick; a.goal = 'asalto'; a.post = undefined; a.bat = null; a.orderly = false; a.morale = Math.max(a.morale, 38); for (const u of sim.st.units) if (u.army === a.id) { u.cmd = u.next = null; u.mor = Math.max(u.mor, 40); } for (const id of a.men) { const p = sim.person(id); if (p) p.path = null; } tell(sim, a, `Iban a irse, pero ya nadie les cierra el paso en ${sim.sett(a.target)!.name}: vuelven sobre la ciudad.`); return false; }
  const boss = sim.person(a.general), aim = why && a.state !== 'retirada' ? sim.sett(a.target) : undefined, held = aim && boss && sim.atWar(aim.kingdom, a.kingdom) && (aim.walls > 0 ? gap(sim, aim, boss) <= 5 : Math.max(Math.abs(boss.x - aim.x), Math.abs(boss.y - aim.y)) <= 10) ? aim : undefined; if (held && (held.walls > 0 || guards(sim, held, 12).length > 2)) { const k = sim.king(a.kingdom)!, d = sim.king(held.kingdom); sim.log('batalla', `${held.name} resiste: ${sealed(sim, held) ? 'la muralla le cierra el paso' : held.walls > 0 ? 'los defensores le cierran el paso en la brecha' : 'la línea de defensa le cierra el paso'} a la hueste de ${k.name}, que no logra entrar y se retira. Vuelven ${a.men.length} de ${a.size0}.`, 3, { k: [k.id, ...(d ? [d.id] : [])], set: held.id, who: [a.general] }); }
  else if (why) { const k = sim.king(a.kingdom)!, t = sim.setts.get(a.target); sim.log('batalla', `La hueste de ${k.name} ${why} ${t ? `de los campos de ${t.name}` : ''}: vuelven ${a.men.length} de ${a.size0}.`.replace('  ', ' '), 2, { k: [k.id], set: t?.id, who: [a.general] }); }
  if (why && !a.orderly) abandon(sim, a); a.state = 'retirada'; a.since = sim.tick; a.bat = null; const g = sim.person(a.general); if (g) g.path = null; for (const id of a.men) { const p = sim.person(id); if (p) p.path = null; }
  return true;
}

/** Emboscada: una columna que cruza bosque enemigo puede ser sorprendida por su guarnición. */
function ambush(sim: Sim, a: Army, gen: Person, own: Settlement, men: Person[], units: Unit[]): void {
  if (a.ambushed || a.state !== 'marcha' || sim.w.trees[sim.idx(gen.x, gen.y)] < 110) return;
  const garrison = sim.mem(own.id).filter((p) => !p.dead && p.job === 'soldado' && !p.army && Math.max(Math.abs(p.x - gen.x), Math.abs(p.y - gen.y)) < 14);
  if (garrison.length < 3 || !sim.rng.chance(0.3 * (1.3 - talents(sim, gen)[TAL.REC] / 100) * (units.some((u) => ROLE[u.role]?.craft === 'vista') ? 0.5 : 1))) return;
  surprise(a, units); a.morale -= 14; own.alarm = sim.tick; tell(sim, a, `Emboscada en los bosques de ${own.name}.`);
  let n = 0; for (const p of garrison) { const v = sim.rng.pick(men); if (!v.dead && sim.rng.chance(0.6)) { strike(sim, p, v, 1.6); n++; } }
  if (n) sim.log('batalla', `Emboscada en los bosques de ${own.name}: ${garrison.length === 1 ? 'un soldado sorprende' : `${garrison.length} soldados sorprenden`} a la columna de ${sim.king(a.kingdom)!.name}.`, 3, { x: gen.x, y: gen.y, k: [own.kingdom, a.kingdom] });
}

/** Quien hostiga retrocede mientras vuelve a cargar, si tiene por dónde. */
function slip(sim: Sim, p: Person, a: Army): boolean {
  if (!ranged(p) || a.ammo <= 0) return false; const u = sim.squad.get(p.id); if (!u || u.army !== a.id || !slips(ROLE[classIn(u, p.id)], u)) return false; let fx = 0, fy = 0, bd = p.unit === 2 ? 4 : 3;
  sim.pgrid.near(p.x, p.y, bd - 1, (q, d) => { if (d >= bd || q.dead) return; const s = sideOf(sim, q); if (s && sim.atWar(s, a.kingdom)) { bd = d; fx = q.x; fy = q.y; } }); if (bd >= (p.unit === 2 ? 4 : 3) || (p.cd <= 0 && bd > 1)) return false; const x = p.x + Math.sign(p.x - fx) * 3, y = p.y + Math.sign(p.y - fy) * 3; p.path = null; return (x !== p.x || y !== p.y) && stepToward(sim, p, x, y, 1.15);
}
// ================================================================== combate individual
export function soldierStep(sim: Sim, p: Person): void {
  const a = sim.st.armies.find((q) => q.id === p.army); if (!a) { p.army = 0; p.unit = 0; return; }
  const gen = sim.person(a.general), t = sim.sett(a.target), home = sim.sett(a.from) ?? sim.sett(sim.king(a.kingdom)!.capital);
  p.thirst = Math.min(p.thirst, 40); if (p.magic && p.mana < p.gift) p.mana += 0.35 * (1 + edge(p, AT.SAB));
  if (a.sea) { crossStep(sim, p, a); return; }
  if (a.state === 'reunion') { if (home && Math.max(Math.abs(p.x - home.x), Math.abs(p.y - home.y)) > 2) { if (!p.path && !goTo(sim, p, home.x, home.y)) { p.army = 0; return; } walk(sim, p); } return; }
  const m = sim.crews.get(p.id); if (m && m.army === a.id && crewStep(sim, p, a, m, t)) return;
  if (a.bat && a.state !== 'retirada' && a.state !== 'golpe') { // Desplegados: cada uno en su lugar, a la distancia que permite la orden de su unidad.
    const far = leash(sim, p, a); if (!far) { p.charge = 0; if (home && (p.path || goTo(sim, p, home.x, home.y))) walk(sim, p, 1.1); return; } if (slip(sim, p, a)) return; const ck = p.unit === 2 ? sim.squad.get(p.id)?.cmd?.k : undefined, away = ck === 'retirarse' || ck === 'flanquear'; /* Un jinete que se retira o da el rodeo no se queda a cambiar golpes. */ if (!away && fightStep(sim, p, a.kingdom, far, undefined, a.state === 'asedio' ? t : undefined)) { p.path = null; return; }
    const q = place(sim, p, a); if (q) { const d = Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)); if (d > 2) p.charge = 0; if (!d) return; if (d > 9 && !p.path && (sim.tick + p.id) % 4 === 0) goTo(sim, p, q.x, q.y); if (p.path && d > 4) walk(sim, p, 1.3); else { p.path = null; stepToward(sim, p, q.x, q.y, d > 2 ? 1.4 : 1.1); } /* Para formar se corre. */ return; }
  }
  if (a.state === 'retirada' && a.orderly && fightStep(sim, p, a.kingdom, 1)) return;
  // Lejos de todo combate alcanza con mirar alrededor día por medio.
  if (a.state !== 'retirada' && (sim.tick - a.lastFight < 12 || (sim.tick + p.id) % 2) && fightStep(sim, p, a.kingdom, a.state === 'marcha' ? (p === gen ? 2 : 5) : 9, undefined, a.state === 'asedio' ? t : undefined)) return; p.charge = 0; if (sim.st.creatures.length && fightBeast(sim, p, 4)) return;
  if (gen && gen !== p && a.state !== 'asedio') { const at = berth(sim, a, p.id); if (at) { follow(sim, p, { x: Math.round(at.x), y: Math.round(at.y) }, 0); return; } const lead = sim.person(superior(sim, a, p.id)); follow(sim, p, lead && lead !== p && !lead.dead ? lead : gen, 1 + (p.id % 3)); return; }
  if (a.state === 'asedio' && t) { if (t.walls > 0 && a.goal !== 'cerco' && !sealed(sim, t)) { storm(sim, p, t); return; } if (t.walls > 0) { // Se rodea la muralla: algunos en la primera fila, el resto detrás.
      if (escort(sim, p, a) || massOn(sim, p, a, t)) return;
      if (gap(sim, t, p) > (a.goal === 'cerco' ? 3 + (p.id % 3) : 1 + (p.id % 2))) { if (p.path) { if (walk(sim, p) < 0) p.path = null; } else if (!stepToward(sim, p, t.x, t.y) && (sim.tick + p.id) % 6 === 0) goTo(sim, p, t.x, t.y, true); } else p.path = null; return; }
    const ring = 1 + (p.id % 3); if (Math.max(Math.abs(p.x - t.x), Math.abs(p.y - t.y)) > ring) { if (p.path) walk(sim, p); else if (!stepToward(sim, p, t.x, t.y)) goTo(sim, p, t.x, t.y, true); } return; }
  const dst = a.state === 'retirada' ? home : a.state === 'marcha' && a.post ? a.post : t; if (!dst) return; if (dst === a.post && Math.max(Math.abs(p.x - dst.x), Math.abs(p.y - dst.y)) <= 1) return;
  // Al otro lado del mar sólo se llega en galeras: se busca un puerto y se cruza. En plena retirada se espera en la costa a que vengan.
  { const r = sim.regions(), here = r[sim.idx(p.x, p.y)], there = r[sim.idx(dst.x, dst.y)]; if (here && there && here !== there && !p.ford) { if ((sim.tick + a.id) % 4) return; const no = planCrossing(sim, a, dst.x, dst.y); if (no && a.state !== 'retirada' && sim.tick - a.since > 80) { tell(sim, a, `No pueden cruzar el mar: ${no}.`); if (a.state === 'golpe') { a.state = 'retirada'; a.since = sim.tick; } else retreat(sim, a, ''); } return; } }
  if (!p.path && !goTo(sim, p, dst.x, dst.y)) { if (a.state === 'retirada') disbandArmy(sim, a); else if (a.state === 'golpe') { a.state = 'retirada'; a.since = sim.tick; } else retreat(sim, a, ''); return; }
  // Una ciudad amurallada en medio del camino: no se la cruza, se la sitia.
  if (p.path && a.state === 'marcha' && !a.post) { const c = barred(sim, p, p.path[p.pi]); if (c && c !== t) { a.target = c.id; p.path = null; return; } }
  // El general espera a los rezagados.
  if (a.state === 'marcha' && sim.tick % 4 === 0) { let far = 0; for (const id of a.men) { const q = sim.person(id), at = berth(sim, a, id) ?? p; if (q && Math.max(Math.abs(q.x - at.x), Math.abs(q.y - at.y)) > 6) far++; } a.battle = far > a.men.length * 0.35 ? 1 : 0; }
  if (a.battle && a.state === 'marcha' && sim.tick - a.since < TPY) return;
  if (walk(sim, p, 0.72 * stride(sim, a)) < 0) p.path = null;
}

const isArcher = (_sim: Sim, p: Person, _kid: number) => ranged(p);
/** Paso de una hueste, calculado una vez por día. */
const STRIDE = new WeakMap<Army, [number, number]>();
const stride = (sim: Sim, a: Army): number => { const c = STRIDE.get(a); if (c && c[0] === sim.tick) return c[1]; const v = marchPace(a, sim.st.units.filter((u) => u.army === a.id && !u.kind)) * skyPace(sim, a); STRIDE.set(a, [sim.tick, v]); return v; };
const hostOf = (sim: Sim, p: Person): Army | undefined => (p.army ? sim.st.armies.find((x) => x.id === p.army) : undefined);
const common = (l: number[]): number => { const n = new Map<number, number>(); let b = l[0]; for (const f of l) { n.set(f, (n.get(f) ?? 0) + 1); if (n.get(f)! > n.get(b)!) b = f; } return b; };
/** Antes de que choquen las líneas, los dos jefes pueden medirse a solas. El resultado pesa en el ánimo de todos. Quien juega sólo pelea si desafía (`dare`). */
export function captains(sim: Sim, p: Person, f: Person, dare = false): void {
  if (!dare && (manual(sim, p.id) || manual(sim, f.id))) return;
  const a = sim.st.armies.find((x) => x.id === p.army), b = sim.st.armies.find((x) => x.id === f.army); if (!a || !b || a.general !== p.id || b.general !== f.id || a.duel || b.duel) return; a.duel = b.duel = 1;
  if (!dare && p.pers[P.COU] + f.pers[P.COU] < 95) return; const win = resolve(sim, p, f, true) === p, [w, l, wa, la] = win ? [p, f, a, b] : [f, p, b, a]; const dead = !!l.dead; wa.morale = Math.min(100, wa.morale + 14); la.morale -= dead ? 18 : 10; w.fame += 12;
  sim.bio(w, `Venció a ${fullName(l)} en duelo, delante de las dos huestes.`); sim.log('batalla', `Duelo de capitanes: ${fullName(w)} ${dead ? 'mata' : 'derrota'} a ${fullName(l)} ante las dos huestes.`, 3, { x: p.x, y: p.y, who: [w.id, l.id], k: [wa.kingdom, la.kingdom] });
}

/** Reino por el que alguien está peleando ahora, 0 si no pelea. */
export const sideOf = (sim: Sim, q: Person): number => (q.army ? sim.st.armies.find((x) => x.id === q.army)?.kingdom ?? 0 : q.task?.k === 'defender' ? sim.sett(q.set)?.kingdom ?? 0 : 0);
/** Busca al combatiente enemigo más próximo y actúa. Devuelve true si está peleando. */
export function fightStep(sim: Sim, p: Person, kid: number, range: number, home?: Settlement, siege?: Settlement): boolean {
  if (!sim.wars.size) return false; // Sin guerras no hay a quién buscar.
  let foe: Person | null = null, bd = 99;
  const mine = p.army ? sim.sett(p.set)?.kingdom : -1;
  sim.pgrid.near(p.x, p.y, range, (q, d) => {
    if (d >= bd || q.dead || q === p || (q.set === p.set && mine === kid && !q.army)) return;
    const ok = sideOf(sim, q);
    if (ok && sim.atWar(ok, kid)) { bd = d; foe = q; }
  });
  const post = !!home && home.walls > 0 && inside(sim, home, p), f = foe as Person | null; if (post && (bd > 1 || !f || !inside(sim, home, f)) && pelt(sim, p, home, Math.max(4, ARMS[p.arm].reach > 2 ? ARMS[p.arm].reach + 1 : 0))) return true; if (!f) return false;
  const walled = post && !inside(sim, home!, f);
  if (p.magic && bd <= 8 && p.mana >= 14 && magicOn(sim)) { if (p.cd <= 0) for (const q of battleCast(sim, p, f, (o) => sideOf(sim, o) > 0 && sim.atWar(sideOf(sim, o), kid)) ?? []) toll(sim, p, q); return true; }
  const dry = p.army > 0 && ranged(p) && (hostOf(sim, p)?.ammo ?? 1) <= 0, own = dry ? 1 : ARMS[p.arm].reach, reach = own > 2 ? own : walled ? 4 : own; if (p.army && f.army && bd < 9) captains(sim, p, f); if (p.dead || f.dead) return true;
  if (bd <= reach) { if (p.cd <= 0) { strike(sim, p, f, dry ? 0.5 : walled && reach === 4 ? 0.6 : 1); p.cd = Math.max(1, (SPECIES[p.sp].line === 'elfo' ? 2 : 3) + ARMS[p.arm].slow); if (bd > 2) sim.fx.push({ k: 'flecha', x: p.x, y: p.y, x2: f.x, y2: f.y }); } return true; }
  if (walled) return true; // Tras la muralla se resiste, no se sale.
  if (siege && siege.walls > 0 && inside(sim, siege, f) && !inside(sim, siege, p)) return false;
  if (!stepToward(sim, p, f.x, f.y, 1.1 * suitOf(p).slow)) return false; if (p.unit === 2 && p.mp >= 1 && Math.max(Math.abs(p.x - f.x), Math.abs(p.y - f.y)) > 1) stepToward(sim, p, f.x, f.y, 0); // Un caballo cubre en un día lo que un infante en dos.
  return true;
}

export function strike(sim: Sim, p: Person, f: Person, mult: number): void {
  const { rng, w } = sim, i = sim.idx(f.x, f.y), kf = f.army ? sim.st.armies.find((x) => x.id === f.army)?.kingdom ?? 0 : sim.sett(f.set)?.kingdom ?? 0;
  const ka = p.army ? sim.st.armies.find((x) => x.id === p.army)?.kingdom ?? 0 : sim.sett(p.set)?.kingdom ?? 0;
  const archer = isArcher(sim, p, ka), home = !f.army ? sim.sett(f.set) : undefined;
  const bat = battleFor(sim, ka, kf, f.x, f.y), ha = hostOf(sim, p), hf = hostOf(sim, f), e = edgeOf(sim, p, f); if (bat) for (const q of [p, f]) { const u = q.army ? sim.squad.get(q.id) : undefined; if (u && u.army === q.army && !bat.units.includes(u.id)) { bat.units.push(u.id); if (!u.n0) u.n0 = u.men.length; const g = sim.st.armies.find((o) => o.id === q.army)?.general; if (g && !bat.gens?.includes(g)) (bat.gens ??= []).push(g, u.kingdom); } }
  if (ha && archer && ha.ammo > 0) ha.ammo--; if (ha) ha.lastFight = sim.tick; if (hf) hf.lastFight = sim.tick;
  const bl = blow(sim, p, f, ha && !ha.bat ? ha.form : e.fp, hf && !hf.bat ? hf.form : e.ff, e.op, e.of); bl.dmg *= e.dmg; if (hf && shelter(sim, hf) > 1) bl.hit -= 0.08;
  let hit = 0.52 + bl.hit + e.hit + p.skills[S.COMBAT] / 260 - f.skills[S.COMBAT] / 420 - (f.unit === 2 ? 0.06 : 0) - (w.biome[i] === B.HILLS || w.trees[i] > 110 ? 0.09 : 0);
  if (home && home.walls > 0 && inside(sim, home, f) && !inside(sim, home, p)) hit *= 0.5; else if (home && firm(sim, f)) hit *= 0.78; // Muralla de piedra o muralla de escudos.
  if (p.skills[S.COMBAT] < 100 && rng.chance(0.18)) p.skills[S.COMBAT]++;
  if (!rng.chance(hit)) return;
  const dmg = SPECIES[p.sp].str * bl.dmg * (p.know ? (p.unit === 2 ? 1 + lore(p, 'estribo') / 1000 : archer ? 1 + lore(p, 'compuesto') / 1250 : 1) : 1) * (p.arm === A.daga ? mult : 1) * (1 + p.skills[S.COMBAT] / 120) * (p.unit === 3 ? 1.35 : 1) * (p.traits.includes('fortachón') ? 1.1 : 1) * (hasTech(sim.king(kf), 'acero') ? 0.9 : 1) * rng.float(0.6, 1.25) * mult;
  // Quien huye y ya no da más, tira el arma antes que la vida.
  if (f.army && f.hp < 45 && !archer && bat && sim.squad.get(f.id)?.cmd?.k === 'huir' && ka !== kf && sim.king(ka) && rng.chance(0.3)) { const u = sim.squad.get(f.id); if (hf) hf.men = hf.men.filter((id) => id !== f.id); if (u) { u.men = u.men.filter((id) => id !== f.id); sim.squad.delete(f.id); } if (seize(sim, [f], sim.king(ka)!)) return; }
  hurt(sim, f, dmg, archer ? (ARMS[p.arm].fam === 'ballesta' ? 'un virote en batalla' : 'una flecha en batalla') : 'heridas de batalla', p.id);
  practice(sim, p, armSkill(p.arm), 0.3); if (p.weapon && dull(p, 0.5)) disarm(sim, p); if (!f.dead) injure(sim, f, dmg, woundKind(p), 'una batalla');
  if (f.dead) toll(sim, p, f);
}
/** Cuenta una baja: botín, marcador de la guerra, hartazgo y moral. */
export function toll(sim: Sim, p: Person, f: Person): void {
  const ka = p.army ? sim.st.armies.find((x) => x.id === p.army)?.kingdom ?? 0 : sim.sett(p.set)?.kingdom ?? 0, kf = f.army ? sim.st.armies.find((x) => x.id === f.army)?.kingdom ?? 0 : sim.sett(f.set)?.kingdom ?? 0, b = battleFor(sim, ka, kf, f.x, f.y); strip(p, f);
  const war = sim.st.wars.find((x) => x.id === b?.war), sideA = war?.a.includes(ka);
  if (b) { if (sideA) b.lossD++; else b.lossA++; }
  if (war) { if (sideA) { war.lossD++; war.score += 0.6; } else { war.lossA++; war.score -= 0.6; } }
  const k = sim.king(kf); if (k) k.exhaustion += 70 / Math.max(25, k.pop);
  const af = sim.st.armies.find((x) => x.id === f.army), ap = sim.st.armies.find((x) => x.id === p.army);
  bled(sim, p, f); if (af) af.morale -= (hasTech(k, 'estrategia') ? 40 : 58) / af.size0; if (ap) ap.morale = Math.min(100, ap.morale + 22 / ap.size0);
}

function battleFor(sim: Sim, a: number, b: number, x: number, y: number): Battle | null {
  const war = sim.st.wars.find((w) => !w.end && ((w.a.includes(a) && w.d.includes(b)) || (w.a.includes(b) && w.d.includes(a)))); if (!war) return null;
  for (let n = sim.st.battles.length - 1; n >= 0 && n > sim.st.battles.length - 24; n--) { const q = sim.st.battles[n]; if (!q.closed && q.war === war.id && Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 18) { q.last = sim.tick; return q; } }
  let near: Settlement | null = null, bd = 1e9; for (const s of sim.st.settlements) { if (s.dead) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; near = s; } }
  const nm = near ? (bd < 9 ? `Batalla de ${near.name}` : `Batalla de los campos de ${near.name}`) : 'Batalla sin nombre';
  const c = sim.st.battles.filter((q) => q.name.startsWith(nm)).length;
  const q: Battle = { id: sim.id(), war: war.id, x, y, name: c ? `${nm} ${roman(c + 1)}` : nm, start: sim.tick, last: sim.tick, lossA: 0, lossD: 0, winner: 0, closed: false, units: [], acts: [] };
  sim.st.battles.push(q); war.battles.push(q.id); return q;
}

function closeBattle(sim: Sim, b: Battle): void {
  b.closed = true; const w = sim.st.wars.find((q) => q.id === b.war); if (!w) return;
  const tot = b.lossA + b.lossD, A = sim.king(w.a[0])!, D = sim.king(w.d[0])!;
  const aHere = sim.st.armies.some((a) => w.a.includes(a.kingdom) && a.state !== 'retirada' && near(sim, a, b)), dHere = sim.st.armies.some((a) => w.d.includes(a.kingdom) && a.state !== 'retirada' && near(sim, a, b)) || sim.st.settlements.some((s) => !s.dead && w.d.includes(s.kingdom) && Math.hypot(s.x - b.x, s.y - b.y) < 12);
  const aWins = aHere !== dHere ? aHere : b.lossA < b.lossD; b.winner = aWins ? A.id : D.id; w.score += (aWins ? 1 : -1) * Math.min(10, 2 + tot * 0.3);
  if (tot >= 4) sim.log('batalla', `${b.name}: vence ${aWins ? A.name : D.name}. Caen ${b.lossA} por ${A.name} y ${b.lossD} por ${D.name}.`, tot > 25 ? 4 : 3, { x: b.x, y: b.y, k: [A.id, D.id], num: [A.id, b.lossA, D.id, b.lossD], th: `g${w.id}` });
  if (tot >= 3) for (const a of sim.st.armies) { const side = w.a.includes(a.kingdom), on = side || w.d.includes(a.kingdom), g = sim.person(a.general); if (!on || !g || Math.hypot(g.x - b.x, g.y - b.y) > 20) continue; const won = side === aWins; ordeal(sim, a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p), won ? 'victoria' : 'derrota', { k: side ? D : A, s: b.name, f: tot > 25 ? 1.4 : tot > 10 ? 1.15 : 0.9 }); }
  aftermath(sim, b, (k) => (w.a.includes(k) ? aWins : w.d.includes(k) ? !aWins : undefined)); lesson(sim, b, aWins ? A : D, aWins ? D : A);
}
/** Correría: se llevan lo que pueden de los campos y se vuelven antes de que los corran. */
function raid(sim: Sim, a: Army, t: Settlement, k: Kingdom): void {
  if (t.walls > 0) { a.orderly = true; retreat(sim, a, 'no encuentra por dónde entrar y se retira'); return; } // Los campos quedaron detrás de la muralla.
  let n = 0; for (const i of t.fields) if (sim.w.crop[i] > 20 && sim.rng.chance(0.55)) { sim.w.crop[i] = 1; sim.touch(i); n++; } const got = t.walls > 0 ? 0 : take(t, R.FOOD, Math.min(t.stock[R.FOOD] * 0.15, a.men.length)); a.food += n * 1.2 + got; loot(sim, t, a);
  sim.log('batalla', `Correría de ${k.name} en ${t.name}: ${n} ${n === 1 ? 'campo arrasado' : 'campos arrasados'} y se van con lo que pudieron cargar.`, 2, { set: t.id, k: [k.id, t.kingdom], who: [a.general] }); a.orderly = true; retreat(sim, a, '');
}
const near = (sim: Sim, a: Army, b: Battle) => { const g = sim.person(a.general); return !!g && Math.max(Math.abs(g.x - b.x), Math.abs(g.y - b.y)) < 14; };

// ================================================================== conquista
/** Cada soldado se lleva a cuestas lo más valioso que encuentra. */
function loot(sim: Sim, s: Settlement, a: Army): void {
  for (const id of a.men) { const p = sim.person(id); if (!p || laden(p)) continue; let r = -1, bv = 4; for (let q = 0; q < s.stock.length; q++) { if (q === R.WATER || q === R.FOOD || q === R.BREAD || s.stock[q] < 2) continue; const v = Math.min(s.stock[q], carryCap(p, q)) * s.price[q]; if (v > bv) { bv = v; r = q; } } if (r < 0) break; load(p, r, take(s, r, Math.min(s.stock[r] * 0.6, carryCap(p, r)))); }
}
function conquer(sim: Sim, a: Army, s: Settlement, gen: Person, w: War): void {
  const win = sim.king(a.kingdom)!, old = sim.king(s.kingdom)!, { rng } = sim, sideA = w.a.includes(win.id);
  s.capProg = 0; w.score += (sideA ? 1 : -1) * 22; gen.fame += 14; sim.bio(gen, `Tomó ${s.name} para ${win.name}.`); ordeal(sim, a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p), 'toma', { set: s }); remember(sim, gen, 'ascenso', { s: `tomó ${s.name} al mando de una hueste` });
  const food = s.stock[R.FOOD] * 0.4, gold = s.stock[R.GOLD] * 0.5; s.stock[R.FOOD] -= food; a.food += food; s.stock[R.GOLD] -= gold; spoils(win, a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p), gold);
  a.morale = Math.min(100, a.morale + 14); relOf(old, win.id).grudge += 26; old.legit = clamp(old.legit - 9); win.legit = clamp(win.legit + 5); old.exhaustion += 12;
  const pop = sim.mem(s.id).filter((p) => !p.dead), cruel = gen.pers[P.AGR] > 72 && !a.mercy;
  const refuge = sim.livingSetts(old.id).filter((q) => q !== s).sort((x, y) => Math.hypot(x.x - s.x, x.y - s.y) - Math.hypot(y.x - s.x, y.y - s.y))[0];
  let slain = 0, fled = 0; const lost: Person[] = []; for (const p of pop) if (!p.army) remember(sim, p, 'conquista', { k: win, set: s });
  for (const p of pop) {
    if (p.army) { p.set = refuge?.id ?? 0; p.home = 0; continue; }
    if (p.id === old.ruler && rng.chance(0.4)) { kill(sim, p, 'ejecución', gen.id); slain++; continue; }
    if (!a.mercy && rng.chance((cruel ? 0.22 : 0.05) * (1 - knows(win, 'guerra_justa') * 0.5))) { kill(sim, p, 'saqueo'); lost.push(p); slain++; }
    else if (refuge && rng.chance(0.3)) { p.set = refuge.id; p.home = 0; p.path = null; p.job = 'ninguno'; p.task = { k: 'migrar', x: refuge.x, y: refuge.y, ph: 0, t: 0, id: refuge.id, a: 0, b: 0 }; sim.bio(p, `Huyó de ${s.name}, tomada por ${win.name}.`); fled++; }
    else { p.loyal = Math.max(5, p.loyal - 30); p.happy = Math.max(5, p.happy - 25); if (rng.chance(0.4)) sim.bio(p, `Vivió la caída de ${s.name} en manos de ${win.name}.`); }
  }
  for (const p of lost) if (p.dead) bereave(sim, p, undefined, win);
  if (cruel && rng.chance(0.35)) {
    for (const p of sim.mem(s.id)) if (!p.dead && p.set === s.id) { p.set = 0; p.home = 0; }
    s.dead = sim.tick; loot(sim, s, a); leaveRuin(sim, s); releaseLand(sim, s);
    sim.log('caida', `${win.name} arrasa ${s.name} hasta los cimientos. ${slain} muertos; los demás se dispersan.`, 5, { set: s.id, k: [win.id, old.id], who: [gen.id] });
  } else {
    loot(sim, s, a); s.quota = {}; onConquest(sim, win, old, s, a, cruel); s.kingdom = win.id; s.conquered = sim.tick; s.loyalty = 45; tally(s); s.alarm = -999; retake(sim, s, win);
    for (let y = -s.radius; y <= s.radius; y++) for (let x = -s.radius; x <= s.radius; x++) { const xx = s.x + x, yy = s.y + y; if (xx >= 0 && yy >= 0 && xx < sim.w.w && yy < sim.w.h) sim.touch(sim.idx(xx, yy)); }
    sim.log('guerra', `${win.name} conquista ${s.name}, que era de ${old.name}. ${slain} muertos en el saqueo${fled ? ` y ${fled} refugiados` : ''}.`, 4, { set: s.id, k: [win.id, old.id], who: [gen.id] });
  }
  if (!sim.livingSetts(old.id).length) kingdomFall(sim, old, win);
  else if (a.men.length > a.size0 * 0.55 && a.food > a.men.length * 0.5 && !w.end) { a.state = 'marcha'; a.since = sim.tick; a.target = 0; gen.path = null; } else retreat(sim, a, '');
}
export const onWater = (sim: Sim, p: Person) => isDeepWater(sim.w.biome[sim.idx(p.x, p.y)]);
