import { remember } from '../mind/memory';
import { MOVES, type MoveDef, type MoveId } from './moves';
import { goTo, stepToward, walk } from '../ai/move';
import { AT, ZONES, Z, attrBase, bodyOf, down, edge, grip, has, injure, maxLife, mobility, offhand, out, psy, rollZone, treat, under, wits, burden, disarm } from '../entities/body';
import { letsIn, type Blow } from '../entities/arsenal';
import { ARMS, dull, ranged, suitOf } from '../entities/gear';
import { bonus, wear } from '../entities/items';
import { fullName, hurt, relate } from '../entities/life';
import { armSkill, mastery, practice, sk } from '../entities/practice';
import { SPECIES } from '../entities/species';
import { openCase } from '../law/crime';
import { manual } from '../player/me';
import type { Sim } from '../sim/sim';
import { S, fightOf, type Fight, type Person, type WoundKind } from '../sim/state';
import { seasonOf } from '../core/calendar';
import { B, walkable } from '../world/biomes';
import { inMap } from '../world/world';

/**
 * Combate individual. Lo usan las peleas entre vecinos, los duelos, los aventureros y quien juega.
 * Las huestes conservan su propio golpe (politics/war.ts), que comparte atributos, heridas y maestría.
 */
export { MOVES, type MoveDef, type MoveId };
export const sta = (p: Person): number => p.body?.sta ?? 100;
export const spend = (p: Person, n: number): void => { bodyOf(p).sta = Math.max(0, sta(p) - n * (1 + (1 - burden(p)) * 1.2)); };
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const EDGE_KIND: Record<string, WoundKind> = { espadas: 'corte', hachas: 'corte', mazas: 'golpe', lanzas: 'punzada', dagas: 'punzada', arcos: 'punzada' };
export const woundKind = (p: Person): WoundKind => (p.weapon ? EDGE_KIND[armSkill(p.arm)] : 'golpe');
export const pop = (sim: Sim, x: number, y: number, n: number, c: 'mal' | 'bien' | 'critico' | 'nada', t = ''): void => { sim.fx.push({ k: 'dano', x, y, n, c, t }); };

// ------------------------------------------------------------------ cifras derivadas (se calculan, no se guardan)
export const accuracy = (p: Person): number => 0.56 + p.skills[S.COMBAT] / 420 + mastery(p) / 330 + edge(p, ranged(p) ? AT.PER : AT.DES) * 0.4 - (1 - wits(p)) * 0.4;
export const evade = (p: Person): number => Math.max(0, 0.04 + sk(p, 'esquiva') / 330 + edge(p, AT.DES) * 0.35 - suitOf(p).stiff) * mobility(p);
export const guardOf = (p: Person): number => Math.min(0.9, ((p.shield ? 0.52 * offhand(p) + 0.12 : ARMS[p.arm].reach > 2 ? 0.12 : 0.3) + sk(p, 'defensa') / 300));
export const crit = (p: Person): number => Math.max(0.01, 0.05 + edge(p, AT.SUE) * 0.14 + mastery(p) / 1400);
export const power = (p: Person): number => SPECIES[p.sp].str * (1 + p.weapon * 0.35) * ARMS[p.arm].dmg * (1 + p.skills[S.COMBAT] / 160 + mastery(p) / 260) * (1 + edge(p, AT.FUE) * 0.9) * grip(p) * (1 + bonus(p, 'atk'));
export const pauseOf = (p: Person): number => Math.max(1, (SPECIES[p.sp].line === 'elfo' ? 2 : 3) + ARMS[p.arm].slow);
export const resistMagic = (p: Person): number => Math.max(0, Math.min(0.5, (attrBase(p, AT.VOL) - 50) / 220 + (p.magic ? p.gift / 400 : 0) + bonus(p, 'arc') / 200));
/** Parte del daño que pasa la armadura en cada zona. */
export function cover(p: Person, z: number, pierce = 0, kind: Blow = 'corte'): number { const k = z === Z.TORSO ? letsIn(suitOf(p), kind) : z === Z.HEAD ? (p.helm ? 0.6 : p.armor > 2 ? 0.85 : 1) : p.limb ? 0.68 : p.armor > 1 ? 0.86 : 1; return 1 - (1 - k) * (1 - pierce); }

// ------------------------------------------------------------------ golpe entre personas
export type Hit = 'erra' | 'esquiva' | 'bloquea' | 'pega' | 'critico' | 'nada';
/** Resuelve un movimiento ofensivo ya descargado. Todo lo que pasa sale de acá: acierto, zona, armadura, herida, empujón y desgaste. */
export function hitPerson(sim: Sim, p: Person, f: Person, m: MoveDef, aim = -1): Hit {
  const { rng } = sim, a = ARMS[p.arm], gap = far(p, f), shot = a.reach > 2 && gap > 1, fp = p.fight, ff = f.fight, t = sim.tick;
  const guard = ff && (ff.until ?? 0) >= t && !out(sim, f) && !down(sim, f) ? ff.guard : undefined, counter = !!fp?.open && fp.open >= t, flank = !!ff && ff.foe !== p.id && !!sim.person(ff.foe), prone = out(sim, f) || down(sim, f); if (fp) { fp.last = t; fp.open = undefined; } if (ff && ff.foe === p.id) ff.last = t; spend(p, m.sta);
  if (m.id === 'finta') { const ok = rng.chance(0.55 + (sk(p, armSkill(p.arm)) - sk(f, 'defensa')) / 200 + edge(p, AT.DES) - edge(f, AT.PER) * 0.6); if (ok) { if (fp) fp.feint = t + 5; if (ff) ff.guard = undefined; } pop(sim, f.x, f.y, 0, 'nada', ok ? 'finta' : 'no cae'); return ok ? 'pega' : 'erra'; }
  const tired = sta(p) < 12 ? 0.6 : 1, z = aim >= 0 ? aim : rollZone(sim), i = sim.idx(f.x, f.y), cover1 = sim.w.trees[i] > 110 || sim.w.biome[i] === B.HILLS ? 0.07 : 0;
  let hit = accuracy(p) + a.acc + m.hit - evade(f) + (counter ? 0.25 : 0) + (fp?.feint && fp.feint >= t ? 0.25 : 0) + (flank ? 0.12 : 0) - cover1 - (a.reach > 2 ? (gap <= 1 ? 0.2 : (gap - 1) * 0.03) : 0) - (under(sim, p, 'confuso') ? 0.3 : 0); if (fp) fp.feint = undefined;
  if (aim >= 0) hit *= 0.35 + ZONES[aim].aim * 0.65; hit *= tired; if (prone) hit = 0.96; if (guard === 'esquiva') hit -= 0.5 + sk(f, 'esquiva') / 300; if (shot) sim.fx.push({ k: 'flecha', x: p.x, y: p.y, x2: f.x, y2: f.y }); else sim.fx.push({ k: 'golpe', x: f.x, y: f.y });
  practice(sim, p, armSkill(p.arm), 0.35); if (p.skills[S.COMBAT] < 100 && rng.chance(0.2 * (1 - p.skills[S.COMBAT] / 120))) p.skills[S.COMBAT]++;
  if (!rng.chance(Math.max(0.05, Math.min(0.97, hit)))) { const dodged = guard === 'esquiva' || rng.chance(0.5); if (dodged) { practice(sim, f, 'esquiva', 0.5); if (ff && guard === 'esquiva') { ff.open = t + 4; ff.until = 0; } } pop(sim, f.x, f.y, 0, 'nada', dodged ? 'esquiva' : 'erra'); return dodged ? 'esquiva' : 'erra'; }
  const big = !prone && rng.chance(crit(p) + (counter ? 0.12 : 0)), wolf = has(p, 'licántropo') && seasonOf(t) === 3 ? 1.4 : 1;
  let n = power(p) * m.dmg * ZONES[z].dmg * cover(f, z, a.pierce, a.kind) * (big ? 1.7 : 1) * (counter ? 1.35 : 1) * (flank ? 1.2 : 1) * (prone ? 1.3 : 1) * tired * wolf * (1 - Math.min(0.4, bonus(f, 'def'))) * (under(sim, p, 'vigor') ? 1.3 : 1) * (under(sim, p, 'debil') ? 0.7 : 1) * (under(sim, f, 'amparo') ? 0.6 : 1) * (p.ench === 'fuego' || p.ench === 'rayo' ? 1.18 : 1) * rng.float(0.7, 1.2), res: Hit = big ? 'critico' : 'pega';
  if (guard === 'bloqueo' && !(a.split && f.shield && rng.chance(a.split))) {
    const g = guardOf(f) * (m.id === 'fuerte' ? 0.6 : 1) * (shot && !f.shield ? 0.2 : 1); n *= 1 - g; spend(f, 5 + m.sta * 0.6); practice(sim, f, 'defensa', 0.6); res = 'bloquea'; if (ff && t - (ff.gt ?? 0) <= 2) ff.open = t + 4;
    if (sta(f) < 5 || (m.id === 'fuerte' && rng.chance(0.3))) { ff!.guard = undefined; f.cd = Math.max(f.cd, 4); pop(sim, f.x, f.y, 0, 'critico', 'guardia rota'); }
  } else if (f.shield && a.split && guard === 'bloqueo') { f.shield = 0; pop(sim, f.x, f.y, 0, 'critico', 'escudo roto'); }
  // Desgaste: el arma se gasta con cada golpe y puede quebrarse.
  if (p.weapon && dull(p, 0.5 + (res === 'bloquea' ? 0.5 : 0) + f.armor * 0.15)) { disarm(sim, p); pop(sim, p.x, p.y, 0, 'critico', 'se quebró el arma'); } if (p.items) wear(p); if (f.items) wear(f);
  const was = f.hp, why = shot ? 'una flecha' : m.id === 'empujon' ? 'un mal golpe' : 'heridas de una pelea'; n = Math.max(0.5, n); hurt(sim, f, n, why, p.id); pop(sim, f.x, f.y, Math.round(n), big ? 'critico' : manual(sim, f.id) ? 'mal' : 'bien'); if (has(p, 'vampírico') || p.ench === 'sangre') p.hp = Math.min(maxLife(p), p.hp + (was - Math.max(0, f.hp)) * 0.25);
  if (f.dead) return res; const w = m.dmg >= 0.5 ? injure(sim, f, n, woundKind(p), `pelea con ${fullName(p)}`, z) : null;
  if (p.ench === 'veneno' && res !== 'bloquea') { const b = bodyOf(f); b.fx = (b.fx ?? []).filter((x) => x.k !== 'veneno'); b.fx.push({ k: 'veneno', until: t + 14, n: 1.5 }); } if (p.ench === 'hielo' && res !== 'bloquea') f.cd = Math.max(f.cd, 3);
  if (w && z === Z.HANDS && w.sev > 45 && rng.chance(0.5)) { disarm(sim, f); pop(sim, f.x, f.y, 0, 'critico', 'suelta el arma'); }
  // Empujón, interrupción, aturdimiento y derribo.
  const heavy = (p.arm && armSkill(p.arm) === 'mazas' ? 0.12 : 0) + (m.id === 'fuerte' ? 0.45 : m.id === 'empujon' ? 0.85 : 0.06) + (attrBase(p, AT.FUE) - attrBase(f, AT.FUE)) / 220; if (!shot && res !== 'bloquea' && rng.chance(heavy)) { knock(sim, p, f); if (ff?.wind) { ff.wind = undefined; pop(sim, f.x, f.y, 0, 'nada', 'interrumpe'); } f.cd = Math.max(f.cd, 2); if (rng.chance(m.id === 'golpe' ? 0.15 : 0.38)) { bodyOf(f).down = t + 3; pop(sim, f.x, f.y, 0, 'critico', 'al suelo'); } } return res;
}
/** Lo corre una casilla hacia atrás, si hay lugar. */
export function knock(sim: Sim, a: { x: number; y: number }, f: { x: number; y: number }): boolean { const x = f.x + (Math.sign(f.x - a.x) || 0), y = f.y + (Math.sign(f.y - a.y) || 0); if ((x === f.x && y === f.y) || !inMap(sim.w, x, y) || !walkable(sim.w.biome[sim.idx(x, y)])) return false; f.x = x; f.y = y; return true; }

/** Una persona hace un movimiento contra su rival. Los cargados quedan en marcha y salen solos en `windup`. */
export function act(sim: Sim, p: Person, f: Person, id: MoveId, aim = -1): Hit {
  const m = MOVES[id], g = p.fight; if (!g || sta(p) < m.sta * 0.5) return 'nada'; const t = sim.tick;
  if (id === 'bloqueo' || id === 'esquiva') { posture(sim, p, f, id); return 'nada'; }
  g.guard = undefined; if (m.wind) { g.wind = t + m.wind; p.cd = m.wind; return 'nada'; } p.cd = Math.max(1, pauseOf(p) + (id === 'empujon' ? 1 : 0) + (id === 'finta' ? -1 : 0)); return hitPerson(sim, p, f, m, aim);
}
/** Se cubre o salta al costado. Necesita una pelea abierta. */
export function posture(sim: Sim, p: Person, f: { x: number; y: number }, id: 'bloqueo' | 'esquiva'): void { const g = p.fight!, t = sim.tick; g.guard = id; g.gt = t; g.until = t + (id === 'bloqueo' ? 5 : 2); g.wind = undefined; g.last = t; spend(p, MOVES[id].sta); if (id === 'esquiva') side(sim, p, f); }
/** Paso al costado del rival, sin meterse en el agua. */
function side(sim: Sim, p: Person, f: { x: number; y: number }): void { const dx = Math.sign(p.x - f.x), dy = Math.sign(p.y - f.y), l: [number, number][] = [[-dy || 1, dx], [dy, -dx || 1], [dx, dy]]; for (const [a, b] of l) { const x = p.x + a, y = p.y + b; if ((a || b) && inMap(sim.w, x, y) && walkable(sim.w.biome[sim.idx(x, y)])) { p.x = x; p.y = y; return; } } }
/** Suelta el golpe cargado cuando toca. */
export function windup(sim: Sim, p: Person, f: Person, aim = -1): Hit | null { const g = p.fight; if (!g?.wind || g.wind > sim.tick) return null; g.wind = undefined; p.cd = pauseOf(p) + 1; if (far(p, f) > Math.max(1, ARMS[p.arm].reach)) { spend(p, 8); pop(sim, p.x, p.y, 0, 'nada', 'al aire'); return 'erra'; } return hitPerson(sim, p, f, MOVES.fuerte, aim); }

// ------------------------------------------------------------------ peleas
export function startFight(sim: Sim, p: Person, f: Person, to: Fight['to'], why: string): void {
  if (p === f || p.dead || f.dead) return; const t = sim.tick, one = (a: Person, b: Person, first: boolean) => { if (!a.fight || !sim.person(a.fight.foe) || (first && a.fight.foe !== b.id)) a.fight = fightOf({ foe: b.id, to, t, last: t, why, ...(first ? { first: 1 as const } : {}) }); else if (to === 'muerte' && a.fight.foe === b.id) a.fight.to = to; };
  one(p, f, true); one(f, p, false);
}
/** ¿Aguanta o se va? Salud, miedo, orgullo y cuántos tiene encima. */
export function nerve(sim: Sim, p: Person, f: Person, foes: number): number {
  const life = p.hp / maxLife(p), theirs = f.hp / maxLife(f); return life * 60 - theirs * 22 + (psy(p, 'valentia') - 50) * 0.45 + (attrBase(p, AT.VOL) - 50) * 0.35 + (psy(p, 'orgullo') - 50) * 0.25 - (psy(p, 'prudencia') - 50) * 0.3 - (foes - 1) * 14 - (has(f, 'intimidante') ? 10 : 0) - (sta(p) < 15 ? 8 : 0) + (p.skills[S.COMBAT] - f.skills[S.COMBAT]) * 0.12;
}
const foesOf = (sim: Sim, p: Person): number => { let n = 0; sim.pgrid.near(p.x, p.y, 3, (q) => { if (!q.dead && q.fight?.foe === p.id && !out(sim, q)) n++; }); return Math.max(1, n); };
/** Elige según lo que ve: su experiencia y su cabeza dicen cuánto entiende de la situación. */
export function choose(sim: Sim, p: Person, f: Person): MoveId {
  const { rng } = sim, g = p.fight!, h = f.fight, t = sim.tick, eye = 0.25 + (p.skills[S.COMBAT] + attrBase(p, AT.INT) * 0.5 + attrBase(p, AT.PER) * 0.5) / 210, reads = rng.chance(eye), s = sta(p);
  if (reads && h?.wind) return s > 14 && rng.chance(0.45 + evade(p)) ? 'esquiva' : rng.chance(0.4) ? 'empujon' : 'bloqueo'; if (reads && (out(sim, f) || down(sim, f) || f.cd > 3) && s > 20) return 'fuerte'; if (g.open && g.open >= t) return 'golpe';
  if (reads && h?.guard === 'bloqueo' && (h.until ?? 0) >= t) return rng.chance(0.5) ? 'finta' : s > 24 ? 'fuerte' : 'empujon'; if (s < 18 || (p.hp < maxLife(p) * 0.5 && rng.chance((psy(p, 'paciencia') - 30) / 130))) return 'bloqueo'; if (s > 40 && rng.chance((psy(p, 'impulsividad') - 25) / 260)) return 'fuerte'; return rng.chance(psy(p, 'paciencia') / 420) ? 'bloqueo' : 'golpe';
}
/** Un día de pelea para quien decide solo. Devuelve true si gastó el día. */
export function fightDay(sim: Sim, p: Person): boolean {
  const g = p.fight!, f = sim.person(g.foe), t = sim.tick, { rng } = sim, d = f ? far(p, f) : 99; if (!f || f.dead || d > 14 || t - g.last > 26 || p.jail > t || p.held > t || (f.fight?.foe !== p.id && !g.first && d > 3)) { p.fight = undefined; return false; }
  if (out(sim, p) || down(sim, p)) return true; p.path = g.flee ? p.path : null; if (p.task && p.task.k !== 'preso') p.task = null; const lethal = g.to === 'muerte', foes = foesOf(sim, p);
  // El rival quedó sin sentido: unos rematan, otros lo dejan, y alguno lo venda.
  if (out(sim, f)) { const cruel = psy(p, 'crueldad') + (lethal ? 40 : 0) + (has(p, 'licántropo') && seasonOf(t) === 3 ? 60 : 0); if (cruel < 82 + luck(p)) { endFight(sim, p, f, 'vencido'); if (psy(p, 'compasion') > 62 && d <= 2) { treat(sim, p, f, sk(p, 'medicina')); relate(f, p.id, 12); } return true; } }
  if (!g.flee && p.hp < maxLife(p) * 0.75 && (t + p.id) % 3 === 0 && nerve(sim, p, f, foes) < (lethal ? -2 : 10)) { if (!lethal && rng.chance(0.5)) { endFight(sim, f, p, 'rendido'); return true; } g.flee = 1; }
  if (g.flee) return flee(sim, p, f, g); const reach = Math.max(1, ARMS[p.arm].reach); const w = windup(sim, p, f); if (w !== null) return done(sim, p, f); if (g.wind) return true;
  if (ranged(p) && d <= 1 && p.alt && ARMS[p.alt.arm].reach <= 2) swap(p); if (ranged(p) && d <= 2 && p.cd > 0 && mobility(p) > 0.6) { stepToward(sim, p, p.x * 2 - f.x, p.y * 2 - f.y, 1); return true; }
  if (d > reach) { if (f.fight?.flee && psy(p, 'crueldad') + (lethal ? 30 : -20) < 60) { endFight(sim, p, f, 'huido'); return true; } if (!stepToward(sim, p, f.x, f.y, 1.2) && t % 4 === 0) goTo(sim, p, f.x, f.y); else if (p.path) walk(sim, p, 1.2); return true; }
  if (p.cd > 0) { if ((g.until ?? 0) < t && f.fight?.wind && rng.chance(0.25)) act(sim, p, f, sta(p) > 20 ? 'esquiva' : 'bloqueo'); return true; } act(sim, p, f, choose(sim, p, f), rng.chance(0.12) ? rng.pick([Z.HEAD, Z.LEG_R, Z.HANDS]) : -1); return done(sim, p, f);
}
const luck = (p: Person) => p.id % 17;
function done(sim: Sim, p: Person, f: Person): true { if (f.dead) { endFight(sim, p, f, 'muerto'); } else aid(sim, p, f); return true; }
function flee(sim: Sim, p: Person, f: Person, g: Fight): boolean {
  const d = far(p, f); if (d > 9 || (f.fight?.foe !== p.id && d > 4)) { endFight(sim, f, p, 'huido'); return true; } const s = sim.sett(p.set); g.last = sim.tick; spend(p, 1.4);
  if (!p.path && s && far(p, s) > 6) goTo(sim, p, s.x, s.y); if (p.path) { walk(sim, p, sta(p) > 10 ? 1.45 : 0.9); return true; } if (!stepToward(sim, p, p.x * 2 - f.x, p.y * 2 - f.y, sta(p) > 10 ? 1.45 : 0.9)) g.flee = undefined; return true;
}
/** Quien quiere al golpeado se mete; un guardia corta la pelea. */
function aid(sim: Sim, p: Person, f: Person): void {
  if (sim.tick % 2) return; let ally: Person | undefined, cop: Person | undefined; sim.pgrid.near(f.x, f.y, 5, (q) => { if (q.dead || q === p || q === f || q.fight || q.army || q.exp || q.jail > sim.tick || !sim.adult(q) || out(sim, q) || manual(sim, q.id)) return; if (q.job === 'guardia' && !q.party) cop ??= q; else if (!ally && psy(q, 'valentia') > 45 && ((q.rel.find((r) => r.id === f.id)?.v ?? 0) > 45 || q.spouse === f.id || (q.party > 0 && q.party === f.party))) ally = q; });
  if (cop && p.set === cop.set && !manual(sim, f.id) && p.party >= 0 && p.fight?.why !== 'duelo' && sim.rng.chance(0.3)) { const s = sim.sett(cop.set), k = s && sim.king(s.kingdom); const c = s && sim.docket(s.id).find((o) => o.author === p.id && o.victim === f.id && o.stage === 'oculto'); if (c) { c.stage = 'denunciado'; c.ev = Math.max(c.ev, 45); c.suspect = p.id; c.guard = cop.id; } void k; endFight(sim, p, f, 'separados'); return; }
  if (ally && p.fight && p.fight.why !== 'duelo') { startFight(sim, ally, p, 'sangre', `defender a ${f.name}`); relate(f, ally.id, 15); }
}
/** Cierra una pelea y deja su huella en los dos. */
export function endFight(sim: Sim, w: Person, l: Person, how: 'vencido' | 'rendido' | 'huido' | 'muerto' | 'separados'): void {
  const why = w.fight?.why ?? l.fight?.why ?? ''; if (w.fight?.foe === l.id) w.fight = undefined; if (l.fight?.foe === w.id) l.fight = undefined; w.path = l.path = null; if (how === 'separados') { relate(w, l.id, -8); relate(l, w.id, -8); return; }
  bodyOf(w).won = (w.body!.won ?? 0) + 1; if (l.dead) { if (l.fight) l.fight = undefined; return; } if (how !== 'huido' || l.hp < 60) { remember(sim, l, 'golpe', { a: w }); remember(sim, w, 'triunfo', { a: l }); } const b = bodyOf(l); b.lost = (b.lost ?? 0) + 1; if (how === 'huido') b.fled = (b.fled ?? 0) + 1; w.fame += 0.6 + l.fame * 0.03; relate(l, w.id, how === 'rendido' ? -8 : -14); if (w.bio.length < 60) { const T = { vencido: `Dejó sin sentido a ${fullName(l)}`, rendido: `Hizo rendirse a ${fullName(l)}`, huido: `Puso en fuga a ${fullName(l)}`, muerto: '' }[how]; if (T && (w.fame > 12 || l.fame > 12 || manual(sim, w.id) || manual(sim, l.id))) { sim.bio(w, `${T}${why ? ` (${why})` : ''}.`); sim.bio(l, `Perdió una pelea contra ${fullName(w)}.`); } }
}
export function swap(p: Person): boolean { const s = p.alt; if (!s) return false; p.alt = { arm: p.arm, weapon: p.weapon, wear: p.wear, ench: p.ench }; p.arm = s.arm; p.weapon = s.weapon; p.wear = s.wear; p.ench = s.ench; if (ARMS[p.arm].two) p.shield = 0; return true; }
/** Duelo formal resuelto de corrido, con las mismas reglas. Lo usan los capitanes y la prueba por combate. */
export function resolve(sim: Sim, a: Person, b: Person, lethal: boolean, rounds = 90): Person {
  const keep = [a.fight, b.fight, a.cd, b.cd] as const, xy = [a.x, a.y, b.x, b.y], t0 = sim.tick; startFight(sim, a, b, lethal ? 'muerte' : 'sangre', 'duelo'); a.fight = fightOf({ foe: b.id, to: 'muerte', t: t0, last: t0, why: 'duelo' }); b.fight = fightOf({ foe: a.id, to: 'muerte', t: t0, last: t0, why: 'duelo' }); a.cd = b.cd = 0; let win: Person | undefined;
  // El reloj del mundo no corre: cada vuelta vale un instante, así que posturas y golpes cargados se resuelven en el acto.
  for (let n = 0; n < rounds && !win; n++) for (const [p, f] of n % 2 ? [[b, a], [a, b]] : [[a, b], [b, a]]) {
    if (p.cd > 0) { p.cd--; continue; } if (p.dead || f.dead) break; b.x = xy[2]; b.y = xy[3]; a.x = xy[0]; a.y = xy[1]; let m = choose(sim, p, f); if (m === 'esquiva') m = 'bloqueo'; if (m === 'fuerte') { p.cd = 3; hitPerson(sim, p, f, MOVES.fuerte); p.cd = pauseOf(p) + 3; } else act(sim, p, f, m); if (p.fight) p.fight.until = m === 'bloqueo' ? t0 : -1; if (p.body?.sta !== undefined) p.body.sta = Math.min(100, p.body.sta + 5);
    if (f.dead || out(sim, f) || (!lethal && f.hp < maxLife(f) * 0.4)) { win = p; break; } if (nerve(sim, f, p, 1) < -8 && psy(f, 'orgullo') < 60) { win = p; break; }
  }
  win ??= a.hp / maxLife(a) >= b.hp / maxLife(b) ? a : b; const l = win === a ? b : a; endFight(sim, win, l, l.dead ? 'muerto' : out(sim, l) ? 'vencido' : 'rendido'); a.fight = keep[0]; b.fight = keep[1]; a.cd = keep[2]; b.cd = keep[3]; if (!a.dead) [a.x, a.y] = xy; if (!b.dead) { b.x = xy[2]; b.y = xy[3]; } return win;
}
/** Una riña entre vecinos por enemistad. Devuelve a quién enfrentó. */
export function quarrel(sim: Sim, p: Person): Person | undefined {
  for (const r of p.rel) if (r.v < -45) { const q = sim.person(r.id); if (!q || q.dead || q.army || q.exp || q.party || q.set !== p.set || q.jail > sim.tick || q.held > sim.tick || manual(sim, q.id) || q.fight || far(p, q) > 12) continue; if (!sim.rng.chance(0.02 + Math.max(0, psy(p, 'impulsividad') - 55) / 700 + Math.max(0, psy(p, 'orgullo') - 60) / 900)) continue; startFight(sim, p, q, 'sangre', 'viejas cuentas'); const s = sim.sett(p.set), k = s && sim.king(s.kingdom); if (s && k) openCase(sim, s, k, { crime: 'lesiones', author: p.id, victim: q.id, x: q.x, y: q.y }); return q; } return undefined;
}
