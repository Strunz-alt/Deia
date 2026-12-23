import { ANIMALS, SPECIES } from '../entities/species';
import { atWarAny } from '../politics/kingdom';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { JOBS, P, R, S, type Job, type Person, type Settlement } from '../sim/state';
import { buildingsOf, hasBuilding, working } from './buildings';
import { JOB_SKILL, RECIPES, canMake, elder, herdCap, mineable, mountCap, shortage } from './jobs';
import { campLoad, findOre } from './sources';
import { full } from './storage';

const JOB_PERS: Partial<Record<Job, number>> = { comerciante: P.SOC, soldado: P.COU, guardia: P.COU, sacerdote: P.PIE, investigador: P.CUR, cazador: P.COU, 'médico': P.SOC };
/** Oficios que el jugador puede fijar desde el panel del pueblo. */
export const ASSIGNABLE: Job[] = JOBS.filter((j) => j !== 'ninguno' && j !== 'gobernante');

export interface Census { total: number; adults: number; elders: number; children: number; active: number; military: number; mobilized: number; militia: number; idle: number }
/** Quién puede trabajar, quién depende de otros y quién está bajo armas. */
export function census(sim: Sim, s: Settlement): Census {
  const c: Census = { total: 0, adults: 0, elders: 0, children: 0, active: 0, military: 0, mobilized: 0, militia: 0, idle: 0 };
  for (const p of sim.mem(s.id)) {
    if (p.dead) continue; c.total++; if (!sim.adult(p)) { c.children++; continue; } c.adults++; const old = elder(sim, p); if (old) c.elders++;
    if (p.army) c.mobilized++; if (p.job === 'soldado' || p.job === 'guardia') c.military++; else if (!old && !p.army && p.hp > 55 && !p.sick && !p.preg && p.pers[P.COU] > 40 && p.job !== 'gobernante') c.militia++;
    if (!old && !p.army && !p.exp && !p.sick) { if (p.job === 'ninguno') c.idle++; else c.active++; }
  }
  return c;
}
/** Años de comida guardada para todo el pueblo. */
export const FOOD_PER_HEAD = 2.4;
export const foodYears = (s: Settlement) => (s.stock[R.FOOD] + s.stock[R.BREAD]) / Math.max(1, s.pop * FOOD_PER_HEAD);

/**
 * Cuántas manos pide cada oficio hoy. Sale de carencias medidas (reservas contra metas, obras
 * abiertas, talleres con insumos, enfermos, amenazas), no de una tabla fija por tamaño.
 */
export function demand(sim: Sim, s: Settlement, A: number): Partial<Record<Job, number>> {
  const k = sim.king(s.kingdom)!, fy = foodYears(s), val = sim.culture(s.culture)?.values ?? [], war = atWarAny(sim, s.kingdom), ruler = sim.person(k.ruler), j: Partial<Record<Job, number>> = {};
  const alarm = sim.tick - s.alarm < 240, w = sim.w;
  // Sustento: la parte del trabajo que se lleva la comida depende de la reserva.
  const share = full(s, R.FOOD) ? 0.2 : fy < 0.2 ? 0.76 : fy < 0.45 ? 0.6 : fy < 0.8 ? 0.47 : 0.34, food = Math.max(1, Math.round(A * share));
  const herd = sim.herd(s.id), cattle = herd.filter((a) => ANIMALS[a.sp].tame === 'ganado').length, room = cattle < herdCap(sim, s) * 0.8 || herd.length - cattle < mountCap(sim, s) * 0.6;
  let wild = 0; sim.agrid.near(s.x, s.y, s.radius + 9, (a) => { if (!a.owner && a.hp > 0 && ANIMALS[a.sp].meat > 2) wild++; });
  j.pastor = cattle ? Math.min(Math.ceil(food * 0.3), Math.ceil(cattle / 9)) : 0;
  j.cazador = Math.min(Math.round(food * 0.22), Math.ceil(wild / 5)) + (room && wild && hasTech(k, 'domesticacion') && A > 8 ? 1 : 0);
  j.pescador = Math.min(Math.round(food * (hasBuilding(sim, s, 'puerto') ? 0.35 : 0.25)), Math.floor(s.near.fish.length / 5));
  let ripe = 0; for (const i of s.fields) if (w.crop[i] >= 200) ripe++;
  const fields = s.fields.length ? Math.max(Math.ceil(s.fields.length / (s.radius > 18 ? 3.5 : 5)), Math.ceil(ripe / 2)) : 0;
  j.agricultor = Math.max(0, Math.min(food - j.pastor - j.cazador - j.pescador, fields + Math.ceil(s.near.berries.length / 7)));
  // Materias primas: tantas manos como falte respecto de la meta, y sólo si hay de dónde sacarlas.
  const camp = buildingsOf(sim, s, 'campamento').filter((b) => b.lvl), haul = camp.filter((b) => campLoad(b) > 14).length;
  const wood = shortage(s, R.WOOD); j.leñador = (s.near.trees.length || camp.some((b) => b.res === R.WOOD)) && !full(s, R.WOOD) ? Math.max(wood > 0.15 ? 1 : 0, Math.round(A * (0.02 + wood * 0.13))) : 0;
  if (A > 6) { let need = 0; for (const r of mineable(sim, s)) { const v = shortage(s, r); if (v > 0 && findOre(sim, s, r) >= 0) need += v; } j.minero = need > 0.05 ? Math.max(1, Math.round(A * Math.min(0.2, 0.01 + need * 0.05) * (val.includes('artesana') ? 1.3 : 1))) : 0; }
  if (haul) j.minero = (j.minero ?? 0) + haul;
  const sites = buildingsOf(sim, s).filter(working).length, worn = s.bld.some((id) => { const b = sim.buildings.get(id); return !!b && b.hp < 60 * 0.6 && b.lvl === 1; }), make = (job: Job) => RECIPES.some((q) => q.job === job && canMake(sim, s, q));
  j['albañil'] = sites ? Math.max(1, Math.round(A * Math.min(0.16, 0.07 + sites * 0.03))) : (worn || s.walls < s.wallsMax * 0.95 ? 1 : 0) + (make('albañil') ? 1 + Math.floor(A / 60) : 0);
  // Talleres: nadie ocupa un banco sin insumos.
  j.carpintero = make('carpintero') ? 1 + Math.floor(A / 55) : 0;
  j.herrero = make('herrero') ? Math.ceil((1 + A / 32) * (war ? 1.6 : 1)) : 0;
  j.artesano = make('artesano') ? 1 + Math.floor(A / 70) : 0;
  j.cocinero = make('cocinero') ? 1 + Math.floor(A / 55) : 0;
  // Servicios: sólo cuando el sustento está cubierto.
  const calm = fy > 0.15 && A > 10;
  j.comerciante = hasTech(k, 'comercio') && hasBuilding(sim, s, 'mercado') ? Math.max(1, Math.round(A * (val.includes('mercantil') ? 0.08 : 0.045))) : 0;
  let sick = 0; for (const p of sim.mem(s.id)) if (p.sick && !p.dead) sick++;
  j['médico'] = A > 24 && (sick || hasTech(k, 'medicina')) ? Math.max(1, Math.min(Math.round(A * 0.05), Math.ceil(sick / 7)), hasBuilding(sim, s, 'hospital') ? Math.round(A / 70) : 0) : 0;
  j.sacerdote = s.religion && A > 12 ? Math.max(hasBuilding(sim, s, 'templo') ? 1 : 0, Math.round(A * 0.02)) : 0;
  j.investigador = calm ? Math.max(1, Math.round(A * (hasBuilding(sim, s, 'biblioteca') ? 0.07 : 0.035) * (val.includes('erudita') ? 1.4 : 1))) : 0;
  // Armas: la guardia cuida el pueblo; el ejército profesional sólo crece si se lo puede alimentar.
  const aggr = ruler ? ruler.pers[P.AGR] : 50, fed = Math.max(0.25, Math.min(1, fy / 0.5));
  j.guardia = A > 14 ? Math.max(1, Math.round(A * (0.035 + (alarm ? 0.035 : 0) + (war ? 0.01 : 0)))) : 0;
  j.soldado = A > 18 ? Math.max(0, Math.round(A * ((war ? 0.14 : 0.035) + (aggr - 50) / 1500 + (val.includes('guerrera') ? 0.03 : 0) + (s.escort ? 0.02 : 0)) * fed)) : 0;
  return j;
}

/** Cubre las vacantes con los más aptos. Cambiar de oficio cuesta: la experiencia no se traslada. */
export function assignJobs(sim: Sim, s: Settlement, adults: Person[]): void {
  const k = sim.king(s.kingdom)!, pool: Person[] = [], now = new Map<Job, Person[]>();
  for (const p of adults) {
    if (p.id === k.ruler || p.id === s.mayor) { setJob(sim, p, 'gobernante'); continue; } if (p.job === 'gobernante') setJob(sim, p, 'ninguno');
    if (p.army || p.exp) continue; if (elder(sim, p)) { if (['minero', 'leñador', 'soldado', 'guardia', 'albañil'].includes(p.job)) { setJob(sim, p, 'ninguno'); continue; } if (p.job === 'ninguno') continue; }
    pool.push(p); let l = now.get(p.job); if (!l) now.set(p.job, (l = [])); l.push(p);
  }
  const A = pool.length, j = demand(sim, s, A), fy = foodYears(s), sk = (p: Person, job: Job) => p.skills[JOB_SKILL[job]!] + Math.min(40, (p.xp[job] ?? 0) / 25);
  for (const job of ASSIGNABLE) if (s.quota[job] !== undefined) j[job] = Math.min(A, s.quota[job]!);
  const idle = now.get('ninguno') ?? [];
  for (const job of ASSIGNABLE) {
    const have = now.get(job) ?? [], goal = j[job] ?? 0; s.jobs[job] = goal; const extra = have.length - goal;
    // Un excedente chico se tolera: evita que la gente cambie de oficio todos los meses.
    if (extra > 0 && (goal === 0 || s.quota[job] !== undefined || extra > goal * 0.2)) { have.sort((a, b) => sk(a, job) - sk(b, job) || a.id - b.id); idle.push(...have.splice(0, extra)); }
  }
  const auto: Job[] = fy < 0.2 ? ['agricultor', 'pescador', 'pastor', 'cazador', 'albañil', 'leñador', 'médico', 'guardia', 'soldado', 'minero', 'herrero', 'cocinero', 'carpintero', 'artesano', 'investigador', 'comerciante', 'sacerdote'] : ['albañil', 'leñador', 'agricultor', 'médico', 'herrero', 'pastor', 'pescador', 'guardia', 'minero', 'carpintero', 'cocinero', 'artesano', 'investigador', 'soldado', 'cazador', 'comerciante', 'sacerdote'];
  for (const job of [...auto.filter((q) => s.quota[q] !== undefined), ...auto.filter((q) => s.quota[q] === undefined)]) {
    const lack = (j[job] ?? 0) - (now.get(job)?.length ?? 0); if (lack <= 0 || !idle.length) continue;
    const pe = JOB_PERS[job], war = job === 'soldado' || job === 'guardia', sc = new Map<number, number>();
    for (const p of idle) sc.set(p.id, sk(p, job) + (pe !== undefined ? p.pers[pe] * 0.6 : 0) + (p.job === job ? 25 : 0) - (war ? (p.sex ? 0 : 14) + (sim.age(p) / SPECIES[p.sp].life) * 60 + (p.hp < 60 ? 60 : 0) : 0));
    idle.sort((a, b) => sc.get(b.id)! - sc.get(a.id)! || a.id - b.id); for (const p of idle.splice(0, lack)) setJob(sim, p, job);
  }
  // Sin necesidad real no se inventan puestos: quedan disponibles y hacen tareas sueltas.
  for (const p of idle) setJob(sim, p, 'ninguno');
}
export function setJob(sim: Sim, p: Person, job: Job): void {
  if (p.job === job) return; if (p.job !== 'ninguno') { if (p.past.at(-1)?.j !== p.job) p.past.push({ j: p.job, t: sim.tick }); if (p.past.length > 8) p.past.shift(); }
  p.job = job; if (p.task?.k === 'trabajar' && p.task.ph < 2) { p.task = null; p.path = null; }
  if (job !== 'ninguno' && p.bio.length < 40 && !p.bio.some((b) => b.s.startsWith('Empezó a trabajar como ' + job))) sim.bio(p, `Empezó a trabajar como ${job}.`);
}

/** Paga anual en oro, antes de contar la experiencia. */
export const WAGE: Partial<Record<Job, number>> = { soldado: 0.5, guardia: 0.45, gobernante: 1, 'médico': 0.7, herrero: 0.6, carpintero: 0.45, artesano: 0.45, 'albañil': 0.45, cocinero: 0.35, investigador: 0.45, sacerdote: 0.4, minero: 0.35, leñador: 0.3 };
/** Reparto trimestral de salarios desde el oro del pueblo. Al campo se le paga en especie: come de lo que cosecha. */
export function payWages(sim: Sim, s: Settlement, adults: Person[]): void {
  let bill = 0; const due: [Person, number][] = []; for (const p of adults) { const w = WAGE[p.job]; if (!w) continue; const n = (w / 4) * (1 + Math.min(1, (p.xp[p.job] ?? 0) / 1500)); bill += n; due.push([p, n]); } if (!bill) return;
  const f = Math.min(1, (s.stock[R.GOLD] * 0.4) / bill); s.stock[R.GOLD] -= bill * f; s.cons[R.GOLD] += bill * f;
  for (const [p, n] of due) { p.gold += n * f; p.pay = n * f * 4; if (f < 0.3 && p.job === 'soldado') { p.loyal = Math.max(0, p.loyal - 1.5); p.happy = Math.max(0, p.happy - 2); } }
}
/** El más capaz para mandar, cuando el pueblo ya necesita administración. */
export function chooseMayor(sim: Sim, s: Settlement, adults: Person[]): void {
  const k = sim.king(s.kingdom)!, m = s.mayor ? sim.person(s.mayor) : undefined; if (m && !m.dead && m.set === s.id && !m.army && !m.exp && m.id !== k.ruler) return; s.mayor = 0;
  const seat = k.ruler ? sim.person(k.ruler) : undefined; if (s.pop < 60 || (seat && seat.set === s.id && s.pop < 250)) return;
  let b: Person | undefined, bs = 0; for (const p of adults) { if (p.army || p.exp || p.id === k.ruler) continue; const v = p.skills[S.LEAD] * 1.4 + p.pers[P.AMB] * 0.4 + p.fame * 0.4 + p.gold; if (v > bs) { bs = v; b = p; } }
  if (b) { s.mayor = b.id; b.fame += 6; sim.bio(b, `Pasó a administrar ${s.name}.`); }
}
