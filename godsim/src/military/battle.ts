import { ARMS, cavalry, ranged } from '../entities/gear';
import { SPECIES } from '../entities/species';
import { fullName, relate } from '../entities/life';
import { prose } from '../history/prose';
import { led, manual } from '../player/me';
import { retreat, sideOf } from '../politics/war';
import type { Sim } from '../sim/sim';
import { S, type Army, type Bat, type Battle, type Kingdom, type Person, type Settlement, type Unit } from '../sim/state';
import { walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { inside, sealed } from '../politics/ring';
import { seize } from './captives';
import { TAL, defiance, record, skillOf, talents, temper } from './leaders';
import { score } from '../society/renown';
import { LOOSE, FORMS, grasp, shove, slot } from './forms';
import { ground, high, hilltop, narrow, rough } from './ground';
import { footing, skyAt } from './sky';
import { F, NEEDS, ORDERS, PLANS, REPLY, ROLE, WAYS, baseRole, type OrderKind, type Plan } from './tables';
import { classIn } from './classes';
import { clash } from './clash';
import { clamp, docOf, honour, mixOf, note, present } from './units';

/**
 * La batalla, a la escala de la centuria. El general lee el campo y elige un plan; manda órdenes que tardan, se pierden
 * o se desobedecen; cada unidad ocupa un lugar, mira hacia un lado y guarda (o pierde) su formación.
 * Los golpes siguen siendo de cada soldado (politics/war.ts): acá se decide adónde va, junto a quién y con qué ventaja.
 */
const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const say = (sim: Sim, a: Army, s: string): void => { const t = prose(s); a.log.push({ t: sim.tick, s: t }); if (a.log.length > 40) a.log.shift(); const b = lastBattle(sim, a); if (b && b.acts.length < 40) b.acts.push({ t: sim.tick, s: t }); };
export const lastBattle = (sim: Sim, a: Army): Battle | undefined => { const g = sim.person(a.general); if (!g) return; for (let n = sim.st.battles.length - 1; n >= 0 && n > sim.st.battles.length - 12; n--) { const b = sim.st.battles[n]; if (!b.closed && cheb(b.x, b.y, g.x, g.y) < 24 && b.war === a.war) return b; } return undefined; };

// ------------------------------------------------------------------ el terreno
// ------------------------------------------------------------------ formaciones
/** Formaciones que un reino sabe hacer: las de su doctrina y las que conserva de la anterior. */
export const known = (k: Kingdom): number[] => [...new Set([F.linea, F.columna, ...docOf(k).forms, ...(mixOf(k)?.forms ?? []), ...k.mil.arts.filter((q) => q[0] === 'f').map((q) => +q.slice(1))])];
const SNEAK = new Set(['goblin', 'kobold', 'drow', 'rata', 'zorro', 'felino', 'lagarto', 'gnomo', 'licantropo', 'vampiro', 'espectro']);
/** Formaciones que esta gente puede hacer por su cuerpo o por ir montada, aunque su doctrina no las nombre. */
export function bodily(l: Person[]): number[] {
  if (!l.length) return []; let fly = 0, big = 0, sneak = 0, swim = 0; for (const p of l) { const d = SPECIES[p.sp]; if (d.fly) fly++; if (d.size >= 1.35) big++; if (SNEAK.has(d.key)) sneak++; if (d.swim) swim++; } const n = l.length * 0.6; return [...(fly >= n ? [F.vuelo] : []), ...(big >= n ? [F.mole] : []), ...(sneak >= n ? [F.acecho] : []), ...(swim >= n ? [F.marea] : [])];
}
/** Lo que se puede hacer a caballo: nadie levanta un muro de escudos desde la silla. */
const SADDLE = new Set<number>([F.linea, F.cuna, F.abierto, F.columna, F.hostigar, F.escalon, F.carga]);
/** El jefe de la unidad elige cómo formar según lo que tiene enfrente y el suelo que pisa. Si no sabe leerlo, sigue como estaba. */
export function pickForm(sim: Sim, a: Army, k: Kingdom, u: Unit, l: Person[], near: Near, bat: Bat): number {
  if (a.formFix !== undefined && led(sim, a)) return a.formFix; if (u.formFix >= 0 && u.cmd?.k !== 'huir') return u.formFix; const c = u.cmd?.k, own = bodily(l), cav = l.filter(cavalry).length / l.length, bow = l.filter(ranged).length / l.length, sh = l.filter((p) => p.shield).length / l.length, polearm = l.filter((p) => ARMS[p.arm].reach === 2).length / l.length, foot = footing(sim, l, u.x, u.y), r = ground(sim, u.x, u.y) * foot, ks = [...known(k).filter((f) => !FORMS[f].kin || FORMS[f].kin === 'monta' && cav > 0.6), ...(u.subs.length && bow > 0.2 && bow < 0.6 ? [F.mixta] : []), ...(polearm > 0.6 ? [F.erizo, ...(u.disc >= 48 ? [F.picas] : [])] : []) /* La pica trae su formación. */, ...own].filter((f) => cav < 0.6 || SADDLE.has(f) || own.includes(f));
  if (c === 'huir') return F.abierto; if ((c === 'hostigar' || bow > 0.6) && !own.length) return ks.includes(F.hostigar) ? F.hostigar : F.abierto; const hide = bat.plan === 'emboscada' && !bat.sprung;
  const fb = near.n ? near.bow / near.n : 0, fc = near.n ? near.cav / near.n : 0, boss = sim.person(u.lead), wit = Math.max(boss ? skillOf(sim, boss) : 10, u.disc) / 100, sc = (f: number): number => {
    switch (f) { case F.linea: return 0.3; case F.muro: return 0.12 + sh * (0.3 + fb * 0.6) + (c === 'mantener' ? 0.15 : 0) + (bat.plan === 'paso' ? 0.1 : 0) - cav; case F.cuna: return (c === 'cargar' ? 0.45 : 0) + cav * 0.5; case F.abierto: return (hide ? 0.9 : 0) + r * 0.75 + fb * 0.3 - fc * 0.8; case F.erizo: return fc * 1.1 - fb * 0.4; case F.columna: return near.n ? -1 : 0.2;
      case F.cuadro: return near.sides > 1 ? 0.85 : fc * 0.8 - 0.1; case F.falange: return 0.7 - r * 1.1 - (near.sides > 1 ? 0.4 : 0) - cav - (1 - sh) * 0.3 + (bat.plan === 'paso' ? 0.2 : 0); case F.picas: return 0.95 - r * 1.7 - (near.sides > 1 ? 0.7 : 0) - cav - (1 - polearm) * 0.9 - fb * 0.4; case F.manipular: return 0.5 + (r > 0.15 ? 0.22 : 0) + (u.fat > 30 ? 0.12 : 0) - cav - fc * 0.15; case F.cohortes: return 0.52 + (near.n > l.length ? 0.14 : 0) - r * 0.35 - cav;
      case F.profunda: return (c === 'cargar' ? 0.3 : 0.05) + (bat.plan === 'concentrar' ? 0.5 : bat.plan === 'embestida' ? 0.15 : 0) - fb * 0.7 - (near.sides > 1 ? 0.4 : 0) - cav * 0.6; case F.carga: return cav > 0.6 ? (c === 'cargar' || c === 'flanquear' ? 0.85 : 0.1) - r * 0.9 - (near.n && near.d <= 1 ? 0.3 : 0) : -1; case F.mixta: return 0.15 + (bow > 0.2 && bow < 0.6 ? 0.55 : 0) - fc * 0.4;
      case F.vuelo: return 0.75 - fb * 0.7 - u.fat / 120; case F.mole: return 0.62 - fb * 0.5 - (near.sides > 1 ? 0.2 : 0); case F.acecho: return (hide ? 1 : 0.1) + r * 0.6 + fb * 0.35 - fc * 0.7; case F.marea: return foot < 0.4 ? 0.8 : -0.1; case F.testudo: return sh > 0.4 && fb > 0.45 && near.d > 2 ? 0.95 : -0.5; case F.escalon: return bat.plan === 'escalon' ? 0.6 : near.sides > 1 ? 0.4 : 0.05; default: return -0.5; } };
  let best = u.form, bv = ks.includes(u.form) ? sc(u.form) + 0.22 : -9; if (sim.rng.next() > 0.25 + wit * 1.1 && bv > -9) return best; for (const f of ks) { /* Quien conoce a su gente no le pide lo que no aprendió. */ const v = sc(f) - (1 - grasp(f, u.disc, u.xp)) * (0.3 + wit) + (sim.rng.next() - 0.5) * (1 - wit) * 0.6; if (v > bv) { bv = v; best = f; } } return best;
}
// ------------------------------------------------------------------ lo que se ve
export interface Near { n: number; x: number; y: number; bow: number; cav: number; d: number; /** Desde cuántos lados llegan. */ sides: number }
function look(sim: Sim, kid: number, x: number, y: number, r: number, skip?: Settlement, u?: Unit): Near {
  const o: Near = { n: 0, x: 0, y: 0, bow: 0, cav: 0, d: 99, sides: 0 }; let L = 0, R = 0, T = 0;
  sim.pgrid.near(Math.round(x), Math.round(y), r, (q, d) => { if (q.dead || (!q.army && q.task?.k !== 'defender')) return; const s = sideOf(sim, q); if (!s || !sim.atWar(s, kid) || (skip && inside(sim, skip, q))) return; o.n++; o.x += q.x; o.y += q.y; if (ranged(q)) o.bow++; if (cavalry(q)) o.cav++; if (d < o.d) o.d = d; if (u && d <= 5) { const dx = q.x - x, dy = q.y - y, f = dx * u.fx + dy * u.fy, s = dy * u.fx - dx * u.fy; if (f < 0.3) { if (Math.abs(s) >= -f) { if (s > 0) R++; else L++; } else T++; } } });
  if (o.n) { o.x /= o.n; o.y /= o.n; } o.sides = (o.n ? 1 : 0) + +(L > 2) + +(R > 2) + +(T > 2); return o;
}

// ------------------------------------------------------------------ órdenes
/** Manda una orden por la cadena: tarda según la distancia, el monte y la disciplina, y a veces no llega. */
export function order(sim: Sim, a: Army, gen: Person, u: Unit, k: OrderKind, x: number, y: number, quick = false): void {
  if (!quick && u.next?.k === k && cheb(u.next.x, u.next.y, x, y) < 5) return; if (u.cmd?.k === k && !u.next) { u.cmd.x = x; u.cmd.y = y; return; }
  const d = Math.hypot(u.x - gen.x, u.y - gen.y), dim = ground(sim, (u.x + gen.x) / 2, (u.y + gen.y) / 2), wait = quick ? 0 : Math.round(d / 7 + dim * 2 + (100 - u.disc) / 50 + a.bat!.turn * 0.2), lost = !quick && sim.rng.chance(Math.min(0.35, 0.02 + d * 0.004 + dim * 0.08 + (u.ord < 30 ? 0.06 : 0)));
  u.next = { k, x, y, due: sim.tick + wait, lost };
}
function deliver(sim: Sim, a: Army, gen: Person, u: Unit): void {
  const n = u.next!; u.next = null; if (n.lost) { say(sim, a, `La orden para ${u.name} no llega: nadie volvió a ver a quien la llevaba.`); return; }
  const boss = sim.person(u.lead); if (boss && u.cmd && n.k !== 'huir' && sim.rng.chance(defiance(sim, u, gen))) {
    const t = temper(boss); if (t[4] > 60 && t[0] > 50 && n.k !== 'cargar') { u.cmd = { ...n, k: 'cargar', lost: false }; u.hold = 6; say(sim, a, `${fullName(boss)} no espera: ${u.name} carga sin que se lo ordenen.`); } else { u.hold = 5; say(sim, a, `${fullName(boss)} discute la orden y ${u.name} no se mueve.`); }
    relate(gen, boss.id, -8); return;
  }
  const old = u.cmd?.k; u.cmd = n; u.hold = 0; if (old && old !== n.k && (n.k === 'flanquear' || n.k === 'cargar' || n.k === 'reforzar' || n.k === 'retirarse')) say(sim, a, `${u.name} ${ORDERS[n.k]}.`);
}

// ------------------------------------------------------------------ el plan
/** Elige un plan de batalla. Quien sabe ve lo que conviene; quien no, elige por carácter y costumbre. Devuelve además los puntajes, para probarlo y mostrarlo. */
export function choosePlan(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], foe: Near, est: number): { plan: Plan; sc: Record<Plan, number> } {
  const hill = hilltop(sim, gen.x, gen.y, foe.x, foe.y), gap = narrow(sim, gen.x, gen.y, foe.x, foe.y), wood = sim.w.trees[sim.idx(gen.x, gen.y)] > 60 || every(sim, units, F.acecho) ? 1 : 0, nu = units.length, war = k.mil.war ? WAYS[k.mil.war.way].plans : {}, seen = a.bat?.turn ? 1 : 0;
  const men = units.flatMap((u) => present(sim, u)), n = Math.max(1, men.length), cav = men.filter(cavalry).length / n, bow = men.filter(ranged).length / n, r = (n * (1 + cav * 0.6)) / Math.max(1, est + Math.min(est, foe.cav) * 0.6) /* Quien monta pesa más que quien va a pie. */, t = temper(gen), wit = skillOf(sim, gen) / 100, d = docOf(k), rg = ground(sim, gen.x, gen.y), rf = ground(sim, foe.x, foe.y), fb = foe.bow / Math.max(1, foe.n), fc = foe.cav / Math.max(1, foe.n), up = Math.max(-1, Math.min(1, (high(sim, gen.x, gen.y) - high(sim, foe.x, foe.y)) / 12)), disc = units.reduce((s, u) => s + u.disc, 0) / Math.max(1, units.length) / 100;
  // Quien manda enfrente también cuenta: a un general impulsivo conviene esperarlo formado.
  const og = sim.person(sim.st.armies.find((o) => sim.atWar(o.kingdom, a.kingdom) && !!sim.person(o.general) && cheb(sim.person(o.general)!.x, sim.person(o.general)!.y, foe.x, foe.y) < 12)?.general ?? 0), rash = og ? Math.max(0, (temper(og)[4] - 55) / 45) : 0;
  const real: Record<Plan, number> = {
    frente: 0.35 + (r - 1) * 0.55 - rf * 0.15, escalon: 0.42 + disc * 0.2 + (r < 1.15 ? 0.1 : -0.1) - rf * 0.2, flanco: 0.4 + cav * 1.1 * (1 - rf * 0.7) + (r - 1) * 0.3 + disc * 0.12 - (cav < 0.08 ? (units.length > 4 ? 0.08 : 0.3) : 0), envolver: 0.12 + (r - 1) * 0.65 + cav * 0.5, defensa: 0.4 + Math.min(0.5, (1 - r) * 0.7) + up * 0.15 + rg * 0.15 + fc * 0.2 + bow * 0.2 + rash * 0.05,
    hostigar: bow * 0.9 - fb * 0.5 + (1 - r) * 0.2 - 0.1, fingida: rash * 0.2 + disc * 0.35 + cav * 0.4 - 0.15 + (r < 1 ? 0.1 : 0), embestida: (r - 1.4) * 0.4, evitar: r < 0.6 ? 0.5 + (0.6 - r) * 1.6 : -0.6,
    doble: 0.14 + (r - 1) * 0.35 + cav * 0.6 * (1 - rf * 0.6) + disc * 0.28 + (rash > 0.2 ? 0.08 : 0), concentrar: 0.33 + (fc < 0.2 ? 0.05 : -0.05) + (r - 1) * 0.2 + disc * 0.12 - fb * 0.2, profundidad: 0.28 + Math.min(0.4, (1 - r) * 0.5) + disc * 0.18, altura: hill && !seen ? 0.22 + hill.v * 0.45 + Math.min(0.3, (1 - r) * 0.4) + bow * 0.12 : -1, emboscada: wood && !seen ? 0.3 + Math.min(0.35, (1 - r) * 0.4) + d.ambush * 0.3 : -1,
    distraer: 0.3 + disc * 0.14 + (r - 1) * 0.3 + cav * 0.25, contraataque: 0.34 + disc * 0.2 + rash * 0.2 + Math.min(0.2, (1 - r) * 0.3), paso: gap && !seen ? 0.12 + gap.v * 0.35 + Math.min(0.45, (1 - r) * 0.75) : -1 };
  // Quien sabe, sabe también lo que su gente no puede hacer.
  for (const [p, q] of Object.entries(NEEDS) as [Plan, { wit: number; disc: number; units: number }][]) real[p] -= Math.max(0, q.wit / 100 - wit) * 0.5 + Math.max(0, q.disc / 100 - disc) * 0.8 + (nu < q.units ? 0.35 : 0);
  const lean: Record<Plan, number> = { frente: 0.1, escalon: 0, flanco: 0, envolver: (t[2] - 50) / 300, defensa: (t[1] - 50) / 160, hostigar: (t[5] - 50) / 250, fingida: (t[8] - 50) / 300, embestida: (t[4] - 45) / 110 + (t[0] - 60) / 250, evitar: (t[1] - t[0]) / 160, doble: (t[2] - 60) / 260, concentrar: (t[4] - 50) / 260, profundidad: (t[1] - 55) / 260, altura: (t[1] - 45) / 260, emboscada: (t[5] - 50) / 260, distraer: (t[8] - 55) / 260, contraataque: (t[5] - 50) / 220, paso: (t[1] - 50) / 260 };
  const sc = {} as Record<Plan, number>; let plan: Plan = 'frente', bv = -1e9; for (const p of Object.keys(PLANS) as Plan[]) { const v = real[p] * (0.25 + wit * 1.1) + lean[p] * (1.15 - wit * 0.7) + (d.plans[p] ?? 0) + (mixOf(k)?.plans[p] ?? 0) * 0.4 + (war[p] ?? 0) + (k.mil.arts.includes(`p:${p}`) ? 0.06 : 0) + memo(k, p) * wit + sim.rng.bell() * 0.16 * (1.2 - wit); sc[p] = Math.round(v * 100) / 100; if (v > bv) { bv = v; plan = p; } } return { plan, sc };
}
/** Lo que el reino recuerda de haber probado un plan. */
const memo = (k: Kingdom, p: Plan): number => { const m = k.mil.book[p]; return m && m[0] >= 2 ? Math.max(-0.14, Math.min(0.14, (m[1] / m[0] - 0.5) * 0.3)) : 0; };
const every = (sim: Sim, units: Unit[], f: number): boolean => units.length > 0 && units.every((u) => bodily(present(sim, u)).includes(f));
const isLine = (u: Unit) => { const p = ROLE[u.role]?.post ?? 'linea'; return p === 'linea'; };
/** Reparte puestos y primeras órdenes según el plan. */
export function setPlan(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], plan: Plan, first = false): void {
  const b = a.bat!, px = -b.fy, py = b.fx, wit = skillOf(sim, gen), d = docOf(k), by = (f: (u: Unit) => boolean) => units.filter((u) => f(u) && u.cmd?.k !== 'huir'), wing = by((u) => ROLE[u.role]?.post === 'ala'), van = by((u) => ROLE[u.role]?.post === 'van'), back = by((u) => ROLE[u.role]?.post === 'atras'); let line = by(isLine); if (!line.length && !(wing.length && !van.length)) line = van.splice(0, Math.max(1, van.length)); b.plan = a.last = plan; const horde = !line.length && !back.length && wing.length > 0; // Una hueste sólo de jinetes no tiene a quién guardarle la espalda: carga.
  // Una maniobra pide cabeza y oficio. Si falta alguno, puede ordenarse igual y salir mal: alas que llegan tarde, un centro que se adelanta.
  const need = NEEDS[plan], disc = units.reduce((n, u) => n + u.disc, 0) / Math.max(1, units.length), able = need ? Math.min(1, wit / need.wit, disc / need.disc, units.length / need.units) : 1; b.botch = able < 1 && sim.rng.chance(Math.min(0.85, (1 - able) * 1.7)); b.sprung = false; const spot = plan === 'altura' ? hilltop(sim, gen.x, gen.y, b.x, b.y) : plan === 'paso' ? narrow(sim, gen.x, gen.y, b.x, b.y) : undefined; b.at = spot && { x: spot.x, y: spot.y };
  const keep = plan === 'profundidad' ? Math.floor(line.length / 2) : wit < 30 || line.length < 3 || plan === 'embestida' || plan === 'concentrar' || plan === 'doble' ? 0 : Math.max(wit > 55 ? 1 : 0, Math.round(line.length * Math.max(d.reserve, plan === 'contraataque' ? 0.34 : 0))), sorted = [...line].sort((x, y) => x.xp + x.coh - y.xp - y.coh || x.id - y.id), res = keep ? sorted.slice(-keep) : [], front = sorted.filter((u) => !res.includes(u));
  const put = (u: Unit, side: number, deep: number, o: OrderKind, tx = b.x, ty = b.y) => { const ax = px * side + b.fx * deep, ay = py * side + b.fy * deep, x = (b.at?.x ?? gen.x) + ax, y = (b.at?.y ?? gen.y) + ay; if (first) { u.x = Math.round(gen.x + ax); u.y = Math.round(gen.y + ay); u.fx = b.fx; u.fy = b.fy; } if (o === 'mantener' || o === 'reserva') order(sim, a, gen, u, o, Math.round(x), Math.round(y), first); else order(sim, a, gen, u, o, Math.round(tx), Math.round(ty), first); };
  const wide = 7, dist = Math.hypot(b.x - gen.x, b.y - gen.y), deep = Math.min(4, dist * 0.35), act: OrderKind = STILL.has(plan) && !(plan === 'doble' && b.botch) ? 'mantener' : plan === 'embestida' ? 'cargar' : plan === 'evitar' ? 'retirarse' : (wit > 42 && !b.botch && joint(sim, plan, units)) || (plan === 'flanco' && wing.length + van.length > 0 && wit > 45) ? 'mantener' : 'avanzar', far = plan === 'doble' ? 5 : 2, flank = (u: Unit, s: number) => { put(u, s * (wide + 5), deep, 'flanquear', b.x + px * s * 9 + b.fx * far, b.y + py * s * 9 + b.fy * far); if (b.botch) { u.hold = Math.max(u.hold, 5 + sim.rng.int(8)); u.ord = clamp(u.ord - 12); } };
  // Si no hay jinetes para el flanco, un buen general saca una unidad de la línea.
  if ((plan === 'flanco' || plan === 'envolver' || plan === 'doble' || plan === 'distraer') && !wing.length && front.length > 1 && wit > 40) { wing.push(front.pop()!); if ((plan === 'envolver' || plan === 'doble') && front.length > 1) wing.push(front.pop()!); }
  // El punto donde se carga la mano: la unidad enemiga que parece más floja, si se la distingue.
  const soft = plan === 'concentrar' || plan === 'escalon' ? sim.st.units.filter((o) => o.army && !o.kind && !o.dead && o.army !== a.id && o.cmd?.k !== 'huir' && sim.atWar(o.kingdom, a.kingdom) && ROLE[o.role]?.unit !== 2 && cheb(o.x, o.y, b.x, b.y) < 16).sort((x, y) => x.mor + x.ord + x.men.length * 3 - y.mor - y.ord - y.men.length * 3 || x.id - y.id)[0] : undefined, aim = soft && wit > 30 ? { x: soft.x, y: soft.y, s: Math.max(-12, Math.min(12, (soft.x - b.x) * px + (soft.y - b.y) * py)) } : { x: b.x, y: b.y, s: 0 };
  const per = Math.min(5, Math.max(1, front.length)); front.forEach((u, i) => {
    // Concentrar: todos detrás de un punto y la más floja cubriendo. Distraer: la más floja hace ruido del otro lado.
    if (plan === 'concentrar') { if (!i && front.length > 2) put(u, aim.s > 0 ? -(wide + 2) : wide + 2, deep - 2, 'mantener'); else put(u, aim.s + (i % 2 ? 1 : -1) * 2.5, deep - Math.floor(i / 2) * 3 - (b.botch ? i * 2 : 0), 'cargar', aim.x, aim.y); return; }
    if (plan === 'distraer' && !i && front.length > 1) { put(u, -(wide + 5), deep + 1, 'avanzar', b.x - px * 8, b.y - py * 8); return; }
    const row = Math.floor(i / per), col = i % per, side = (col - (Math.min(per, front.length - row * per) - 1) / 2) * wide; const strong = plan === 'escalon' && i === per - 1; put(u, side, (act === 'mantener' && joint(sim, plan, units) ? -2 : deep) - row * 4 - (plan === 'escalon' ? (per - 1 - col) * 2 : 0), plan === 'evitar' ? 'retirarse' : strong ? 'cargar' : act); });
  if (plan === 'evitar') { const l = [...front, ...res].sort((x, y) => y.disc + y.mor - x.disc - x.mor || x.id - y.id); if (l.length > 1) { l[0].cmd = { k: 'mantener', x: Math.round(l[0].x), y: Math.round(l[0].y), due: sim.tick, lost: false }; l[0].next = null; l[0].hold = 12; say(sim, a, `${l[0].name} se queda cubriendo la retirada.`); } }
  wing.forEach((u, i) => { const s = i % 2 ? -1 : 1; if (horde && (plan !== 'evitar' || u.role === 'cab_arquera') && plan !== 'emboscada') { put(u, (i - (wing.length - 1) / 2) * wide, deep, u.role === 'cab_arquera' ? 'hostigar' : 'cargar'); return; } if (plan === 'concentrar' || plan === 'escalon') { const q = plan === 'escalon' ? 1 : Math.sign(aim.s) || 1; put(u, aim.s + q * (wide * 0.7), deep - 1, u.role === 'cab_arquera' ? 'hostigar' : 'cargar', aim.x, aim.y); if (!b.botch) u.hold = Math.max(u.hold, 3); return; } if (plan === 'flanco' || plan === 'envolver' || plan === 'doble' || plan === 'distraer' || (wit > 50 && plan === 'frente')) flank(u, plan === 'flanco' || plan === 'distraer' ? 1 : s); else put(u, s * (per * wide * 0.5 + 4), deep, plan === 'evitar' && u.role !== 'cab_arquera' ? 'retirarse' : plan === 'emboscada' ? 'mantener' : plan === 'hostigar' || u.role === 'cab_arquera' ? 'hostigar' : plan === 'defensa' || plan === 'altura' || plan === 'paso' ? 'mantener' : wit < 30 || plan === 'embestida' ? 'cargar' : 'reserva'); });
  van.forEach((u, i) => put(u, (i - (van.length - 1) / 2) * wide, deep + (plan === 'emboscada' || plan === 'altura' || plan === 'paso' ? -1 : 3), plan === 'evitar' ? 'retirarse' : plan === 'emboscada' ? 'mantener' : 'hostigar')); back.forEach((u, i) => put(u, (i - (back.length - 1) / 2) * wide, deep - 4, plan === 'evitar' ? 'retirarse' : ROLE[u.role].unit === 1 ? 'hostigar' : 'mantener')); res.forEach((u, i) => put(u, (i - (res.length - 1) / 2) * wide, deep - 7, plan === 'evitar' ? 'retirarse' : 'reserva'));
  if (b.botch) say(sim, a, `${PLANS[plan][0]}: la maniobra no sale como se pensó. ${wit < need!.wit ? 'Quien manda no la domina' : disc < need!.disc ? 'A la tropa le falta instrucción' : 'Son muy pocas unidades'} y las partes no llegan juntas.`);
}
/** Planes en los que la línea espera. */
/** Planes en los que la línea aguanta hasta que los jinetes lleguen al costado o las flechas hagan lo suyo. Atacar por partes es darle al otro dos batallas fáciles. */
const JOINT = new Set<Plan>(['frente', 'flanco', 'envolver', 'distraer']);
/** Qué parte de las compañías va a caballo: por un puñado de jinetes no vale la pena tener a toda la línea esperando. */
const riders = (units: Unit[]): number => units.filter((u) => ROLE[u.role]?.unit === 2).length / Math.max(1, units.length);
/** ¿Vale la pena que la línea espere a los demás? */
const joint = (sim: Sim, plan: Plan, units: Unit[]): boolean => JOINT.has(plan) && (riders(units) >= 0.3 || bows(sim, units) > 0.25);
/** Qué parte de la hueste tira desde atrás de la línea. */
const bows = (sim: Sim, units: Unit[]): number => { let n = 0, m = 0; for (const u of units) for (const p of present(sim, u)) { m++; if (ranged(p) && ROLE[classIn(u, p.id)]?.post === 'atras') n++; } return n / Math.max(1, m); };
const STILL = new Set<Plan>(['defensa', 'hostigar', 'altura', 'paso', 'emboscada', 'contraataque', 'profundidad', 'doble']);
const hostNear = (sim: Sim, a: Army, x: number, y: number, r = 16): Army | undefined => sim.st.armies.find((o) => o.id !== a.id && sim.atWar(o.kingdom, a.kingdom) && o.state !== 'retirada' && !!sim.person(o.general) && cheb(sim.person(o.general)!.x, sim.person(o.general)!.y, x, y) < r);
/** Escondidos: cuando el enemigo se arrima, o caen sobre él o los descubren. */
function spring(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], b: Bat, f: Near): void {
  const o = hostNear(sim, a, f.x, f.y), og = o && sim.person(o.general), foes = o ? sim.st.units.filter((u) => u.army === o.id && !u.kind) : [], scouts = foes.some((u) => ROLE[u.role]?.craft === 'vista'), sky = skyAt(sim, gen.x, gen.y); b.sprung = true;
  const p = 0.4 + docOf(k).ambush * 0.4 + talents(sim, gen)[TAL.TER] / 300 + (1 - sky.see) * 0.4 + (every(sim, units, F.acecho) ? 0.15 : 0) - (og ? talents(sim, og)[TAL.REC] / 260 : 0) - (scouts ? 0.18 : 0) - (o?.eyes?.id === a.id && sim.tick - o.eyes.t < 8 ? 0.15 : 0) - (b.botch ? 0.25 : 0);
  if (sim.rng.chance(p)) { if (o) { surprise(o, foes); record(sim, o.general, 3); say(sim, o, `¡Emboscada! ${fullName(gen)} los esperaba escondido.`); } say(sim, a, 'El enemigo entra en la trampa: salen todos a la vez.'); for (const u of units) if (u.cmd?.k !== 'huir') order(sim, a, gen, u, ROLE[u.role]?.unit === 1 ? 'hostigar' : 'cargar', Math.round(b.x), Math.round(b.y), true); if (o) sim.log('batalla', `${fullName(gen)} embosca a la hueste de ${sim.king(o.kingdom)?.name ?? 'su enemigo'}: salen del monte cuando ya están encima.`, 3, { x: gen.x, y: gen.y, k: [k.id, o.kingdom], who: [gen.id] }); }
  else { say(sim, a, 'Los descubren antes de tiempo: se acabó la sorpresa.'); for (const u of units) { u.mor = clamp(u.mor - 7); u.ord = clamp(u.ord - 10); } b.plan = 'frente'; for (const u of units) if (u.cmd?.k === 'mantener') order(sim, a, gen, u, 'avanzar', Math.round(b.x), Math.round(b.y)); }
}

// ------------------------------------------------------------------ paso diario
/** Un día de batalla. Devuelve true mientras el ejército esté desplegado. */
export function battleDay(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], siege?: Settlement): boolean {
  let b = a.bat; const skip = siege && sealed(sim, siege) ? siege : undefined;
  if (!b) {
    if (a.state === 'retirada' || a.state === 'reunion' || !units.length || (sim.tick + a.id) % 2) return false; const f = look(sim, a.kingdom, gen.x, gen.y, 15, skip); if (f.n < Math.max(4, a.men.length * 0.12)) return false; begin(sim, a, k, gen, units, f); b = a.bat!;
  }
  const f = look(sim, a.kingdom, gen.x, gen.y, 18, skip); if (f.n) { b.x = f.x; b.y = f.y; b.foe = f.n; b.last = sim.tick; } b.turn++; if (b.plan === 'emboscada' && !b.sprung && f.n && f.d <= 6) spring(sim, a, k, gen, units, b, f);
  for (const u of units) unitDay(sim, a, k, gen, u, b, skip); const wit = skillOf(sim, gen);
  if (!led(sim, a) && b.turn % (4 + Math.round((100 - wit) / 20)) === 0) review(sim, a, k, gen, units, b, f);
  const run = units.filter((u) => u.cmd?.k === 'huir').length; if (run && run >= units.length * 0.6 && a.state !== 'retirada') { finish(a, units); a.orderly = false; if (retreat(sim, a, 'huye')) for (const u of units) u.cmd = { k: 'huir', x: 0, y: 0, due: sim.tick, lost: false }; return false; }
  // Unos pocos que quedan dando vueltas no desvían a una hueste entera de lo que vino a hacer.
  if (!led(sim, a) && b.turn > 6 && f.n < Math.min(4, 1 + a.men.length * 0.1) && b.plan !== 'evitar') { rejoin(sim, a, units); return false; }
  if (sim.tick - b.last > 7 || (b.plan === 'evitar' && b.turn > 8 && f.d > 11)) { const away = b.plan === 'evitar'; if (away && a.state !== 'retirada') { finish(a, units); a.orderly = true; retreat(sim, a, 'se retira en orden'); } else rejoin(sim, a, units); return false; } return true;
}
function begin(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], f: Near): void {
  const T = talents(sim, gen), seen = a.eyes && sim.tick - a.eyes.t < 12, sky = skyAt(sim, gen.x, gen.y), err = (1 - T[TAL.REC] / 110) * (seen ? 0.35 : 0.9) * (1.6 - sky.see * 0.6), host = sim.st.armies.find((o) => sim.atWar(o.kingdom, a.kingdom) && !!sim.person(o.general) && cheb(sim.person(o.general)!.x, sim.person(o.general)!.y, f.x, f.y) < 12), real = Math.max(f.n, host?.men.length ?? 0), est = Math.max(1, Math.round((seen ? (a.eyes!.n + real) / 2 : real) * (1 + sim.rng.bell() * err))), d = Math.max(1, Math.hypot(f.x - gen.x, f.y - gen.y));
  a.bat = { t: sim.tick, plan: 'frente', fix: false, foe: f.n, est, x: f.x, y: f.y, fx: (f.x - gen.x) / d, fy: (f.y - gen.y) / d, last: sim.tick, turn: 0, n0: a.men.length }; for (const u of units) { u.n0 = present(sim, u).length; if (u.cmd?.k !== 'huir') u.cmd = u.next = null; }
  const { plan } = choosePlan(sim, a, k, gen, units, f, est); setPlan(sim, a, k, gen, units, plan, true); for (const u of units) { if (!u.cmd && u.next) { u.cmd = { ...u.next, lost: false }; u.next = null; } if (u.cmd?.k !== 'huir') u.form = pickForm(sim, a, k, u, present(sim, u), { n: f.n, x: f.x, y: f.y, bow: f.bow, cav: f.cav, d: 9, sides: 1 }, a.bat); }
  const off = est / real; say(sim, a, `${fullName(gen)} ve al enemigo y cuenta unos ${est}${off > 1.35 ? ', bastantes más de los que son' : off < 0.7 ? ', bastantes menos de los que son' : ''}. ${sky.word === 'despejado' ? '' : `${sky.word[0].toUpperCase()}${sky.word.slice(1)}. `}Decide: ${PLANS[plan][0].toLowerCase()}.`);
  // Quien no exploró un monte puede encontrarse con que lo estaban esperando.
  if (!seen && ground(sim, f.x, f.y) > 0.45) { const foe = sim.st.armies.find((o) => o.id !== a.id && sim.atWar(o.kingdom, a.kingdom) && !!sim.person(o.general) && cheb(sim.person(o.general)!.x, sim.person(o.general)!.y, gen.x, gen.y) < 20 && o.eyes?.id === a.id), og = foe && sim.person(foe.general), wile = foe ? docOf(sim.king(foe.kingdom)!).ambush + (og ? talents(sim, og)[TAL.TER] / 300 : 0) : 0; if (foe && og && sim.rng.chance(wile)) { surprise(a, units); record(sim, gen.id, 3); say(sim, a, `¡Emboscada! ${fullName(og)} los esperaba entre los árboles.`); say(sim, foe, `La emboscada de ${fullName(og)} toma por sorpresa a la hueste de ${k.name}.`); sim.log('batalla', `${fullName(og)} embosca a la hueste de ${k.name}: nadie había reconocido el monte.`, 3, { x: gen.x, y: gen.y, k: [foe.kingdom, k.id], who: [og.id, gen.id] }); } }
}
export function surprise(a: Army, units: Unit[]): void { for (const u of units) { u.ord = clamp(u.ord - 40); u.mor = clamp(u.mor - 14 + u.disc * 0.06); u.hold = 4; } a.ambushed = true; }
/** Terminó la pelea y siguen en campaña: quien iba camino a su casa vuelve con los demás. */
function rejoin(sim: Sim, a: Army, units: Unit[]): void { finish(a, units); for (const u of units) if (u.cmd?.k === 'huir') { u.cmd = null; u.mor = Math.max(u.mor, 30); } for (const id of a.men) { const p = sim.person(id); if (p) p.path = null; } }
export function finish(a: Army, units: Unit[]): void { a.bat = null; for (const u of units) { if (u.cmd?.k !== 'huir') u.cmd = null; u.next = null; u.form = F.columna; } }

function unitDay(sim: Sim, a: Army, k: Kingdom, gen: Person, u: Unit, b: Bat, skip?: Settlement): void {
  if (u.next && u.next.due <= sim.tick && u.hold <= 0) deliver(sim, a, gen, u); if (u.hold > 0) u.hold--; const l = present(sim, u); if (!l.length) return; const c = (u.cmd ??= { k: 'avanzar', x: Math.round(b.x), y: Math.round(b.y), due: sim.tick, lost: false }), role = ROLE[u.role] ?? ROLE.milicia;
  const n = look(sim, a.kingdom, u.x, u.y, 7, skip, u), hot = n.n > 0 && n.d <= 2, sky = skyAt(sim, u.x, u.y), form = FORMS[u.form] ?? FORMS[0];
  // Ánimo: pesan las bajas, verse rodeado y quién manda; sostienen la costumbre de estar juntos y los años.
  const grit = role.nerve - 0.65 + u.coh / 180 + u.xp / 300 + (u.trad.includes('ferrea') ? 0.25 : 0) - (u.trad.includes('fuga') ? 0.15 : 0); u.fat = clamp(u.fat + (hot ? (c.k === 'cargar' && role.unit !== 2 ? 2.7 : 1.7) * form.tire + sky.mud * 0.05 : c.k === 'cargar' || c.k === 'flanquear' ? 0.6 : -1.4)); if (hot && n.n > l.length * 1.6) u.mor -= 1.5 * (1 - grit * 0.7); if (hot && n.sides > 1 && u.form !== F.cuadro) u.mor -= 0.9 * (n.sides - 1) * (1.2 - grit); if (!hot) u.mor = Math.min(100, u.mor + 0.4 + gen.skills[S.LEAD] / 300); if (u.fat > 70) u.mor -= 0.4; u.mor = clamp(u.mor);
  if (c.k === 'huir') { u.ord = clamp(u.ord - 5); if (!n.n && u.lead && sim.rng.chance(0.06 + (sim.person(u.lead)?.skills[S.LEAD] ?? 0) / 500 + gen.skills[S.LEAD] / 600)) { u.cmd = { k: 'reagruparse', x: gen.x, y: gen.y, due: sim.tick, lost: false }; u.mor = Math.max(u.mor, 38); u.x = gen.x; u.y = gen.y; say(sim, a, `${u.name} se reagrupa junto al general.`); } return; }
  const brk = 20 - grit * 16; if (u.mor < brk && l.length) { rout(sim, a, u, l, n); return; }
  // Formación: el suelo, el cansancio y los golpes la deshacen; la disciplina la rehace.
  const r = ground(sim, u.x, u.y) * footing(sim, l, u.x, u.y), top = clamp(38 + u.disc * 0.55 + u.coh * 0.12 - sky.mud * (0.4 + form.ask / 100) - (1 - grasp(u.form, u.disc, u.xp)) * 45 - (r * form.ask * 1.25) * (u.trad.includes('veterana') ? 0.7 : 1) - (hot ? 8 : 0) - (c.k === 'cargar' || c.k === 'perseguir' ? (role.unit === 2 ? 16 : 20) : 0) - u.fat * 0.12); u.ord = clamp(u.ord + Math.max(-7, Math.min(4 + u.disc / 25, top - u.ord)));
  if ((sim.tick + u.id) % 4 === 0) { const f = pickForm(sim, a, k, u, l, n, b); if (f !== u.form) { const was = u.form; u.form = f; u.ord = clamp(u.ord - (hot ? 26 : 14) + u.disc * 0.12); if (n.n && n.d <= 4 && was !== F.columna) say(sim, a, `${u.name} cambia a ${FORMS[f].say} en medio del combate.`); } }
  // El choque empuja la línea: la formación queda donde está su gente, no donde se la dibujó.
  if (hot) { let sx = 0, sy = 0, m = 0; for (const p of l) { const q = spot(sim, p, a); if (q) { sx += p.x - q.x; sy += p.y - q.y; m++; } } if (m && Math.hypot(sx / m, sy / m) > 0.6) { const x = Math.round((u.x + (sx / m) * 0.35) * 100) / 100, y = Math.round((u.y + (sy / m) * 0.35) * 100) / 100; if (inMap(sim.w, Math.round(x), Math.round(y)) && walkable(sim.w.biome[sim.idx(Math.round(x), Math.round(y))])) { u.x = x; u.y = y; } } }
  // Hacia dónde mira: girar una falange lleva mucho más que girar una fila suelta.
  const tx = n.n ? n.x : c.k === 'retirarse' ? b.x : c.x, ty = n.n ? n.y : c.k === 'retirarse' ? b.y : c.y; turn(u, tx - u.x, ty - u.y, (form.turn + u.disc / 500) * (c.k === 'mantener' ? 0.6 : 1) * (hot && pinned(sim, a, u) ? 0.12 : 1)); /* Con el enemigo delante nadie da vuelta la fila para mirar a quien llega por detrás. */ if (c.k === 'mantener' && n.bow > 1 && !hot && role.unit !== 1) u.mor = clamp(u.mor - Math.min(1.2, n.bow * 0.12) * (1.3 - u.disc / 100) * (b.plan === 'contraataque' ? 2.5 : b.plan === 'defensa' ? 0.6 : 1)); // Quien espera listo para saltar no está a cubierto. Quedarse quieto bajo las flechas gasta los nervios.
 
  // El conjunto avanza; si la gente quedó atrás, espera.
  let far = 0; for (const p of l) far += Math.min(12, cheb(p.x, p.y, u.x, u.y)); if (far / l.length > (role.unit === 2 && c.k === 'cargar' ? 3 : 5.5)) {
    if (c.k !== 'cargar' && c.k !== 'perseguir') return; const lead = Math.min(0.7, (skillOf(sim, gen) / 100) ** 2); // En la carga cada cual corre tras su blanco: es la unidad la que alcanza a su gente, y un buen jefe la reagrupa antes.
    const mx = l.reduce((s, p) => s + p.x, 0) / l.length, my = l.reduce((s, p) => s + p.y, 0) / l.length, x = Math.round((u.x + (mx - u.x) * lead) * 100) / 100, y = Math.round((u.y + (my - u.y) * lead) * 100) / 100; if (inMap(sim.w, Math.round(x), Math.round(y)) && walkable(sim.w.biome[sim.idx(Math.round(x), Math.round(y))])) { u.x = x; u.y = y; } if (role.unit !== 2) return;
  }
  const pace = 0.75 * role.pace * (role.unit === 2 && c.k !== 'avanzar' ? 1.35 : 1) * form.pace * sky.pace * (1 - r * (role.unit === 2 ? 0.6 : 0.35)) * (1 - u.fat / 260);
  const go = (x: number, y: number, v: number) => { const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy); if (d < 0.6) return true; const s = Math.min(v, d), nx = u.x + (dx / d) * s, ny = u.y + (dy / d) * s, i = inMap(sim.w, Math.round(nx), Math.round(ny)); if (i && walkable(sim.w.biome[sim.idx(Math.round(nx), Math.round(ny))])) { u.x = Math.round(nx * 100) / 100; u.y = Math.round(ny * 100) / 100; } return d <= 1.5; }, seen = n.n ? n : { x: b.x, y: b.y };
  // Un jinete frenado es un blanco: si el choque no abrió la fila, se despegan, toman carrera y vuelven por el costado o la espalda.
  if (role.unit === 2 && b.plan !== 'embestida' && skillOf(sim, gen) > 42 && c.k === 'cargar' && hot && !n.bow && u.disc > 35 && u.fat < 75 && sim.tick - c.due > 5) {
    const o = sim.st.units.filter((q) => q.army && !q.kind && q.cmd?.k !== 'huir' && sim.atWar(q.kingdom, a.kingdom) && cheb(q.x, q.y, u.x, u.y) < 9).sort((x, y) => cheb(x.x, x.y, u.x, u.y) - cheb(y.x, y.y, u.x, u.y) || x.id - y.id)[0];
    if (o && o.ord > 40) { let dx = u.x - o.x, dy = u.y - o.y; const d = Math.hypot(dx, dy) || 1; dx = dx / d - o.fx * 0.9; dy = dy / d - o.fy * 0.9; const e = Math.hypot(dx, dy) || 1; u.cmd = { k: 'flanquear', x: Math.round(o.x + (dx / e) * 8), y: Math.round(o.y + (dy / e) * 8), due: sim.tick, lost: false }; return; }
  }
  if (c.k === 'avanzar') { if (!hot) go(seen.x, seen.y, pace); } else if (c.k === 'cargar' || c.k === 'perseguir') { if (!hot || c.k === 'perseguir') go(seen.x, seen.y, pace * 1.35); }
  else if (c.k === 'flanquear') { if (go(c.x, c.y, pace * (role.unit === 2 ? 1.9 : 1.3)) || (n.n && n.d <= 2 && (role.unit !== 2 || sim.tick - c.due > 4))) { u.cmd = { k: 'cargar', x: Math.round(b.x), y: Math.round(b.y), due: sim.tick, lost: false }; say(sim, a, `${u.name} cae sobre el flanco enemigo.`); } }
  else if (c.k === 'hostigar') { if (n.n && n.d < 4) go(u.x * 2 - n.x, u.y * 2 - n.y, pace); else if (!n.n || n.d > 6) go(seen.x, seen.y, pace * 0.9); } else if (c.k === 'retirarse') go(u.x - (b.x - u.x) * 2, u.y - (b.y - u.y) * 2, pace * 1.1); else if (c.k === 'reagruparse') { if (go(gen.x - b.fx * 3, gen.y - b.fy * 3, pace * 1.2) && u.ord > 35) u.cmd = { ...c, k: 'reserva', x: Math.round(u.x), y: Math.round(u.y) }; } else if (c.k === 'reforzar') { if (go(c.x, c.y, pace * 1.2)) u.cmd = { ...c, k: 'avanzar' }; } else if (!hot) go(c.x, c.y, pace);
}
/** Tiene a alguien peleándole de frente. */
const pinned = (sim: Sim, a: Army, u: Unit): boolean => { let n = 0; for (const o of sim.st.units) if (o.army && !o.kind && o.army !== a.id && o.cmd?.k !== 'huir' && sim.atWar(o.kingdom, a.kingdom)) { const dx = o.x - u.x, dy = o.y - u.y, d = Math.hypot(dx, dy); if (d < 5 && o.men.length > 2 && (dx * u.fx + dy * u.fy) > d * 0.3) n++; } return n > 0; };
function turn(u: Unit, dx: number, dy: number, max: number): void { const d = Math.hypot(dx, dy); if (d < 0.5) return; const now = Math.atan2(u.fy, u.fx), to = Math.atan2(dy, dx); let q = to - now; while (q > Math.PI) q -= Math.PI * 2; while (q < -Math.PI) q += Math.PI * 2; const v = now + Math.max(-max * Math.PI, Math.min(max * Math.PI, q)); u.fx = Math.round(Math.cos(v) * 1e4) / 1e4; u.fy = Math.round(Math.sin(v) * 1e4) / 1e4; }
/** La unidad se quiebra: huye y contagia, o si está cercada entrega las armas. */
function rout(sim: Sim, a: Army, u: Unit, l: Person[], n: Near): void {
  if (l.length > 2 && n.sides >= 3 && n.n > l.length * 1.8 && l.length <= u.n0 * 0.5) { say(sim, a, `${u.name}, cercada, entrega las armas: ${l.length} se rinden.`); const by = sim.king(hostNear(sim, a, u.x, u.y, 14)?.kingdom ?? 0); sim.log('batalla', `${u.name} queda cercada y se rinde: ${l.length} entregan las armas${by ? ` y ${by.name} se los lleva prisioneros` : ' y los dejan ir'}.`, 2, { x: Math.round(u.x), y: Math.round(u.y), k: [a.kingdom, ...(by ? [by.id] : [])] }); if (by && seize(sim, l, by, 'Se rindió en batalla y lo llevaron prisionero.')) { for (const p of l) sim.squad.delete(p.id); u.men = u.men.filter((id) => !l.some((p) => p.id === id)); a.men = a.men.filter((id) => sim.person(id)?.army === a.id); } else for (const p of l) { p.weapon = 0; p.arm = 0; p.shield = 0; p.army = 0; p.unit = 0; p.path = null; p.task = null; p.loyal = clamp(p.loyal - 6); sim.bio(p, 'Se rindió en batalla, entregó las armas y volvió a su casa a pie.'); } note(sim, u, 'Se rinde, cercada y sin salida.'); u.rep = clamp(u.rep - 15); return; }
  u.cmd = { k: 'huir', x: 0, y: 0, due: sim.tick, lost: false }; u.next = null; u.lost++; say(sim, a, `${u.name} se quiebra y huye.`); note(sim, u, 'Se quiebra en combate y huye.'); if (u.log.filter((h) => h.s.startsWith('Se quiebra')).length >= 2) honour(sim, u, 'fuga', 'dos veces dio la espalda');
  for (const o of sim.st.units) if (o.army === a.id && o !== u && o.cmd?.k !== 'huir' && Math.hypot(o.x - u.x, o.y - u.y) < 12) o.mor = clamp(o.mor - 9 + o.disc * 0.05 + o.coh * 0.03); a.morale -= 3;
}

/** Cada tantos días el general vuelve a mirar: releva, refuerza, persigue, corrige o se va. */
function review(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], b: Bat, f: Near): void {
  const wit = skillOf(sim, gen), d = docOf(k), t = temper(gen), up = units.filter((u) => u.cmd?.k !== 'huir'), n = up.reduce((s, u) => s + present(sim, u).length, 0), mean = up.reduce((s, u) => s + u.mor, 0) / Math.max(1, up.length), loss = 1 - a.men.length / Math.max(1, b.n0); if (!up.length) return;
  b.est = Math.max(1, Math.round((b.est + f.n) / 2)); const ride = up.reduce((s, u) => s + (ROLE[u.role]?.unit === 2 ? present(sim, u).length : 0), 0), r = (n + ride * 0.6) / Math.max(1, b.est + Math.min(b.est, f.cav) * 0.6);
  if (b.plan !== 'evitar' && !b.fix && (r < 0.5 || (mean < 36 && loss > 0.2)) && wit + t[1] * 0.5 > 50 + (t[0] - 50) * 0.5) { say(sim, a, `${fullName(gen)} da la batalla por perdida y ordena la retirada antes de que sea tarde.`); setPlan(sim, a, k, gen, units, 'evitar'); return; } if (b.plan === 'evitar') { for (const u of up) if (u.cmd?.k === 'mantener' && u.hold <= 0) order(sim, a, gen, u, 'retirarse', b.x, b.y); return; }
  const foes = sim.st.units.filter((o) => o.army && o.army !== a.id && !o.dead && sim.atWar(o.kingdom, a.kingdom) && Math.hypot(o.x - b.x, o.y - b.y) < 24), running = foes.length > 0 && foes.filter((o) => o.cmd?.k === 'huir').length >= foes.length * 0.5;
  // Una matanza pareja no sigue para siempre: quien ya no espera nada se despega y le deja el campo al otro.
  const spent = up.reduce((s, u) => s + u.fat, 0) / up.length; if (!b.fix && (b.turn > 34 && loss > 0.25 || b.turn > 14 && up.length <= units.filter((u) => u.n0 > 0).length / 2) && r < 1.2 && sim.tick - a.lastFight < 6 && sim.rng.chance(0.05 + spent / 600 + (1.2 - r) * 0.1 + Math.max(0, t[1] - 50) / 1200)) { say(sim, a, `Después de semanas de pelea sin quebrarlos, ${fullName(gen)} despega a la hueste y les deja el campo.`); setPlan(sim, a, k, gen, units, 'evitar'); return; }
  // Reserva: entra donde la línea flaquea; con relevo, la cansada pasa atrás.
  const press = (u: Unit): boolean => { if (wit < 45) return false; const q = look(sim, a.kingdom, u.x, u.y, 7); return q.d <= 2 && q.n > present(sim, u).length * 1.4; };
  // Quedarse quieto mientras tiran de lejos es perder de a poco: si no hay con qué contestar, se va a buscarlos. Lo ve hasta quien manda mal, sólo que más tarde.
  if (!b.fix && b.turn > 10 - wit / 16 && STILL.has(b.plan) && f.d > 2 && f.bow > f.n * 0.25 && a.lastFight > sim.tick - 6) { const mine = up.reduce((n, u) => n + present(sim, u).filter(ranged).length, 0); if (mine < f.bow * 0.7) { say(sim, a, 'Los están matando de lejos: dejan la posición y van a buscarlos.'); b.plan = 'frente'; for (const u of up) if (ROLE[u.role]?.unit !== 1 && (u.cmd?.k === 'mantener' || u.cmd?.k === 'reserva')) order(sim, a, gen, u, 'cargar', Math.round(b.x), Math.round(b.y)); return; } }
  if (adapt(sim, a, k, gen, units, up, b, f, wit, loss, r, foes)) return;
  const res = up.filter((u) => u.cmd?.k === 'reserva' && u.ord > 30), weak = up.filter((u) => u.cmd?.k !== 'reserva' && u.cmd?.k !== 'reagruparse' && (u.mor < 52 || u.fat > 50 || present(sim, u).length < u.n0 * 0.7 || press(u))).sort((x, y) => x.mor - x.fat - y.mor + y.fat)[0]; if (res.length && weak && wit > 28) { const u = res[0]; order(sim, a, gen, u, 'reforzar', Math.round(weak.x), Math.round(weak.y)); if ((d.relief || b.plan === 'profundidad' || weak.form === F.manipular) && (weak.mor < 52 || weak.fat > 50)) { order(sim, a, gen, weak, 'reserva', Math.round(gen.x - b.fx * 4), Math.round(gen.y - b.fy * 4)); if (!u.next?.lost) say(sim, a, `${u.name} releva a ${weak.name}.`); } return; }
  if (running) { const go = d.chase > 0.5 || t[4] > 65; for (const u of up) if (u.cmd?.k !== 'perseguir' && (go || ROLE[u.role]?.post === 'ala')) order(sim, a, gen, u, 'perseguir', b.x, b.y); return; }
  if (up.some((u) => u.cmd?.k === 'perseguir')) { if (wit > 40) { say(sim, a, `${fullName(gen)} corta la persecución.`); for (const u of up) if (u.cmd?.k === 'perseguir') order(sim, a, gen, u, 'reagruparse', gen.x, gen.y); } return; }
  // La retirada fingida de una tropa sin oficio puede volverse una de verdad.
  if (b.plan === 'fingida' && b.botch && b.turn > 9 && up.some((u) => u.cmd?.k === 'retirarse')) { b.botch = false; const u = [...up].sort((x, y) => x.disc + x.mor - y.disc - y.mor || x.id - y.id)[0]; say(sim, a, `La huida era fingida, pero ${u.name} no lo sabía: nadie la puede parar.`); u.mor = clamp(u.mor - 30); for (const o of up) o.mor = clamp(o.mor - 8); }
  if (b.plan === 'fingida' && b.turn > 8 && b.turn < 30) { const back = up.filter((u) => u.cmd?.k === 'retirarse'); if (!back.length) { for (const u of up) if (isLine(u) || ROLE[u.role]?.post === 'ala') order(sim, a, gen, u, 'retirarse', b.x, b.y); } else { say(sim, a, 'La retirada era fingida: dan la vuelta.'); for (const u of back) order(sim, a, gen, u, 'cargar', b.x, b.y); b.plan = 'frente'; } return; }
  // Nadie espera para siempre: si el enemigo no viene, se ataca o se rodea.
  const idle = up.every((u) => u.cmd?.k === 'mantener' || u.cmd?.k === 'reserva' || u.cmd?.k === 'hostigar') && sim.tick - Math.max(a.lastFight, b.t) > 9; if (idle && !b.fix && !(b.at && sim.tick - Math.max(a.lastFight, b.t) < 22)) { const c = choosePlan(sim, a, k, gen, units, f, b.est), next: Plan = STILL.has(c.plan) && c.plan !== 'doble' ? (r < 0.75 ? 'evitar' : 'frente') : c.plan; say(sim, a, `Cansado de esperar, cambia de plan: ${PLANS[next][0].toLowerCase()}.`); setPlan(sim, a, k, gen, units, next); return; }
  // Nadie que sepa mandar deja una unidad mirando mientras las otras pelean.
  if (wit > 34 && !b.fix && b.turn > 6 && sim.tick - a.lastFight < 3) { const calm = up.find((u) => u.cmd?.k === 'mantener' && !u.next && look(sim, a.kingdom, u.x, u.y, 6).n === 0); if (calm) { const s = Math.sign((calm.x - b.x) * -b.fy + (calm.y - b.y) * b.fx) || 1; if (wit > 50) order(sim, a, gen, calm, 'flanquear', Math.round(b.x - b.fy * s * 6 + b.fx * 3), Math.round(b.y + b.fx * s * 6 + b.fy * 3)); else order(sim, a, gen, calm, 'cargar', Math.round(b.x), Math.round(b.y)); return; } }
  // Un general capaz ve el flanco descubierto y manda ahí lo que tenga suelto.
  if (wit > 50 && !b.fix) { const open = foes.find((o) => o.cmd?.k !== 'huir' && (o.form === F.falange || o.fat > 40) && o.ord > 0), free = up.find((u) => (ROLE[u.role]?.post === 'ala' || u.cmd?.k === 'reserva') && u.cmd?.k !== 'flanquear' && u.cmd?.k !== 'cargar'); if (open && free) order(sim, a, gen, free, 'flanquear', Math.round(open.x - open.fx * 6), Math.round(open.y - open.fy * 6)); }
}

/** Lee lo que hace el otro y contesta: reconoce maniobras, suelta el contraataque a tiempo, cierra las alas y abandona lo que no funciona. Devuelve true si gastó el turno en eso. */
function adapt(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], up: Unit[], b: Bat, f: Near, wit: number, loss: number, r: number, foes: Unit[]): boolean {
  const live = foes.filter((o) => o.cmd?.k !== 'huir'), all = (o: OrderKind, pick: (u: Unit) => boolean) => { for (const u of up) if (pick(u)) order(sim, a, gen, u, ROLE[u.role]?.unit === 1 && o === 'cargar' ? 'hostigar' : o, Math.round(b.x), Math.round(b.y)); };
  if (b.plan === 'doble' && up.some((u) => u.cmd?.k === 'mantener') && up.some((u) => u.cmd?.k === 'cargar' && u.hold <= 0)) { say(sim, a, 'Las alas llegaron a la espalda del enemigo: el centro empuja.'); all('avanzar', (u) => u.cmd?.k === 'mantener'); b.plan = 'envolver'; return true; }
  if (joint(sim, b.plan, up) && up.some((u) => isLine(u) && u.cmd?.k === 'mantener' && !u.next)) {
    const ride = up.filter((u) => ROLE[u.role]?.unit === 2), there = ride.some((u) => u.cmd?.k === 'cargar' && live.some((o) => cheb(o.x, o.y, u.x, u.y) < 6)), away = ride.some((u) => u.cmd?.k === 'flanquear' || u.next?.k === 'flanquear'), soft = live.length > 0 && live.reduce((n, o) => n + o.ord - o.fat * 0.5, 0) / live.length < 36, met = up.some((u) => isLine(u) && live.some((o) => o.cmd?.k !== 'flanquear' && ROLE[o.role]?.post !== 'van' && cheb(o.x, o.y, u.x, u.y) < 4));
    if (there || soft || met || (!away && (bows(sim, up) < 0.2 || b.turn > 26)) || b.turn > 34) { say(sim, a, there ? 'Los jinetes ya están encima: la línea empuja.' : met ? 'El enemigo se viene encima: la línea sale a recibirlo.' : soft ? 'El enemigo perdió el orden: la línea avanza.' : 'Se acabó la espera: la línea avanza.'); all('avanzar', (u) => isLine(u) && u.cmd?.k === 'mantener'); return true; }
  }
  if (b.plan === 'contraataque' && b.turn > 5 && live.length && sim.tick - a.lastFight < 4) { const tired = live.reduce((n, o) => n + o.fat, 0) / live.length, loose = live.reduce((n, o) => n + o.ord, 0) / live.length; if (tired > 22 || loose < 46) { say(sim, a, `${tired > 22 ? 'El enemigo llega cansado' : 'El enemigo perdió la formación'}: ${fullName(gen)} suelta el contraataque.`); all('cargar', (u) => u.cmd?.k === 'mantener' || u.cmd?.k === 'reserva'); b.plan = 'frente'; return true; } }
  // Quien espera guarda algo suelto justamente para esto: salirle al paso a los que vienen a rodear, antes de que lleguen.
  if ((b.plan === 'defensa' || b.plan === 'contraataque') && wit >= 36) { const out = live.find((o) => o.cmd?.k === 'flanquear' && up.some((u) => cheb(u.x, u.y, o.x, o.y) < 13)), free = out && up.filter((u) => (ROLE[u.role]?.post === 'ala' || u.cmd?.k === 'reserva') && u.cmd?.k !== 'cargar' && !u.next).sort((x, y) => cheb(x.x, x.y, out.x, out.y) - cheb(y.x, y.y, out.x, out.y) || x.id - y.id)[0]; if (out && free) { say(sim, a, `${fullName(gen)} ve venir el rodeo y manda a ${free.name} a cortarles el paso.`); order(sim, a, gen, free, 'cargar', Math.round(out.x), Math.round(out.y)); return true; } }
  if (b.fix || wit < 34) return false; const o = hostNear(sim, a, f.x, f.y), swaps = b.swap ?? 0, change = (to: Plan, why: string): boolean => { b.swap = swaps + 1; say(sim, a, `${why} ${fullName(gen)} cambia de plan: ${PLANS[to][0].toLowerCase()}.`); setPlan(sim, a, k, gen, units, to); return true; };
  if (!b.read && o?.bat && b.turn > 3) {
    const T = talents(sim, gen); if (!sim.rng.chance(0.06 + (T[TAL.REC] + wit) / 480)) { // Un ruido del otro lado engaña a quien no lo reconoce.
      if (o.bat.plan === 'distraer' && !o.bat.botch && b.turn > 4 && sim.rng.chance(0.35)) { const u = up.find((q) => q.cmd?.k === 'reserva' || q.cmd?.k === 'mantener'), bait = sim.st.units.find((q) => q.army === o.id && !q.kind && q.cmd?.k === 'avanzar'); if (u && bait) { say(sim, a, `${u.name} corre hacia donde se oye el ruido.`); order(sim, a, gen, u, 'reforzar', Math.round(bait.x), Math.round(bait.y)); return true; } } return false; }
    const right = sim.rng.chance(0.4 + wit / 170); b.read = right ? o.bat.plan : sim.rng.pick(Object.keys(REPLY) as Plan[]); if (swaps < 2) {
      const { sc } = choosePlan(sim, a, k, gen, units, f, b.est), l = (REPLY[b.read] ?? []).filter((q) => q !== b.plan && (q !== 'evitar' || r < 0.7)).sort((x, y) => sc[y] - sc[x]); if (l.length && sc[l[0]] > sc[b.plan] - 0.06 * (wit / 50)) return change(l[0], `Reconocen la maniobra enemiga: ${PLANS[b.read][0].toLowerCase()}.${right ? '' : ' Se equivocan.'}`);
    }
  }
  // Lo que no funciona se abandona, si queda con qué.
  if (b.turn > 14 && swaps < 2 && loss > 0.22 && r < 0.95 && wit > 44 && sim.rng.chance(0.3)) { const c = choosePlan(sim, a, k, gen, units, f, b.est); if (c.plan !== b.plan && c.sc[c.plan] > c.sc[b.plan] + 0.05) return change(c.plan, `El plan no da resultado y ya cayó más de una quinta parte.`); }
  return false;
}

/** Quien juega cambia el plan en plena batalla: vale por la cadena de mando, con sus demoras. */
export function forcePlan(sim: Sim, a: Army, plan: Plan): void { const k = sim.king(a.kingdom), g = sim.person(a.general); if (!a.bat || !k || !g) return; a.bat.fix = plan !== 'evitar'; say(sim, a, `Orden de arriba: ${PLANS[plan][0].toLowerCase()}.`); setPlan(sim, a, k, g, sim.st.units.filter((u) => u.army === a.id && !u.kind), plan); }
/** Muere el general: las órdenes en camino se pierden, todos dudan unos días y pesa cuánto confían en quien lo reemplaza. */
export function headless(sim: Sim, a: Army, old: Person | undefined, now: Person): void {
  const l = sim.st.units.filter((u) => u.army === a.id && !u.kind); for (const u of l) { u.next = null; if (a.bat) u.hold = Math.max(u.hold, 4 + Math.round((100 - skillOf(sim, now)) / 20)); u.mor = clamp(u.mor - Math.max(3, 16 - now.skills[S.LEAD] * 0.1 - u.disc * 0.06)); u.ord = clamp(u.ord - 12); }
  say(sim, a, `${old ? `Cae ${fullName(old)}` : 'La hueste queda sin jefe'}. ${fullName(now)} toma el mando y por unos días nadie sabe qué orden vale.`); if (a.bat) { a.bat.turn = 0; a.bat.fix = false; }
}

// ------------------------------------------------------------------ cada soldado
/** Busca su lugar en la formación. Devuelve 0 si no pelea con su unidad, o cuántos pasos puede alejarse para golpear. */
export function leash(sim: Sim, p: Person, a: Army): number {
  const u = sim.squad.get(p.id), k = u && u.army === a.id ? u.cmd?.k : undefined; if (!u || !k) return p.id === a.general ? 3 : 9; if (k === 'huir') return 0;
  const far = ranged(p) && a.ammo > 0 ? 8 : 0;
  // Con la fila armada nadie corre lejos tras un enemigo: tres pasos y vuelve a su lugar.
  const tied = !LOOSE.has(u.form) && k !== 'perseguir' && !cavalry(p) && u.ord > 28 + (FORMS[u.form]?.ask ?? 0) * 0.3 ? 4 : 9;
  return Math.max(far, Math.min(tied, k === 'mantener' ? 4 : k === 'reserva' ? 2 : k === 'retirarse' || k === 'reagruparse' ? 1 : k === 'avanzar' || k === 'reforzar' ? 3 + (u.disc < 40 ? 3 : 0) : k === 'flanquear' ? 2 : k === 'hostigar' ? 1 : 9));
}
/** Lugar exacto en la formación, con fracción de casilla: es lo que se dibuja. `place` da la casilla a la que camina. */
export function place(sim: Sim, p: Person, a: Army): { x: number; y: number } | undefined { const q = spot(sim, p, a); return q && { x: Math.round(q.x), y: Math.round(q.y) }; }
export function spot(sim: Sim, p: Person, a: Army): { x: number; y: number } | undefined {
  const b = a.bat, u = sim.squad.get(p.id); if (!b) return; if (p.id === a.general && !led(sim, a)) { const bold = b.plan === 'embestida' ? 3 : -5; let x = 0, y = 0, n = 0; for (const q of sim.st.units) if (q.army === a.id && !q.kind && q.cmd?.k !== 'huir') { x += q.x; y += q.y; n++; } return n ? { x: Math.round(x / n + b.fx * bold), y: Math.round(y / n + b.fy * bold) } : undefined; }
  if (!u || u.army !== a.id || !u.cmd) return; let i = 0, n = 0, past = false; const swap = (u.form === F.manipular || u.form === F.cohortes) && u.ord > 35, mine = +(p.hp < 55), rear = (id: number) => (u.subs.length ? +(ROLE[classIn(u, id)]?.unit === 1) : 0), at = rear(p.id);
  // Con relevo, los heridos pasan atrás y otro ocupa su lugar.
  for (const id of u.men) { if (id === p.id) { past = true; n++; continue; } const q = sim.person(id); if (!q || q.army !== a.id) continue; n++; const q2 = rear(id); if (q2 !== at) { if (q2 < at) i++; continue; } const bad = swap ? +(q.hp < 55) : mine; if (bad < mine || (bad === mine && !past)) i++; }
  const [r, d] = slot(u.form, i, n); return { x: u.x - u.fy * r - u.fx * d, y: u.y + u.fx * r - u.fy * d };
}
/** Sin ancho para correr ni girar: roca, agua o muro a los dos lados. Se mira una vez por día y por unidad. */
const PINCH = new WeakMap<Unit, { t: number; v: boolean }>();
function tight(sim: Sim, u: Unit): boolean {
  let c = PINCH.get(u); if (c && c.t === sim.tick) return c.v; const shut = (x: number, y: number): boolean => { x = Math.round(x); y = Math.round(y); return !inMap(sim.w, x, y) || !walkable(sim.w.biome[sim.idx(x, y)]) || sim.w.bld[sim.idx(x, y)] > 0; }, side = (s: number): boolean => { for (let d = 2; d <= 6; d++) if (shut(u.x - u.fy * d * s, u.y + u.fx * d * s)) return true; return false; };
  PINCH.set(u, (c = { t: sim.tick, v: side(1) && side(-1) })); return c.v;
}
/** Todo lo que la unidad suma o resta a un golpe: oficio, costado, orden, cansancio y suelo. */
export function edgeOf(sim: Sim, p: Person, f: Person): { hit: number; dmg: number; fp: number; ff: number; op: number; of: number } {
  const near = Math.max(Math.abs(p.x - f.x), Math.abs(p.y - f.y)) <= 8;
  const u = p.army ? sim.squad.get(p.id) : undefined, v = f.army ? sim.squad.get(f.id) : undefined, U = u && u.army === p.army ? u : undefined, V = v && v.army === f.army ? v : undefined, o = { hit: 0, dmg: 1, fp: U?.form ?? 0, ff: V?.form ?? 0, op: U ? U.ord / 100 : 1, of: V ? V.ord / 100 : 1 };
  if (U) { const cls = classIn(U, p.id), r = ROLE[cls]; o.dmg *= (r?.hit ?? 1) * (1 - U.fat / 420) * (0.94 + U.coh / 800); o.hit += (U.ord - 50) / 420 + (U.mor - 55) / 1100; const rg = rough(sim, p.x, p.y); if (r?.land) o.dmg *= r.land.includes(sim.w.biome[sim.idx(p.x, p.y)]) ? 1.1 : 0.95; if (cavalry(p) && rg > 0.5) o.dmg *= cls === 'carros' ? 0.4 : 0.62; else if (U.role && ROLE[cls]?.unit === 2 && tight(sim, U)) o.dmg *= cls === 'carros' ? 0.45 : 0.8; if (rg > 0.5 && (baseRole(cls) === 'piqueros' || U.form === F.picas)) o.dmg *= 0.8; /* Una pica de cinco pasos se traba en las ramas. */ if (ranged(p) && rg > 0.5) o.hit -= cls === 'cazadores' ? 0.02 : 0.13; /* Quien caza en el monte sabe tirar entre los árboles. */ if (U.trad.includes('muralla') && sim.st.armies.find((a) => a.id === p.army)?.state === 'asedio') o.dmg *= 1.08; }
  if (V) {
    const r = ROLE[classIn(V, f.id)]; o.dmg *= r?.keep ?? 1; const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy), dot = d ? (dx * V.fx + dy * V.fy) / d : 1; o.hit += (50 - V.ord) / 420;
    const side = FORMS[V.form]?.side ?? 1; /* Está de costado quien quedó por detrás de la primera fila, no quien pelea en la punta. */ const ahead = V.cmd ? (p.x - V.x) * V.fx + (p.y - V.y) * V.fy : 0; if (V.cmd && side > 0 && dot < 0.25 && ahead < 0.2) { const back = dot < -0.4, m = (back ? 0.5 : 0.25) * side; o.dmg *= 1 + m; V.mor = clamp(V.mor - (back ? 0.5 : 0.28) * (1.2 - V.coh / 140)); if (o.ff === F.falange || o.ff === F.picas) o.of = 0; }
    if (cavalry(p) && !p.charge && !V.trad.includes('jinetes') && V.form !== F.erizo && V.form !== F.cuadro && V.form !== F.falange && V.form !== F.picas) V.ord = clamp(V.ord - 3);
    if (U && near) { V.ord = clamp(V.ord - shove(U.form, U.ord / 100, !p.charge) * (V.form === F.picas || V.form === F.erizo ? 0.4 : 1)); if (V.role === 'tramperos' && (V.cmd?.k === 'mantener' || V.cmd?.k === 'hostigar') && ARMS[p.arm].reach <= 2) U.ord = clamp(U.ord - 1.6); }
    // El envión de una carga vale una vez: el primer golpe.
    if (U && !cavalry(p) && !p.charge && ARMS[p.arm].reach <= 2 && U.cmd?.k === 'cargar' && dot > 0.25) { o.dmg *= 1.25; p.charge = 1; }
    // Quien espera formado recibe mejor a la infantería que llega corriendo y desparramada.
    if (U && !cavalry(p) && U.cmd?.k === 'cargar' && V.cmd?.k === 'mantener' && V.ord > 50 && dot > 0.25) o.hit -= 0.08; if (U && U.cmd?.k === 'mantener' && U.ord > 50 && V.cmd?.k === 'cargar' && !cavalry(f)) o.hit += 0.07;
  }
  { const c = clash({ p, f, gap: Math.max(Math.abs(p.x - f.x), Math.abs(p.y - f.y)), rough: rough(sim, p.x, p.y), V, role: U && ROLE[classIn(U, p.id)], foe: V && ROLE[classIn(V, f.id)], front: !V || ((p.x - f.x) * V.fx + (p.y - f.y) * V.fy) > 0, first: !p.charge, charging: U?.cmd?.k === 'cargar' }); o.hit += c.hit; o.dmg *= c.dmg; if (V) { V.ord = clamp(V.ord - c.ord); V.mor = clamp(V.mor - c.mor * (1.3 - V.coh / 130)); V.fat = clamp(V.fat + c.fat); } }
  // La altura da peso al golpe y alcance al tiro; la lluvia y la nieve aflojan las cuerdas.
  if (near) { const h = Math.max(-1, Math.min(1, (high(sim, p.x, p.y) - high(sim, f.x, f.y)) / 16)); o.dmg *= 1 + h * 0.1; o.hit += h * 0.04; } if (ranged(p)) o.hit += skyAt(sim, p.x, p.y).bow + (V?.cmd?.k === 'mantener' && !near2(p, f) ? 0.05 : 0); return o;
}
const near2 = (p: Person, f: Person): boolean => Math.max(Math.abs(p.x - f.x), Math.abs(p.y - f.y)) < 3;
/** Una baja propia pesa según cuántos quedan y cuánto se conocen. */
export function bled(sim: Sim, p: Person, f: Person): void {
  const v = sim.squad.get(f.id), u = sim.squad.get(p.id); if (v && v.army && v.army === f.army) { v.mor = clamp(v.mor - (100 / Math.max(8, v.n0)) * (1.05 - v.coh / 170 - v.xp / 420)); v.ord = clamp(v.ord - 2.5); if (f.id === v.sign) { v.mor = clamp(v.mor - 7); if (u?.army && sim.rng.chance(0.4)) { v.mor = clamp(v.mor - 6); v.rep = clamp(v.rep - 8); u.rep = clamp(u.rep + 6); u.mor = clamp(u.mor + 5); note(sim, v, `Pierde el estandarte: se lo lleva ${u.name}.`); note(sim, u, `Le toma el estandarte a ${v.name}.`); } } } if (u && u.army) { u.mor = clamp(u.mor + 60 / Math.max(10, u.n0) * 0.6); u.xp = Math.min(100, u.xp + (u.role === 'sin_descanso' ? 0.05 : 0.25)); }
}

// ------------------------------------------------------------------ después
/** Al cerrar una batalla cada unidad y cada jefe cargan con lo que pasó. */
export function aftermath(sim: Sim, b: Battle, won: (kingdom: number) => boolean | undefined): void {
  const heads = new Map<number, boolean>(); for (const id of b.units) {
    const u = sim.units.get(id); if (!u || u.dead) continue; const w = won(u.kingdom); if (w === undefined) continue; const l = present(sim, u).length || u.men.length, gone = Math.max(0, u.n0 - l); u.fights++; if (w) u.wins++; u.xp = Math.min(100, u.xp + 4 + (w ? 2 : 0) + Math.min(5, gone)); u.coh = clamp(u.coh + (w ? 5 : 2) - (gone > u.n0 * 0.3 ? 3 : 0)); u.disc = clamp(u.disc + 2); u.rep = clamp(u.rep + (w ? 5 : -2)); if (w) u.mor = clamp(u.mor + 8);
    note(sim, u, `${w ? 'Victoria' : 'Derrota'} en la ${b.name}${gone ? `: ${gone} ${gone === 1 ? 'baja' : 'bajas'}` : ', sin bajas'}.`); const fled = u.log.some((h) => h.s.startsWith('Se quiebra') && h.t >= b.start);
    if (gone >= u.n0 * 0.33 && u.n0 >= 6 && !fled) honour(sim, u, 'ferrea', `no cedió en la ${b.name}`); if (u.wins >= 4 && u.wins === u.fights) honour(sim, u, 'invicta', 'cuatro batallas ganadas y ninguna perdida'); if (u.fights >= 6) honour(sim, u, 'veterana', 'seis batallas a cuestas'); if (w && !fled && b.units.some((q) => { const o = sim.units.get(q); return !!o && o.kingdom !== u.kingdom && ROLE[o.role]?.unit === 2; }) && ['lanceros', 'piqueros', 'pesada'].includes(baseRole(u.role))) honour(sim, u, 'jinetes', `aguantó a la caballería en la ${b.name}`); if (w && u.trad.includes('fuga') && u.wins >= 2) { u.trad = u.trad.filter((t) => t !== 'fuga'); note(sim, u, 'Dos victorias lavan la vieja huida.'); }
    const a = sim.st.armies.find((q) => q.id === u.army); if (a) heads.set(a.general, w); if (u.lead) heads.set(u.lead, w); for (const up of [sim.units.get(u.up)]) if (up && !up.log.some((h) => h.s.includes(b.name))) { up.fights++; if (w) up.wins++; note(sim, up, `${w ? 'Victoria' : 'Derrota'} en la ${b.name}.`); const top = sim.units.get(up.up); if (top && !top.log.some((h) => h.s.includes(b.name))) { top.fights++; if (w) top.wins++; note(sim, top, `${w ? 'Victoria' : 'Derrota'} en la ${b.name}.`); } }
  }
  for (const [id, w] of heads) { record(sim, id, 0); record(sim, id, w ? 1 : 2); const p = sim.person(id); if (p) p.skills[S.LEAD] = Math.min(100, p.skills[S.LEAD] + (w ? 2 : 1)); }
  for (const a of [...sim.st.armies]) if (won(a.kingdom) === false && a.state === 'retirada') captive(sim, b, a);
  if (b.lossA + b.lossD) for (let i = 0; i < (b.gens?.length ?? 0); i += 2) { const w = won(b.gens![i + 1]); if (w !== undefined) score(sim, 'general', sim.anyone(b.gens![i]), w, `la ${b.name}`); } // Una escaramuza sin bajas no hace a nadie general.
  // El reino anota qué plan probó y cómo le fue.
  if (b.lossA + b.lossD >= 5) for (const a of sim.st.armies) { const w = won(a.kingdom), k = sim.king(a.kingdom), g = sim.person(a.general); if (w === undefined || !a.last || !k || !g || cheb(g.x, g.y, b.x, b.y) > 34) continue; const m = (k.mil.book[a.last] ??= [0, 0]); m[0]++; if (w) m[1]++; }
  // Tras una derrota, los jefes se echan la culpa.
  for (const a of sim.st.armies) if (won(a.kingdom) === false && cheb(sim.person(a.general)?.x ?? -99, sim.person(a.general)?.y ?? -99, b.x, b.y) < 30) { const g = sim.person(a.general)!; for (const u of sim.st.units) if (u.army === a.id && u.lead && u.lead !== g.id) { const o = sim.person(u.lead); if (o && temper(o)[2] > 55) { relate(o, g.id, -12); relate(g, o.id, -6); } } }
}

/** Un general en fuga puede caer prisionero. El reino paga el rescate o el vencido promete no volver a mandar. */
export function captive(sim: Sim, b: Battle, a: Army, sure = false): boolean {
  const g = sim.person(a.general), k = sim.king(a.kingdom); if (!g || !k || g.id === k.ruler || manual(sim, g.id)) return false; const T = cheb(g.x, g.y, b.x, b.y); let taker: Person | undefined; for (const o of sim.st.armies) if (sim.atWar(o.kingdom, a.kingdom)) for (const id of o.men) { const p = sim.person(id); if (p && !p.dead && cheb(p.x, p.y, g.x, g.y) <= 5) { taker = p; break; } }
  if (!sure && (!taker || a.orderly || T > 14 || !sim.rng.chance(0.3))) return false; const w = sim.king(sim.kingOf(taker ?? g)?.id ?? 0), price = Math.round(8 + g.fame * 0.3 + g.rank * 4), pays = k.treasury >= price; if (!w || w === k) return false;
  if (pays) { k.treasury -= price; w.treasury += price; } else { g.rank = 0; g.boss = 0; if (k.mil.gen === g.id) k.mil.gen = 0; g.loyal = clamp(g.loyal - 20); } a.men = a.men.filter((id) => id !== g.id); g.army = 0; g.unit = 0; g.path = null; g.task = null;
  const s = `${fullName(g)}, que mandaba la hueste de ${k.name}, cae ${g.sex ? 'prisionero' : 'prisionera'} de ${w.name}. ${pays ? `Su reino paga ${price} de oro de rescate.` : `Nadie paga el rescate: ${g.sex ? 'lo' : 'la'} sueltan bajo palabra de no volver a mandar.`}`; say(sim, a, s); sim.bio(g, `Cayó en manos de ${w.name} tras la ${b.name}. ${pays ? 'Pagaron por su libertad.' : 'Nadie pagó por su libertad y dejó el mando.'}`); sim.log('batalla', s, 3, { k: [w.id, k.id], who: [g.id], x: g.x, y: g.y }); return true;
}
