import { TPY } from '../core/calendar';
import { feedGroup, goTo, walk } from '../ai/move';
import { fullName } from '../entities/life';
import { SPECIES } from '../entities/species';
import { arm } from '../entities/gear';
import { dropAll, laden, put, take, unload } from '../economy/storage';
import { hasBuilding } from '../economy/buildings';
import { strike } from '../politics/war';
import { hasTech } from '../politics/tech';
import { manual } from '../player/me';
import type { Sim } from '../sim/sim';
import { P, R, S, type Army, type Fleet, type Kingdom, type Person, type Settlement, type Ship } from '../sim/state';
import { MYTHS, can } from '../myth/bestiary';
import { fightBeast, wound } from '../myth/creatures';
import { isDeepWater } from '../world/biomes';
import { convoy } from './crossing';
import { adopt } from './ports';
import { SHIPS, cheb, free, freeShips, holder, idle, pier, sendHome, sink } from './ships';

/** Flotas de guerra: galeras tripuladas por gente de un puerto que salen a bloquear, a cazar o a volver. */
export const FLEET_GOALS: Record<Fleet['goal'], string> = { embarque: 'embarca a su gente', bloqueo: 'bloquea un puerto enemigo', caza: 'busca a la flota enemiga', monstruo: 'persigue a un monstruo marino', escolta: 'escolta a los transportes', emboscada: 'acecha una ruta enemiga', volver: 'vuelve a puerto' };
const CREW = 6;
const isMarine = (sim: Sim, p: Person): boolean => sim.squad.get(p.id)?.role === 'marina';
export const fleetMen = (sim: Sim, f: Fleet): Person[] => f.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead && p.exp === f.id);
const fleetShips = (sim: Sim, id: number): Ship[] => sim.sailing.get(id) ?? [];

/** Pone a navegar las galeras libres de un puerto. */
export function sortie(sim: Sim, s: Settlement, goal: Fleet['then'], aim: number, x: number, y: number): Fleet | null {
  const k = sim.king(s.kingdom); if (!k || !pier(sim, s)) return null; const ships = freeShips(sim, s, 'galera').filter((q) => q.hp > SHIPS.galera.hp * 0.45); if (!ships.length) return null;
  const crew = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army && !p.exp && !p.party && !p.master && !p.sick && !p.preg && p.hp > 55 && !p.office && p.jail <= sim.tick && p.held <= sim.tick && p.id !== k.ruler && p.id !== s.mayor && !manual(sim, p.id) && sim.age(p) < SPECIES[p.sp].life * 0.65);
  const sol = crew.filter((p) => p.job === 'soldado').sort((a, b) => b.rank - a.rank || (isMarine(sim, b) ? 40 : 0) + b.skills[S.COMBAT] - (isMarine(sim, a) ? 40 : 0) - a.skills[S.COMBAT] || a.id - b.id), sea = crew.filter((p) => p.job === 'pescador').sort((a, b) => b.pers[P.COU] - a.pers[P.COU] || a.id - b.id), bold = crew.filter((p) => p.job !== 'soldado' && p.job !== 'pescador' && p.pers[P.COU] > 50);
  const men = [...sol.slice(0, Math.ceil(sol.length * 0.6)), ...sea, ...bold].slice(0, Math.min(ships.length * CREW, Math.floor(s.adults * 0.18))); if (men.length < 5 || s.stock[R.FOOD] < men.length * 4) return null; ships.length = Math.max(1, Math.min(ships.length, Math.floor(men.length / 5)));
  const lead = men.reduce((a, b) => (b.rank * 60 + b.skills[S.LEAD] + b.skills[S.COMBAT] > a.rank * 60 + a.skills[S.LEAD] + a.skills[S.COMBAT] ? b : a)), port = pier(sim, s)!;
  const f: Fleet = { id: sim.id(), kingdom: k.id, from: s.id, lead: lead.id, men: men.map((p) => p.id), goal: 'embarque', then: goal, aim, x, y, since: sim.tick, food: take(s, R.FOOD, men.length * 4), size0: men.length, sunk: 0, prizes: 0, fight: 0 }; sim.st.fleets.push(f);
  for (const q of ships) { q.use = f.id; q.out = false; q.since = sim.tick; } sim.sailing.set(f.id, ships);
  for (const p of men) { dropAll(sim, p); p.exp = f.id; p.task = null; p.path = null; arm(sim, p, s); if (p.bio.length < 45) sim.bio(p, `Embarcó en la flota de ${s.name}${p === lead ? ', al mando' : ''}.`); }
  sim.log('guerra', `${ships.length} ${ships.length === 1 ? 'galera zarpa' : 'galeras zarpan'} de ${s.name} con ${men.length} tripulantes, al mando de ${fullName(lead)}.`, 2, { set: s.id, x: port.x, y: port.y, who: [lead.id], k: [k.id] }); return f;
}
export function goHome(sim: Sim, f: Fleet): void { if (f.goal === 'volver') return; f.goal = 'volver'; f.since = sim.tick; const l = sim.person(f.lead); if (l) l.path = null; }
function disband(sim: Sim, f: Fleet, men: Person[]): void {
  const s = sim.sett(f.from), at = s && pier(sim, s); for (const p of men) { p.exp = 0; p.path = null; p.task = null; if (at && isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) { p.x = at.lx; p.y = at.ly; } if (s && laden(p)) for (const [r, n] of unload(p)) put(sim, s, r, n, p.x, p.y, false); }
  if (s && f.food > 1) put(sim, s, R.FOOD, f.food, s.x, s.y, false); f.men = []; for (const q of [...fleetShips(sim, f.id)]) { q.trips++; sendHome(sim, q); }
}

interface Side { kingdom: number; men: Person[]; ships: Ship[]; lead: Person; army?: Army }
/** Un día de combate en el mar: embestidas entre cascos y abordaje entre personas. */
function clash(sim: Sim, a: Side, b: Side): void {
  const { rng } = sim; sim.fx.push({ k: 'ola', x: b.lead.x, y: b.lead.y });
  for (const [x, y] of [[a, b], [b, a]] as [Side, Side][]) {
    for (const q of x.ships) if (q.kind === 'galera' && y.ships.length && rng.chance(0.4)) { const t = rng.pick(y.ships); t.hp -= rng.float(6, 20) * (y.lead.army ? 1.5 : 1); if (t.hp <= 0) { q.wins++; sink(sim, t, `embestida por «${q.name}»`); y.ships = y.ships.filter((o) => o !== t); } }
    for (const p of x.men) if (!p.dead && p.cd <= 0) { const live = y.men.filter((o) => !o.dead); if (!live.length) break; if (rng.chance(0.45)) strike(sim, p, rng.pick(live), isMarine(sim, p) ? 0.98 : 0.75); p.cd = 3; }
  }
}
const atSea = (sim: Sim, p: Person | undefined): p is Person => !!p && !p.dead && isDeepWater(sim.w.biome[sim.idx(p.x, p.y)]);
/** Fuerza de guerra enemiga a la vista de una flota. */
function foeAt(sim: Sim, f: Fleet, me: Person): Side | null {
  for (const o of sim.st.fleets) if (o !== f && o.men.length && sim.atWar(o.kingdom, f.kingdom)) { const l = sim.person(o.lead); if (atSea(sim, l) && cheb(l.x, l.y, me.x, me.y) <= 4) return { kingdom: o.kingdom, men: fleetMen(sim, o), ships: fleetShips(sim, o.id), lead: l }; }
  for (const o of sim.st.armies) if (o.sea && sim.atWar(o.kingdom, f.kingdom)) { // Transportes a la vista: sólo pelean los que van a bordo de esos barcos.
    const ships = convoy(sim, o).filter((q) => q.out && q.men?.length && cheb(q.x, q.y, me.x, me.y) <= 4); if (!ships.length) continue; const men = ships.flatMap((q) => q.men!).map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead); if (men.length) return { kingdom: o.kingdom, men, ships, lead: men.find((p) => p.id === o.general) ?? men[0], army: o }; } return null;
}
/** El barco apresado pasa a un puerto propio con amarra; si no hay ninguno, se lo echa a pique. */
function prize(sim: Sim, f: Fleet, q: Ship): boolean {
  free(sim, q); idle(q); f.prizes++; if (!adopt(sim, q, f.kingdom)) { sink(sim, q, 'hundido por quienes lo apresaron'); return false; } q.use = f.id; q.out = true; q.since = sim.tick; const mine = sim.sailing.get(f.id); if (mine) mine.push(q); else sim.sailing.set(f.id, [q]); return true;
}
/** Un mercante enemigo a tiro pierde la carga y el barco. */
function seize(sim: Sim, f: Fleet, me: Person): void {
  const reach = f.goal === 'emboscada' ? 7 : 3;
  // Un transporte que vuelve vacío o un barco que regresa solo no tiene quién lo defienda.
  for (const q of sim.st.ships) if (q.leg && q.out && !q.men?.length && cheb(q.x, q.y, me.x, me.y) <= reach && sim.atWar(sim.setts.get(q.set)?.kingdom ?? 0, f.kingdom)) { const from = sim.setts.get(q.set); if (prize(sim, f, q)) sim.log('batalla', `La flota de ${sim.king(f.kingdom)!.name} apresa a «${q.name}»${from ? `, de ${from.name}` : ''}, que navegaba sin tropa.`, 2, { x: q.x, y: q.y, k: [f.kingdom, ...(from ? [from.kingdom] : [])], who: [me.id] }); return; }
  for (const q of sim.st.ships) { if (!q.use || !q.out || q.use === f.id || cheb(q.x, q.y, me.x, me.y) > reach) continue; const p = sim.person(q.use), s = p && sim.sett(p.set); if (!p || !s || !atSea(sim, p) || holder(p) !== q.use || !sim.atWar(s.kingdom, f.kingdom)) continue; const home = sim.sett(f.from), what = laden(p); let n = 0; for (const [r, m] of unload(p)) { n += m; if (r === R.FOOD || r === R.BREAD) f.food += m; else if (home) home.stock[r] = Math.min(home.cap[r], home.stock[r] + m); }
    p.path = null; p.task = null; prize(sim, f, q); p.x = q.lx; p.y = q.ly; sim.bio(p, `Una flota enemiga le quitó la «${q.name}» y lo dejó en la costa.`.replace('lo dejó', p.sex ? 'lo dejó' : 'la dejó'));
    sim.log('batalla', `La flota de ${sim.king(f.kingdom)!.name} apresa a «${q.name}», de ${s.name}${what && n > 2 ? `, con ${Math.round(n)} unidades de carga` : ''}.`, 2, { x: q.x, y: q.y, k: [f.kingdom, s.kingdom], who: [me.id, p.id] }); return; }
}
/** Dónde está la presa de una flota de caza: otra flota o los barcos que llevan a una hueste. */
function quarry(sim: Sim, id: number): { x: number; y: number } | undefined {
  const o = sim.st.fleets.find((q) => q.id === id && q.men.length); if (o) return sim.person(o.lead); const a = sim.st.armies.find((q) => q.id === id && q.sea); return a && convoy(sim, a).find((q) => q.out);
}
/** Todas las flotas, una vez por día. */
export function fleetsDay(sim: Sim): void {
  const st = sim.st; if (!st.fleets.length) return;
  for (const f of st.fleets) {
    const men = fleetMen(sim, f); f.men = men.map((p) => p.id); const k = sim.king(f.kingdom), ships = fleetShips(sim, f.id), home = sim.sett(f.from), at = home && pier(sim, home); if (!men.length) continue; if (!k || k.dead || !home || home.kingdom !== f.kingdom || !at) { for (const p of men) p.exp = 0; f.men = []; continue; }
    let me = men.find((p) => p.id === f.lead); if (!me) { me = men.reduce((a, b) => (b.skills[S.LEAD] > a.skills[S.LEAD] ? b : a)); f.lead = me.id; } for (const p of men) if (p.cd > 0) p.cd--;
    if (!ships.length && f.goal !== 'embarque') { disband(sim, f, men); continue; }
    if (f.goal === 'embarque') { // Cada cual camina hasta el muelle; la flota no zarpa sin su gente.
      let ready = 0; for (const p of men) { if (cheb(p.x, p.y, at.lx, at.ly) <= 1) { ready++; continue; } if (!p.path && !goTo(sim, p, at.lx, at.ly)) { p.exp = 0; continue; } walk(sim, p); }
      if (ready >= men.length * 0.85 || (sim.tick - f.since > 60 && ready >= 4)) { for (const p of men) if (cheb(p.x, p.y, at.lx, at.ly) > 1) { p.exp = 0; p.path = null; } f.goal = f.then; f.since = sim.tick; } else if (sim.tick - f.since > 60) disband(sim, f, men); continue;
    }
    if (!feedGroup(men, f)) goHome(sim, f); let foe = foeAt(sim, f, me);
    // Quien acecha deja pasar a los fuertes y cae sobre los débiles: el primer choque es suyo.
    if (foe && f.goal === 'emboscada' && sim.tick - f.fight > 25) { if (foe.men.length > men.length * 0.95) foe = null; else { sim.log('batalla', `La flota de ${k.name} estaba al acecho y cae sobre ${foe.army ? 'los transportes' : 'la flota'} de ${sim.king(foe.kingdom)!.name}.`, 3, { x: me.x, y: me.y, k: [f.kingdom, foe.kingdom], who: [me.id] }); for (const p of men) if (!p.dead) strike(sim, p, sim.rng.pick(foe.men), 0.7); foe.men = foe.men.filter((p) => !p.dead); f.fight = sim.tick; } }
    if (foe) {
      if (sim.tick - f.fight > 25) sim.log('batalla', `Combate naval: la flota de ${k.name} choca con ${foe.army ? 'los transportes' : 'la flota'} de ${sim.king(foe.kingdom)!.name}.`, 3, { x: me.x, y: me.y, k: [f.kingdom, foe.kingdom], who: [me.id, foe.lead.id] }); f.fight = sim.tick; const before = foe.ships.length; clash(sim, { kingdom: f.kingdom, men, ships, lead: me }, foe); f.sunk += Math.max(0, before - foe.ships.length);
      const left = foe.men.filter((p) => !p.dead).length; if (!left && foe.ships.length) { for (const q of [...foe.ships]) prize(sim, f, q); sim.log('batalla', `La flota de ${k.name} apresa ${foe.ships.length} ${foe.ships.length === 1 ? 'barco' : 'barcos'} en combate.`, 3, { x: me.x, y: me.y, k: [f.kingdom, foe.kingdom], who: [me.id] }); }
      if (men.filter((p) => !p.dead).length < f.size0 * 0.5) goHome(sim, f); if (f.goal !== 'volver') continue;
    }
    // Un monstruo a tiro: la gente pelea desde cubierta y las galeras lo embisten.
    if (atSea(sim, me)) { const b = st.creatures.find((c) => c.hp > 0 && can(c.sp, 'mar') && !MYTHS[c.sp].good && cheb(c.x, c.y, me.x, me.y) <= 2); if (b) { for (const p of men) if (!p.dead) fightBeast(sim, p, 3, b.id); for (const q of ships) if (q.kind === 'galera' && b.hp > 0 && sim.rng.chance(0.2)) { wound(sim, b, sim.rng.float(12, 30), me); q.hp -= 1; } if (men.filter((p) => !p.dead).length < f.size0 * 0.5) goHome(sim, f); if (f.goal !== 'volver') continue; } }
    seize(sim, f, me); const goal = f.goal as Fleet['goal'];
    if (goal !== 'volver') {
      const wild = goal === 'monstruo' ? st.creatures.find((c) => c.id === f.aim && c.hp > 0) : undefined; if (wild && cheb(wild.x, wild.y, f.x, f.y) > 1) { f.x = wild.x; f.y = wild.y; me.path = null; }
      const t = goal === 'bloqueo' ? sim.sett(f.aim) : undefined, guard = goal === 'escolta' ? st.armies.find((q) => q.id === f.aim && q.sea) : undefined, prey = goal === 'caza' || guard ? quarry(sim, f.aim) : undefined;
      if ((goal === 'bloqueo' && (!t || !sim.atWar(t.kingdom, f.kingdom))) || (goal === 'emboscada' && !st.wars.some((w) => !w.end && [...w.a, ...w.d].includes(f.kingdom))) || (goal === 'caza' && !prey) || (goal === 'escolta' && !guard) || (goal === 'monstruo' && !wild) || sim.tick - f.since > TPY * 1.2) goHome(sim, f);
      else if (prey) { if (cheb(prey.x, prey.y, f.x, f.y) > 3) { f.x = prey.x; f.y = prey.y; me.path = null; } }
      else if (t && goal === 'bloqueo' && cheb(me.x, me.y, f.x, f.y) <= 1) { const was = sim.tick - t.sea.block > 40; t.sea.block = sim.tick; if (was) sim.log('guerra', `La flota de ${k.name} bloquea el puerto de ${t.name}.`, 2, { set: t.id, k: [f.kingdom, t.kingdom], who: [me.id] }); if (sim.rng.chance(0.02)) { const d = freeShips(sim, t); if (d.length) { const q = sim.rng.pick(d); q.hp -= 45; sim.fx.push({ k: 'fuego', x: q.x, y: q.y }); if (q.hp <= 0) sink(sim, q, 'incendiada en su propio muelle'); } } }
    }
    const g = f.goal === 'volver' ? at : f; if (cheb(me.x, me.y, g.x, g.y) > 0) { if (!me.path && !goTo(sim, me, g.x, g.y, true)) { if (f.goal === 'volver') { disband(sim, f, men); continue; } goHome(sim, f); continue; } walk(sim, me, 1.1); for (const p of men) if (p !== me && !p.dead) { p.x = me.x; p.y = me.y; } }
    if (f.goal === 'volver' && cheb(me.x, me.y, at.x, at.y) <= 1) { const n = men.filter((p) => !p.dead); if (f.sunk + f.prizes) { me.fame += 4 * (f.sunk + f.prizes); sim.bio(me, `Volvió al mando de la flota de ${home.name}, con ${f.sunk} barcos hundidos y ${f.prizes} apresados.`); } disband(sim, f, n); }
  }
  if (st.fleets.some((f) => !f.men.length)) st.fleets = st.fleets.filter((f) => f.men.length);
}
const overseas = (sim: Sim, a: Army): boolean => { const g = sim.person(a.general), t = sim.sett(a.state === 'retirada' ? a.from : a.target), r = sim.regions(); return !!g && !!t && r[sim.idx(g.x, g.y)] !== r[sim.idx(t.x, t.y)]; };
/** Agua honda a mitad de camino, a distancia de verlos salir sin que los vean. */
export function lurk(sim: Sim, s: Settlement, t: Settlement): { x: number; y: number } | undefined {
  const a = pier(sim, s), b = pier(sim, t); if (!a || !b) return; const w = sim.w;  let best: { x: number; y: number } | undefined, bv = 1e9; for (let y = b.y - 14; y <= b.y + 14; y++) for (let x = b.x - 14; x <= b.x + 14; x++) { if (x < 1 || y < 1 || x >= w.w - 1 || y >= w.h - 1 || !isDeepWater(w.biome[sim.idx(x, y)])) continue; const d = cheb(x, y, b.x, b.y); if (d < 7) continue; const v = Math.abs(d - 9) * 3 + Math.hypot(x - a.x, y - a.y) * 0.3; if (v < bv) { bv = v; best = { x, y }; } } return best;
}
/** Mando naval de un reino, cada mes: romper bloqueos propios y cerrar puertos ajenos. */
export function navyMonth(sim: Sim, k: Kingdom): void {
  if (!hasTech(k, 'armada')) return; const st = sim.st, foes = sim.livingKings().filter((o) => sim.atWar(o.id, k.id)); 
  // Un monstruo que hunde barcos cerca de un puerto propio también saca a la flota.
  for (const b of st.creatures) if (b.hp > 0 && b.kills > 0 && can(b.sp, 'mar') && !MYTHS[b.sp].good && !st.fleets.some((f) => f.aim === b.id)) { const s = sim.livingSetts(k.id).find((q) => cheb(q.x, q.y, b.x, b.y) < 45 && freeShips(sim, q, 'galera').length); if (s && sim.rng.chance(0.4)) { sortie(sim, s, 'monstruo', b.id, b.x, b.y); break; } }
  if (!foes.length) return;
  for (const s of sim.livingSetts(k.id)) {
    if (!freeShips(sim, s, 'galera').length || !hasBuilding(sim, s, 'puerto') || sim.tick - s.alarm < 15) continue;
    // Lo primero es cortar un desembarco; las galeras que hacen falta para cruzar tropa propia no salen a otra cosa.
    const land = st.armies.find((o) => o.sea && sim.atWar(o.kingdom, k.id) && convoy(sim, o).some((q) => q.out && cheb(q.x, q.y, s.x, s.y) < 55)); if (land) { const q = quarry(sim, land.id); if (q && sortie(sim, s, 'caza', land.id, q.x, q.y)) continue; }
    // Con enemigos en el agua, los transportes no cruzan solos.
    const own = st.armies.find((a) => a.kingdom === k.id && a.sea && !st.fleets.some((f) => f.aim === a.id && f.kingdom === k.id)), rough = foes.some((o) => hasTech(o, 'armada')); if (own && rough) { const q = quarry(sim, own.id) ?? { x: own.sea!.wx, y: own.sea!.wy }; if (cheb(q.x, q.y, s.x, s.y) < 70 && sortie(sim, s, 'escolta', own.id, q.x, q.y)) continue; }
    if (st.armies.some((a) => a.kingdom === k.id && !a.sea && a.state !== 'asedio' && overseas(sim, a))) continue;
    const near = st.fleets.find((o) => sim.atWar(o.kingdom, k.id) && o.goal !== 'embarque' && cheb(o.x, o.y, s.x, s.y) < 60); if (near && sim.rng.chance(0.6)) {
      // Ir de a poco es regalar barcos: si solos no alcanzan, salen juntas las galeras de todos los puertos, o no sale ninguna.
      const them = fleetShips(sim, near.id).length, here = freeShips(sim, s, 'galera').length, all = here >= them ? [] : sim.livingSetts(k.id).filter((q) => q !== s && cheb(q.x, q.y, near.x, near.y) < 80 && freeShips(sim, q, 'galera').length > 0); if (here + all.reduce((n, q) => n + freeShips(sim, q, 'galera').length, 0) < them) continue;
      const went = [s, ...all].filter((q) => sortie(sim, q, 'caza', near.id, near.x, near.y)); if (went.length > 1) sim.log('guerra', `${k.name} junta las galeras de ${went.map((q) => q.name).join(', ').replace(/, ([^,]*)$/, ' y $1')} contra la flota de ${sim.king(near.kingdom)?.name ?? 'su enemigo'}.`, 2, { k: [k.id, near.kingdom], x: near.x, y: near.y }); continue; } if (st.fleets.some((o) => o.kingdom === k.id && o.from === s.id) || !sim.rng.chance(0.4)) continue;
    let b: Settlement | null = null, bs = 95, bp: { x: number; y: number } | null = null; for (const t of st.settlements) if (!t.dead && sim.atWar(t.kingdom, k.id) && hasBuilding(sim, t, 'puerto')) { const p = pier(sim, t), d = Math.hypot(t.x - s.x, t.y - s.y) + (st.fleets.some((o) => o.aim === t.id && o.kingdom === k.id) ? 60 : 0); if (p && d < bs) { bs = d; b = t; bp = p; } } if (b && bp) { // Un puerto con más galeras que las propias no se bloquea: se lo acecha.
      const strong = freeShips(sim, b, 'galera').length > freeShips(sim, s, 'galera').length || k.mil.war?.way === 'guerrilla' || k.mil.war?.way === 'desgaste', q = strong ? lurk(sim, s, b) : undefined; if (q) sortie(sim, s, 'emboscada', b.id, q.x, q.y); else sortie(sim, s, 'bloqueo', b.id, bp.x, bp.y); }
  }
}
/** Escuadras de un reino y ejércitos embarcados, para la interfaz. */
export const navyOf = (sim: Sim, k: Kingdom): Fleet[] => sim.st.fleets.filter((f) => f.kingdom === k.id);
export const embarked = (sim: Sim, a: Army): Ship[] => sim.sailing.get(a.id) ?? [];
