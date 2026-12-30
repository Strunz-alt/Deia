import { wildHorse } from './horses';
import { tends } from './yield';
import { artsOf } from '../lore/arts';
import { lore } from '../lore/learn';
import { desk } from '../lore/tomes';
import { hired, wallTasks } from '../siege/fortify';
import { patrols } from '../siege/shelter';
import { calling } from '../mind/goals';
import { lure, musterOf } from '../military/muster';
import { fit } from '../military/service';
import { cradle } from '../culture/ancient';
import { magicOn } from '../magic/spells';
import { onLand } from '../ai/animals';
import { ANIMALS, SPECIES } from '../entities/species';
import { atWarAny } from '../politics/kingdom';
import { extraGuard } from '../politics/order';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { JOBS, P, R, S, type Job, type Kingdom, type Person, type Settlement } from '../sim/state';
import { buildingsOf, hasBuilding, working } from './buildings';
import { JOB_SKILL, RECIPES, canMake, elder, herdCap, mineable, mountCap, shortage } from './jobs';
import { campLoad, findOre } from './sources';
import { full } from './storage';
import { GOLD, has, hasIn, under } from '../law/legal';
import { living, wageBounds } from '../law/labour';
import { holds } from '../law/principles';
import { onBorder } from '../law/empire';
import { PUBLIC, hasTaxes } from '../law/taxes';
import { fullTime } from '../law/city';

const JOB_PERS: Partial<Record<Job, number>> = { comerciante: P.SOC, soldado: P.COU, guardia: P.COU, sacerdote: P.PIE, investigador: P.CUR, maestro: P.SOC, escriba: P.CUR, 'filósofo': P.CUR, jurista: P.LOY, hechicero: P.CUR, aventurero: P.COU, cazador: P.COU, 'médico': P.SOC };
/** Oficios que el jugador puede fijar desde el panel del pueblo. */
export const ASSIGNABLE: Job[] = JOBS.filter((j) => j !== 'ninguno' && j !== 'gobernante' && j !== 'juez');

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
export const foodYears = (s: Settlement) => (s.stock[R.FOOD] + s.stock[R.BREAD] + s.hoard * 0.6) / Math.max(1, s.pop * Math.max(0.05, s.mouths) * FOOD_PER_HEAD);

/**
 * Cuántas manos pide cada oficio hoy. Sale de carencias medidas (reservas contra metas, obras
 * abiertas, talleres con insumos, enfermos, amenazas), no de una tabla fija por tamaño.
 */
export function demand(sim: Sim, s: Settlement, A: number): Partial<Record<Job, number>> {
  const k = sim.king(s.kingdom)!, fy = foodYears(s), val = sim.culture(s.culture)?.values ?? [], war = atWarAny(sim, s.kingdom), j: Partial<Record<Job, number>> = {};
  const alarm = sim.tick - s.alarm < 240, w = sim.w;
  // Sustento: la parte del trabajo que se lleva la comida depende de la reserva.
  const share = full(s, R.FOOD) ? 0.2 : fy > 1.4 ? 0.28 : fy < 0.2 ? 0.76 : fy < 0.45 ? 0.6 : fy < 0.8 ? 0.47 : 0.34, food = Math.max(1, Math.round(A * share));
  const herd = sim.herd(s.id), cattle = herd.filter((a) => ANIMALS[a.sp].tame === 'ganado').length, room = cattle < herdCap(sim, s) * 0.8 || herd.length - cattle < mountCap(sim, s) * 0.6;
  const diet = SPECIES[s.sp].food, hunt = diet === 'carne' ? 1.8 : diet === 'planta' ? 0.35 : 1; let wild = 0; sim.agrid.near(s.x, s.y, s.radius + 9, (a) => { if (!a.owner && a.hp > 0 && onLand(sim, a) && ANIMALS[a.sp].meat > 6) wild++; });
  j.pastor = cattle ? Math.min(Math.ceil(food * 0.3 * Math.max(1, hunt)), Math.ceil(cattle / 4)) : 0;
  j.cazador = Math.min(Math.round(food * 0.22 * hunt), Math.ceil(wild / 3)) + (hasTech(k, 'domesticacion') && A > 8 && ((room && wild) || (herd.length - cattle < Math.min(6, mountCap(sim, s)) && wildHorse(sim, s))) ? 1 : 0);
  j.pescador = Math.min(Math.round(food * (hasBuilding(sim, s, 'puerto') ? 0.35 : 0.25) * (SPECIES[s.sp].swim ? 1.8 : hunt)), Math.floor(s.near.fish.length / 5));
  let ripe = 0; for (const i of s.fields) if (w.crop[i] >= 200) ripe++;
  const fields = s.fields.length ? Math.max(Math.ceil(s.fields.length / (s.radius > 18 ? Math.min(tends(sim, s) * 0.7, 5) : fy < 0.8 && s.eco.un > 0.08 ? 4 : tends(sim, s))), Math.ceil(ripe / 2.4)) : 0;
  j.agricultor = Math.max(0, Math.min(food - j.pastor - j.cazador - j.pescador, fields + Math.ceil(s.near.berries.length / 7)));
  // Materias primas: tantas manos como falte respecto de la meta, y sólo si hay de dónde sacarlas.
  const camp = buildingsOf(sim, s, 'campamento').filter((b) => b.lvl), haul = camp.filter((b) => campLoad(b) > 14).length;
  const wood = shortage(s, R.WOOD); j.leñador = (s.near.trees.length || camp.some((b) => b.res === R.WOOD)) && !full(s, R.WOOD) ? Math.max(wood > 0.15 ? 1 : 0, Math.round(A * (0.02 + wood * 0.13))) : 0;
  if (A > 6) { let need = 0; for (const r of mineable(sim, s)) { const v = shortage(s, r); if (v > 0 && findOre(sim, s, r) >= 0) need += v; } j.minero = need > 0.05 ? Math.max(1, Math.round(A * Math.min(0.2, 0.01 + need * 0.05) * (val.includes('artesana') ? 1.3 : 1))) : 0; }
  if (haul) j.minero = (j.minero ?? 0) + haul;
  const sites = buildingsOf(sim, s).filter(working).length, worn = s.bld.some((id) => { const b = sim.buildings.get(id); return !!b && b.hp < 60 * 0.6 && b.lvl === 1; }), make = (job: Job) => RECIPES.some((q) => q.job === job && canMake(sim, s, q));
  j['albañil'] = sites ? Math.max(1, Math.round(A * Math.min(0.16, 0.07 + sites * 0.03))) : (worn ? 1 : 0) + (make('albañil') ? 1 + Math.floor(A / 60) : 0); if (wallTasks(s).busy) j['albañil']! += (s.def.st === 'obra' ? Math.max(1, Math.round(A * 0.035)) : 1) + hired(s);
  // Talleres: nadie ocupa un banco sin insumos.
  j.carpintero = make('carpintero') ? 1 + Math.floor(A / 55) : 0;
  j.herrero = make('herrero') ? Math.ceil((1 + A / 32) * (war ? 1.6 : 1)) : 0;
  j.artesano = make('artesano') ? 1 + Math.floor(A / 70) : 0;
  j.cocinero = make('cocinero') ? 1 + Math.floor(A / 55) : 0;
  // Los talleres toman gente según el jornal, lo que rinde cada uno y lo que se vende. Un gremio cierra el ingreso para cuidar el oficio.
  for (const q of ['carpintero', 'herrero', 'artesano', 'cocinero', 'minero', 'leñador'] as const) if (j[q]) j[q] = Math.max(1, Math.round(j[q]! * s.eco.hire * (has(k, 'gremios') && q !== 'minero' && q !== 'leñador' ? 0.9 : 1)));
  // Servicios: sólo cuando el sustento está cubierto.
  const calm = fy > 0.15 && A > 10;
  j.comerciante = hasTech(k, 'comercio') && hasBuilding(sim, s, 'mercado') ? Math.max(1, Math.round(A * (val.includes('mercantil') ? 0.08 : 0.045))) : 0;
  let sick = 0; for (const p of sim.mem(s.id)) if (p.sick && !p.dead) sick++;
  j['médico'] = A > 24 && (sick || hasTech(k, 'medicina')) ? Math.max(1, Math.min(Math.round(A * 0.05), Math.ceil(sick / 7)), hasBuilding(sim, s, 'hospital') ? Math.round(A / 70) : 0) : 0;
  j.sacerdote = s.religion && A > 12 ? Math.max(hasBuilding(sim, s, 'templo') ? 1 : 0, Math.round(A * 0.02)) : 0;
  j.jurista = calm && hasBuilding(sim, s, 'esc_derecho') ? Math.min(10, 2 + Math.floor(A / 70)) : 0; j['filósofo'] = calm && hasBuilding(sim, s, 'academia') ? Math.min(8, 1 + Math.floor(A / 90)) : 0;
  j.investigador = calm ? Math.max(1, Math.round(A * (hasBuilding(sim, s, 'biblioteca') ? 0.07 : 0.035) * (val.includes('erudita') ? 1.4 : 1))) : 0;
  j.maestro = calm ? (hasBuilding(sim, s, 'escuela') ? Math.min(5, 1 + Math.floor(A / 110)) : 0) + (hasBuilding(sim, s, 'universidad') ? Math.min(3, 1 + Math.floor(A / 160)) : 0) : 0; j.escriba = calm && hasTech(k, 'escritura') && A > 20 && desk(sim, s) ? Math.min(4, 1 + Math.floor(A / 150)) : 0;
  // La guardia cuida el pueblo.
  const edge = has(k, 'fronteras') && onBorder(sim, s), cap = s.id === k.capital;
  j.guardia = A > 14 ? Math.max(1, Math.round(A * (0.035 + (alarm ? 0.035 : 0) + (war ? 0.01 : 0) + (edge ? 0.012 : 0) + Math.min(0.015, k.legal.crime * 0.001)))) + patrols(s) : 0; if (A > 5) j.guardia += extraGuard(sim, s, k, A);
  // Recaudar, registrar y transportar necesita gente dedicada a eso.
  j.funcionario = A > 18 && hasTaxes(under(sim, s)) ? Math.max(1, Math.round(A * (0.008 + (cap ? 0.004 : 0) + (has(k, 'auditoria') ? 0.004 : 0) + (k.legal.load > k.legal.cap ? 0.004 : 0)))) : 0;
  // La tropa va al final: depende de cuántas manos dejan libres los demás oficios (military/muster.ts).
  let busy = 0; for (const q in j) busy += Math.min(j[q as Job]!, s.quota[q as Job] ?? A); j.soldado = musterOf(sim, s, k, A, busy).n;
  return j;
}

/** Cubre las vacantes con los más aptos. Cambiar de oficio cuesta: la experiencia no se traslada. */
export function assignJobs(sim: Sim, s: Settlement, adults: Person[]): void {
  const k = sim.king(s.kingdom)!, pool: Person[] = [], now = new Map<Job, Person[]>(), full = fullTime(sim, s), rest = hasIn(sim, s, 'jubilacion'), born = has(k, 'oficio_cuna'), exam = has(k, 'examenes'), set = new Map<Job, number>();
  for (const p of adults) {
    if (p.id === k.ruler || (p.id === s.mayor && full)) { setJob(sim, p, 'gobernante'); continue; } if (p.job === 'gobernante') setJob(sim, p, 'ninguno');
    if (p.army || p.exp || p.jail > sim.tick || p.held > sim.tick) continue; if (p.office === 'juez') { setJob(sim, p, 'juez'); continue; } if (p.job === 'juez') setJob(sim, p, 'ninguno');
    if (p.forced > sim.tick) { setJob(sim, p, s.ores.length && p.id % 2 ? 'minero' : 'leñador'); continue; } if (!mayHold(k, p, p.job)) setJob(sim, p, 'ninguno');
    // Quien juró servicio de armas no entra en el reparto; la guardia y las plazas cuentan como tropa del reino, la mesnada y las órdenes no.
    if (p.oath) { setJob(sim, p, 'soldado'); if (p.oath.k === 'real' || p.oath.k === 'plaza') set.set('soldado', (set.get('soldado') ?? 0) + 1); continue; }
    // Al oficio que fijó el jugador no lo toca el reparto.
    if (p.fix) { setJob(sim, p, p.fix); set.set(p.fix, (set.get(p.fix) ?? 0) + 1); continue; }
    if (p.party) { setJob(sim, p, 'aventurero'); continue; } if (p.magic && mayHold(k, p, 'hechicero') && magicOn(sim) && (!has(k, 'magia_prohib') || p.magic === 'sombra')) { setJob(sim, p, 'hechicero'); continue; } if (p.job === 'hechicero') setJob(sim, p, 'ninguno');
    if (rest && elder(sim, p) && !p.office && p.job !== 'soldado') { setJob(sim, p, 'ninguno'); continue; }
    if (elder(sim, p) && !(p.job === 'soldado' && p.rank >= 3)) { if (['minero', 'leñador', 'soldado', 'guardia', 'albañil'].includes(p.job)) { setJob(sim, p, 'ninguno'); continue; } if (p.job === 'ninguno') continue; }
    pool.push(p); let l = now.get(p.job); if (!l) now.set(p.job, (l = [])); l.push(p);
  }
  const A = pool.length, j = demand(sim, s, A), fy = foodYears(s), sk = (p: Person, job: Job) => p.skills[JOB_SKILL[job]!] + Math.min(40, (p.xp[job] ?? 0) / 25) + (job === 'soldado' ? p.rank * 25 : 0) + lore(p, artsOf(job)[0]) * 0.2;
  for (const job of ASSIGNABLE) if (s.quota[job] !== undefined) j[job] = Math.min(A, s.quota[job]!);
  for (const [job, n] of set) if (j[job]) j[job] = Math.max(0, j[job]! - n);
  const idle = now.get('ninguno') ?? [];
  for (const job of ASSIGNABLE) {
    const have = now.get(job) ?? [], goal = j[job] ?? 0; s.jobs[job] = goal + (set.get(job) ?? 0); const extra = have.length - goal;
    // Un excedente chico se tolera: evita que la gente cambie de oficio todos los meses.
    if (extra > 0 && (goal === 0 || s.quota[job] !== undefined || extra > goal * 0.2)) { have.sort((a, b) => sk(a, job) + calling(a, job) - sk(b, job) - calling(b, job) || a.id - b.id); idle.push(...have.splice(0, extra)); }
  }
  const auto: Job[] = fy < 0.2 ? ['agricultor', 'pescador', 'pastor', 'cazador', 'albañil', 'leñador', 'médico', 'funcionario', 'guardia', 'soldado', 'minero', 'herrero', 'cocinero', 'carpintero', 'artesano', 'investigador', 'maestro', 'escriba', 'comerciante', 'sacerdote', 'jurista', 'filósofo', 'hechicero', 'aventurero'] : ['albañil', 'leñador', 'agricultor', 'médico', 'funcionario', 'herrero', 'pastor', 'pescador', 'guardia', 'soldado', 'minero', 'carpintero', 'cocinero', 'artesano', 'investigador', 'maestro', 'escriba', 'soldado', 'cazador', 'comerciante', 'sacerdote', 'jurista', 'filósofo', 'hechicero', 'aventurero'];
  // La tropa aparece dos veces en la lista: medio cupo se cubre con lo esencial y el resto después de los talleres.
  const seen = new Set<Job>(), got = new Map<Job, number>();
  for (const job of [...auto.filter((q) => s.quota[q] !== undefined), ...auto.filter((q) => s.quota[q] === undefined)]) {
    const first = job === 'soldado' && !seen.has(job) && s.quota.soldado === undefined && fy >= 0.2; seen.add(job);
    const lack = Math.ceil((j[job] ?? 0) * (first ? 0.5 : 1)) - (now.get(job)?.length ?? 0) - (got.get(job) ?? 0); if (lack <= 0 || !idle.length) continue;
    const pe = JOB_PERS[job], war = job === 'soldado' || job === 'guardia', sc = new Map<number, number>();
    for (const p of idle) sc.set(p.id, sk(p, job) + (pe !== undefined ? p.pers[pe] * 0.6 : 0) + (p.job === job ? 25 : 0) + (p.goal ? calling(p, job) : 0) - (war ? (p.sex ? 0 : 14) + (sim.age(p) / SPECIES[p.sp].life) * 60 + (p.hp < 60 ? 60 : 0) : 0) + (mayHold(k, p, job) ? 0 : -1e6) + (job === 'funcionario' ? p.pers[P.LOY] * 0.3 + (exam ? p.skills[S.LORE] * 1.5 : 0) : 0) + (born && cradle(sim, p) === job ? 45 : 0) + (job === 'soldado' ? (p.job === 'ninguno' && lure(p) ? 14 : 0) + (p.res ? 8 : 0) - (fit(sim, p) ? 0 : 200) : 0));
    idle.sort((a, b) => sc.get(b.id)! - sc.get(a.id)! || a.id - b.id); const take = idle.splice(0, Math.min(lack, idle.reduce((n, q) => n + (mayHold(k, q, job) && (job !== 'soldado' || s.quota.soldado !== undefined || fit(sim, q)) ? 1 : 0), 0))); got.set(job, (got.get(job) ?? 0) + take.length);
    for (const p of take) { const why = job === 'soldado' && p.job === 'ninguno' ? lure(p) : ''; if (why && p.bio.length < 40 && !p.bio.some((b) => b.s.startsWith('Se alistó'))) sim.bio(p, `Se alistó en la guarnición de ${s.name} ${why}.`); setJob(sim, p, job); }
  }
  // Sin necesidad real no se inventan puestos: quedan disponibles y hacen tareas sueltas.
  for (const p of idle) setJob(sim, p, 'ninguno');
}
/** Cargos y armas no están abiertos a esclavos; con ciudadanía restringida, tampoco a forasteros. */
export const mayHold = (k: Kingdom, p: Person, job: Job): boolean => !(p.master ? ['guardia', 'soldado', 'funcionario', 'sacerdote', 'investigador', 'maestro', 'escriba', 'comerciante', 'médico', 'juez', 'jurista', 'filósofo', 'hechicero', 'aventurero'] : p.civ === 0 && has(k, 'ciud_restr') ? (has(k, 'ciud_militar') ? ['funcionario'] : ['funcionario', 'guardia', 'soldado']) : []).includes(job);
export function setJob(sim: Sim, p: Person, job: Job): void {
  if (p.job === job) return; if (p.job !== 'ninguno') { if (p.past.at(-1)?.j !== p.job) p.past.push({ j: p.job, t: sim.tick }); if (p.past.length > 8) p.past.shift(); }
  p.job = job; if (p.task?.k === 'trabajar' && p.task.ph < 2) { p.task = null; p.path = null; }
  if (job !== 'ninguno' && p.bio.length < 40 && !p.bio.some((b) => b.s.startsWith('Empezó a trabajar como ' + job))) sim.bio(p, `Empezó a trabajar como ${job}.`);
}

/** Paga anual en oro, antes de contar la experiencia. */
export const WAGE: Partial<Record<Job, number>> = { soldado: 0.5, guardia: 0.45, gobernante: 1, 'médico': 0.7, herrero: 0.6, carpintero: 0.45, artesano: 0.45, 'albañil': 0.45, cocinero: 0.35, investigador: 0.45, maestro: 0.5, escriba: 0.45, sacerdote: 0.4, minero: 0.35, leñador: 0.3, juez: 0.8, funcionario: 0.55, jurista: 0.6, 'filósofo': 0.45, hechicero: 0.5 };
/**
 * Reparto trimestral de salarios: una parte en grano, que sale de la despensa, y otra del oro del pueblo.
 * De acá sale el salario real: cuánto de lo que cuesta vivir alcanza a pagar un jornal. La ley puede
 * ponerle piso o techo, y lo que falta o sobra se mueve de verdad entre la despensa y la gente.
 */
export function payWages(sim: Sim, s: Settlement, adults: Person[]): void {
  const k = sim.king(s.kingdom); if (!k) return; const law = under(sim, s)!, state = hasTaxes(law), F = R.FOOD, rich = foodYears(s), kind = !has(law, 'prop_comunal') && rich > 0.45, [lo, hi] = wageBounds(sim, s, k), need = living(s, k) / 4, up = s.work.raise; let bill = 0; const due: [Person, number, number][] = [];
  for (const p of adults) {
    const w = WAGE[p.job]; if (!w || (state && PUBLIC[p.job]) || p.jail > sim.tick || p.forced > sim.tick) continue;
    // En especie, si sobra: la despensa del pueblo paga a quienes no cosechan. Lo del esclavo lo cobra su dueño.
    const g = kind ? Math.min((w * 5 * up * (s.eco.nom / k.legal.infl)) / 4, s.stock[F] * 0.002) : 0; if (p.master) { const q = sim.person(p.master); if (q && g) { s.stock[F] -= g; q.grain += g; q.inc += g; } continue; }
    const n = (w / 4) * (1 + Math.min(1, (p.xp[p.job] ?? 0) / 1500)) * up * s.eco.nom; bill += n; due.push([p, n, g]);
  }
  const f = bill ? Math.min(1, (s.stock[R.GOLD] * (has(law, 'pago_termino') ? 0.7 : 0.4)) / bill) : 0, owed = has(law, 'contrato_trab') || holds(k, 'pro_operario'); let real = 0, free = 0, paid = 0;
  for (const [p, n, g0] of due) {
    // El oro vale menos cuando suben los precios. Primero se paga lo pactado; después se corrige según el piso y el techo.
    let g = g0, o = n * f; const val = () => g + (o * GOLD) / k.legal.infl; free += val(); if (val() > hi) { const c = hi / val(); g *= c; o *= c; } if (val() < lo && rich > 0.2) g += Math.min(lo - val(), s.stock[F] * 0.003);
    s.stock[F] -= g; s.stock[R.GOLD] -= o; s.cons[R.GOLD] += o; p.grain += g; p.gold += o; p.inc += g + o * GOLD; p.pay = o * 4; real += val() / need; paid += val();
    if (owed && val() < need * 0.8) p.tab -= Math.min(0.5, need * 0.8 - val(), n * (1 - f) * GOLD); if (f < 0.3 && p.job === 'soldado') { p.loyal = Math.max(0, p.loyal - 1.5); p.happy = Math.max(0, p.happy - 2); }
  }
  if (due.length) s.work.wage += (Math.min(4, real / due.length) - s.work.wage) * 0.5; else s.work.wage += (1 - s.work.wage) * 0.2;
  s.eco.pay += paid; if (free > 0.01) s.eco.push += (Math.max(0.5, Math.min(2.5, paid / free)) - s.eco.push) * 0.5;
}
