import { TPY, monthOf } from '../core/calendar';
import { fullName, hurt } from '../entities/life';
import type { Sim } from '../sim/sim';
import { P, R, S, type Job, type Kingdom, type Person, type Settlement } from '../sim/state';
import { FOOD_PER_HEAD, foodYears } from '../economy/labor';
import { elder } from '../economy/jobs';
import { charge, enforcement, fact, has, rate, under } from './legal';
import { holds } from './principles';

/**
 * Trabajo. Nada de esto se decreta: la ley mueve la jornada, la seguridad y el jornal, y de ahí salen el
 * cansancio, los accidentes, las deudas con la despensa y el consumo, que a su vez cambian cuánto se produce.
 */
/** Oficios de quienes viven de un jornal y pueden parar. */
export const WAGED: Job[] = ['minero', 'herrero', 'carpintero', 'albañil', 'artesano', 'cocinero', 'leñador'];
const strikers = new Set<Job>(WAGED), RISK: Partial<Record<Job, number>> = { minero: 0.0075, leñador: 0.004, 'albañil': 0.004, carpintero: 0.0016, herrero: 0.0024, cocinero: 0.001, artesano: 0.001, pescador: 0.0014 };
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
/** Lo que cuesta vivir un año, en medidas de grano, con los precios de hoy. */
export const living = (s: Settlement, k: Kingdom): number => FOOD_PER_HEAD * (0.75 + 0.25 * Math.min(3, s.price[R.FOOD])) * k.legal.infl;
export const onStrike = (sim: Sim, s: Settlement | undefined, p: Person): boolean => !!s && s.work.strike > sim.tick && strikers.has(p.job) && !p.master && p.forced <= sim.tick;
/** Rendimiento según jornada, cansancio y deudas. Con unas diez horas y sin deudas vale cerca de 1; agotada, la gente rinde cada vez menos. */
export const toil = (p: Person, s: Settlement | undefined): number => !s ? 1 : (1 + (s.work.hours - 10) * 0.03) * 1.03 * (1 - Math.max(0, p.tire - 30) / 150) * (1 - Math.min(0.12, Math.max(0, p.tab) * 0.025));
/** Cuánto de la ley laboral llega al taller. */
export const reach = (k: Kingdom): number => clamp(enforcement(k) + (holds(k, 'pro_operario') ? 0.12 : 0) - (has(k, 'ec_laissez') ? 0.35 : 0), 0.1, 1);

export function workMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const w = s.work, v = under(sim, s)!, on = (id: string) => has(v, id), e = reach(k), { rng } = sim, month = monthOf(sim.tick); if (month === 0) { w.hurt0 = w.hurt; w.hurt = 0; }
  // Jornada: la costumbre, las urgencias y la política la estiran; la ley la recorta donde se cumple.
  let h = (on('prop_comunal') ? 10 : 11.5) + (on('ec_laissez') ? 1 : 0) + (on('ec_taller') ? 1 : 0) + (on('ec_guerra') ? 1 : 0) + (s.hungry > 15 ? 0.7 : 0) - (on('sindicatos') ? 1 * e : 0); const cap = rate(v, 'jornada'); if (cap && cap < h) h += (cap - h) * e; w.hours += (h - w.hours) * 0.5;
  let safe = 34 + (on('gremios') ? 6 : 0) + (on('ec_taller') ? -8 : 0) + (holds(k, 'precaucion') ? 6 : 0); if (on('seguridad')) { safe += 48 * e; s.stock[R.WOOD] = Math.max(0, s.stock[R.WOOD] - s.pop * 0.012); } w.safe += (safe - w.safe) * 0.3;
  const base = (w.hours - 7) * 10.5 - (on('descanso') ? 13 * e : 0), fair = holds(k, 'primacia'), rest = on('jubilacion'), wary = 1 - w.safe / 125; let tired = 0, n = 0, owing = 0, tab = 0, free = 0;
  for (const p of adults) {
    const old = elder(sim, p), hard = strikers.has(p.job) || p.job === 'agricultor' || p.job === 'pastor' || p.job === 'pescador'; let goal = (hard ? base : base * 0.55) + (old ? 10 : 0) + (p.master && !fair ? 14 : 0) + (p.hunger > 60 ? 8 : 0) - (rest && old ? 30 : 0); if (p.tab > 2 && on('enganche')) goal += 12; if (w.strike > sim.tick && strikers.has(p.job)) goal = 0;
    p.tire = clamp(p.tire + (goal - p.tire) * 0.2); if (p.tire > 48) { p.happy = clamp(p.happy - (p.tire - 48) * 0.03); if (rng.chance((p.tire - 48) * 0.0012)) p.hp = Math.max(20, p.hp - 6); }
    if (hard) { tired += p.tire; n++; }
    const r = RISK[p.job]; if (r && !p.army && w.strike <= sim.tick && rng.chance(r * wary * (0.6 + p.tire / 60))) accident(sim, s, k, p, on('accidentes')); if (p.dead) continue;
    if (p.master || p.exp || p.army) continue; free++; settle(sim, s, k, p, on); if (p.tab > 1.2) owing++; tab += Math.max(0, p.tab);
    if (rest && old) { const m = Math.min(0.14, s.fisc[R.FOOD]); s.fisc[R.FOOD] -= m; const q = m < 0.1 && foodYears(s) > 0.6 ? 0.1 : 0; s.stock[R.FOOD] -= q; p.grain += m + q; if (m) k.legal.fy.spent.retiros = (k.legal.fy.spent.retiros ?? 0) + m; p.happy = clamp(p.happy + 0.8); }
  }
  w.tired = n ? tired / n : w.tired * 0.9; w.owe += ((free ? owing / free : 0) - w.owe) * 0.4; w.tab = tab; w.fiado = !on('prop_comunal');
  // Quien debe o cobra poco compra menos, y sin compradores los talleres producen menos.
  const buy = w.fiado ? clamp(0.7 + 0.3 * Math.min(1.5, w.wage) - w.owe * 0.7, 0.4, 1.15) : 1; w.spend += (buy - w.spend) * 0.15;
  kids(sim, s, k, on('edad_min') ? e : 0);
  w.cond = clamp(108 - w.tired * 0.65 - (100 - w.safe) * 0.3 - w.owe * 40 + (Math.min(1.4, w.wage) - 1) * 18); if (month % 6 === 0) w.raise = 1 + (w.raise - 1) * 0.95;
  conflict(sim, s, k, adults, on);
}
/** Lo fiado se paga con lo que haya en casa; lo que la despensa debe, en grano. */
function settle(sim: Sim, s: Settlement, k: Kingdom, p: Person, on: (id: string) => boolean): void {
  if (!s.work.fiado) { p.tab = 0; return; }
  if (p.tab > 0.05) { const c = charge(p, p.tab, on('inembargable') ? 3 : 0.8); p.tab -= c.sum; s.stock[R.FOOD] += c.grain; s.stock[R.GOLD] += c.gold; }
  else if (p.tab < -0.05 && foodYears(s) > 0.3) { const n = Math.min(-p.tab, s.stock[R.FOOD] * 0.004, 0.5); s.stock[R.FOOD] -= n; p.grain += n; p.inc += n; p.tab += n; }
  if (p.tab > 0) { p.tab = Math.min(p.tab, on('lib_trabajo') ? 3 : holds(k, 'irrenunciable') ? 4 : 9); if (p.tab > 1.2) { p.happy = clamp(p.happy - 0.5); p.loyal = clamp(p.loyal - (on('enganche') ? 0.6 : 0.2)); } }
  if (on('jubileo') && monthOf(sim.tick) === 0 && Math.floor(sim.tick / TPY) % 7 === 0 && p.tab > 0) p.tab = 0;
}
function accident(sim: Sim, s: Settlement, k: Kingdom, p: Person, covered: boolean): void {
  s.work.hurt++; hurt(sim, p, 18 + sim.rng.int(45), p.job === 'minero' ? 'un derrumbe en la mina' : 'un accidente de trabajo'); if (p.dead) return; if (p.bio.length < 45) sim.bio(p, `Se lastimó trabajando de ${p.job}.`); p.task = null; p.path = null;
  if (covered) { let n = 1.5; const a = Math.min(n, s.fisc[R.FOOD]); s.fisc[R.FOOD] -= a; n -= a; const b = Math.min(n, s.stock[R.FOOD] * 0.02); s.stock[R.FOOD] -= b; p.grain += a + b; if (a) k.legal.fy.spent.accidentes = (k.legal.fy.spent.accidentes ?? 0) + a; } else { p.loyal = clamp(p.loyal - 4); s.work.anger = clamp(s.work.anger + 60 / Math.max(20, s.adults)); }
}
/** Cuando el jornal no alcanza, los chicos trabajan: entra algo de comida y dejan de aprender. */
function kids(sim: Sim, s: Settlement, _k: Kingdom, banned: number): void {
  const w = s.work, need = w.fiado && (w.wage < 0.75 || w.owe > 0.25 || s.hungry > 12); if (!need && !banned) return; const { rng } = sim;
  for (const p of sim.mem(s.id)) { if (p.dead || sim.adult(p) || p.master || sim.age(p) < 8) continue; if (need && !rng.chance(banned)) { s.stock[R.FOOD] += 0.035; s.prod[R.FOOD] += 0.035; p.happy = clamp(p.happy - 1.2); if (p.skills[S.LORE] > 3 && rng.chance(0.06)) p.skills[S.LORE]--; } else if (banned && p.skills[S.LORE] < 45 && rng.chance(0.07 * banned)) p.skills[S.LORE]++; }
}
function conflict(sim: Sim, s: Settlement, k: Kingdom, adults: Person[], on: (id: string) => boolean): void {
  const w = s.work, l = adults.filter((p) => strikers.has(p.job) && !p.master && !p.army); if (w.strike > sim.tick) { w.lost += l.length * 10; return; }
  const goal = clamp(30 + (50 - w.cond) * 1.1 + w.owe * 45 + (0.9 - Math.min(1.5, w.wage)) * 20 + k.legal.burden * 30 + (on('enganche') ? 8 : 0) - (w.raise - 1) * 60); w.anger = clamp(w.anger + (goal - w.anger) * 0.12); if (l.length < 6) return;
  if (on('sindicatos') && w.anger > 46 && w.raise < 1.6 && sim.rng.chance(0.2)) { w.raise += 0.07; w.anger = clamp(w.anger - 14); return; }
  const c = Math.max(0, w.anger - 48) * 0.008 * (on('huelga') ? 1.15 : on('huelga_prohib') ? Math.min(1, 0.35 + Math.max(0, w.anger - 62) * 0.05) : 1); if (sim.tick - w.last > TPY && sim.rng.chance(c)) strike(sim, s, k, l.reduce((a, b) => (b.pers[P.COU] + b.skills[S.LEAD] + b.fame > a.pers[P.COU] + a.skills[S.LEAD] + a.fame ? b : a)));
}
/** Los oficios paran. Cuánto dura y cómo termina depende de la ley. */
export function strike(sim: Sim, s: Settlement, k: Kingdom, head: Person): void {
  const w = s.work, v = under(sim, s), legal = has(v, 'huelga'), ban = has(v, 'huelga_prohib'), days = Math.round((ban ? 10 : legal ? 15 : 25) * (has(v, 'conciliacion') ? 0.34 : 1)), why = w.owe > 0.3 ? 'por las deudas' : w.wage < 0.8 ? 'por mejores jornales' : w.tired > 45 ? 'por una jornada más corta' : 'por mejores condiciones';
  w.strike = sim.tick + days; w.last = sim.tick; w.strikes++; head.fame += 5; sim.bio(head, `Encabezó una huelga en ${s.name} ${why}.`);
  for (const p of sim.mem(s.id)) if (strikers.has(p.job) && !p.dead && !p.master) { if (p.task) { p.task = null; p.path = null; } if (ban) { p.loyal = clamp(p.loyal - 7); if (p === head) { p.jail = Math.max(p.jail, sim.tick + 30); p.happy = clamp(p.happy - 10); } } }
  if (ban) { w.anger = clamp(w.anger - 10); k.legit = clamp(k.legit - 1); } else { w.raise = Math.min(1.7, w.raise + (legal ? 0.14 : 0.1)); w.anger = clamp(w.anger - 30); if (!legal) { k.legal.stab = clamp(k.legal.stab - 2); k.legit = clamp(k.legit - 1.5); } }
  const e = sim.log('economia', `Huelga en ${s.name}: los oficios paran ${days} días ${why}, con ${fullName(head)} al frente${ban ? '. La guardia los corta por la fuerza' : ''}.`, 3, { set: s.id, k: [k.id], who: [head.id] }); fact(sim, k, 'revuelta', e.s);
}

/** Ajusta un jornal trimestral, en medidas de grano, al piso o al tope que fije la ley. */
export function wageBounds(sim: Sim, s: Settlement, k: Kingdom): [number, number] { const v = under(sim, s), year = living(s, k) / 4, e = reach(k), lo = rate(v, 'sal_minimo'), hi = rate(v, 'sal_maximo'); return [lo ? lo * year * e : has(k, 'ec_plan') ? 0.7 * year : 0, hi ? hi * year / Math.max(0.5, e) : Infinity]; }
