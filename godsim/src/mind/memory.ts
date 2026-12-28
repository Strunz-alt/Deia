import { TPY } from '../core/calendar';
import { psy, attrBase, AT } from '../entities/body';
import { fullName, relate } from '../entities/life';
import { SPECIES } from '../entities/species';
import { hasBuilding } from '../economy/buildings';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Memory, type Person, type Settlement } from '../sim/state';
import { relOf } from '../politics/diplomacy';
import { kidsOf, parentsOf, siblingsOf } from '../society/kin';
import { provoke } from './goals';

/**
 * Memoria personal. Cada quien guarda pocos hechos, los que lo marcaron, con cuánto pesan (`w`) y qué le hacen sentir (`e`).
 * Se gastan con los años, los parecidos se funden en uno y al faltar lugar se olvida el más débil. Nada se hereda solo:
 * lo vivido pasa a otros si alguien lo cuenta, y a cada boca que pasa pierde fuerza. Lo que un pueblo entero vivió queda en su tradición.
 */
export type MemKind = 'sangre' | 'duelo' | 'testigo' | 'mato' | 'golpe' | 'triunfo' | 'agravio' | 'condena' | 'injusticia' | 'despojo' | 'hambre' | 'peste' | 'desastre' | 'victoria' | 'derrota' | 'conquista' | 'toma' | 'cautiverio' | 'libertad' | 'destierro' | 'boda' | 'hijo' | 'favor' | 'maestro' | 'amigo' | 'enemigo' | 'traicion' | 'ascenso' | 'humillacion' | 'partida' | 'milagro' | 'logro' | 'fracaso' | 'venganza' | 'muralla' | 'ruinas';
interface Def {
  name: string; /** Peso y emoción de partida. */ w: number; e: number; /** Rasgo que lo agranda en cada persona. */ by: string;
  /** Lo ocurrido, sin sujeto: sirve para quien lo vivió y para quien lo cuenta. */ say: (m: Memory) => string;
  /** Cómo cambia el carácter: rasgo y cuánto. */ bend?: [string, number][]; /** Lo mismo que ya pasó antes se suma en vez de guardarse aparte. */ again?: string;
  /** Lo puede vivir un pueblo entero. */ shared?: boolean;
}
const at = (m: Memory) => (m.pl ? ` en ${m.pl}` : ''), by = (m: Memory, w = 'a manos de') => (m.an ? `, ${w} ${m.an}` : '');
export const MEM: Record<MemKind, Def> = {
  sangre: { name: 'Sangre de los suyos', w: 88, e: -92, by: 'orgullo', say: (m) => `perdió a ${m.s || 'alguien de los suyos'}, ${m.bn}${by(m)}${at(m)}`, bend: [['desconfianza', 6], ['crueldad', 4]], again: 'pérdidas así' },
  duelo: { name: 'Pérdida', w: 52, e: -58, by: 'compasion', say: (m) => `perdió a ${m.s || 'alguien querido'}, ${m.bn}`, bend: [['compasion', 1]], again: 'pérdidas' },
  testigo: { name: 'Muerte vista', w: 46, e: -46, by: 'compasion', say: (m) => `vio a ${m.an} matar a ${m.bn}${at(m)}`, bend: [['desconfianza', 2]], again: 'muertes vistas' },
  mato: { name: 'Muerte dada', w: 50, e: -24, by: 'compasion', say: (m) => `mató a ${m.bn}${at(m)}`, bend: [['crueldad', 2]], again: 'muertes dadas' },
  golpe: { name: 'Derrota en una pelea', w: 32, e: -40, by: 'orgullo', say: (m) => `cayó en una pelea contra ${m.an}${at(m)}`, bend: [['prudencia', 1]], again: 'peleas perdidas' },
  triunfo: { name: 'Pelea ganada', w: 24, e: 36, by: 'orgullo', say: (m) => `venció a ${m.an} en una pelea${at(m)}`, bend: [['orgullo', 1]], again: 'peleas ganadas' },
  agravio: { name: 'Agravio', w: 44, e: -52, by: 'orgullo', say: (m) => `fue víctima de ${m.s || 'un delito'}${at(m)}${m.an ? ` por obra de ${m.an}` : ', y nunca supo de quién'}`, bend: [['desconfianza', 3]], again: 'veces' },
  condena: { name: 'Condena', w: 54, e: -52, by: 'orgullo', say: (m) => `recibió una condena por ${m.s}${by(m, 'que dictó')}${at(m)}`, bend: [['prudencia', 3]], again: 'condenas' },
  injusticia: { name: 'Condena injusta', w: 74, e: -86, by: 'orgullo', say: (m) => `recibió una condena por ${m.s} sin haberlo hecho${by(m, 'dictada por')}${at(m)}`, bend: [['desconfianza', 7], ['honestidad', -4]] },
  despojo: { name: 'Despojo', w: 50, e: -54, by: 'codicia', say: (m) => `perdió ${m.s || 'lo que tenía'}${m.an ? ` ante ${m.an}` : ''}${at(m)}`, bend: [['codicia', 4]], again: 'despojos' },
  hambre: { name: 'Hambre', w: 48, e: -56, by: 'prudencia', say: (m) => `pasó hambre${at(m)}`, bend: [['codicia', 3], ['prudencia', 2]], again: 'hambrunas', shared: true },
  peste: { name: 'Peste', w: 46, e: -44, by: 'prudencia', say: (m) => `sobrevivió a ${m.s || 'una peste'}${at(m)}`, bend: [['compasion', 2]], again: 'pestes', shared: true },
  desastre: { name: 'Desastre', w: 58, e: -60, by: 'prudencia', say: (m) => `sobrevivió a ${m.s || 'un desastre'}${at(m)}`, bend: [['prudencia', 3]], again: 'desastres', shared: true },
  victoria: { name: 'Victoria', w: 42, e: 42, by: 'orgullo', say: (m) => `venció a ${m.an} en la ${m.s}`, bend: [['orgullo', 2]], again: 'victorias', shared: true },
  derrota: { name: 'Derrota', w: 48, e: -50, by: 'orgullo', say: (m) => `perdió contra ${m.an} en la ${m.s}`, bend: [['prudencia', 2]], again: 'derrotas', shared: true },
  conquista: { name: 'Caída de su ciudad', w: 76, e: -80, by: 'orgullo', say: (m) => `vio caer ${m.pl || 'su ciudad'} ante ${m.an}`, bend: [['desconfianza', 4]], again: 'caídas', shared: true },
  toma: { name: 'Ciudad tomada', w: 56, e: 54, by: 'orgullo', say: (m) => `entró en ${m.pl} con las armas en la mano`, bend: [['orgullo', 2]], again: 'ciudades tomadas' },
  cautiverio: { name: 'Pérdida de la libertad', w: 86, e: -92, by: 'orgullo', say: (m) => `perdió la libertad${m.an ? ` y quedó en manos de ${m.an}` : ''}${at(m)}`, bend: [['desconfianza', 6], ['paciencia', 3]] },
  libertad: { name: 'Libertad recobrada', w: 82, e: 88, by: 'determinacion', say: (m) => `recobró la libertad${m.an ? ` gracias a ${m.an}` : ''}${at(m)}`, bend: [['determinacion', 5]] },
  destierro: { name: 'Destierro', w: 74, e: -76, by: 'orgullo', say: (m) => `tuvo que irse${m.an ? ` de ${m.an}` : ''} con lo puesto${m.s ? `, por ${m.s}` : ''}`, bend: [['desconfianza', 4]], again: 'destierros' },
  boda: { name: 'Boda', w: 44, e: 58, by: 'emocional', say: (m) => `se casó con ${m.bn}${at(m)}`, bend: [['desconfianza', -2]], again: 'bodas' },
  hijo: { name: 'Nacimiento', w: 46, e: 62, by: 'compasion', say: (m) => `tuvo a ${m.bn}${at(m)}`, bend: [['compasion', 1], ['prudencia', 1]], again: 'hijos' },
  muralla: { name: 'Los muros de su ciudad', w: 40, e: 46, by: 'orgullo', say: (m) => `vio terminar las murallas${m.pl ? ` de ${m.pl}` : ''}`, shared: true },
  ruinas: { name: 'Muros caídos', w: 38, e: -34, by: 'emocional', say: (m) => `vio en ruinas las murallas${m.pl ? ` de ${m.pl}` : ''}, que conoció en pie`, shared: true },
  favor: { name: 'Ayuda recibida', w: 40, e: 52, by: 'emocional', say: (m) => `recibió de ${m.an} ${m.s || 'una ayuda que no esperaba'}${at(m)}`, bend: [['generosidad', 3], ['desconfianza', -2]], again: 'veces' },
  maestro: { name: 'Aprendizaje', w: 42, e: 42, by: 'curiosidad', say: (m) => `aprendió ${m.s || 'lo que sabe'} con ${m.an}${at(m)}`, bend: [['paciencia', 2]] },
  amigo: { name: 'Amistad', w: 36, e: 48, by: 'sociabilidad', say: (m) => `hizo una gran amistad con ${m.an}${at(m)}`, bend: [['desconfianza', -2]] },
  enemigo: { name: 'Enemistad', w: 40, e: -46, by: 'orgullo', say: (m) => `se enemistó a muerte con ${m.an}${at(m)}`, bend: [['desconfianza', 2]] },
  traicion: { name: 'Traición', w: 72, e: -80, by: 'orgullo', say: (m) => `sufrió la traición de ${m.an}${m.s ? `: ${m.s}` : ''}`, bend: [['desconfianza', 9]] },
  ascenso: { name: 'Ascenso', w: 48, e: 52, by: 'ambicion', say: (m) => `${m.s}`, bend: [['orgullo', 3]], again: 'ascensos' },
  humillacion: { name: 'Humillación', w: 48, e: -56, by: 'orgullo', say: (m) => `${m.s}`, bend: [['orgullo', -2], ['desconfianza', 2]], again: 'humillaciones' },
  partida: { name: 'Tierra dejada', w: 40, e: -22, by: 'lealtad', say: (m) => `dejó ${m.pl}${m.s ? ` ${m.s}` : ''}`, again: 'partidas' },
  milagro: { name: 'Milagro', w: 62, e: 52, by: 'emocional', say: (m) => `${m.s || 'vio algo que nadie supo explicar'}${at(m)}`, bend: [['determinacion', 3]] },
  logro: { name: 'Meta cumplida', w: 54, e: 58, by: 'ambicion', say: (m) => `cumplió lo que se había propuesto: ${m.s}`, bend: [['determinacion', 4]], again: 'metas cumplidas' },
  fracaso: { name: 'Meta perdida', w: 38, e: -40, by: 'ambicion', say: (m) => `no pudo ${m.s}`, bend: [['determinacion', -3]], again: 'metas perdidas' },
  venganza: { name: 'Venganza', w: 72, e: 12, by: 'orgullo', say: (m) => `se vengó de ${m.an}${m.s ? ` por ${m.s}` : ''}`, bend: [['crueldad', 6]] },
};
export const CAP = 12;
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v)), r1 = (v: number) => Math.round(v * 10) / 10;
export interface What { a?: Person; b?: Person; k?: Kingdom; s?: string; set?: Settlement; /** Multiplica el peso. */ f?: number }
/** Todos los recuerdos nacen con los mismos campos en el mismo orden. */
export const blankMemory = (k: MemKind, t: number): Memory => ({ k, t, w: 0, e: 0, a: 0, an: '', b: 0, bn: '', kg: 0, set: 0, pl: '', n: 1, s: '', o: 0, on: '', by: 0, via: '', g: 0 });
export const mine = (m: Memory): boolean => m.g === 0;
/** Cuánto duele o alegra hoy, -100 a 100. */
export const charge = (m: Memory): number => (m.e * m.w) / 100;
const same = (a: Memory, b: Memory) => a.k === b.k && a.o === b.o && a.t === b.t && a.b === b.b;

/** Alguien vive algo que lo marca. Pesa distinto según su carácter y su edad, y le cambia el modo de ser. */
export function remember(sim: Sim, p: Person, k: MemKind, w: What = {}): Memory | null {
  const d = MEM[k], age = sim.age(p); if (p.dead || age < 3) return null; const kid = !sim.adult(p), feel = 0.7 + psy(p, d.by) / 166, s = w.set ?? sim.sett(p.set);
  const m = blankMemory(k, sim.tick); m.w = r1(clamp(d.w * (w.f ?? 1) * feel * (kid ? 1.15 : 1))); m.e = r1(clamp(d.e * feel, -100, 100)); m.a = w.a?.id ?? 0; m.an = w.a ? fullName(w.a) : w.k?.name ?? ''; m.b = w.b?.id ?? 0; m.bn = w.b ? fullName(w.b) : ''; m.kg = w.k?.id ?? 0; m.set = s?.id ?? 0; m.pl = s?.name ?? ''; m.s = w.s ?? ''; m.o = p.id; m.on = fullName(p);
  // Una misma muerte no se guarda dos veces: queda la versión que más duele.
  if (m.b && (k === 'sangre' || k === 'duelo' || k === 'testigo')) { const q = p.mem.find((o) => o.b === m.b && o.g === 0 && (o.k === 'sangre' || o.k === 'duelo' || o.k === 'testigo')); if (q) { if (q.w >= m.w && !(m.a && !q.a)) return q; p.mem = p.mem.filter((o) => o !== q); } }
  const old = d.again && (!m.b || k === 'hijo') ? p.mem.find((o) => o.g === 0 && o.k === k && o.a === m.a && o.kg === m.kg && (k === 'agravio' || k === 'favor' || k === 'golpe' || k === 'triunfo' || k === 'hijo' || o.set === m.set || o.w < 40)) : undefined;
  if (old) { old.n++; old.w = r1(clamp(Math.max(old.w, m.w) + 4)); old.e = r1((old.e + m.e) / 2); old.s = m.s || old.s; if (m.b) { old.b = m.b; old.bn = m.bn; } bend(p, d, 0.5); return old; }
  p.mem.push(m); squeeze(p); bend(p, d, Math.min(1.2, m.w / 60) * (kid ? 1.4 : 1)); if (m.e < -40 && m.w > 55) provoke(sim, p, m); return m;
}
/** Lo vivido cambia a la gente de a poco y con un tope: nadie se vuelve otro por una sola cosa. */
function bend(p: Person, d: Def, f: number): void {
  if (!d.bend) return; for (const [id, v] of d.bend) { const b = (p.bent ??= {}), now = b[id] ?? 0, n = now + v * f; if (Math.abs(n) <= 24 || Math.abs(n) < Math.abs(now)) b[id] = r1(n); }
  if (d === MEM.sangre || d === MEM.conquista) { if (p.pers[P.COU] > 50) p.pers[P.AGR] = Math.round(clamp(p.pers[P.AGR] + 5 * f)); else p.pers[P.COU] = Math.round(clamp(p.pers[P.COU] - 4 * f)); }
  else if (d === MEM.victoria || d === MEM.triunfo) p.pers[P.COU] = Math.round(clamp(p.pers[P.COU] + 1.5 * f)); else if (d === MEM.milagro) p.pers[P.PIE] = Math.round(clamp(p.pers[P.PIE] + 10 * f)); else if (d === MEM.cautiverio) p.pers[P.LOY] = Math.round(clamp(p.pers[P.LOY] - 6 * f));
}
/** Sin lugar para más: primero se funden recuerdos del mismo tipo y después se olvida el más débil. */
export function squeeze(p: Person): void {
  while (p.mem.length > CAP) {
    const low = p.mem.reduce((a, b) => (b.w < a.w ? b : a)), kin = p.mem.filter((q) => q !== low && q.k === low.k && q.g === 0 && low.g === 0 && MEM[low.k].again).sort((a, b) => b.w - a.w)[0];
    if (kin) { kin.n += low.n; kin.w = r1(Math.min(100, kin.w + 2)); } p.mem = p.mem.filter((q) => q !== low);
  }
}
/** El año pasa: lo leve se borra, lo hondo apenas; el dolor se calma y, a veces, se perdona. */
export function fadeYear(sim: Sim, p: Person): void {
  const slow = 80 / SPECIES[p.sp].life, soft = psy(p, 'compasion'), proud = psy(p, 'orgullo'); let gone = 0;
  for (const m of p.mem) {
    m.w = r1(m.w * Math.pow(m.w >= 70 ? 0.996 : m.w >= 45 ? 0.984 : 0.94, slow)); m.e = r1(m.e * Math.pow(m.e < 0 ? 0.972 + proud / 5000 : 0.985, slow)); if (m.w < 8) gone++;
    if (!m.a || m.a === p.id || Math.abs(m.e) < 12) continue; const o = sim.person(m.a); if (!o) continue; const v = p.rel.find((r) => r.id === m.a)?.v ?? 0, goal = clamp(charge(m) * 1.15, -100, 100);
    if (m.e < -18 && sim.tick - m.t > 6 * TPY && soft > 56 && !manualGoal(p, m.a) && sim.rng.chance((soft - 50) / 420 + (v > 10 ? 0.1 : 0))) { forgive(sim, p, m); continue; }
    // El recuerdo sostiene el rencor o la gratitud aunque ya no se vean.
    if (goal < -28 && v > goal) relate(p, m.a, (goal - v) * 0.3); else if (goal > 24 && v < goal && v > -20) relate(p, m.a, (goal - v) * 0.2);
  }
  if (gone) p.mem = p.mem.filter((m) => m.w >= 8);
}
const manualGoal = (p: Person, id: number) => p.goal?.k === 'venganza' && p.goal.a === id;
export function forgive(sim: Sim, p: Person, m: Memory): void {
  m.e = r1(m.e * 0.25); if (p.goal?.k === 'venganza' && p.goal.a === m.a) p.goal = null; const v = p.rel.find((r) => r.id === m.a)?.v ?? 0; if (v < -8) relate(p, m.a, -8 - v);
  if (p.bio.length < 58) sim.bio(p, `Perdonó a ${m.an}.`);
}
/** Quien recibió una reparación guarda el hecho, pero con menos rencor. */
export function appease(p: Person, id: number): void { for (const m of p.mem) if (m.a === id && m.e < 0) m.e = r1(m.e * 0.4); if (p.goal?.k === 'venganza' && p.goal.a === id) p.goal = null; }

// ------------------------------------------------------------------ relatos
/** Cómo llama alguien a un pariente suyo. */
export function tie(sim: Sim, p: Person, q: Person): string {
  const g = (m: string, f: string) => (q.sex ? m : f); if (q.id === p.mother) return 'su madre'; if (q.id === p.father) return 'su padre'; if (q.id === p.spouse || q.spouse === p.id || p.wives.includes(q.id)) return g('su marido', 'su mujer'); if (p.children.includes(q.id)) return g('su hijo', 'su hija');
  if ((p.mother && p.mother === q.mother) || (p.father && p.father === q.father)) return g('su hermano', 'su hermana'); const up = parentsOf(sim, p); if (up.some((a) => a.mother === q.id || a.father === q.id)) return g('su abuelo', 'su abuela'); if (parentsOf(sim, q).some((a) => a.mother === p.id || a.father === p.id)) return g('su nieto', 'su nieta');
  if (up.some((a) => (a.mother && a.mother === q.mother) || (a.father && a.father === q.father))) return g('su tío', 'su tía'); if (p.house && p.house === q.house) return 'alguien de su casa'; return '';
}
const voice = (p: Person): number => (attrBase(p, AT.CAR) + psy(p, 'sociabilidad') + p.skills[S.LORE]) / 300;
/** Lo íntimo no se vuelve relato: nadie necesita que le cuenten una boda o un nacimiento. */
const QUIET = new Set<MemKind>(['boda', 'hijo', 'logro', 'fracaso', 'amigo', 'partida', 'golpe', 'triunfo', 'humillacion']);
/** Lo que alguien cuenta de sí o de lo que le contaron. Pasa si es fuerte y si quien escucha todavía no lo sabe. */
export function tale(from: Memory[], to: Person): Memory | undefined { let b: Memory | undefined; for (const m of from) if (m.w >= 30 && !QUIET.has(m.k) && (m.k !== 'duelo' || m.w > 46) && (m.k !== 'ascenso' || m.w > 58) && m.g < 7 && m.o !== to.id && (!b || m.w > b.w) && !to.mem.some((q) => same(q, m) || (m.b > 0 && q.b === m.b && q.g === 0))) b = m; return b; }
/** Una persona, un libro o la tradición del lugar le pasan un recuerdo a alguien. `via` dice quién lo contó. */
export function hear(sim: Sim, to: Person, m: Memory, id: number, via: string, f: number): Memory {
  const q: Memory = { ...m, w: r1(clamp(m.w * f)), e: r1(m.e * (0.55 + f * 0.4)), by: id, via, g: m.g + 1 }; to.mem.push(q); squeeze(to); if (!to.mem.includes(q)) return q;
  // Escuchar también predispone: contra quien hizo daño, a favor de quien ayudó.
  if (q.a && q.a !== to.id && sim.person(q.a)) { const v = charge(q) * 0.6; if (Math.abs(v) > 4) relate(to, q.a, Math.round(v)); }
  if (q.e < -40 && q.w > 45) provoke(sim, to, q); return q;
}
export function tell(sim: Sim, p: Person, q: Person): boolean {
  if (sim.age(q) < 5) return false; const m = tale(p.mem, q); if (!m) return false; const t = tie(sim, q, p); hear(sim, q, m, p.id, t && t !== 'alguien de su casa' ? `${t}, ${fullName(p)}` : fullName(p), 0.55 + voice(p) * 0.35 + (t ? 0.08 : 0)); return true;
}
/** Cada tanto, los mayores cuentan lo suyo a los chicos de la familia. */
export function hearth(sim: Sim, p: Person): void {
  if (!p.mem.length || !p.children.length || !sim.rng.chance(0.05 + voice(p) * 0.07)) return; const l = kidsOf(sim, p).flatMap((c) => [c, ...(c.children.length ? kidsOf(sim, c) : [])]).filter((c) => !c.dead && c.set === p.set && sim.age(c) >= 5); if (!l.length) return; tell(sim, p, sim.rng.pick(l));
}
/** Al hacerse adulto, a cada quien le cuentan lo que todavía no sabía de los suyos y aprende algo de lo que recuerda su pueblo. */
export function heirloom(sim: Sim, p: Person): void {
  for (const q of parentsOf(sim, p)) if (!q.dead && q.set === p.set) for (let n = 0; n < 2; n++) if (!tell(sim, q, p)) break;
  const s = sim.sett(p.set); if (s) schooling(sim, s, p);
}
function schooling(sim: Sim, s: Settlement, p: Person): void {
  if (!s.lore.length) return; const books = hasBuilding(sim, s, 'biblioteca') || hasBuilding(sim, s, 'academia'), temple = hasBuilding(sim, s, 'templo'); if (!sim.rng.chance(0.4 + (books ? 0.35 : 0) + (temple ? 0.15 : 0))) return;
  const m = tale(s.lore, p); if (m) hear(sim, p, m, 0, m.via || (books ? `los libros de ${s.name}` : temple ? `la gente del templo de ${s.name}` : `los mayores de ${s.name}`), books ? 0.85 : 0.7);
}

// ------------------------------------------------------------------ tradición de un pueblo
const LORE = 8;
export function enshrine(s: Settlement, m: Memory): void { if (s.lore.some((q) => same(q, m) || (q.k === m.k && q.kg === m.kg && !m.o && !q.o && q.pl === m.pl && Math.abs(q.t - m.t) < TPY * 4))) return; s.lore.push(m); if (s.lore.length > LORE) { const low = s.lore.reduce((a, b) => (b.w < a.w ? b : a)); s.lore = s.lore.filter((q) => q !== low); } }
/** Una vez por año: lo que muchos vivieron se vuelve tradición, y un viejo rencor compartido pesa en el trato con el reino que lo causó. */
export function loreYear(sim: Sim, s: Settlement, m: Person[]): void {
  const k = sim.king(s.kingdom), n = new Map<string, [number, Memory]>(), hate = new Map<number, number>(), slow = hasBuilding(sim, s, 'biblioteca') ? 0.996 : 0.98;
  for (const q of s.lore) q.w = r1(q.w * slow); s.lore = s.lore.filter((q) => q.w >= 20);
  for (const p of m) { const seen = new Set<number>(); for (const q of p.mem) { if (q.g === 0 && q.w >= 34 && MEM[q.k].shared) { const id = `${q.k}|${q.kg}|${q.pl}|${q.kg ? 0 : q.s}`, c = n.get(id); if (!c) n.set(id, [1, q]); else { c[0]++; if (q.w > c[1].w) c[1] = q; } } if (q.kg && q.e < -20 && q.w > 25 && !seen.has(q.kg)) { seen.add(q.kg); hate.set(q.kg, (hate.get(q.kg) ?? 0) + 1); } } }
  for (const [c, q] of n.values()) if (c >= Math.max(4, m.length * 0.12)) enshrine(s, { ...q, w: r1(Math.min(100, 45 + (c / m.length) * 70)), o: 0, on: `la gente de ${s.name}`, a: 0, b: 0, bn: '', by: 0, via: '', g: 0, n: 1 });
  if (!k) return; for (const [id, c] of hate) { const share = c / m.length, o = sim.king(id); if (share < 0.08) continue; if (id === k.id) s.loyalty = clamp(s.loyalty - share * 5); else if (o && !o.dead) { const r = relOf(k, id); r.grudge = Math.max(r.grudge, share * 45 * Math.min(1, s.pop / Math.max(1, k.pop))); } }
}
/** Quien sabe escribir y vivió algo grande lo deja por escrito antes de morir: así llega a quienes no son de su sangre. */
export function memoirs(sim: Sim, p: Person, s: Settlement): void {
  if (p.skills[S.LORE] < 42 || p.master || sim.age(p) < SPECIES[p.sp].life * 0.5 || !sim.rng.chance(0.12) || s.lore.some((q) => q.o === p.id)) return; const m = p.mem.reduce<Memory | undefined>((a, b) => (b.g === 0 && !QUIET.has(b.k) && b.w >= 62 && (!a || b.w > a.w) ? b : a), undefined); if (!m) return;
  enshrine(s, { ...m, w: r1(Math.min(100, m.w + 5)), by: p.id, via: `las memorias escritas de ${fullName(p)}` }); p.fame += 3; sim.bio(p, `Escribió sus memorias, que se guardan en ${s.name}.`);
}

// ------------------------------------------------------------------ consecuencias de todos los días
/** Lo que la memoria le hace al ánimo, de -8 a 6. */
export const mood = (p: Person): number => { let v = 0; for (const m of p.mem) if (m.g === 0) v += charge(m); return clamp(v / 42, -8, 6); };
/** Aprecio o resentimiento guardado hacia el reino donde vive, de -20 a 12. */
export const allegiance = (p: Person, k: number): number => { let v = 0; for (const m of p.mem) if (m.kg === k) v += charge(m); return clamp(v * 0.2, -20, 12); };
/** Temple ante un ataque: haber vencido anima; haber perdido o visto caer la ciudad, no. */
export const spirit = (p: Person): number => { let v = p.goal?.k === 'proteger' ? 6 : p.goal?.k === 'gloria' ? 4 : 0; for (const m of p.mem) if (m.k === 'victoria' || m.k === 'toma') v += 3; else if (m.g === 0 && (m.k === 'derrota' || m.k === 'conquista')) v -= p.pers[P.AGR] > 60 ? -2 : 3; return clamp(v, -12, 12); };

/** Muere alguien: lo recuerdan los suyos, sus amigos y quienes lo vieron. */
export function bereave(sim: Sim, p: Person, killer?: Person, foe?: Kingdom): void {
  const age = sim.age(p), small = age < 5 ? 0.6 : 1, old = age > SPECIES[p.sp].life * 0.7 ? 0.75 : 1, war = !!(p.army && killer?.army), near = new Set<number>([p.id, killer?.id ?? 0]), blood = !!killer || !!foe;
  const feel = (q: Person | undefined, f: number) => { if (!q || q.dead || near.has(q.id)) return; near.add(q.id); const s = tie(sim, q, p) || (p.sex ? 'su amigo' : 'su amiga'); remember(sim, q, blood ? 'sangre' : 'duelo', { a: war ? undefined : killer, b: p, k: foe ?? (war && killer ? sim.kingOf(killer) : undefined), s, set: sim.sett(p.set), f: f * small * old * (war ? 0.8 : 1) }); };
  feel(sim.person(p.spouse), 1); for (const id of p.wives) feel(sim.person(id), 1); for (const q of kidsOf(sim, p)) feel(q, 1); for (const q of parentsOf(sim, p)) feel(q, 1.12); if (small === 1) { for (const q of siblingsOf(sim, p)) feel(q, 0.8); for (const c of kidsOf(sim, p)) for (const q of kidsOf(sim, c)) feel(q, 0.62); for (const r of p.rel) if (r.v >= 70) feel(sim.person(r.id), 0.66); }
  if (!killer) return; if (killer.kills === 1 || !killer.army || p.fame > 20) remember(sim, killer, 'mato', { b: p, f: killer.army ? 0.7 : 1 });
  if (!war) { let n = 0; const seen: Person[] = []; sim.pgrid.near(p.x, p.y, 4, (q) => { if (n < 6 && !q.dead && !near.has(q.id) && !q.army) { n++; seen.push(q); } }); for (const q of seen) remember(sim, q, 'testigo', { a: killer, b: p }); }
}
/** Lo que cabe en la memoria de quien ya no está: los hechos que la gente seguiría contando. */
export const settleMemory = (p: Person): void => { if (p.mem.length > 5) p.mem = [...p.mem].sort((a, b) => b.w - a.w || a.t - b.t).slice(0, 5); };
/** Todo un pueblo vive lo mismo. */
export function ordeal(sim: Sim, l: Person[], k: MemKind, w: What): void { for (const p of l) if (!p.dead) remember(sim, p, k, w); }
/** El hecho, contado. Con sujeto si no es de quien recuerda. */
export function told(m: Memory, own: boolean): string { const s = MEM[m.k].say(!own && m.on.endsWith(` de ${m.pl}`) && m.k !== 'conquista' ? { ...m, pl: '' } : m).replace(/ a el /g, ' al ').replace(/ de el /g, ' del '), t = own ? s : `${m.on} ${s}`, more = m.n > 1 && MEM[m.k].again ? `; en total, ${m.n} ${MEM[m.k].again}` : ''; return `${t[0].toUpperCase()}${t.slice(1)}${more}.`; }
