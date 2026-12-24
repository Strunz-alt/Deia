import { cavalry, ranged } from '../entities/gear';
import { fullName, relate } from '../entities/life';
import { prose } from '../history/prose';
import { led, manual } from '../player/me';
import { retreat, sideOf } from '../politics/war';
import type { Sim } from '../sim/sim';
import { S, type Army, type Bat, type Battle, type Kingdom, type Person, type Unit } from '../sim/state';
import { B, walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { TAL, defiance, record, skillOf, talents, temper } from './leaders';
import { F, ORDERS, PLANS, ROLE, type OrderKind, type Plan } from './tables';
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
/** Qué tan quebrado es un lugar para quien quiere marchar formado, 0 a 1. */
export function rough(sim: Sim, x: number, y: number): number {
  const w = sim.w; x = Math.round(x); y = Math.round(y); if (!inMap(w, x, y)) return 1; const i = sim.idx(x, y), b = w.biome[i]; if (!walkable(b)) return 1; const t = w.trees[i];
  return Math.max(t > 110 ? 0.9 : t > 60 ? 0.6 : t > 25 ? 0.25 : 0, b === B.RIVER ? (w.road[i] ? 0.4 : 1) : b === B.HILLS ? 0.65 : b === B.MOUNTAIN ? 1 : b === B.SWAMP ? 0.9 : w.bld[i] ? 0.6 : 0);
}
const ground = (sim: Sim, x: number, y: number): number => (rough(sim, x, y) * 2 + rough(sim, x + 2, y) + rough(sim, x - 2, y) + rough(sim, x, y + 2) + rough(sim, x, y - 2)) / 6;
const high = (sim: Sim, x: number, y: number): number => (inMap(sim.w, Math.round(x), Math.round(y)) ? sim.w.elev[sim.idx(Math.round(x), Math.round(y))] : 0);

// ------------------------------------------------------------------ formaciones
/** Cuánto suelo parejo pide cada formación y cuánto frena la marcha. Mismo orden que FORMS. */
const ASK = [25, 40, 25, 0, 45, 5, 35, 75, 60, 30, 0], PACE = [1, 0.8, 1.05, 1.1, 0.7, 1.35, 0.75, 0.7, 0.6, 0.95, 1.1];
/** Lugar de un soldado respecto del centro de su unidad: `r` hacia el costado, `d` hacia atrás. */
export function slot(form: number, i: number, n: number): [number, number] {
  const mid = (c: number, w: number) => c - (w - 1) / 2, rows = (w: number, gap = 1): [number, number] => { const row = Math.floor(i / w), left = Math.min(w, n - row * w); return [mid(i % w, left) * gap, row]; };
  switch (form) {
    case F.columna: return rows(2); case F.cuna: { let r = 0, k = i; while (k > r) { k -= r + 1; r++; } return [k - r / 2, r]; } case F.falange: case F.testudo: return rows(Math.max(3, Math.ceil(Math.sqrt(n) * (form === F.falange ? 1.35 : 0.9)))); case F.muro: return rows(Math.max(4, Math.ceil(n / 2)));
    case F.cuadro: { const s = Math.max(2, Math.ceil(n / 4)), side = Math.floor(i / s) % 4, k = mid(i % s, s), h = s / 2; return side === 0 ? [k, -h] : side === 1 ? [h, k] : side === 2 ? [-k, h] : [-h, -k]; } case F.erizo: return rows(Math.max(3, Math.ceil(Math.sqrt(n))));
    case F.abierto: case F.hostigar: return rows(Math.max(3, Math.ceil(n / 3)), 2); case F.escalon: { const [r, d] = rows(Math.max(4, Math.ceil(n / 3))); return [r, d + Math.max(0, r) * 0.8]; } default: return rows(Math.max(4, Math.ceil(n / 3)));
  }
}
/** Formaciones que un reino sabe hacer: las de su doctrina y las que conserva de la anterior. */
export const known = (k: Kingdom): number[] => [...new Set([F.columna, ...docOf(k).forms, ...(mixOf(k)?.forms ?? [])])];
/** El jefe de la unidad elige cómo formar según lo que tiene enfrente y el suelo que pisa. Si no sabe leerlo, sigue como estaba. */
export function pickForm(sim: Sim, a: Army, k: Kingdom, u: Unit, l: Person[], near: Near, bat: Bat): number {
  if (a.formFix !== undefined && led(sim, a)) return a.formFix; if (u.formFix >= 0 && u.cmd?.k !== 'huir') return u.formFix; const c = u.cmd?.k, ks = known(k), cav = l.filter(cavalry).length / l.length, bow = l.filter(ranged).length / l.length, sh = l.filter((p) => p.shield).length / l.length, r = ground(sim, u.x, u.y);
  if (c === 'huir') return F.abierto; if (c === 'hostigar' || bow > 0.6) return ks.includes(F.hostigar) ? F.hostigar : F.abierto;
  const fb = near.n ? near.bow / near.n : 0, fc = near.n ? near.cav / near.n : 0, boss = sim.person(u.lead), wit = Math.max(boss ? skillOf(sim, boss) : 10, u.disc) / 100, sc = (f: number): number => {
    switch (f) { case F.linea: return 0.3; case F.muro: return 0.12 + sh * (0.3 + fb * 0.6) + (c === 'mantener' ? 0.15 : 0); case F.cuna: return (c === 'cargar' ? 0.45 : 0) + cav * 0.5; case F.abierto: return r * 0.75 + fb * 0.3 - fc * 0.8; case F.erizo: return fc * 1.1 - fb * 0.4; case F.columna: return near.n ? -1 : 0.2;
      case F.cuadro: return near.sides > 1 ? 0.85 : fc * 0.8 - 0.1; case F.falange: return 0.72 - r * 1.1 - (near.sides > 1 ? 0.4 : 0) - cav; case F.testudo: return sh > 0.4 && fb > 0.45 && near.d > 2 ? 0.95 : -0.5; case F.escalon: return bat.plan === 'escalon' ? 0.6 : near.sides > 1 ? 0.4 : 0.05; default: return -0.5; } };
  let best = u.form, bv = ks.includes(u.form) ? sc(u.form) + 0.22 : -9; if (sim.rng.next() > 0.25 + wit * 1.1 && bv > -9) return best; for (const f of ks) { const v = sc(f) + (sim.rng.next() - 0.5) * (1 - wit) * 0.6; if (v > bv) { bv = v; best = f; } } return best;
}
/** Efecto de la formación de quien pega y de quien recibe, para las que no están en gear.ts. `op` y `of` dicen cuánto orden conserva cada una, 0 a 1. */
export function formFx(fp: number, ff: number, reach: number, horse: boolean, shield: boolean, op: number, of: number): { hit: number; dmg: number } {
  let hit = 0, dmg = 1; const far = reach > 2, mix = (v: number, o: number) => 1 + (v - 1) * o;
  if (fp === F.columna) dmg *= 0.85; else if (fp === F.cuadro) dmg *= mix(0.92, op); else if (fp === F.falange) dmg *= mix(reach === 2 ? 1.25 : 1.05, op); else if (fp === F.testudo) dmg *= mix(0.65, op); else if (fp === F.hostigar) dmg *= far ? mix(1.1, op) : 0.85;
  if (ff === F.columna) dmg *= 1.15; else if (ff === F.cuadro) { if (horse) dmg *= mix(0.55, of); if (far) hit += 0.05 * of; } else if (ff === F.falange) dmg *= far ? 1 : mix(0.6, of); else if (ff === F.testudo) dmg *= far ? mix(shield ? 0.28 : 0.6, of) : mix(0.9, of); else if (ff === F.hostigar) { if (far) hit -= 0.2 * of; if (horse) dmg *= 1.35; }
  if (of < 0.35 && (ff === F.falange || ff === F.testudo || ff === F.erizo || ff === F.cuadro)) dmg *= 1.25; return { hit, dmg }; // Deshecha, una formación cerrada es una multitud que no puede moverse.
}

// ------------------------------------------------------------------ lo que se ve
export interface Near { n: number; x: number; y: number; bow: number; cav: number; d: number; /** Desde cuántos lados llegan. */ sides: number }
function look(sim: Sim, kid: number, x: number, y: number, r: number, skip?: { x: number; y: number; r: number }, u?: Unit): Near {
  const o: Near = { n: 0, x: 0, y: 0, bow: 0, cav: 0, d: 99, sides: 0 }; let L = 0, R = 0, T = 0;
  sim.pgrid.near(Math.round(x), Math.round(y), r, (q, d) => { if (q.dead || (!q.army && q.task?.k !== 'defender')) return; const s = sideOf(sim, q); if (!s || !sim.atWar(s, kid) || (skip && cheb(q.x, q.y, skip.x, skip.y) <= skip.r)) return; o.n++; o.x += q.x; o.y += q.y; if (ranged(q)) o.bow++; if (cavalry(q)) o.cav++; if (d < o.d) o.d = d; if (u && d <= 5) { const dx = q.x - x, dy = q.y - y, f = dx * u.fx + dy * u.fy, s = dy * u.fx - dx * u.fy; if (f < 0.3) { if (Math.abs(s) >= -f) { if (s > 0) R++; else L++; } else T++; } } });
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
  const men = units.flatMap((u) => present(sim, u)), n = Math.max(1, men.length), cav = men.filter(cavalry).length / n, bow = men.filter(ranged).length / n, r = n / Math.max(1, est), t = temper(gen), wit = skillOf(sim, gen) / 100, d = docOf(k), rg = ground(sim, gen.x, gen.y), rf = ground(sim, foe.x, foe.y), fb = foe.bow / Math.max(1, foe.n), fc = foe.cav / Math.max(1, foe.n), up = Math.max(-1, Math.min(1, (high(sim, gen.x, gen.y) - high(sim, foe.x, foe.y)) / 12)), disc = units.reduce((s, u) => s + u.disc, 0) / Math.max(1, units.length) / 100;
  // Quien manda enfrente también cuenta: a un general impulsivo conviene esperarlo formado.
  const og = sim.person(sim.st.armies.find((o) => sim.atWar(o.kingdom, a.kingdom) && !!sim.person(o.general) && cheb(sim.person(o.general)!.x, sim.person(o.general)!.y, foe.x, foe.y) < 12)?.general ?? 0), rash = og ? Math.max(0, (temper(og)[4] - 55) / 45) : 0;
  const real: Record<Plan, number> = {
    frente: 0.35 + (r - 1) * 0.55 - rf * 0.15, escalon: 0.42 + disc * 0.2 + (r < 1.15 ? 0.1 : -0.1) - rf * 0.2, flanco: 0.4 + cav * 1.1 * (1 - rf * 0.7) + (r - 1) * 0.3 + disc * 0.12 - (cav < 0.08 ? (units.length > 4 ? 0.08 : 0.3) : 0), envolver: 0.12 + (r - 1) * 0.65 + cav * 0.5, defensa: 0.4 + Math.min(0.5, (1 - r) * 0.7) + up * 0.15 + rg * 0.15 + fc * 0.2 + bow * 0.2 + rash * 0.05,
    hostigar: bow * 0.9 - fb * 0.5 + (1 - r) * 0.2 - 0.1, fingida: rash * 0.2 + disc * 0.35 + cav * 0.4 - 0.15 + (r < 1 ? 0.1 : 0), embestida: (r - 1.4) * 0.4, evitar: r < 0.6 ? 0.5 + (0.6 - r) * 1.6 : -0.6 };
  const lean: Record<Plan, number> = { frente: 0.1, escalon: 0, flanco: 0, envolver: (t[2] - 50) / 300, defensa: (t[1] - 50) / 160, hostigar: (t[5] - 50) / 250, fingida: (t[8] - 50) / 300, embestida: (t[4] - 45) / 110 + (t[0] - 60) / 250, evitar: (t[1] - t[0]) / 160 };
  const sc = {} as Record<Plan, number>; let plan: Plan = 'frente', bv = -1e9; for (const p of Object.keys(PLANS) as Plan[]) { const v = real[p] * (0.25 + wit * 1.1) + lean[p] * (1.15 - wit * 0.7) + (d.plans[p] ?? 0) + (mixOf(k)?.plans[p] ?? 0) * 0.4 + sim.rng.bell() * 0.16 * (1.2 - wit); sc[p] = Math.round(v * 100) / 100; if (v > bv) { bv = v; plan = p; } } return { plan, sc };
}
const isLine = (u: Unit) => { const p = ROLE[u.role]?.post ?? 'linea'; return p === 'linea'; };
/** Reparte puestos y primeras órdenes según el plan. */
export function setPlan(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], plan: Plan, first = false): void {
  const b = a.bat!, px = -b.fy, py = b.fx, wit = skillOf(sim, gen), d = docOf(k), by = (f: (u: Unit) => boolean) => units.filter((u) => f(u) && u.cmd?.k !== 'huir'), wing = by((u) => ROLE[u.role]?.post === 'ala'), van = by((u) => ROLE[u.role]?.post === 'van'), back = by((u) => ROLE[u.role]?.post === 'atras'); let line = by(isLine); if (!line.length) line = van.splice(0, Math.max(1, van.length)); b.plan = plan;
  const keep = wit < 30 || line.length < 3 || plan === 'embestida' ? 0 : Math.max(wit > 55 ? 1 : 0, Math.round(line.length * d.reserve)), sorted = [...line].sort((x, y) => x.xp + x.coh - y.xp - y.coh || x.id - y.id), res = keep ? sorted.slice(-keep) : [], front = sorted.filter((u) => !res.includes(u));
  const put = (u: Unit, side: number, deep: number, o: OrderKind, tx = b.x, ty = b.y) => { const x = gen.x + px * side + b.fx * deep, y = gen.y + py * side + b.fy * deep; if (first) { u.x = Math.round(x); u.y = Math.round(y); u.fx = b.fx; u.fy = b.fy; } if (o === 'mantener' || o === 'reserva') order(sim, a, gen, u, o, Math.round(x), Math.round(y), first); else order(sim, a, gen, u, o, Math.round(tx), Math.round(ty), first); };
  const wide = 7, dist = Math.hypot(b.x - gen.x, b.y - gen.y), deep = Math.min(4, dist * 0.35), act: OrderKind = plan === 'defensa' || plan === 'hostigar' ? 'mantener' : plan === 'embestida' ? 'cargar' : plan === 'evitar' ? 'retirarse' : plan === 'flanco' && wing.length + van.length > 0 && wit > 45 ? 'mantener' : 'avanzar', flank = (u: Unit, s: number) => put(u, s * (wide + 5), deep, 'flanquear', b.x + px * s * 9 + b.fx * 2, b.y + py * s * 9 + b.fy * 2);
  const per = Math.min(5, Math.max(1, front.length)); front.forEach((u, i) => { const row = Math.floor(i / per), col = i % per, side = (col - (Math.min(per, front.length - row * per) - 1) / 2) * wide; const strong = plan === 'escalon' && i === per - 1; put(u, side, deep - row * 4 - (plan === 'escalon' ? (per - 1 - col) * 2 : 0), plan === 'evitar' ? 'retirarse' : strong ? 'cargar' : act); });
  if (plan === 'evitar') { const l = [...front, ...res].sort((x, y) => y.disc + y.mor - x.disc - x.mor || x.id - y.id); if (l.length > 1) { l[0].cmd = { k: 'mantener', x: Math.round(l[0].x), y: Math.round(l[0].y), due: sim.tick, lost: false }; l[0].next = null; l[0].hold = 12; say(sim, a, `${l[0].name} se queda cubriendo la retirada.`); } }
  // Si no hay jinetes para el flanco, un buen general saca una unidad de la línea.
  if ((plan === 'flanco' || plan === 'envolver') && !wing.length && front.length > 1 && wit > 40) { wing.push(front.pop()!); if (plan === 'envolver' && front.length > 1) wing.push(front.pop()!); }
  wing.forEach((u, i) => { const s = i % 2 ? -1 : 1; if (plan === 'flanco' || plan === 'envolver' || (wit > 50 && plan === 'frente')) flank(u, plan === 'flanco' ? 1 : s); else put(u, s * (per * wide * 0.5 + 4), deep, plan === 'evitar' ? 'retirarse' : plan === 'hostigar' || u.role === 'cab_arquera' ? 'hostigar' : plan === 'defensa' ? 'mantener' : wit < 30 || plan === 'embestida' ? 'cargar' : 'reserva'); });
  van.forEach((u, i) => put(u, (i - (van.length - 1) / 2) * wide, deep + 3, plan === 'evitar' ? 'retirarse' : 'hostigar')); back.forEach((u, i) => put(u, (i - (back.length - 1) / 2) * wide, deep - 4, plan === 'evitar' ? 'retirarse' : ROLE[u.role].unit === 1 ? 'hostigar' : 'mantener')); res.forEach((u, i) => put(u, (i - (res.length - 1) / 2) * wide, deep - 7, plan === 'evitar' ? 'retirarse' : 'reserva'));
}

// ------------------------------------------------------------------ paso diario
/** Un día de batalla. Devuelve true mientras el ejército esté desplegado. */
export function battleDay(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], siege?: { x: number; y: number; walls: number }): boolean {
  let b = a.bat; const skip = siege && siege.walls > 0 ? { x: siege.x, y: siege.y, r: 5 } : undefined;
  if (!b) {
    if (a.state === 'retirada' || a.state === 'reunion' || !units.length || (sim.tick + a.id) % 2) return false; const f = look(sim, a.kingdom, gen.x, gen.y, 15, skip); if (f.n < Math.max(4, a.men.length * 0.12)) return false; begin(sim, a, k, gen, units, f); b = a.bat!;
  }
  const f = look(sim, a.kingdom, gen.x, gen.y, 18, skip); if (f.n) { b.x = f.x; b.y = f.y; b.foe = f.n; b.last = sim.tick; } b.turn++;
  for (const u of units) unitDay(sim, a, k, gen, u, b, skip); const wit = skillOf(sim, gen);
  if (!led(sim, a) && b.turn % (4 + Math.round((100 - wit) / 20)) === 0) review(sim, a, k, gen, units, b, f);
  const run = units.filter((u) => u.cmd?.k === 'huir').length; if (run && run >= units.length * 0.6 && a.state !== 'retirada') { finish(a, units); a.orderly = false; if (retreat(sim, a, 'huye')) for (const u of units) u.cmd = { k: 'huir', x: 0, y: 0, due: sim.tick, lost: false }; return false; }
  // Unos pocos que quedan dando vueltas no desvían a una hueste entera de lo que vino a hacer.
  if (!led(sim, a) && b.turn > 6 && f.n < Math.min(4, 1 + a.men.length * 0.1) && b.plan !== 'evitar') { rejoin(sim, a, units); return false; }
  if (sim.tick - b.last > 7 || (b.plan === 'evitar' && b.turn > 8 && f.d > 11)) { const away = b.plan === 'evitar'; if (away && a.state !== 'retirada') { finish(a, units); a.orderly = true; retreat(sim, a, 'se retira en orden'); } else rejoin(sim, a, units); return false; } return true;
}
function begin(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], f: Near): void {
  const T = talents(sim, gen), seen = a.eyes && sim.tick - a.eyes.t < 12, err = (1 - T[TAL.REC] / 110) * (seen ? 0.35 : 0.9), host = sim.st.armies.find((o) => sim.atWar(o.kingdom, a.kingdom) && !!sim.person(o.general) && cheb(sim.person(o.general)!.x, sim.person(o.general)!.y, f.x, f.y) < 12), real = Math.max(f.n, host?.men.length ?? 0), est = Math.max(1, Math.round((seen ? (a.eyes!.n + real) / 2 : real) * (1 + sim.rng.bell() * err))), d = Math.max(1, Math.hypot(f.x - gen.x, f.y - gen.y));
  a.bat = { t: sim.tick, plan: 'frente', fix: false, foe: f.n, est, x: f.x, y: f.y, fx: (f.x - gen.x) / d, fy: (f.y - gen.y) / d, last: sim.tick, turn: 0, n0: a.men.length }; for (const u of units) { u.n0 = present(sim, u).length; if (u.cmd?.k !== 'huir') u.cmd = u.next = null; }
  const { plan } = choosePlan(sim, a, k, gen, units, f, est); setPlan(sim, a, k, gen, units, plan, true); for (const u of units) { if (!u.cmd && u.next) { u.cmd = { ...u.next, lost: false }; u.next = null; } if (u.cmd?.k !== 'huir') u.form = pickForm(sim, a, k, u, present(sim, u), { n: f.n, x: f.x, y: f.y, bow: f.bow, cav: f.cav, d: 9, sides: 1 }, a.bat); }
  const off = est / real; say(sim, a, `${fullName(gen)} ve al enemigo y cuenta unos ${est}${off > 1.35 ? ', bastantes más de los que son' : off < 0.7 ? ', bastantes menos de los que son' : ''}. Decide: ${PLANS[plan][0].toLowerCase()}.`);
  // Quien no exploró un monte puede encontrarse con que lo estaban esperando.
  if (!seen && ground(sim, f.x, f.y) > 0.45) { const foe = sim.st.armies.find((o) => o.id !== a.id && sim.atWar(o.kingdom, a.kingdom) && !!sim.person(o.general) && cheb(sim.person(o.general)!.x, sim.person(o.general)!.y, gen.x, gen.y) < 20 && o.eyes?.id === a.id), og = foe && sim.person(foe.general), wile = foe ? docOf(sim.king(foe.kingdom)!).ambush + (og ? talents(sim, og)[TAL.TER] / 300 : 0) : 0; if (foe && og && sim.rng.chance(wile)) { surprise(a, units); record(sim, gen.id, 3); say(sim, a, `¡Emboscada! ${fullName(og)} los esperaba entre los árboles.`); say(sim, foe, `La emboscada de ${fullName(og)} toma por sorpresa a la hueste de ${k.name}.`); sim.log('batalla', `${fullName(og)} embosca a la hueste de ${k.name}: nadie había reconocido el monte.`, 3, { x: gen.x, y: gen.y, k: [foe.kingdom, k.id], who: [og.id, gen.id] }); } }
}
export function surprise(a: Army, units: Unit[]): void { for (const u of units) { u.ord = clamp(u.ord - 40); u.mor = clamp(u.mor - 14 + u.disc * 0.06); u.hold = 4; } a.ambushed = true; }
/** Terminó la pelea y siguen en campaña: quien iba camino a su casa vuelve con los demás. */
function rejoin(sim: Sim, a: Army, units: Unit[]): void { finish(a, units); for (const u of units) if (u.cmd?.k === 'huir') { u.cmd = null; u.mor = Math.max(u.mor, 30); } for (const id of a.men) { const p = sim.person(id); if (p) p.path = null; } }
export function finish(a: Army, units: Unit[]): void { a.bat = null; for (const u of units) { if (u.cmd?.k !== 'huir') u.cmd = null; u.next = null; u.form = F.columna; } }

function unitDay(sim: Sim, a: Army, k: Kingdom, gen: Person, u: Unit, b: Bat, skip?: { x: number; y: number; r: number }): void {
  if (u.next && u.next.due <= sim.tick && u.hold <= 0) deliver(sim, a, gen, u); if (u.hold > 0) u.hold--; const l = present(sim, u); if (!l.length) return; const c = (u.cmd ??= { k: 'avanzar', x: Math.round(b.x), y: Math.round(b.y), due: sim.tick, lost: false }), role = ROLE[u.role] ?? ROLE.milicia;
  const n = look(sim, a.kingdom, u.x, u.y, 7, skip, u), hot = n.n > 0 && n.d <= 2;
  // Ánimo: pesan las bajas, verse rodeado y quién manda; sostienen la costumbre de estar juntos y los años.
  const grit = 0.35 + u.coh / 180 + u.xp / 300 + (u.trad.includes('ferrea') ? 0.25 : 0) - (u.trad.includes('fuga') ? 0.15 : 0); u.fat = clamp(u.fat + (hot ? (c.k === 'cargar' && role.unit !== 2 ? 2.7 : 1.7) : c.k === 'cargar' || c.k === 'flanquear' ? 0.6 : -1.4)); if (hot && n.n > l.length * 1.6) u.mor -= 1.5 * (1 - grit * 0.7); if (hot && n.sides > 1 && u.form !== F.cuadro) u.mor -= 0.9 * (n.sides - 1) * (1.2 - grit); if (!hot) u.mor = Math.min(100, u.mor + 0.4 + gen.skills[S.LEAD] / 300); if (u.fat > 70) u.mor -= 0.4; u.mor = clamp(u.mor);
  if (c.k === 'huir') { u.ord = clamp(u.ord - 5); if (!n.n && u.lead && sim.rng.chance(0.06 + (sim.person(u.lead)?.skills[S.LEAD] ?? 0) / 500 + gen.skills[S.LEAD] / 600)) { u.cmd = { k: 'reagruparse', x: gen.x, y: gen.y, due: sim.tick, lost: false }; u.mor = Math.max(u.mor, 38); u.x = gen.x; u.y = gen.y; say(sim, a, `${u.name} se reagrupa junto al general.`); } return; }
  const brk = 20 - grit * 16; if (u.mor < brk && l.length) { rout(sim, a, u, l, n); return; }
  // Formación: el suelo, el cansancio y los golpes la deshacen; la disciplina la rehace.
  const r = ground(sim, u.x, u.y), top = clamp(38 + u.disc * 0.55 + u.coh * 0.12 - (r * ASK[u.form] * 1.25) * (u.trad.includes('veterana') ? 0.7 : 1) - (hot ? 8 : 0) - (c.k === 'cargar' || c.k === 'perseguir' ? (role.unit === 2 ? 16 : 28) : 0) - u.fat * 0.12); u.ord = clamp(u.ord + Math.max(-7, Math.min(4 + u.disc / 25, top - u.ord)));
  if ((sim.tick + u.id) % 4 === 0) { const f = pickForm(sim, a, k, u, l, n, b); if (f !== u.form) { const was = u.form; u.form = f; u.ord = clamp(u.ord - (hot ? 26 : 14) + u.disc * 0.12); if (n.n && n.d <= 4 && was !== F.columna) say(sim, a, `${u.name} cambia a ${NAMES[f]} en medio del combate.`); } }
  // Hacia dónde mira: girar una falange lleva mucho más que girar una fila suelta.
  const tx = n.n ? n.x : c.k === 'retirarse' ? b.x : c.x, ty = n.n ? n.y : c.k === 'retirarse' ? b.y : c.y; turn(u, tx - u.x, ty - u.y, (u.form === F.falange ? 0.09 : u.form === F.testudo || u.form === F.erizo ? 0.14 : 0.24) + u.disc / 500);
  // El conjunto avanza; si la gente quedó atrás, espera.
  let far = 0; for (const p of l) far += Math.min(12, cheb(p.x, p.y, u.x, u.y)); if (far / l.length > 5.5) return; const pace = 0.75 * role.pace * PACE[u.form] * (1 - r * 0.35) * (1 - u.fat / 260);
  const go = (x: number, y: number, v: number) => { const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy); if (d < 0.6) return true; const s = Math.min(v, d), nx = u.x + (dx / d) * s, ny = u.y + (dy / d) * s, i = inMap(sim.w, Math.round(nx), Math.round(ny)); if (i && walkable(sim.w.biome[sim.idx(Math.round(nx), Math.round(ny))])) { u.x = Math.round(nx * 100) / 100; u.y = Math.round(ny * 100) / 100; } return d <= 1.5; }, seen = n.n ? n : { x: b.x, y: b.y };
  if (c.k === 'avanzar') { if (!hot) go(seen.x, seen.y, pace); } else if (c.k === 'cargar' || c.k === 'perseguir') { if (!hot || c.k === 'perseguir') go(seen.x, seen.y, pace * 1.35); }
  else if (c.k === 'flanquear') { if (go(c.x, c.y, pace * 1.3) || (n.n && n.d <= 2)) { u.cmd = { k: 'cargar', x: Math.round(b.x), y: Math.round(b.y), due: sim.tick, lost: false }; say(sim, a, `${u.name} cae sobre el flanco enemigo.`); } }
  else if (c.k === 'hostigar') { if (n.n && n.d < 4) go(u.x * 2 - n.x, u.y * 2 - n.y, pace); else if (!n.n || n.d > 6) go(seen.x, seen.y, pace * 0.9); } else if (c.k === 'retirarse') go(u.x - (b.x - u.x) * 2, u.y - (b.y - u.y) * 2, pace * 1.1); else if (c.k === 'reagruparse') { if (go(gen.x - b.fx * 3, gen.y - b.fy * 3, pace * 1.2) && u.ord > 35) u.cmd = { ...c, k: 'reserva', x: Math.round(u.x), y: Math.round(u.y) }; } else if (c.k === 'reforzar') { if (go(c.x, c.y, pace * 1.2)) u.cmd = { ...c, k: 'avanzar' }; } else if (!hot) go(c.x, c.y, pace);
}
const NAMES = ['línea', 'muro de escudos', 'cuña', 'orden abierto', 'erizo de picas', 'columna', 'cuadro', 'falange', 'testudo', 'orden escalonado', 'orden de hostigamiento'];
function turn(u: Unit, dx: number, dy: number, max: number): void { const d = Math.hypot(dx, dy); if (d < 0.5) return; const now = Math.atan2(u.fy, u.fx), to = Math.atan2(dy, dx); let q = to - now; while (q > Math.PI) q -= Math.PI * 2; while (q < -Math.PI) q += Math.PI * 2; const v = now + Math.max(-max * Math.PI, Math.min(max * Math.PI, q)); u.fx = Math.round(Math.cos(v) * 1e4) / 1e4; u.fy = Math.round(Math.sin(v) * 1e4) / 1e4; }
/** La unidad se quiebra: huye y contagia, o si está cercada entrega las armas. */
function rout(sim: Sim, a: Army, u: Unit, l: Person[], n: Near): void {
  if (l.length > 2 && n.sides >= 3 && n.n > l.length * 1.8 && l.length <= u.n0 * 0.5) { say(sim, a, `${u.name}, cercada, entrega las armas: ${l.length} se rinden.`); sim.log('batalla', `${u.name} queda cercada y se rinde: ${l.length} entregan las armas y las dejan ir.`, 2, { x: Math.round(u.x), y: Math.round(u.y), k: [a.kingdom] }); for (const p of l) { p.weapon = 0; p.arm = 0; p.shield = 0; p.army = 0; p.unit = 0; p.path = null; p.task = null; p.loyal = clamp(p.loyal - 6); sim.bio(p, 'Se rindió en batalla, entregó las armas y volvió a su casa a pie.'); } note(sim, u, 'Se rinde, cercada y sin salida.'); u.rep = clamp(u.rep - 15); return; }
  u.cmd = { k: 'huir', x: 0, y: 0, due: sim.tick, lost: false }; u.next = null; u.lost++; say(sim, a, `${u.name} se quiebra y huye.`); note(sim, u, 'Se quiebra en combate y huye.'); if (u.log.filter((h) => h.s.startsWith('Se quiebra')).length >= 2) honour(sim, u, 'fuga', 'dos veces dio la espalda');
  for (const o of sim.st.units) if (o.army === a.id && o !== u && o.cmd?.k !== 'huir' && Math.hypot(o.x - u.x, o.y - u.y) < 12) o.mor = clamp(o.mor - 9 + o.disc * 0.05 + o.coh * 0.03); a.morale -= 3;
}

/** Cada tantos días el general vuelve a mirar: releva, refuerza, persigue, corrige o se va. */
function review(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], b: Bat, f: Near): void {
  const wit = skillOf(sim, gen), d = docOf(k), t = temper(gen), up = units.filter((u) => u.cmd?.k !== 'huir'), n = up.reduce((s, u) => s + present(sim, u).length, 0), mean = up.reduce((s, u) => s + u.mor, 0) / Math.max(1, up.length), loss = 1 - a.men.length / Math.max(1, b.n0); if (!up.length) return;
  b.est = Math.max(1, Math.round((b.est + f.n) / 2)); const r = n / Math.max(1, b.est);
  if (b.plan !== 'evitar' && !b.fix && (r < 0.5 || (mean < 36 && loss > 0.2)) && wit + t[1] * 0.5 > 50 + (t[0] - 50) * 0.5) { say(sim, a, `${fullName(gen)} da la batalla por perdida y ordena la retirada antes de que sea tarde.`); setPlan(sim, a, k, gen, units, 'evitar'); return; } if (b.plan === 'evitar') { for (const u of up) if (u.cmd?.k === 'mantener' && u.hold <= 0) order(sim, a, gen, u, 'retirarse', b.x, b.y); return; }
  const foes = sim.st.units.filter((o) => o.army && o.army !== a.id && !o.dead && sim.atWar(o.kingdom, a.kingdom) && Math.hypot(o.x - b.x, o.y - b.y) < 24), running = foes.length > 0 && foes.filter((o) => o.cmd?.k === 'huir').length >= foes.length * 0.5;
  // Reserva: entra donde la línea flaquea; con relevo, la cansada pasa atrás.
  const press = (u: Unit): boolean => { if (wit < 45) return false; const q = look(sim, a.kingdom, u.x, u.y, 7); return q.d <= 2 && q.n > present(sim, u).length * 1.4; };
  const res = up.filter((u) => u.cmd?.k === 'reserva' && u.ord > 30), weak = up.filter((u) => u.cmd?.k !== 'reserva' && u.cmd?.k !== 'reagruparse' && (u.mor < 52 || u.fat > 50 || present(sim, u).length < u.n0 * 0.7 || press(u))).sort((x, y) => x.mor - x.fat - y.mor + y.fat)[0]; if (res.length && weak && wit > 28) { const u = res[0]; order(sim, a, gen, u, 'reforzar', Math.round(weak.x), Math.round(weak.y)); if (d.relief && (weak.mor < 52 || weak.fat > 50)) { order(sim, a, gen, weak, 'reserva', Math.round(gen.x - b.fx * 4), Math.round(gen.y - b.fy * 4)); if (!u.next?.lost) say(sim, a, `${u.name} releva a ${weak.name}.`); } return; }
  if (running) { const go = d.chase > 0.5 || t[4] > 65; for (const u of up) if (u.cmd?.k !== 'perseguir' && (go || ROLE[u.role]?.post === 'ala')) order(sim, a, gen, u, 'perseguir', b.x, b.y); return; }
  if (up.some((u) => u.cmd?.k === 'perseguir')) { if (wit > 40) { say(sim, a, `${fullName(gen)} corta la persecución.`); for (const u of up) if (u.cmd?.k === 'perseguir') order(sim, a, gen, u, 'reagruparse', gen.x, gen.y); } return; }
  if (b.plan === 'fingida' && b.turn > 8 && b.turn < 30) { const back = up.filter((u) => u.cmd?.k === 'retirarse'); if (!back.length) { for (const u of up) if (isLine(u) || ROLE[u.role]?.post === 'ala') order(sim, a, gen, u, 'retirarse', b.x, b.y); } else { say(sim, a, 'La retirada era fingida: dan la vuelta.'); for (const u of back) order(sim, a, gen, u, 'cargar', b.x, b.y); b.plan = 'frente'; } return; }
  // Nadie espera para siempre: si el enemigo no viene, se ataca o se rodea.
  const idle = up.every((u) => u.cmd?.k === 'mantener' || u.cmd?.k === 'reserva' || u.cmd?.k === 'hostigar') && sim.tick - Math.max(a.lastFight, b.t) > 9; if (idle && !b.fix) { const c = choosePlan(sim, a, k, gen, units, f, b.est), next: Plan = c.plan === 'defensa' || c.plan === 'hostigar' ? (r < 0.75 ? 'evitar' : 'frente') : c.plan; say(sim, a, `Cansado de esperar, cambia de plan: ${PLANS[next][0].toLowerCase()}.`); setPlan(sim, a, k, gen, units, next); return; }
  // Nadie que sepa mandar deja una unidad mirando mientras las otras pelean.
  if (wit > 34 && !b.fix && b.turn > 6 && sim.tick - a.lastFight < 3) { const calm = up.find((u) => u.cmd?.k === 'mantener' && !u.next && look(sim, a.kingdom, u.x, u.y, 6).n === 0); if (calm) { const s = Math.sign((calm.x - b.x) * -b.fy + (calm.y - b.y) * b.fx) || 1; if (wit > 50) order(sim, a, gen, calm, 'flanquear', Math.round(b.x - b.fy * s * 6 + b.fx * 3), Math.round(b.y + b.fx * s * 6 + b.fy * 3)); else order(sim, a, gen, calm, 'cargar', Math.round(b.x), Math.round(b.y)); return; } }
  // Un general capaz ve el flanco descubierto y manda ahí lo que tenga suelto.
  if (wit > 50 && !b.fix) { const open = foes.find((o) => o.cmd?.k !== 'huir' && (o.form === F.falange || o.fat > 40) && o.ord > 0), free = up.find((u) => (ROLE[u.role]?.post === 'ala' || u.cmd?.k === 'reserva') && u.cmd?.k !== 'flanquear' && u.cmd?.k !== 'cargar'); if (open && free) order(sim, a, gen, free, 'flanquear', Math.round(open.x - open.fx * 6), Math.round(open.y - open.fy * 6)); }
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
  const u = sim.squad.get(p.id), k = u && u.army === a.id ? u.cmd?.k : undefined; if (!u || !k) return p.id === a.general ? 3 : 9; if (k === 'huir') return 0; const far = ranged(p) && a.ammo > 0 ? 8 : 0;
  return Math.max(far, k === 'mantener' ? 4 : k === 'reserva' ? 2 : k === 'retirarse' || k === 'reagruparse' ? 1 : k === 'avanzar' || k === 'reforzar' ? 3 + (u.disc < 40 ? 3 : 0) : k === 'flanquear' ? 2 : k === 'hostigar' ? 1 : 9);
}
export function place(sim: Sim, p: Person, a: Army): { x: number; y: number } | undefined {
  const b = a.bat, u = sim.squad.get(p.id); if (!b) return; if (p.id === a.general && !led(sim, a)) { const bold = b.plan === 'embestida' ? 3 : -5; let x = 0, y = 0, n = 0; for (const q of sim.st.units) if (q.army === a.id && !q.kind && q.cmd?.k !== 'huir') { x += q.x; y += q.y; n++; } return n ? { x: Math.round(x / n + b.fx * bold), y: Math.round(y / n + b.fy * bold) } : undefined; }
  if (!u || u.army !== a.id || !u.cmd) return; let i = 0, n = 0; for (const id of u.men) { if (id === p.id) i = n; const q = sim.person(id); if (q && q.army === a.id) n++; }
  const [r, d] = slot(u.form, i, n); return { x: Math.round(u.x - u.fy * r - u.fx * d), y: Math.round(u.y + u.fx * r - u.fy * d) };
}
/** Todo lo que la unidad suma o resta a un golpe: oficio, costado, orden, cansancio y suelo. */
export function edgeOf(sim: Sim, p: Person, f: Person): { hit: number; dmg: number; fp: number; ff: number; op: number; of: number } {
  const u = p.army ? sim.squad.get(p.id) : undefined, v = f.army ? sim.squad.get(f.id) : undefined, U = u && u.army === p.army ? u : undefined, V = v && v.army === f.army ? v : undefined, o = { hit: 0, dmg: 1, fp: U?.form ?? 0, ff: V?.form ?? 0, op: U ? U.ord / 100 : 1, of: V ? V.ord / 100 : 1 };
  if (U) { const r = ROLE[U.role]; o.dmg *= (r?.hit ?? 1) * (1 - U.fat / 420) * (0.94 + U.coh / 800); o.hit += (U.ord - 50) / 420 + (U.mor - 55) / 1100; const rg = rough(sim, p.x, p.y); if (cavalry(p) && rg > 0.5) o.dmg *= U.role === 'carros' ? 0.45 : 0.72; if (U.trad.includes('muralla') && sim.st.armies.find((a) => a.id === p.army)?.state === 'asedio') o.dmg *= 1.08; }
  if (V) {
    const r = ROLE[V.role]; o.dmg *= r?.keep ?? 1; const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy), dot = d ? (dx * V.fx + dy * V.fy) / d : 1; o.hit += (50 - V.ord) / 420;
    if (V.cmd && V.form !== F.cuadro && V.form !== F.erizo && V.form !== F.abierto && dot < 0.25) { const back = dot < -0.4, m = (back ? 0.5 : 0.25) * (V.form === F.falange ? 1.8 : V.form === F.testudo ? 1.4 : V.form === F.escalon ? 0.5 : 1); o.dmg *= 1 + m; V.mor = clamp(V.mor - (back ? 0.5 : 0.28) * (1.2 - V.coh / 140)); if (o.ff === F.falange) o.of = 0; }
    if (cavalry(p) && !p.charge && !V.trad.includes('jinetes') && V.form !== F.erizo && V.form !== F.cuadro && V.form !== F.falange) V.ord = clamp(V.ord - 3);
    // Quien espera formado recibe mejor a la infantería que llega corriendo y desparramada.
    if (U && !cavalry(p) && U.cmd?.k === 'cargar' && V.cmd?.k === 'mantener' && V.ord > 50 && dot > 0.25) o.hit -= 0.08; if (U && U.cmd?.k === 'mantener' && U.ord > 50 && V.cmd?.k === 'cargar' && !cavalry(f)) o.hit += 0.07;
  } return o;
}
/** Una baja propia pesa según cuántos quedan y cuánto se conocen. */
export function bled(sim: Sim, p: Person, f: Person): void {
  const v = sim.squad.get(f.id), u = sim.squad.get(p.id); if (v && v.army && v.army === f.army) { v.mor = clamp(v.mor - (100 / Math.max(8, v.n0)) * (1.05 - v.coh / 170 - v.xp / 420)); v.ord = clamp(v.ord - 2.5); if (f.id === v.sign) v.mor = clamp(v.mor - 7); } if (u && u.army) { u.mor = clamp(u.mor + 60 / Math.max(10, u.n0) * 0.6); u.xp = Math.min(100, u.xp + 0.25); }
}

// ------------------------------------------------------------------ después
/** Al cerrar una batalla cada unidad y cada jefe cargan con lo que pasó. */
export function aftermath(sim: Sim, b: Battle, won: (kingdom: number) => boolean | undefined): void {
  const heads = new Map<number, boolean>(); for (const id of b.units) {
    const u = sim.units.get(id); if (!u || u.dead) continue; const w = won(u.kingdom); if (w === undefined) continue; const l = present(sim, u).length || u.men.length, gone = Math.max(0, u.n0 - l); u.fights++; if (w) u.wins++; u.xp = Math.min(100, u.xp + 4 + (w ? 2 : 0) + Math.min(5, gone)); u.coh = clamp(u.coh + (w ? 5 : 2) - (gone > u.n0 * 0.3 ? 3 : 0)); u.disc = clamp(u.disc + 2); u.rep = clamp(u.rep + (w ? 5 : -2)); if (w) u.mor = clamp(u.mor + 8);
    note(sim, u, `${w ? 'Victoria' : 'Derrota'} en la ${b.name}${gone ? `: ${gone} ${gone === 1 ? 'baja' : 'bajas'}` : ', sin bajas'}.`); const fled = u.log.some((h) => h.s.startsWith('Se quiebra') && h.t >= b.start);
    if (gone >= u.n0 * 0.33 && u.n0 >= 6 && !fled) honour(sim, u, 'ferrea', `no cedió en la ${b.name}`); if (u.wins >= 4 && u.wins === u.fights) honour(sim, u, 'invicta', 'cuatro batallas ganadas y ninguna perdida'); if (u.fights >= 6) honour(sim, u, 'veterana', 'seis batallas a cuestas'); if (w && !fled && b.units.some((q) => { const o = sim.units.get(q); return !!o && o.kingdom !== u.kingdom && ROLE[o.role]?.unit === 2; }) && ['lanceros', 'piqueros', 'pesada'].includes(u.role)) honour(sim, u, 'jinetes', `aguantó a la caballería en la ${b.name}`); if (w && u.trad.includes('fuga') && u.wins >= 2) { u.trad = u.trad.filter((t) => t !== 'fuga'); note(sim, u, 'Dos victorias lavan la vieja huida.'); }
    const a = sim.st.armies.find((q) => q.id === u.army); if (a) heads.set(a.general, w); if (u.lead) heads.set(u.lead, w); for (const up of [sim.units.get(u.up)]) if (up && !up.log.some((h) => h.s.includes(b.name))) { up.fights++; if (w) up.wins++; note(sim, up, `${w ? 'Victoria' : 'Derrota'} en la ${b.name}.`); const top = sim.units.get(up.up); if (top && !top.log.some((h) => h.s.includes(b.name))) { top.fights++; if (w) top.wins++; note(sim, top, `${w ? 'Victoria' : 'Derrota'} en la ${b.name}.`); } }
  }
  for (const [id, w] of heads) { record(sim, id, 0); record(sim, id, w ? 1 : 2); const p = sim.person(id); if (p) p.skills[S.LEAD] = Math.min(100, p.skills[S.LEAD] + (w ? 2 : 1)); }
  for (const a of [...sim.st.armies]) if (won(a.kingdom) === false && a.state === 'retirada') captive(sim, b, a);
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
