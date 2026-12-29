import { armSkill, mastery, practice, sk } from '../entities/practice';
import { manual } from '../player/me';
import { MOVES, crit, guardOf, knock, pauseOf, pop, resistMagic, spend, sta, type MoveDef } from '../combat/duel';
import { AT, bodyOf, down, edge, gain, grip, has as marked, injure, maxLife, mobility, out, rollZone, under } from '../entities/body';
import { findPath } from '../ai/path';
import { ARMS, ranged, suitOf } from '../entities/gear';
import { fullName, hurt } from '../entities/life';
import { SPECIES } from '../entities/species';
import { buildingsOf, burnBuilding } from '../economy/buildings';
import { battleCast } from '../magic/spells';
import { has } from '../law/legal';
import type { Sim } from '../sim/sim';
import { R, S, type Creature, type Person, type Settlement } from '../sim/state';
import { inMap } from '../world/world';
import { isWater, walkable } from '../world/biomes';
import { ignite } from '../world/environment';
import { seasonOf } from '../core/calendar';
import { M, MYTHS, can, type Harm } from './bestiary';
import { bonus, rollLoot, stow } from '../entities/items';
import { SHIPS, sink } from '../sea/ships';
import { lairOf, lordFalls } from './lairs';
import { credit } from '../orgs/guilds';
import { sealed } from '../politics/ring';
import { MOODS } from '../regions/data';
import { dealt, spares } from '../regions/life';
import { hitPart, nearestPart } from '../siege/walls';

const far = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
export const mythsOn = (sim: Sim): boolean => !sim.st.off.includes('criaturas');
export const mythName = (c: Creature): string => { const d = MYTHS[c.sp]; return c.name ? `${c.name}, ${d.fem ? 'la' : 'el'} ${d.name.toLowerCase()}` : `${d.fem ? 'una' : 'un'} ${d.name.toLowerCase()}`; };
const the = (c: Creature): string => (c.name ? c.name : `${MYTHS[c.sp].fem ? 'La' : 'El'} ${MYTHS[c.sp].name.toLowerCase()}`);
const A1 = ['Var', 'Mor', 'Ash', 'Kel', 'Dra', 'Ur', 'Szo', 'Tha', 'Ig', 'Rho'], A2 = ['ga', 'the', 'zu', 'ri', 'xa', 'mo', 'ka', 'le'], A3 = ['roth', 'nax', 'mir', 'dûn', 'vael', 'ssar', 'gor', 'lith'];

export const mythCall = (sim: Sim): string => sim.rng.pick(A1) + sim.rng.pick(A2) + sim.rng.pick(A3);
/** ¿Puede estar parada ahí esa especie? */
export const fits = (sim: Sim, sp: number, i: number): boolean => { const b = sim.w.biome[i]; return can(sp, 'mar') ? isWater(b) : MYTHS[sp].fly || (walkable(b) && !isWater(b)); };
export function spawnCreature(sim: Sim, sp: number, x: number, y: number, o: { boss?: number; set?: number; quiet?: boolean } = {}): Creature {
  const d = MYTHS[sp], { rng } = sim, c: Creature = { id: sim.id(), sp, x, y, hx: x, hy: y, hp: d.hp, name: d.rank >= 4 ? mythCall(sim) : '', born: sim.tick, goal: 'ronda', aim: 0, until: 0, cd: 0, gold: d.gold * rng.float(0.6, 1.5), kills: 0, set: o.set ?? 0, boss: o.boss ?? 0 };
  sim.st.creatures.push(c); if (!o.quiet) { const s = near(sim, x, y, 40); sim.log('criatura', d.rank >= 4 ? `${mythName(c)} ${d.good ? 'aparece' : 'hace su guarida'} ${s ? `cerca de ${s.name}` : 'en tierras sin nombre'}.`.replace(/^./, (q) => q.toUpperCase()) : `${d.pack[1] > 1 ? `Se ven ${d.plural.toLowerCase()}` : `Se ve ${d.fem ? 'una' : 'un'} ${d.name.toLowerCase()}`} ${s ? `cerca de ${s.name}` : 'en tierras salvajes'}.`, d.rank >= 4 ? 3 : 1, { x, y, set: s?.id }); }
  return c;
}
export function near(sim: Sim, x: number, y: number, r: number): Settlement | undefined { let b: Settlement | undefined, bd = r + 1; for (const s of sim.st.settlements) { if (s.dead) continue; const d = far(s.x, s.y, x, y); if (d < bd) { bd = d; b = s; } } return b; }

/** Una criatura de cierta clase aparece en su terreno, lejos de los pueblos si es maligna. */
export function arrive(sim: Sim, sp: number): boolean {
  const d = MYTHS[sp], { rng, w } = sim, min = d.good ? 9 : 13 + d.rank * 2;
  for (let t = 0; t < 90; t++) { const x = rng.int(w.w), y = rng.int(w.h), i = sim.idx(x, y); if (!d.home.includes(w.biome[i]) || !fits(sim, sp, i) || near(sim, x, y, can(sp, 'mar') ? 7 : min)) continue; const n = rng.range(d.pack[0], d.pack[1]); for (let k = 0; k < n; k++) { const nx = Math.min(w.w - 1, x + k % 3), ny = Math.min(w.h - 1, y + ((k / 3) | 0)); const ok = fits(sim, sp, sim.idx(nx, ny)); spawnCreature(sim, sp, ok ? nx : x, ok ? ny : y, { quiet: k > 0 }); } return true; }
  return false;
}
/** Censo mensual: el mundo sostiene pocas criaturas, y las peores tardan años en aparecer. */
export function mythMonth(sim: Sim): void {
  const st = sim.st; for (const c of st.creatures) { if (c.boss) { const b = sim.person(c.boss); if (!b || b.dead) c.hp = 0; } }
  if (!mythsOn(sim)) return; const { rng } = sim, year = sim.tick / 120, room = (sim.w.w * sim.w.h) / 2600, n = [0, 0]; for (const c of st.creatures) if (!c.set && !c.boss) if (!c.saga) n[MYTHS[c.sp].good ? 1 : 0] += MYTHS[c.sp].pack[1] > 2 ? 0.25 : 1;
  for (const good of [0, 1]) {
    if (n[good] >= Math.max(2, room * (good ? 0.6 : 0.8)) || !rng.chance(0.09)) continue;
    const l = MYTHS.map((d, i) => ({ d, i })).filter(({ d, i }) => Number(d.good) === good && d.weight && year >= (d.good ? (d.rank - 1) : d.rank * 2) && st.creatures.filter((c) => c.sp === i).length < d.pack[1] * 1.6 && !(d.rank === 5 && st.creatures.some((c) => c.sp === i)) && !(i === M.fenix && st.creatures.some((c) => c.sp === i))); if (!l.length) continue;
    let r = rng.next() * l.reduce((a, q) => a + q.d.weight, 0), k = 0; while (k < l.length - 1 && (r -= l[k].d.weight) > 0) k++; arrive(sim, l[k].i);
  }
}

// ------------------------------------------------------------------ movimiento
export function go(sim: Sim, c: Creature, x: number, y: number): boolean {
  const { w } = sim, d = MYTHS[c.sp]; for (let n = 0; n < d.speed; n++) { if (d.speed === 1 && n === 0 && (sim.tick + c.id) % 3 === 0) return true; const dx = Math.sign(x - c.x), dy = Math.sign(y - c.y); if (!dx && !dy) return true;
    let ok = false; for (const [a, b] of [[dx, dy], [dx, 0], [0, dy], [dy, dx], [-dy, dx]]) { const nx = c.x + a, ny = c.y + b; if ((!a && !b) || !inMap(w, nx, ny)) continue; const i = sim.idx(nx, ny); if (fits(sim, c.sp, i) && (d.fly || !w.flood[i])) { c.x = nx; c.y = ny; ok = true; break; } } if (!ok) return false; }
  return true;
}
/** Un jefe aguanta más que otro de su especie. */
export const maxHpOf = (c: Creature): number => MYTHS[c.sp].hp * (c.lord ? 1.35 : 1);
export const harmOf = (p: Person): Harm => { const k = ARMS[p.arm].kind; return !p.weapon ? 'golpe' : k === 'tiro' ? 'punta' : k; };
/** Cuánto daño entra según el tipo: la especie resiste o sufre, y un jefe tiene además su punto débil. */
export const taken = (c: Creature, h: Harm): number => (MYTHS[c.sp].vs?.[h] ?? 1) * (c.lord?.flaw === h ? 1.35 : 1);
const say = (sim: Sim, c: Creature, text: string, imp: number, s?: Settlement, who: number[] = []) => sim.log('criatura', text, imp, { x: c.x, y: c.y, set: s?.id, k: s ? [s.kingdom] : [], who });

/** Golpe de una criatura sobre alguien. */
function maul(sim: Sim, c: Creature, p: Person, mult = 1): void {
  const d = MYTHS[c.sp], { rng } = sim, t = sim.tick, g = p.fight && (p.fight.until ?? 0) >= t ? p.fight.guard : undefined, helpless = out(sim, p) || down(sim, p); if (p.fight) p.fight.last = t;
  if (!helpless && !rng.chance(0.62 - p.skills[S.COMBAT] / 320 - (p.shield ? 0.07 : 0) - edge(p, AT.DES) * 0.35 - (sk(p, 'esquiva') - p.skills[S.COMBAT] * 0.4) / 380 + (1 - mobility(p)) * 0.25 - (g === 'esquiva' ? 0.5 : 0))) { practice(sim, p, 'esquiva', 0.4); if (g === 'esquiva' && p.fight) { p.fight.open = t + 4; p.fight.until = 0; } if (manual(sim, p.id)) pop(sim, p.x, p.y, 0, 'nada', 'esquiva'); return; }
  const block = g === 'bloqueo' || (!helpless && !!p.shield && rng.chance(sk(p, 'defensa') / 260)), z = rollZone(sim); let n = d.str * rng.float(0.6, 1.3) * suitOf(p).keep * (z === 0 && p.helm ? 0.75 : z > 1 && p.limb ? 0.82 : 1) * (1 - Math.min(0.4, bonus(p, 'def'))) * mult * (c.lord ? 1.2 : 1) * (can(c.sp, 'noche') && seasonOf(t) === 3 ? 1.25 : 1) * (block ? 1 - guardOf(p) * 0.8 : 1) * (under(sim, p, 'amparo') ? 0.6 : 1);
  if (block) { practice(sim, p, 'defensa', 0.6); spend(p, 5 + n * 0.3); if (p.fight) p.fight.open = t + 4; } if (c.sp === M.dragon) n *= 1 - resistMagic(p) * 0.5;
  if (can(c.sp, 'drena')) c.hp = Math.min(maxHpOf(c), c.hp + n * 1.5); if (can(c.sp, 'contagia') && rng.chance(0.3)) p.bleed = Math.max(p.bleed ?? 0, 12); else if (n > 24 && rng.chance(0.25)) p.bleed = Math.max(p.bleed ?? 0, 6); if (can(c.sp, 'petrifica') && rng.chance(0.35)) p.cd = Math.max(p.cd, 8);
  hurt(sim, p, n, c.sp === M.dragon ? 'el fuego de un dragón' : `el ataque de ${mythName(c)}`); if (manual(sim, p.id)) pop(sim, p.x, p.y, Math.round(n), 'mal', block ? 'bloqueado' : ''); if (p.dead) { c.kills++; const l = lairOf(sim, c); if (l) l.victims++; if (p.fame > 40) say(sim, c, `${the(c)} mata a ${fullName(p)}.`, 2, sim.sett(p.set), [p.id]); return; }
  const w = injure(sim, p, n, c.sp === M.dragon ? 'quemadura' : can(c.sp, 'fuego') ? 'quemadura' : d.cls === 'humanoide' ? 'golpe' : 'mordida', `el ataque de ${mythName(c)}`, z); if (n > 26 && rng.chance(0.3)) { knock(sim, c, p); bodyOf(p).down = t + 2; }
  // Sobrevivir a ciertas mordidas cambia para siempre.
  if (w && w.sev > 25 && sim.adult(p)) { if (c.sp === M.vampiro && rng.chance(0.08)) gain(sim, p, 'vampírico', 'Lo mordió un vampiro y vivió. Desde entonces no soporta el sol.'); else if (c.sp === M.licantropo && rng.chance(0.1)) gain(sim, p, 'licántropo', 'Lo mordió un licántropo y vivió. En invierno ya no es el mismo.'); }
}
/** Quien pelea busca una criatura enemiga cerca y la enfrenta. Devuelve true si gastó su día. */
export function fightBeast(sim: Sim, p: Person, range: number, only = 0, step?: (x: number, y: number) => void, mv: MoveDef = MOVES.golpe): boolean {
  let b: Creature | undefined, bd = range + 1; for (const c of sim.st.creatures) { if (c.hp <= 0 || (only ? c.id !== only : MYTHS[c.sp].good && !(c.saga?.awake && c.goal !== 'ronda'))) continue; const d = far(c.x, c.y, p.x, p.y); if (d < bd) { bd = d; b = c; } } if (!b) return false;
  const c = b, a = ARMS[p.arm], d = MYTHS[c.sp], old = p.party > 0 || !!p.army || p.skills[S.COMBAT] >= 24 || p.job === 'soldado' || p.task?.k === 'defender';
  if (d.rank >= 4 && !old) return false; // Contra algo así, el vecino común sólo pelea si salió con los demás (myth/mob.ts).

  if (p.magic && bd <= 8 && p.mana >= 14) { if (p.cd <= 0) battleCast(sim, p, c, () => false, (n) => wound(sim, c, n * taken(c, 'magia') * (1 + bonus(p, 'arc') / 60), p)); return true; }
  if (bd <= Math.max(1, a.reach)) {
    if (p.cd > 0) return true; p.cd = pauseOf(p); if (bd > 2) sim.fx.push({ k: 'flecha', x: p.x, y: p.y, x2: c.x, y2: c.y }); if (p.skills[S.COMBAT] < 100 && sim.rng.chance(0.2)) p.skills[S.COMBAT]++; practice(sim, p, armSkill(p.arm), 0.35); const mine = manual(sim, p.id), counter = !!p.fight?.open && p.fight.open >= sim.tick; if (mine) spend(p, mv.sta); if (p.fight) { p.fight.open = undefined; p.fight.last = sim.tick; }
    if (!sim.rng.chance((0.6 + p.skills[S.COMBAT] / 260 + mv.hit + (counter ? 0.25 : 0) + (mastery(p) - p.skills[S.COMBAT] * 0.5) / 330 + edge(p, a.reach > 2 ? AT.PER : AT.DES) * 0.35) * (d.fly && a.reach < 3 && d.rank > 2 ? 0.45 : 1) * (mine && sta(p) < 12 ? 0.6 : 1))) { if (mine) pop(sim, c.x, c.y, 0, 'nada', 'erra'); return true; }
    const bone = c.sp === M.esqueleto ? (ranged(p) ? 0.35 : p.arm === 4 ? 1.8 : 1) : 1; const big = sim.rng.chance(crit(p)), n = (big ? 1.6 : 1) * mv.dmg * (counter ? 1.3 : 1) * grip(p) * (1 + edge(p, AT.FUE) * 0.8) * (p.ench ? 1.18 : 1) * (under(sim, p, 'vigor') ? 1.3 : 1) * SPECIES[p.sp].str * (1 + (p.weapon || (p.tool > 0 ? 0.6 : 0)) * 0.35) * a.dmg * (1 + p.skills[S.COMBAT] / 90) * (1 - d.hide * (1 - a.pierce)) * bone * taken(c, harmOf(p)) * (1 + bonus(p, 'atk')) * (p.party > 0 ? 1.7 * prepOf(sim, p) : 1) * sim.rng.float(0.7, 1.4); wound(sim, c, n, p); if (mine) pop(sim, c.x, c.y, Math.round(n), big ? 'critico' : 'bien'); if (marked(p, 'vampírico') || p.ench === 'sangre') p.hp = Math.min(maxLife(p), p.hp + n * 0.15); if (mv.id === 'empujon' && d.rank < 3) { knock(sim, p, c); c.cd = Math.max(c.cd, 4); } else if (mv.id === 'fuerte' && d.rank < 4) c.cd = Math.max(c.cd, 2); return true;
  }
  if (step) step(c.x, c.y); return !!step;
}
/** Lo que suma haber planeado bien la salida. */
const prepOf = (sim: Sim, p: Person): number => 1 + (sim.st.parties.find((q) => q.id === p.party)?.plan?.prep ?? 0);
export function wound(sim: Sim, c: Creature, n: number, p?: Person): void { if (c.hp <= 0) return; if (p && p.party > 0) { const g = sim.st.parties.find((q) => q.id === p.party); if (g) (g.dmg ??= {})[p.id] = (g.dmg[p.id] ?? 0) + Math.min(n, c.hp); } c.hp -= n; if (p && !c.aim) c.aim = p.id; if (c.hp <= 0) slay(sim, c, p); }

function slay(sim: Sim, c: Creature, p?: Person): void {
  const d = MYTHS[c.sp], { rng } = sim; c.hp = 0; sim.fx.push({ k: 'humo', x: c.x, y: c.y }); lordFalls(sim, c, p);
  if (c.sp === M.fenix) { spawnCreature(sim, c.sp, c.hx, c.hy, { quiet: true }).name = c.name; say(sim, c, `${the(c)} cae y renace de sus cenizas.`, 3); return; }
  if (!p) return; const s = sim.sett(p.set), k = s && sim.king(s.kingdom), pt = p.party > 0 ? sim.st.parties.find((q) => q.id === p.party) : undefined; p.kills++;
  if (d.good) { p.fame = Math.max(0, p.fame - 10); if (d.rank > 1) say(sim, c, `${fullName(p)} mata a ${mythName(c)}. En los pueblos lo lloran.`, 3, s, [p.id]); if (s) for (const q of sim.mem(s.id)) q.happy = Math.max(0, q.happy - d.rank); if (pt) pt.gold += 4 * d.rank; else p.gold += 4 * d.rank; return; }
  const gold = c.gold + (k && has(k, 'recompensas') && s ? bounty(s, d.rank * 2) : 0); if (pt) { pt.gold += gold; pt.slain++; pt.fame += d.rank * d.rank; } else if (s && !p.army) s.stock[R.GOLD] += gold * 0.7, p.gold += gold * 0.3; else p.gold += gold;
  // Lo que se aprovecha del cuerpo: queda en la mochila del grupo o en manos de quien dio el último golpe.
  if (d.loot) stow(sim, p, rollLoot(sim, c)); credit(sim, p, c, pt);
  p.fame += d.rank * d.rank * (c.lord ? 3 : 2); if (d.rank >= 3 || rng.chance(0.15)) sim.bio(p, `Mató a ${mythName(c)}.`); if (c.sp === M.dragon && !p.title) p.title = 'Matadragones';
  if (d.rank >= 3) say(sim, c, `${pt ? `${pt.name} acaban con ${mythName(c)}. El último golpe lo da ${fullName(p)}` : `${fullName(p)} da muerte a ${mythName(c)}`}${c.kills > 2 ? `, que se había llevado ${c.kills} vidas` : ''}.`, d.rank >= 4 ? 4 : 2, s, [p.id]);
  if (s) for (const q of sim.mem(s.id)) q.happy = Math.min(100, q.happy + d.rank);
}
const bounty = (s: Settlement, n: number): number => { const q = Math.min(n, s.fisc[R.GOLD]); s.fisc[R.GOLD] -= q; return q; };

// ------------------------------------------------------------------ vida diaria
export function updateCreatures(sim: Sim): void {
  const st = sim.st; if (!st.creatures.length) return; const { rng, w } = sim;
  if (!mythsOn(sim)) { for (const c of st.creatures) if (!c.set) c.hp = 0; }
  for (const c of [...st.creatures]) {
    if (c.hp <= 0) continue; const d = MYTHS[c.sp]; if (c.cd > 0) c.cd--; const day = (sim.tick + c.id) % 10 === 0;
    if (w.fire[sim.idx(c.x, c.y)] && c.sp !== M.dragon && c.sp !== M.fenix) wound(sim, c, 6 * taken(c, 'fuego'));
    if (day && c.hp < maxHpOf(c) && c.hp > 0) c.hp = Math.min(maxHpOf(c), c.hp + d.hp * (c.sp === M.hidra || c.sp === M.trol || can(c.sp, 'regenera') ? 0.06 : 0.015));
    if (c.hp > 0) (d.good && !(c.saga?.awake && c.goal === 'ataque') ? goodDay : can(c.sp, 'mar') ? seaDay : evilDay)(sim, c, day);
  }
  if (st.creatures.some((c) => c.hp <= 0)) st.creatures = st.creatures.filter((c) => c.hp > 0); void rng;
}
function prey(sim: Sim, c: Creature, r: number): Person | undefined { let b: Person | undefined, bd = 99; sim.pgrid.near(c.x, c.y, r, (p, d) => { if (!p.dead && p.id !== c.boss && p.party >= 0 && d < bd && !(c.saga && spares(sim, c, p))) { bd = d; b = p; } }); return b; }

function evilDay(sim: Sim, c: Creature, day: boolean): void {
  const { rng, w } = sim, d = MYTHS[c.sp], s = c.goal === 'ataque' ? sim.sett(c.aim) : undefined, hurtBad = c.hp < d.hp * 0.32 && c.sp !== M.esqueleto;
  if (hurtBad && c.goal !== 'huida') { c.goal = 'huida'; c.aim = 0; c.until = sim.tick + 60; }
  if (c.goal === 'huida') { if (sim.tick > c.until || !go(sim, c, c.hx, c.hy)) c.goal = 'ronda'; const p = c.cd <= 0 ? prey(sim, c, 1.6) : undefined; if (p) { maul(sim, c, p); c.cd = 4; } return; }
  const p = prey(sim, c, c.goal === 'ataque' ? 6 : 5);
  if (p && c.cd <= 0 && far(p.x, p.y, c.x, c.y) <= d.reach && !(s && far(s.x, s.y, c.x, c.y) < 6 && rng.chance(0.35))) {
    c.cd = d.rank >= 4 ? 2 : 3; if (can(c.sp, 'fuego')) { sim.fx.push({ k: 'fuego', x: c.x, y: c.y, x2: p.x, y2: p.y }); const l: Person[] = []; sim.pgrid.near(p.x, p.y, 1.6, (q) => { if (!q.dead && l.length < 5) l.push(q); }); for (const q of l) maul(sim, c, q, 1.1); if (rng.chance(0.25)) ignite(sim, sim.idx(p.x, p.y)); }
    else if (c.sp === M.hidra || c.sp === M.gigante || can(c.sp, 'área') || c.lord?.trait === 'barre a varios de un golpe') { const l: Person[] = []; sim.pgrid.near(c.x, c.y, 1.6, (q) => { if (!q.dead && l.length < 4) l.push(q); }); for (const q of l) maul(sim, c, q); }
    else { maul(sim, c, p); if (c.sp === M.espectro) p.happy = Math.max(0, p.happy - 25); } return;
  }
  if (s) { raid(sim, c, s, d.rank); return; }
  if (p && c.cd <= 0) { go(sim, c, p.x, p.y); if (far(c.x, c.y, c.hx, c.hy) > 14) c.goal = 'huida', c.until = sim.tick + 30; return; }
  if (day) {
    // De vez en cuando el hambre o la codicia lo empujan hacia el pueblo más cercano al que se atreve.
    if (rng.chance((c.boss ? 0.06 : 0.02 + d.rank * 0.003) * (c.saga ? (c.saga.awake ? MOODS[c.saga.mood].fury : 0) : 1) * (1 + Math.max(0, (c.hunger ?? 0) - 50) / 40))) { const t = near(sim, c.hx, c.hy, 26 + d.rank * 7); if (t && !lairOf(sim, c)?.tribute.includes(t.id) && sim.tick - t.alarm > 90 && !(c.saga && dealt(c, t.kingdom)) && t.pop > 28 + d.rank * 12 && t.pop < d.rank * d.rank * 260 + 60) { c.goal = 'ataque'; c.aim = t.id; c.until = sim.tick + 90; if (d.pack[1] > 2) for (const o of sim.st.creatures) if (o !== c && o.sp === c.sp && far(o.hx, o.hy, c.hx, c.hy) < 5) { o.goal = 'ataque'; o.aim = t.id; o.until = c.until; } if (d.rank >= 4) say(sim, c, `${the(c)} sale de su guarida rumbo a ${t.name}.`, 3, t); return; } }
  }
  if (rng.chance(0.4)) go(sim, c, far(c.x, c.y, c.hx, c.hy) > 6 ? c.hx : c.x + rng.range(-1, 1), far(c.x, c.y, c.hx, c.hy) > 6 ? c.hy : c.y + rng.range(-1, 1)); void w;
}
/** Asalto a un pueblo: rompe, roba y vuelve con lo robado. */
function raid(sim: Sim, c: Creature, s: Settlement, rank: number): void {
  const { rng } = sim, D = far(c.x, c.y, s.x, s.y); if (sim.tick > c.until) { c.goal = 'huida'; c.aim = 0; c.until = sim.tick + 80; return; } if (D <= Math.min(s.radius + 3, 13)) s.alarm = sim.tick;
  if (D > (MYTHS[c.sp].fly ? 3 : s.walls > 0 ? 4 : 1)) { if (!go(sim, c, s.x, s.y) && rng.chance(0.05)) { const q = findPath(sim.w, c.x, c.y, s.x, s.y); if (!q) { c.goal = 'ronda'; c.aim = 0; } else { const i = q[Math.min(q.length - 1, 6)]; c.x = i % sim.w.w; c.y = (i / sim.w.w) | 0; } } if (rng.chance(0.9)) return; }
  if (sealed(sim, s) && !MYTHS[c.sp].fly) { const i = nearestPart(sim, s, c); if (hitPart(sim, s, i, rank * 0.8)) sim.log('batalla', `${mythName(c).replace(/^./, (q) => q.toUpperCase())} abre una brecha en la muralla de ${s.name}.`, 2, { set: s.id }); return; }
  if (c.cd > 0) return; c.cd = rank >= 4 ? 2 : 3; const b = buildingsOf(sim, s).filter((q) => q.lvl && far(q.x, q.y, c.x, c.y) < 6);
  if (rank >= 4 && b.length) { const t = rng.pick(b); if (can(c.sp, 'fuego')) { sim.fx.push({ k: 'fuego', x: c.x, y: c.y, x2: t.x, y2: t.y }); ignite(sim, sim.idx(t.x, t.y)); } burnBuilding(sim, t.id, rank * 9, `el ataque de ${mythName(c)}`); }
  const m = can(c.sp, 'roba') ? 2 : 1, food = Math.min(s.stock[R.FOOD], rank * 2.5 * m), g = Math.min(s.stock[R.GOLD], rank * 0.8 * m); c.hunger = Math.max(0, (c.hunger ?? 0) - food * 6); s.stock[R.FOOD] -= food; s.stock[R.GOLD] -= g; c.gold += g; if (rng.chance(0.09)) { if (rank >= 3) say(sim, c, `${the(c)} asola ${s.name} y se lleva lo que encuentra.`, 2, s); c.goal = 'huida'; c.aim = 0; c.until = sim.tick + 80; }
}

/** Lo que vive en el agua: persigue barcos, hunde pescadores y nunca pisa tierra. */
function seaDay(sim: Sim, c: Creature, day: boolean): void {
  const { rng } = sim, d = MYTHS[c.sp], big = d.rank >= 5; let q, bd = big ? 13 : 8; for (const o of sim.st.ships) { if (!o.out || !o.use) continue; const D = far(o.x, o.y, c.x, c.y); if (D < bd && far(o.x, o.y, c.hx, c.hy) < (c.saga && !c.saga.awake ? 9 : 34) && !(c.saga && dealt(c, sim.sett(o.set)?.kingdom ?? 0))) { bd = D; q = o; } }
  if (c.hp < maxHpOf(c) * 0.3) { go(sim, c, c.hx, c.hy); return; }
  if (q) {
    if (bd > 1) { go(sim, c, q.x, q.y); return; } if (c.cd > 0) return; c.cd = 3; sim.fx.push({ k: 'ola', x: q.x, y: q.y }); q.hp -= d.str * rng.float(0.35, 0.8); const l: Person[] = []; sim.pgrid.near(q.x, q.y, 1.6, (p) => { if (!p.dead && l.length < (big ? 4 : 2) && isWater(sim.w.biome[sim.idx(p.x, p.y)])) l.push(p); }); for (const p of l) if (rng.chance(0.5)) maul(sim, c, p, 0.7);
    if (q.hp <= 0) { c.kills++; c.hunger = 0; sink(sim, q, `que ${mythName(c)} arrastra al fondo`); if (d.rank >= 3) say(sim, c, `${the(c)} hunde ${SHIPS[q.kind].fem ? 'una' : 'un'} ${SHIPS[q.kind].name.toLowerCase()}. Los puertos hablan de no volver a salir.`, 3, sim.sett(q.set)); } return;
  }
  if (day) { const i = sim.idx(c.x, c.y); if (sim.w.fish[i]) sim.w.fish[i] = Math.max(0, sim.w.fish[i] - d.rank * 8); }
  if (rng.chance(0.4)) { const away = far(c.x, c.y, c.hx, c.hy) > 9; go(sim, c, away ? c.hx : c.x + rng.range(-2, 2), away ? c.hy : c.y + rng.range(-2, 2)); }
}

function goodDay(sim: Sim, c: Creature, day: boolean): void {
  const { rng, w } = sim, d = MYTHS[c.sp];
  // Guardianes, grifos y gólems pelean contra lo que amenaza su lugar.
  if (c.sp === M.guardian || c.sp === M.grifo || c.sp === M.golem || c.sp === M.centauro || c.saga) { let e: Creature | undefined, bd = c.sp === M.grifo || c.saga ? 26 : 12; for (const o of sim.st.creatures) { if (o.hp <= 0 || MYTHS[o.sp].good || (o.saga && !o.saga.awake)) continue; const q = far(o.x, o.y, c.x, c.y), owed = !!c.saga && o.goal === 'ataque' && dealt(c, sim.sett(o.aim)?.kingdom ?? 0); if (q < (owed ? 45 : bd) && (owed || far(o.x, o.y, c.hx, c.hy) < 24)) { bd = q; e = o; } } if (e && c.hp > d.hp * 0.3) { if (bd <= 1) { if (c.cd <= 0) { c.cd = 3; sim.fx.push({ k: 'golpe', x: e.x, y: e.y }); wound(sim, e, d.str * rng.float(1.4, 2.6)); wound(sim, c, MYTHS[e.sp].str * rng.float(0.4, 1) * (1 - d.hide)); if (e.hp <= 0 && MYTHS[e.sp].rank >= 3) say(sim, c, `${mythName(c).replace(/^./, (q) => q.toUpperCase())} vence a ${mythName(e)}.`, 2); } } else go(sim, c, e.x, e.y); return; } }
  if (c.aim) { const p = sim.person(c.aim); if (!p || p.dead || far(p.x, p.y, c.x, c.y) > 6) c.aim = 0; else { if (d.rank > 2 && far(p.x, p.y, c.x, c.y) <= d.reach && c.cd <= 0) { c.cd = 3; maul(sim, c, p); } else go(sim, c, c.x + Math.sign(c.x - p.x), c.y + Math.sign(c.y - p.y)); return; } }
  if (day) {
    const s = near(sim, c.x, c.y, 12), safe = !!s && has(sim.king(s.kingdom), 'criat_proteg');
    if (c.sp === M.unicornio) { let n = 0; sim.pgrid.near(c.x, c.y, 5, (p) => { if (n < 3 && !p.dead && (p.sick || p.hp < maxLife(p) * 0.7)) { n++; p.hp = Math.min(maxLife(p), p.hp + 35); if (p.sick && rng.chance(0.6)) { p.immune.push(p.sick); p.sick = 0; p.sickT = 0; } p.happy = Math.min(100, p.happy + 10); sim.fx.push({ k: 'cura', x: p.x, y: p.y }); } }); }
    if (c.sp === M.hada) { for (let y = c.y - 3; y <= c.y + 3; y++) for (let x = c.x - 3; x <= c.x + 3; x++) if (inMap(w, x, y)) { const i = sim.idx(x, y); if (w.crop[i] > 1 && w.crop[i] < 90) w.crop[i] += 5; if (w.fert[i] && w.fert[i] < 95 && rng.chance(0.2)) w.fert[i]++; } sim.pgrid.near(c.x, c.y, 4, (p) => { if (p.dead) return; p.happy = Math.min(100, p.happy + 3); if (!p.gift && !sim.adult(p) && rng.chance(0.002)) { p.gift = 45 + rng.int(45); p.traits.push('don arcano'); sim.bio(p, 'Un hada lo miró a los ojos y le dejó un don.'.replace('lo miró', p.sex ? 'lo miró' : 'la miró')); } }); }
    if (c.sp === M.fenix) sim.pgrid.near(c.x, c.y, 7, (p) => { if (!p.dead && p.sick) { p.immune.push(p.sick); p.sick = 0; p.sickT = 0; sim.fx.push({ k: 'cura', x: p.x, y: p.y }); } });
    if (c.sp === M.guardian) for (let n = 0; n < 4; n++) { const x = c.x + rng.range(-3, 3), y = c.y + rng.range(-3, 3); if (inMap(w, x, y)) { const i = sim.idx(x, y); if (walkable(w.biome[i]) && !w.bld[i] && !w.crop[i] && w.trees[i] < 230) { w.trees[i] = Math.min(255, w.trees[i] + 12); sim.touch(i); } } }
    if (c.sp === M.driade) for (let n = 0; n < 3; n++) { const x = c.x + rng.range(-3, 3), y = c.y + rng.range(-3, 3); if (inMap(w, x, y)) { const i = sim.idx(x, y); if (w.wear[i]) w.wear[i] = Math.max(0, w.wear[i] - 12); if (walkable(w.biome[i]) && !w.bld[i] && !w.crop[i] && w.trees[i] && w.trees[i] < 180) { w.trees[i] += 14; sim.touch(i); } } }
    if (c.sp === M.sirena) for (let y = c.y - 4; y <= c.y + 4; y++) for (let x = c.x - 4; x <= c.x + 4; x++) if (inMap(w, x, y)) { const i = sim.idx(x, y); if (w.fish[i] && w.fish[i] < 200) w.fish[i] = Math.min(220, w.fish[i] + 10); }
    if (c.sp === M.centauro) sim.pgrid.near(c.x, c.y, 6, (p) => { if (!p.dead && sim.adult(p) && p.skills[S.COMBAT] < 55 && rng.chance(0.25)) p.skills[S.COMBAT]++; });
    // Se acercan a los pueblos en paz; más si la ley las protege.
    if (!c.saga && c.sp !== M.golem && c.sp !== M.guardian && c.sp !== M.sirena) { const t = near(sim, c.hx, c.hy, safe ? 40 : 26); if (t && sim.tick - t.alarm > 60 && rng.chance(safe ? 0.35 : 0.15)) { c.goal = 'visita'; c.until = sim.tick + 25; c.set = 0; c.vx = t.x + rng.range(-5, 5); c.vy = t.y + rng.range(-5, 5); } }
  }
  if (c.goal === 'visita') { if (sim.tick > c.until + 25) c.goal = 'ronda'; else if (sim.tick < c.until) { go(sim, c, c.vx ?? c.hx, c.vy ?? c.hy); return; } }
  const R0 = c.sp === M.golem ? 4 : 8; if (far(c.x, c.y, c.hx, c.hy) > R0) go(sim, c, c.hx, c.hy); else if (rng.chance(0.4)) go(sim, c, c.x + rng.range(-1, 1), c.y + rng.range(-1, 1));
}
