import { TPY } from '../core/calendar';
import { doctrineOf, walled } from '../culture/defense';
import { buildingsOf, hasBuilding } from '../economy/buildings';
import { foodYears } from '../economy/labor';
import { free } from '../economy/storage';
import { fullName } from '../entities/life';
import { factionOf } from '../law/factions';
import type { FactionKind } from '../law/types';
import { remember } from '../mind/memory';
import { threat } from '../politics/defense';
import { atWarAny } from '../politics/kingdom';
import { enclosed, layout, redraw } from '../politics/ring';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, R, type Culture, type Kingdom, type Ring, type Settlement } from '../sim/state';
import { B, isWater } from '../world/biomes';
import { inMap } from '../world/world';
import { EMPALIZADA, KINDS, PIEDRA, RISCO, TERRAPLEN, TORREADA, made, segCost } from './forts';
import { fearMonth, pride } from './shelter';
import { fullHp, hpAt, kindAt, mainKind, partAt, tally, wind } from './walls';

/**
 * Vida de las fortificaciones: por qué una ciudad las empieza, cómo se levantan tramo por tramo, cuándo deja de
 * cuidarlas, cómo se vienen abajo y qué hace falta para recuperarlas. Nada aparece de golpe: cada tramo pide
 * materiales que alguien lleva hasta ahí y jornadas de albañil.
 */
/** Sólo una ciudad con más gente que ésta puede empezar o ampliar un recinto. */
export const MIN_FOLK = 50;
/** Puntaje con el que se decide empezar, y por debajo del cual la obra deja de tener sentido. */
export const START = 45, HOLD = 24;
/** Oro que cobra por mes cada albañil que paga el tributo. */
const WAGE = 0.12;
export const cultFort = (sim: Sim, s: Settlement): Culture['fort'] => sim.culture(s.culture)?.fort ?? { v: 50, way: 'murallas' };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hash = (i: number) => ((Math.imul(i + 7, 2654435761) >>> 0) % 1000) / 1000;

// ------------------------------------------------------------------ decidir
/** Qué gana o pierde cada sector con la obra. */
const SIDES: Partial<Record<FactionKind, number>> = { militares: 1, comerciantes: 0.5, aristocratas: 0.4, artesanos: 0.3, sacerdotes: 0.2, gobernantes: 0.2, comunes: 0, campesinos: -0.5, esclavos: -0.6 };
export const SIDE_WHY: Partial<Record<FactionKind, string>> = { militares: 'quieren muro y guarnición', comerciantes: 'quieren depósitos y ferias seguras', aristocratas: 'viven adentro y tienen qué perder', artesanos: 'la obra les da trabajo', sacerdotes: 'cuidan el templo', gobernantes: 'les da prestigio', campesinos: 'viven afuera y ponen los brazos', esclavos: 'cargan la piedra' };
export interface Want { parts: [string, number][]; total: number; sides: [FactionKind, number][] }
/** Cuánto le conviene a la ciudad fortificarse hoy, con cada motivo a la vista. */
export function want(sim: Sim, s: Settlement, k: Kingdom): Want {
  const f = cultFort(sim, s), d = s.def, ruler = sim.person(k.ruler), parts: [string, number][] = [], add = (t: string, v: number) => { if (Math.abs(v) >= 0.5) parts.push([t, Math.round(v * 10) / 10]); }, peril = threat(sim, s, k);
  add('Amenaza de los vecinos', peril * 38); add('En guerra', atWarAny(sim, k.id) ? 8 : 0); add('Ataques sufridos', Math.min(14, d.hits * 4)); add('Fue conquistada', s.conquered && sim.tick - s.conquered < TPY * 40 ? 6 : 0);
  add('Tradición de su cultura', (f.v - 50) * 0.55); add('Orgullo por sus muros', pride(sim, s) * 8);
  add('Es la capital', s.id === k.capital ? 9 : 0); add('Tamaño', clamp((s.pop - MIN_FOLK) / 14, 0, 11)); add('Comercio', hasBuilding(sim, s, 'mercado') || hasBuilding(sim, s, 'puerto') ? Math.min(7, 2 + (s.sold + s.bought) / 60) : 0); add('Lugar sagrado', hasBuilding(sim, s, 'templo') && s.religion === k.religion && s.id === k.capital ? 3 : 0);
  add('Riqueza', (s.stock[R.STONE] / Math.max(1, s.cap[R.STONE]) + s.stock[R.WOOD] / Math.max(1, s.cap[R.WOOD])) * 4 + Math.min(4, k.treasury / 60)); add('Hambre', s.hungry > 12 ? -Math.min(30, s.hungry) : foodYears(s) < 0.15 ? -8 : 0); add('Cansancio de guerra', -k.exhaustion * 0.12);
  const wild = barrier(sim, s); add('Defensas naturales', -wild * (f.way === 'natural' ? 26 : 12));
  if (ruler) add(`Voluntad de ${fullName(ruler)}`, (ruler.pers[P.AMB] - 50) * 0.12 + (45 - ruler.pers[P.COU]) * 0.06 + (k.gov === 'dictadura' || k.gov === 'imperio' ? 3 : 0));
  add('Orden de reforzar', s.fort ? 24 : 0); add('Orden de quien gobierna', d.order ? 40 : 0); add('Reclamo de los vecinos', sim.tick - d.plea < TPY * 2 ? 9 : 0);
  const n = new Map<FactionKind, number>(); let all = 0; for (const p of sim.mem(s.id)) if (!p.dead && sim.adult(p)) { const q = factionOf(sim, k, p); n.set(q, (n.get(q) ?? 0) + 1); all++; }
  const sides = [...n].map(([q, c]): [FactionKind, number] => [q, ((SIDES[q] ?? 0) * (d.tax > sim.tick && q !== 'militares' ? 0.4 : 1) * c) / Math.max(1, all)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); add('Interés de los sectores', sides.reduce((a, q) => a + q[1], 0) * 14);
  return { parts: parts.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), total: Math.round(parts.reduce((a, q) => a + q[1], 0)), sides };
}
/** Parte del contorno que ya cierran montes, ríos, lagos o mar, 0-1. */
export function barrier(sim: Sim, s: Settlement): number {
  const w = sim.w, r = s.radius; let n = 0; for (let a = 0; a < 32; a++) { const u = Math.cos((a / 16) * Math.PI), v = Math.sin((a / 16) * Math.PI); for (let d = r - 1; d <= r + 2; d++) { const x = Math.round(s.x + u * d), y = Math.round(s.y + v * d); if (!inMap(w, x, y) || isWater(w.biome[sim.idx(x, y)]) || w.biome[sim.idx(x, y)] >= B.MOUNTAIN) { n++; break; } } } return n / 32;
}
const makes = (sim: Sim, s: Settlement, r: number): boolean => s.stock[r] >= 2 || !!(r === R.MATS ? hasBuilding(sim, s, 'horno') : r === R.INGOTS ? hasBuilding(sim, s, 'herreria') || hasBuilding(sim, s, 'horno') : r === R.STONE ? s.ores.length > 0 : true);
/** ¿Sabe hacerlo y tiene de dónde sacar los materiales? */
export const feasible = (sim: Sim, s: Settlement, kind: number): boolean => (!KINDS[kind].tech || hasTech(sim.king(s.kingdom), KINDS[kind].tech)) && KINDS[kind].mat.every(([r]) => makes(sim, s, r));
/** De qué haría su recinto hoy, según su cultura, lo que sabe, lo que tiene y cuánto le urge. */
export function bestKind(sim: Sim, s: Settlement, total: number): number {
  const way = cultFort(sim, s).way, top = feasible(sim, s, TORREADA) && s.pop > 120 ? TORREADA : feasible(sim, s, PIEDRA) ? PIEDRA : 0;
  if (way === 'murallas' || way === 'ciudadela') return top || EMPALIZADA; if (way === 'empalizadas') return (total > 72 || (s.stock[R.WOOD] < 8 && s.stock[R.STONE] > 40)) && top ? PIEDRA : EMPALIZADA; if (way === 'abierta' || way === 'vigias') return total > 80 && top ? PIEDRA : EMPALIZADA; return total > 80 && top === TORREADA ? TORREADA : TERRAPLEN;
}
/** Por qué hoy no puede empezar o ampliar un recinto; '' si puede. */
export function startLock(sim: Sim, s: Settlement): string {
  const w = cultFort(sim, s).way; return s.pop <= MIN_FOLK ? `hacen falta más de ${MIN_FOLK} habitantes y tiene ${s.pop}` : sim.tick - s.alarm < 15 ? 'el enemigo está encima' : s.hungry > 25 ? 'hay hambre' : !walled(w) && !s.def.order && !s.fort && s.def.fear < 60 ? 'su cultura no encierra las ciudades' : '';
}

// ------------------------------------------------------------------ empezar, ampliar, abandonar
const say = (sim: Sim, s: Settlement, t: string, imp: number, o: Partial<Parameters<Sim['log']>[3]> = {}) => sim.log('economia', t, imp, { set: s.id, th: `m${s.id}`, ...o });
const small = (sim: Sim, s: Settlement): number => (cultFort(sim, s).way === 'ciudadela' ? Math.max(3, Math.min(7, Math.round(s.radius * 0.45))) : 0);
const phase = (sim: Sim, s: Settlement, st: Settlement['def']['st'], why: string): void => { const d = s.def; d.st = st; d.why = why; d.since = sim.tick; d.low = 0; d.idle = 0; d.ruler = sim.king(s.kingdom)?.ruler ?? 0; redraw(sim); };
/** Devuelve al pueblo los materiales que ya no hacen falta y corta las obras. */
function halt(sim: Sim, s: Settlement): void { for (const g of s.def.works) for (const [r, n] of g.mat) sim.owe(s.id, r, -n); s.def.works = []; s.def.left = 0; }
/** Decide la traza y abre la obra. */
export function begin(sim: Sim, s: Settlement, kind: number, why: string): void {
  const d = s.def; if (!s.ring.t.length || !s.ring.k.some(made)) { for (const [j, q] of s.ring.t.entries()) if (made(s.ring.k[j])) d.old.push({ i: q, k: s.ring.k[j] }); s.ring = layout(sim, s, small(sim, s)); s.holes = []; } d.k = kind; d.order = d.keep = d.told = d.quarry = false; phase(sim, s, 'obra', why); tally(s);
  const free_ = s.ring.k.filter((q) => q === RISCO).length / Math.max(1, s.ring.k.length); say(sim, s, `${s.name} empieza a levantar ${KINDS[kind].one}${small(sim, s) ? ' alrededor de su centro' : ''}: ${why}.${free_ > 0.1 ? ' La montaña ya cierra una parte.' : ''}`, 3);
}
/** Tramos por hacer, lo más expuesto primero. */
export function pending(sim: Sim, s: Settlement): number[] {
  const d = s.def, r = d.plan ?? s.ring, W = sim.w.w, on = new Set(d.works.map((g) => g.i)), down = new Set(d.plan ? [] : s.holes.filter((h) => h.hp <= 0).map((h) => h.i)), a = front(sim, s), l: [number, number][] = [];
  for (let j = 0; j < r.t.length; j++) { const i = r.t[j], k = r.k[j]; if (k === RISCO || on.has(i) || (k && !down.has(i) && (k >= d.k || KINDS[k].lvl >= KINDS[d.k].lvl))) continue; const b = Math.atan2(((i / W) | 0) - s.y, (i % W) - s.x); l.push([i, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) + (k ? (down.has(i) ? -0.4 : 1.5) : 0)]); }
  return l.sort((x, y) => x[1] - y[1] || x[0] - y[0]).map((q) => q[0]);
}
/** De qué lado puede venir el peligro: hacia la ciudad del vecino más hostil. */
export function front(sim: Sim, s: Settlement): number {
  const k = sim.king(s.kingdom); let b: Settlement | undefined, bd = 1e9; if (k) for (const q of sim.livingSetts()) { if (q.kingdom === k.id) continue; const r = k.rel[q.kingdom], d = Math.hypot(q.x - s.x, q.y - s.y) * (sim.atWar(k.id, q.kingdom) ? 0.4 : r?.ally ? 3 : r && r.op < 0 ? 0.7 : 1.4); if (d < bd) { bd = d; b = q; } } return b ? Math.atan2(b.y - s.y, b.x - s.x) : 0;
}
/** Parte de los edificios que quedó fuera del recinto. */
export function outskirts(sim: Sim, s: Settlement): number { const l = buildingsOf(sim, s).filter((b) => b.type !== 'campamento' && b.type !== 'granja'); return l.length ? l.filter((b) => !enclosed(sim, s, sim.idx(b.x, b.y))).length / l.length : 0; }
/** Parte del recinto que está en pie, 0-1. */
export const standingShare = (s: Settlement): number => (s.wallsMax ? s.walls / s.wallsMax : 0);

const WHY: Record<string, (s: Settlement) => string> = {
  crisis: (s) => `${s.name} suspende el mantenimiento de sus murallas debido a una crisis económica.`, poblacion: (s) => `${s.name} perdió demasiada gente y ya no puede cuidar sus murallas.`, brazos: (s) => `Sin brazos que las reparen, ${s.name} deja de cuidar sus murallas.`,
  guerra: (s) => `La guerra agotó las reservas de ${s.name}: nadie repara ya sus murallas.`, paz: (s) => `Sin enemigos a la vista, ${s.name} deja de gastar en sus murallas.`, gobernante: (s) => `El nuevo gobierno tiene otras prioridades y ${s.name} abandona sus murallas.`,
  conquista: (s) => `Los conquistadores de ${s.name} no quieren verla fortificada: prohíben reparar sus murallas.`, comercio: (s) => `El comercio dejó de pasar por ${s.name} y ya no se paga el cuidado de sus murallas.`, orden: (s) => `Por orden de quien gobierna, ${s.name} abandona sus murallas.`,
};
export const CAUSES: Record<string, string> = { crisis: 'crisis económica', poblacion: 'perdió demasiada gente', brazos: 'faltan brazos', guerra: 'la guerra agotó las reservas', paz: 'ya no hay amenaza', gobernante: 'otras prioridades de quien gobierna', conquista: 'lo prohíbe quien la conquistó', comercio: 'decayó el comercio', orden: 'una orden del gobierno' };
/** Motivo que hoy empuja a dejar de cuidar los muros; '' si no hay. */
export function neglect(sim: Sim, s: Settlement, k: Kingdom, total: number): string {
  const d = s.def, r = sim.person(k.ruler), fix = KINDS[mainKind(s) || d.k].fix; if (s.fort || d.order || sim.tick - s.alarm < TPY) return '';
  if (s.hungry > 30 || (foodYears(s) < 0.08 && total < 70) || (fix >= 0 && s.stock[fix] < 0.5 && s.stock[R.GOLD] < 1 && s.hungry > 10)) return 'crisis'; if (s.pop < s.peak * 0.5) return 'poblacion'; if (s.adults < 14) return 'brazos'; if (k.exhaustion > 70 && total < 60) return 'guerra';
  if (s.conquered && sim.tick - s.conquered < TPY * 4 && s.culture !== k.culture && s.loyalty < 40) return 'conquista'; if (total >= HOLD) return ''; if (d.trade > 60 && s.sold + s.bought < d.trade * 0.25) return 'comercio'; if (d.ruler && d.ruler !== k.ruler && r && r.pers[P.AMB] < 45) return 'gobernante'; return threat(sim, s, k) < 0.15 ? 'paz' : '';
}
export function forsake(sim: Sim, s: Settlement, why: string): void { halt(sim, s); refund(sim, s); if (s.def.plan) scrap(sim, s, s.def.plan, new Set(s.ring.t)); s.def.plan = null; s.def.dig = false; s.def.order = false; phase(sim, s, 'abandonada', why); say(sim, s, WHY[why](s), 3); }
/** Los tramos ya levantados de una traza que no se usa quedan como restos. */
function scrap(sim: Sim, s: Settlement, r: Ring, keep: Set<number>): void { for (let j = 0; j < r.t.length; j++) if (made(r.k[j]) && !keep.has(r.t[j])) s.def.old.push({ i: r.t[j], k: r.k[j] }); redraw(sim); }

/** Lo de cada mes. */
export function fortMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const d = s.def; if (sim.tick - s.alarm < 10 && s.alarm - d.hit > TPY) { d.hits++; d.hit = s.alarm; } d.trade = Math.max(s.sold + s.bought, d.trade * 0.997); wear(sim, s); fearMonth(sim, s, k);
  const w = want(sim, s, k), lock = startLock(sim, s), { rng } = sim;
  if (d.st === 'ninguna') { if (w.total >= START && !lock && rng.chance(0.2 + (w.total - START) / 60)) begin(sim, s, bestKind(sim, s, w.total), reasonOf(w)); return; }
  if (d.st === 'abandonada') { ruins(sim, s, k, w.total, lock); return; }
  const why = neglect(sim, s, k, w.total); d.low = why ? d.low + (why === 'crisis' && s.hungry > 45 ? 2 : 1) : Math.max(0, d.low - 2); if (why && d.low >= (why === 'paz' ? 30 : 14) && rng.chance(0.3)) { forsake(sim, s, why); return; }
  if (d.st === 'obra' || d.st === 'pausada') { build(sim, s, k, lock); return; }
  // Sostenida: se cambia por algo mejor, se cava el foso o se amplía el recinto.
  if (s.holes.some((h) => h.hp <= 0)) { if (!lock && (w.total >= HOLD || d.order)) { d.order = false; phase(sim, s, 'obra', 'hay tramos caídos'); say(sim, s, `${s.name} vuelve a levantar los tramos caídos de sus murallas.`, 2); } return; }
  if (lock) return; const now = mainKind(s), next = bestKind(sim, s, w.total);
  if (KINDS[next].lvl > KINDS[now].lvl && w.total >= START && rng.chance(0.15)) { d.k = next; d.order = false; phase(sim, s, 'obra', `se cambia ${KINDS[now].one} por ${KINDS[next].one}`); say(sim, s, `${s.name} moderniza sus defensas: tramo por tramo cambia ${KINDS[now].one} por ${KINDS[next].one}.`, 3); return; }
  if (!d.dig && d.moat < 0.95 && now !== TERRAPLEN && KINDS[now].lvl > 1 && w.total >= 62 && hasTech(k, 'ingenieria') && rng.chance(0.1)) { d.dig = true; say(sim, s, `${s.name} empieza a cavar un foso alrededor de sus murallas.`, 2); }
  if (!small(sim, s) && sim.tick - d.done > TPY * 6 && w.total >= START && rng.chance(0.12) && outskirts(sim, s) > 0.3) { const r = layout(sim, s), old = new Map(s.ring.t.map((i, j) => [i, j])); r.t.forEach((i, j) => { const o = old.get(i); if (o !== undefined && made(s.ring.k[o]) && hpAt(s, i) > 0) { r.k[j] = s.ring.k[o]; r.y[j] = s.ring.y[o]; } }); d.plan = r; d.k = next; phase(sim, s, 'obra', 'la ciudad creció por fuera de los muros'); say(sim, s, `${s.name} ya no cabe en sus murallas y empieza un recinto mayor.`, 3); }
}
const reasonOf = (w: Want): string => { const t = w.parts.find((q) => q[1] > 0)?.[0] ?? ''; return t.startsWith('Voluntad') ? `es ${t[0].toLowerCase()}${t.slice(1)}` : t.startsWith('Orden') ? 'lo manda quien gobierna' : ({ 'Amenaza de los vecinos': 'teme a sus vecinos', 'En guerra': 'está en guerra', 'Ataques sufridos': 'no olvida los ataques que sufrió', 'Tradición de su cultura': 'su gente no concibe una ciudad sin defensas', 'Es la capital': 'quiere proteger la capital', Tamaño: 'hay cada vez más gente que cuidar', Riqueza: 'tiene con qué y quiere cuidar lo suyo', Comercio: 'quiere cuidar su comercio' } as Record<string, string>)[t] ?? 'quiere estar segura'; };

// ------------------------------------------------------------------ la obra
/** Cuántos tramos se levantan a la vez. */
export const teams = (s: Settlement): number => 1 + Math.min(7, Math.floor(s.adults / 25));
function build(sim: Sim, s: Settlement, k: Kingdom, lock: string): void {
  const d = s.def; if (sim.tick - s.alarm < 15 || (d.st === 'pausada' && d.why === 'una orden del gobierno' && sim.tick - d.since < TPY * 6)) return;
  if (d.st === 'obra' && s.hungry > 28) { phase(sim, s, 'pausada', 'hay hambre'); say(sim, s, `${s.name} detiene la obra de sus murallas: primero hay que comer.`, 2); return; }
  const l = pending(sim, s); if (!l.length && !d.works.length) { finish(sim, s, k); return; } if (d.st === 'pausada' && (s.hungry > 15 || lock)) return;
  // Con la población por debajo del mínimo se termina lo empezado, pero no se abre ningún tramo nuevo.
  let opened = 0; if (!lock) for (const i of l) {
    if (d.works.length >= teams(s)) break; const r = d.plan ?? s.ring, j = r.t.indexOf(i), from = r.k[j], c = segCost(d.k, from, !!from && !d.plan && hpAt(s, i) <= 0); if (c.mat.some(([q, n]) => free(sim, s, q) < n)) break;
    d.works.push({ i, k: d.k, mat: c.mat, prog: 0, need: c.need }); for (const [q, n] of c.mat) sim.owe(s.id, q, n); opened++;
  }
  // Una obra avanza si se abre un tramo, llega algo o alguien trabaja. Parada, vuelve cuando hay con qué seguir lo empezado.
  const left = d.works.reduce((a, g) => a + g.need - g.prog + g.mat.reduce((b, m) => b + m[1] * 10, 0), 0), moved = opened > 0 || left < d.left - 0.01; d.left = left; d.idle = moved ? 0 : d.idle + 1;
  if (d.st === 'pausada' && (opened || (sim.tick - d.since > 120 && d.works.length > 0 && d.works.some((g) => g.mat.every(([r, n]) => s.stock[r] >= n))))) { phase(sim, s, 'obra', d.why === 'hay hambre' ? 'pasó el hambre' : 'llegaron los materiales'); if (sim.tick - d.said > TPY * 3) say(sim, s, `${s.name} retoma la obra de sus murallas.`, 2); }
  else if (d.st === 'obra' && d.idle > 18) {
    const c = segCost(d.k).mat.filter(([q, n]) => s.stock[q] < n).map(([q]) => ['', 'madera', 'piedra', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''][q] || 'materiales'); phase(sim, s, 'pausada', lock || (c.length ? `falta ${c[0]}` : 'faltan brazos')); if (sim.tick - d.said > TPY * 6) { d.said = sim.tick; say(sim, s, `La obra de las murallas de ${s.name} queda a medio hacer: ${s.def.why}.`, 2); }
  }
  // Si lo mejor que se quería ya no se puede hacer, se sigue con algo más humilde.
  if (d.st === 'pausada' && sim.tick - d.since > TPY * 2 && !lock && !feasible(sim, s, d.k)) { const q = bestKind(sim, s, 50); d.k = q === d.k ? EMPALIZADA : q; }
  levy(sim, s, k);
}
/** Tributo extraordinario: se cobra a quien tiene, junta un fondo y con él se pagan brazos de más. Nadie lo paga con gusto. */
function levy(sim: Sim, s: Settlement, k: Kingdom): void {
  const d = s.def; if (d.st === 'obra' && hired(s)) for (const p of sim.mem(s.id).filter((q) => !q.dead && q.job === 'albañil' && !q.master).slice(-hired(s))) { const n = Math.min(d.fund, WAGE); d.fund -= n; p.gold += n; }
  if (d.tax <= sim.tick) { if (d.st === 'obra' && (!d.tax || sim.tick - d.tax > TPY * 8) && d.fund < 1 && threat(sim, s, k) > 0.4 && s.hungry < 10 && k.legal.burden < 0.25 && pending(sim, s).length > 15 && sim.rng.chance(0.05)) { d.tax = sim.tick + TPY * 2; const r = sim.person(k.ruler); say(sim, s, `${r ? fullName(r) : 'El gobierno'} impone en ${s.name} un tributo extraordinario para pagar la obra de las murallas.`, 3, r ? { who: [r.id] } : {}); } return; }
  for (const p of sim.mem(s.id)) { if (p.dead || p.master || !sim.adult(p) || p.gold < 0.5 || p.id === k.ruler) continue; const n = p.gold * 0.012; p.gold -= n; d.fund += n; p.loyal = Math.max(0, p.loyal - 0.4); }
}
/** Lo que sobró del tributo va al tesoro del reino. */
function refund(sim: Sim, s: Settlement): void { const k = sim.king(s.kingdom), d = s.def; if (k) k.treasury += d.fund; d.fund = 0; d.tax = Math.min(d.tax, sim.tick); }
/** Jornaleros que paga el fondo. */
export const hired = (s: Settlement): number => (s.def.fund > 1 ? Math.min(6, 1 + Math.floor(s.def.fund / 4), 1 + Math.floor(s.adults / 25)) : 0);
/** Un tramo quedó terminado. */
export function raiseSeg(sim: Sim, s: Settlement, g: { i: number; k: number }): void {
  const r = s.def.plan ?? s.ring, j = r.t.indexOf(g.i), w = sim.w; if (j < 0) return; r.k[j] = g.k; r.y[j] = sim.tick; if (r === s.ring) { s.holes = s.holes.filter((h) => h.i !== g.i); tally(s); }
  w.trees[g.i] = w.berry[g.i] = 0; if (w.crop[g.i]) { w.crop[g.i] = 0; s.fields = s.fields.filter((f) => f !== g.i); } if (g.k === TERRAPLEN) s.def.moat = Math.min(1, s.def.moat + 1 / r.t.length); sim.touch(g.i); redraw(sim);
}
function finish(sim: Sim, s: Settlement, k: Kingdom): void {
  const d = s.def, big = !!d.plan, again = /reconstru|caídos/.test(d.why); if (d.plan) { const keep = new Set(d.plan.t); scrap(sim, s, { ...s.ring, k: s.ring.k }, keep); const holes = s.holes.filter((h) => keep.has(h.i) && kindAt(s, h.i) === d.plan!.k[d.plan!.t.indexOf(h.i)]); s.ring = d.plan; s.holes = holes; d.plan = null; }
  d.done = sim.tick; refund(sim, s); phase(sim, s, 'sostenida', 'cierra toda la ciudad'); tally(s); k.legit = Math.min(100, k.legit + (again ? 4 : 2)); s.loyalty = Math.min(100, s.loyalty + 4);
  const kind = mainKind(s), r = sim.person(k.ruler); say(sim, s, `${s.name} ${again ? 'termina de reconstruir sus murallas' : big ? 'cierra su nuevo recinto' : `termina ${KINDS[kind || d.k].one}`}${s.def.old.length && big ? '; el viejo queda adentro, entre las casas' : ''}.`, 3, r ? { who: [r.id] } : {});
  if (r) sim.bio(r, `Durante su gobierno ${s.name} ${again ? 'recuperó' : 'terminó'} sus murallas.`); for (const p of sim.mem(s.id)) if (!p.dead && sim.adult(p) && (p.job === 'albañil' || p.job === 'soldado' || p.id === k.ruler || (p.id * 7) % 5 === 0)) remember(sim, p, 'muralla', { set: s });
}

// ------------------------------------------------------------------ desgaste y ruina
/** Cuánto castiga el clima de la ciudad a cada material. */
export function weather(sim: Sim, s: Settlement, kind: number): number { const i = sim.idx(s.x, s.y), wet = sim.w.moist[i] / 255, cold = sim.w.temp[i] < 5; return kind === EMPALIZADA ? 0.6 + wet * 0.9 : kind === TERRAPLEN ? 0.7 + wet * 0.7 : 0.8 + (cold ? 0.6 : 0) + wet * 0.2; }
/** Parte de su solidez que pierde por año un tramo sin cuidar o cuidado. */
export function rotOf(sim: Sim, s: Settlement, j: number): number { const k = s.ring.k[j], left = s.def.st === 'abandonada'; return KINDS[k].rot * weather(sim, s, k) * (left ? 2.2 * (1 + (sim.tick - s.ring.y[j]) / TPY / 45) : 1) * (0.55 + hash(s.ring.t[j]) * 0.9); }
function wear(sim: Sim, s: Settlement): void {
  const d = s.def; if (!s.wallsMax) return; d.moat = Math.max(0, d.moat - (d.st === 'abandonada' ? 0.01 : 0.0015)); if (((sim.tick / 10) | 0) % 3) return;
  const at = new Map(s.holes.map((h) => [h.i, h])), fell: number[] = []; for (let j = 0; j < s.ring.t.length; j++) { const i = s.ring.t[j]; if (!made(s.ring.k[j])) continue; let h = at.get(i); if (h && h.hp <= 0) continue; const top = fullHp(s, i); if (!h) s.holes.push((h = { i, hp: top })); h.hp -= top * rotOf(sim, s, j) * 0.25; if (h.hp <= 0) { h.hp = 0; fell.push(i); } }
  tally(s); if (!fell.length) return; const n = s.holes.filter((h) => h.hp <= 0).length, i = fell[0], big = n === fell.length || fell.length > 3;
  if (big || sim.rng.chance(0.2)) say(sim, s, `${n === fell.length ? 'Un tramo' : 'Otro tramo'} de la ${d.st === 'abandonada' ? 'antigua ' : ''}muralla de ${s.name}, al ${wind(sim, s, i)}, se derrumba ${d.st === 'abandonada' ? 'tras años de abandono' : 'por falta de arreglos'}: ${KINDS[kindAt(s, i)].ruin}.`, big ? 2 : 1, { x: i % sim.w.w, y: (i / sim.w.w) | 0 });
  for (const q of fell) sim.touch(q);
}
/** Muros abandonados: se recuperan, se conservan como recuerdo o se desarman. */
function ruins(sim: Sim, s: Settlement, k: Kingdom, total: number, lock: string): void {
  const d = s.def, { rng } = sim, r = sim.person(k.ruler), age = (sim.tick - d.since) / TPY, banned = d.why === 'conquista' && s.loyalty < 40 && s.culture !== k.culture && !d.order; if (banned) return;
  if (!lock && (d.order || (total >= START && !neglect(sim, s, k, total))) && rng.chance(d.order ? 1 : 0.25)) {
    const now = mainKind(s) || EMPALIZADA, best = bestKind(sim, s, total), modern = KINDS[best].lvl > KINDS[now].lvl && ((r?.pers[P.AMB] ?? 50) > 45 || !s.walls), peril = threat(sim, s, k) > 0.35; d.k = modern ? best : feasible(sim, s, now) ? now : best; d.order = d.quarry = d.told = false;
    if (!s.ring.k.some(made)) { s.ring = layout(sim, s, small(sim, s)); s.holes = []; } phase(sim, s, 'obra', 'se reconstruyen las defensas'); tally(s); k.legit = Math.min(100, k.legit + 2);
    say(sim, s, `${r ? fullName(r) : 'El gobierno'} ordena reconstruir las fortificaciones de ${s.name}${peril ? ' ante la creciente amenaza de invasión' : ''}${modern ? `: sobre los viejos cimientos se levantará ${KINDS[d.k].one}` : ''}.`, 3, r ? { who: [r.id] } : {}); return;
  }
  // Quedan bien los muros y volvió la calma: alcanza con volver a cuidarlos.
  if (total >= HOLD + 8 && !s.breached && s.walls > 0 && !neglect(sim, s, k, total) && age > 1 && rng.chance(0.1)) { phase(sim, s, 'sostenida', 'volvió a cuidarse'); say(sim, s, `${s.name} vuelve a cuidar sus murallas.`, 2); return; }
  if (!s.walls && !d.told && s.ring.k.some(made)) { d.told = true; const cap = s.id !== k.capital && sim.st.events.some((e) => e.set === s.id && /capital/.test(e.s)); say(sim, s, `${cap ? `La antigua capital, ${s.name},` : s.name} conserva únicamente las ruinas de sus defensas.`, 3); for (const p of sim.mem(s.id)) if (!p.dead && sim.age(p) > 35 && (p.id * 7) % 4 === 0) remember(sim, p, 'ruinas', { set: s }); }
  if (!d.keep && !d.quarry && age > 5 && rng.chance(0.03)) {
    if (cultFort(sim, s).v + pride(sim, s) * 40 > 62) { d.keep = true; say(sim, s, `${s.name} decide conservar lo que queda de sus murallas en memoria de quienes las levantaron.`, 2); }
    else if (KINDS[mainKind(s)].stone) { d.quarry = true; say(sim, s, `Los habitantes de ${s.name} empiezan a reutilizar las piedras de las antiguas murallas para construir nuevas viviendas.`, 2); }
  }
}
/** Trabajo de albañil en el recinto: tramos en obra, reparaciones y el foso. */
export function wallTasks(s: Settlement): { hurt: number[]; busy: boolean } {
  const care = s.def.st !== 'abandonada', hurt = care ? s.holes.filter((h) => h.hp > 0 && h.hp < fullHp(s, h.i) * 0.6).sort((a, b) => a.hp / fullHp(s, a.i) - b.hp / fullHp(s, b.i) || a.i - b.i).map((h) => h.i) : []; return { hurt, busy: hurt.length > 0 || (s.def.st === 'obra' && s.def.works.length > 0) || (care && s.def.dig) };
}
/** Dónde se puede sacar piedra de los muros viejos; -1 si no hay o no se debe. */
export function quarryAt(sim: Sim, s: Settlement): number {
  const d = s.def; for (const o of d.old) if (KINDS[o.k].stone && !sim.claimed(o.i) && !d.keep) return o.i; if (!d.quarry || d.st !== 'abandonada') return -1;
  for (let j = 0; j < s.ring.t.length; j++) if (KINDS[s.ring.k[j]].stone && hpAt(s, s.ring.t[j]) <= 0 && !sim.claimed(s.ring.t[j])) return s.ring.t[j]; return -1;
}
/** Se lleva las piedras de un tramo: el lugar queda libre. Devuelve cuánta piedra salió. */
export function clear(sim: Sim, s: Settlement, i: number): number {
  const d = s.def, o = d.old.find((q) => q.i === i); if (o) { d.old = d.old.filter((q) => q !== o); redraw(sim); sim.touch(i); return KINDS[o.k].stone; } const j = partAt(s, i); if (j < 0 || hpAt(s, i) > 0 || !made(s.ring.k[j])) return 0; const n = KINDS[s.ring.k[j]].stone; s.ring.k[j] = 0; s.holes = s.holes.filter((h) => h.i !== i); tally(s);
  if (!s.ring.k.some(made)) { s.ring = { t: [], g: [], k: [], y: [], a: [] }; s.holes = []; Object.assign(d, { st: 'ninguna', why: 'no queda nada de los muros viejos', quarry: false, since: sim.tick }); } redraw(sim); sim.touch(i); return n;
}
/** Materiales que la obra va a pedir en los próximos meses, para que el pueblo los junte. */
export function fortGoals(sim: Sim, s: Settlement): [number, number][] {
  const d = s.def; if (d.st !== 'obra' && d.st !== 'pausada') return d.st === 'sostenida' && s.wallsMax ? [[KINDS[mainKind(s)]?.fix ?? -1, 4] as [number, number]].filter((q) => q[0] >= 0) : []; const n = Math.min(4 + teams(s) * 3, pending(sim, s).length); return KINDS[d.k].mat.map(([r, q]) => [r, q * n + d.works.reduce((a, g) => a + (g.mat.find((m) => m[0] === r)?.[1] ?? 0), 0)]);
}
/** Levanta de una vez todo el recinto, o lo que falte, de una clase: mano divina, escenarios y partidas viejas. */
export function complete(sim: Sim, s: Settlement, kind: number): void {
  halt(sim, s); const d = s.def; if (d.plan) { scrap(sim, s, d.plan, new Set(s.ring.t)); d.plan = null; } if (!s.ring.t.length) s.ring = layout(sim, s, small(sim, s)); s.ring.k = s.ring.k.map((k) => (k === RISCO ? k : kind)); s.ring.y = s.ring.y.map(() => sim.tick); s.holes = []; d.k = kind; d.done = sim.tick; d.moat = kind === TERRAPLEN ? 1 : d.moat; phase(sim, s, 'sostenida', 'cierra toda la ciudad'); tally(s); for (const i of s.ring.t) { if (sim.w.crop[i]) { sim.w.crop[i] = 0; s.fields = s.fields.filter((f) => f !== i); } sim.w.trees[i] = 0; sim.touch(i); }
}

/** Mano divina sobre un solo tramo: lo repara, lo termina o lo hace de algo mejor. */
/** ¿`retouch` cambiaría algo en este tramo? */
export function betters(s: Settlement, i: number, op: 'subir' | 'arreglar' | 'terminar'): boolean {
  if (s.def.works.some((q) => q.i === i)) return op === 'terminar'; const j = partAt(s, i); if (j < 0 || !made(s.ring.k[j]) || op === 'terminar') return false;
  const hole = s.holes.some((h) => h.i === i); return op === 'arreglar' ? hole : hpAt(s, i) > 0 && (hole || [0, PIEDRA, PIEDRA, TORREADA, TORREADA][s.ring.k[j]] !== s.ring.k[j]);
}
export function retouch(sim: Sim, s: Settlement, i: number, op: 'subir' | 'arreglar' | 'terminar'): void {
  const g = s.def.works.find((q) => q.i === i); if (g) { if (op !== 'terminar') return; for (const [r, n] of g.mat) sim.owe(s.id, r, -n); s.def.works = s.def.works.filter((q) => q !== g); raiseSeg(sim, s, g); return; }
  const j = partAt(s, i); if (j < 0 || !made(s.ring.k[j])) return; if (op === 'arreglar') { s.holes = s.holes.filter((h) => h.i !== i); tally(s); } else if (op === 'subir' && hpAt(s, i) > 0) { s.ring.k[j] = [0, PIEDRA, PIEDRA, TORREADA, TORREADA][s.ring.k[j]]; s.holes = s.holes.filter((h) => h.i !== i); tally(s); sim.touch(i); }
}

// ------------------------------------------------------------------ órdenes
export type FortOp = 'levantar' | 'parar' | 'abandonar' | 'reconstruir' | 'conservar' | 'desarmar';
export type FortCommand = { k: 'muro'; s: number; op: FortOp };
export const FORT_OPS: Record<FortOp, { name: string; desc: string }> = {
  levantar: { name: 'Levantar murallas', desc: 'Quien gobierna abre la obra. Se hace con los materiales y los brazos de la ciudad.' }, parar: { name: 'Parar la obra', desc: 'Lo que está a medio hacer queda así.' }, abandonar: { name: 'Dejar de cuidarlas', desc: 'Se ahorra el trabajo y el material; los muros se vienen abajo con los años.' },
  reconstruir: { name: 'Reconstruir', desc: 'Vuelve a cuidarlas y levanta los tramos caídos sobre los cimientos.' }, conservar: { name: 'Conservar las ruinas', desc: 'Nadie saca piedras de los muros viejos.' }, desarmar: { name: 'Usar sus piedras', desc: 'Los albañiles desarman lo caído y llevan la piedra a los depósitos.' },
};
/** Por qué no se puede dar esa orden; '' si se puede. */
export function fortLock(sim: Sim, s: Settlement, op: FortOp): string {
  const d = s.def, big = s.pop <= MIN_FOLK ? `Hacen falta más de ${MIN_FOLK} habitantes y tiene ${s.pop}.` : ''; switch (op) {
    case 'levantar': return d.st !== 'ninguna' && d.st !== 'pausada' ? 'Ya tiene murallas.' : big; case 'parar': return d.st === 'obra' ? '' : 'No hay ninguna obra en marcha.'; case 'abandonar': return d.st === 'sostenida' || d.st === 'obra' || d.st === 'pausada' ? '' : 'Nadie las cuida hoy.';
    case 'reconstruir': return d.st !== 'abandonada' && !(d.st === 'sostenida' && s.holes.some((h) => h.hp <= 0)) ? 'No hay nada que reconstruir.' : big; case 'conservar': return d.keep ? 'Ya se conservan.' : d.old.length || d.st === 'abandonada' ? '' : 'No hay ruinas.'; case 'desarmar': return d.old.some((o) => KINDS[o.k].stone) || (d.st === 'abandonada' && s.holes.some((h) => h.hp <= 0 && KINDS[kindAt(s, h.i)].stone)) ? (d.quarry && !d.keep ? 'Ya se están desarmando.' : '') : 'No hay piedras que sacar.';
  }
}
export function fortCommand(sim: Sim, c: FortCommand): void {
  const s = sim.sett(c.s), k = s && sim.king(s.kingdom); if (!s || !k || !FORT_OPS[c.op] || fortLock(sim, s, c.op)) return; const d = s.def;
  if (c.op === 'levantar') { const t = want(sim, s, k).total; if (d.st === 'pausada') phase(sim, s, 'obra', 'lo manda quien gobierna'); else { begin(sim, s, bestKind(sim, s, t), 'lo manda quien gobierna'); } d.order = true; }
  else if (c.op === 'parar') { halt(sim, s); d.order = false; phase(sim, s, 'pausada', 'una orden del gobierno'); say(sim, s, `Se detiene la obra de las murallas de ${s.name} por orden del gobierno.`, 2); }
  else if (c.op === 'abandonar') forsake(sim, s, 'orden'); else if (c.op === 'reconstruir') d.order = true; else if (c.op === 'conservar') { d.keep = true; d.quarry = false; } else { d.keep = false; d.quarry = true; }
}
/** Una vez por año la forma de defenderse de una cultura cambia con lo que vivieron sus ciudades. */
export function doctrineYear(sim: Sim, c: Culture): void {
  c.fort ??= doctrineOf(c); const l = sim.livingSetts().filter((s) => s.culture === c.id); if (!l.length) return; let v = -0.12; for (const s of l) { if (sim.tick - s.alarm < TPY) v += 0.9 / l.length; if (s.conquered && sim.tick - s.conquered < TPY * 5) v += 0.6 / l.length; if (s.def.st === 'sostenida') v += 0.15 / l.length; } c.fort.v = clamp(Math.round((c.fort.v + v) * 100) / 100, 0, 100);
  if (c.fort.way === 'abierta' && c.fort.v > 45) { c.fort.way = 'empalizadas'; sim.log('cultura', `Tras tantos ataques, el ${c.name} deja de confiar sólo en sus soldados y empieza a cercar sus ciudades.`, 3, { set: l[0].id }); } else if (walled(c.fort.way) && c.fort.v < 9) { c.fort.way = 'abierta'; sim.log('cultura', `El ${c.name} olvidó para qué servían los muros: prefiere ciudades abiertas.`, 3, { set: l[0].id }); }
}
