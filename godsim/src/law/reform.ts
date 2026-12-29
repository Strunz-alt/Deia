import { codeBranch } from './codes';
import { devotion } from '../faith/awe';
import { thoughtPull } from '../juris/mind';
import { passes } from './ranks';
import { TPY } from '../core/calendar';
import { closeVote, holdVote } from '../player/ballots';
import type { Sim } from '../sim/sim';
import type { Kingdom } from '../sim/state';
import { CATALOG, LAW, type Ctx } from './catalog';
import { weightOf } from './factions';
import { local, seatOf } from './seats';
import { CURRENT, leaning, leans } from './thought';
import { spread } from './usage';
import { deliberate, pathOf } from './institutions';
import { allowed, amend, codeOf, enact, fact, has, repeal, suspend } from './legal';
import { COSMO } from '../culture/cosmos';
import { customPull, knowsLaw } from '../culture/culture';
import { PERSONAL, hasTaxes } from './taxes';
import { chestOf } from '../military/chest';
import { lavish } from './reserves';
import { score } from '../society/renown';
import type { Bill, BillOp, FactionKind } from './types';

export const OPS: Record<BillOp, string> = { sancion: 'Sancionar', derogacion: 'Derogar', reforma: 'Reformar', suspension: 'Suspender', restitucion: 'Restablecer' };
export const RESULT: Record<BillOp, string> = { sancion: 'sanción', derogacion: 'derogación', reforma: 'reforma', suspension: 'suspensión', restitucion: 'restitución' };
/** Presenta un proyecto. Recorrerá las instituciones una por una; nada rige todavía. */
export function propose(sim: Sim, k: Kingdom, o: { law: string; op: BillOp; p?: number; ex?: FactionKind[]; by: number; fac: FactionKind; why: string }): Bill | null {
  const d = LAW[o.law], lg = k.legal, cur = lg.laws.find((l) => l.id === o.law); if (!d || lg.bills.some((b) => b.law === o.law)) return null;
  if (o.op === 'sancion' ? !!cur || !allowed(sim, k, d) : !cur) return null; if (o.op === 'restitucion' ? !cur!.off : o.op === 'suspension' && !!cur!.off) return null;
  const path = pathOf(sim, k, o.law === 'del_sacros' || o.law === 'jueces_sacer' || o.law === 't_diezmo' || o.law === 'deberes_rel' || o.law === 'cultos_prohib'), hurry = lg.emergency > sim.tick;
  const b: Bill = { id: sim.id(), law: o.law, op: o.op, p: o.p ?? cur?.p ?? d.p?.[1] ?? 0, ex: o.ex ?? cur?.ex ?? [], by: o.by, fac: o.fac, why: o.why, t: sim.tick, due: sim.tick + (hurry ? 10 : 20), path, step: 0, votes: [], end: 0, res: '' };
  lg.bills.push(b); lg.lastBill = sim.tick; return b;
}
const finish = (sim: Sim, k: Kingdom, b: Bill, res: Bill['res']) => { b.res = res; b.end = sim.tick; if (b.by && b.by !== k.ruler) score(sim, 'legislador', sim.person(b.by), res === 'aprobada', `la ${RESULT[b.op]} de «${LAW[b.law].name}»`); k.legal.bills = k.legal.bills.filter((q) => q !== b); k.legal.done.push(b); if (k.legal.done.length > 60) k.legal.done.shift(); };
export const NAMES: Record<string, string> = { corona: 'quien gobierna', senado: 'el Senado', asamblea: 'la asamblea popular', magistrados: 'los magistrados', tribunado: 'los tribunos', ancianos: 'el consejo de ancianos', sacerdotes: 'el consejo sacerdotal' };

/** Avanza los proyectos en trámite: un cuerpo por vez. */
export function billsMonth(sim: Sim, k: Kingdom, c: Ctx): void {
  for (const b of [...k.legal.bills]) {
    if (sim.tick < b.due) continue; const i = b.path[b.step];
    if (!i) { apply(sim, k, b); continue; }
    if (holdVote(sim, k, b, i)) continue; // Falta el voto de quien juega.
    const v = deliberate(sim, k, b, i, c); closeVote(sim, k, b, i, v); b.votes.push({ i, yes: v.yes, no: v.no }); b.step++; b.due = sim.tick + (k.legal.emergency > sim.tick ? 10 : 20); const d = LAW[b.law];
    if (v.veto) { finish(sim, k, b, 'vetada'); fact(sim, k, 'ley', `${NAMES[i][0].toUpperCase() + NAMES[i].slice(1)} vetan la ${RESULT[b.op]} de «${d.name}».`); mood(k, b, -3); continue; }
    if (i === 'ancianos' || i === 'tribunado') continue; // Los ancianos aconsejan; los tribunos sólo vetan.
    if (!passes(k, b, v.yes, v.no)) { finish(sim, k, b, i === 'corona' ? 'vetada' : 'rechazada'); fact(sim, k, 'ley', `${NAMES[i][0].toUpperCase() + NAMES[i].slice(1)} rechaza la ${RESULT[b.op]} de «${d.name}»${i === 'corona' ? '' : `: ${v.yes} a favor, ${v.no} en contra${v.yes > v.no ? '. Tocar la constitución pide tres de cada cinco votos' : ''}`}.`.replace('magistrados rechaza', 'magistrados rechazan')); mood(k, b, -4); continue; }
    if (b.step >= b.path.length) apply(sim, k, b);
  }
}
/** El bando que impulsaba un proyecto toma nota de cómo le fue. */
function mood(k: Kingdom, b: Bill, dv: number): void { const f = k.legal.fac.find((q) => q.k === b.fac); if (f) f.support = Math.max(0, Math.min(100, f.support + dv)); }
function apply(sim: Sim, k: Kingdom, b: Bill): void {
  finish(sim, k, b, 'aprobada'); mood(k, b, 6); const last = b.votes.filter((v) => v.i !== 'corona' && v.i !== 'ancianos' && v.i !== 'tribunado').at(-1), auth = last ? NAMES[last.i].replace(/^(el|la|los) /, '') + ` (${last.yes} a ${last.no})` : 'decreto', by = b.by, d = LAW[b.law];
  const p = sim.person(by), why = b.why, o = { p: b.p, by, auth, ex: b.ex, why }; if (p) { p.fame += 3; sim.bio(p, `Impulsó en ${k.name} la ${RESULT[b.op]} de «${d.name}».`); }
  if (b.op === 'sancion') enact(sim, k, b.law, o); else if (b.op === 'derogacion') repeal(sim, k, b.law, `por voto de ${auth}`.replace('voto de decreto', 'decreto')); else if (b.op === 'reforma') amend(sim, k, b.law, o); else suspend(sim, k, b.law, b.op === 'suspension', o);
}

const GROUND: Record<string, string> = { Familia: 'evitar disputas por matrimonios y herencias', 'Sucesión y mandato': 'dar reglas claras al mando', 'Instituciones y límites': 'repartir el peso del gobierno', 'Acceso a la ciudadanía': 'integrar a quienes llegaron de afuera', 'Condición de las personas': 'ordenar los rangos y los derechos', Penas: 'que las faltas tengan castigo', Procedimiento: 'que los juicios sean confiables', 'Delitos tipificados': 'poder perseguir más delitos', Propiedad: 'ordenar el uso de la tierra', 'Impuestos directos': 'sostener al Estado', 'Comercio y producción': 'sostener al Estado', 'Tesorería y control': 'ordenar las cuentas públicas', 'Prestaciones y obligaciones': 'cubrir obras y defensa', 'Poder exterior': 'tratar con los vecinos', Territorios: 'el gobierno de tierras lejanas', Saber: 'premiar el saber', Codificación: 'reunir en un solo cuerpo leyes que hoy andan sueltas', 'Jornada y salud': 'la gente trabaja agotada', Salario: 'el jornal no alcanza', 'Contrato y conflicto': 'los conflictos en los talleres', 'Comercio y moneda': 'el comercio lo exige', 'Tierra y ambiente': 'cuidar la tierra', 'Administración pública': 'ordenar la administración', 'Trato entre reinos': 'tratar con los vecinos', 'Rumbo de la economía': 'dar un rumbo a la economía' };
/** La corriente que más empuja una medida, si es ella la que decide. */
const school = (k: Kingdom, id: string): string => { let b = '', bs = 0.8; for (const q in k.legal.jur) { const v = k.legal.jur[q] * leans(q, id); if (v > bs) { bs = v; b = q; } } return b ? `lo enseñan sus escuelas de derecho (${CURRENT[b].name.toLowerCase()})` : ''; };
const REASON = (d: (typeof LAW)[string], c: Ctx, fac: FactionKind, need: number): string => {
  if (need > 10) { if (c.hungry > 15) return 'el hambre'; if (d.branch === 'tributaria' && c.deficit > 0.15) return 'el tesoro no alcanza para los sueldos'; if (d.branch === 'tributaria' && c.war) return 'los gastos de la guerra'; if (d.branch === 'penal' && c.crime > 6) return 'los delitos crecen'; if (d.branch === 'penal' && c.corr > 20) return 'la corrupción'; if (d.branch === 'imperial') return 'el gobierno de tierras lejanas'; if (d.group === 'Contratos' || d.branch === 'mercantil') return d.id.startsWith('deudas') || d.id === 'quiebra' || d.id.startsWith('int_') ? 'crecen las deudas y los pleitos' : 'el comercio lo exige'; if (c.stab < 40) return 'calmar el descontento'; if (GROUND[d.group]) return GROUND[d.group]; if (d.group === 'Propiedad' && c.suits > 2) return 'los pleitos por la tierra'; return 'el gobierno lo necesita'; }
  return `lo pide ${({ aristocratas: 'la aristocracia', campesinos: 'el campesinado', comerciantes: 'el gremio de comerciantes', artesanos: 'el gremio de artesanos', militares: 'la tropa', sacerdotes: 'el sacerdocio', esclavos: 'la gente esclavizada', comunes: 'la gente común', gobernantes: 'la familia gobernante' } as const)[fac]}`;
};
/** Apoyo político de una medida: suma de lo que cada bando gana o pierde, según su influencia. */
export const politics = (k: Kingdom, id: string): number => k.legal.fac.reduce((a, f) => a + (LAW[id].like[f.k] ?? 0) * f.infl, 0) * 18;
/**
 * Agenda: compara todas las medidas posibles por conveniencia, apoyo político y costo administrativo,
 * y presenta la mejor sólo si justifica el esfuerzo. La mayoría de los meses no hay ninguna.
 */
export function agenda(sim: Sim, k: Kingdom, c: Ctx): void {
  const lg = k.legal, { rng } = sim, ruler = sim.person(k.ruler); if (!ruler || lg.bills.length > 1 || sim.tick - lg.lastBill < (c.stab < 35 || c.hungry > 25 || c.deficit > 0.5 ? 50 : 150)) return;
  // Cuantas más leyes hay, más motivo hace falta para otra. A quien gobierna solo le pesa menos la opinión ajena.
  const filed = lg.codes.reduce((a, q) => a + (q.done >= 1 ? q.arts.length : 0), 0), bar = 13 + (lg.laws.length - filed * 0.6) * 0.3, sole = lg.emergency > sim.tick || !(has(k, 'senado') || has(k, 'asamblea') || has(k, 'limite_const')), ear = sole ? 0.45 : 0.75;
  const over = Math.max(0, lg.load / Math.max(1, lg.cap) - 0.8), recent = new Map<string, number>(); for (const b of lg.done) recent.set(b.law, b.end); for (const l of lg.past) recent.set(l.id, Math.max(recent.get(l.id) ?? 0, l.end));
  const fresh = (id: string, years = 8) => { const t = recent.get(id); return t !== undefined && sim.tick - t < TPY * years; }; let best: { law: string; op: BillOp; p?: number; ex?: FactionKind[]; s: number } | null = null; const add = (law: string, op: BillOp, s: number, p?: number, ex?: FactionKind[]) => { s += rng.next() * 5; if (s > (best?.s ?? (op === 'sancion' ? bar : 17))) best = { law, op, s, p, ex }; };
  // Con sueldos impagos nadie baja ni deroga un impuesto que rinde.
  const broke = lg.last.unpaid + lg.fy.unpaid > (Object.values(lg.last.spent).reduce((a, b) => a + b, 0) + 1) * 0.35;
  // Con menos de seis meses guardados se piensa en cobrar más, no menos. Quien gobierna para lucirse no mira las cuentas.
  const short = hasTaxes(k) ? Math.max(0, 1 - chestOf(sim, k).cover / 6) * (lavish(ruler) ? 0.35 : 1) * (c.hungry > 15 ? 0 : 1) : 0;
  const income = Math.max(1, Object.values(lg.last.paid).reduce((a, b) => a + b, 0));
  const devout = devotion(sim, k);
  for (const d of CATALOG) {
    const cur = lg.laws.find((l) => l.id === d.id), good = d.need(c), pol = politics(k, d.id), idea = leaning(k, d.id) * 1.6 + customPull(sim, k, d.id) + thoughtPull(k, d.id, codeBranch(d.id)) + devout.of(d.id); if (seatOf(k, d.branch) === 'ciudad' && local(d.id)) continue; // Esa rama la dictan las ciudades.
    if (!cur) {
      if (fresh(d.id) || !allowed(sim, k, d)) continue; if (d.group === 'Sucesión y mandato' && sim.tick - k.founded < TPY * 5) continue;
      // Reemplazar una ley que hoy funciona cuesta lo que esa ley aporta.
      let swap = 0; for (const l of lg.laws) if ((d.slot && LAW[l.id].slot === d.slot) || d.vs?.includes(l.id)) { if (sim.tick - l.t < TPY * 10) swap += 30; swap += Math.max(0, LAW[l.id].need(c) + politics(k, l.id) * 0.6) + 8; }
      add(d.id, 'sancion', good + idea + spread(sim, k, d.id) * 12 + pol * 0.6 - swap - over * d.cost * 30 - d.cost * 1.5); continue;
    }
    if (cur.off) { if (d.branch === 'tributaria' && c.hungry < 5 && c.food > 0.4) add(d.id, 'restitucion', 24 + c.deficit * 10); continue; }
    if (sim.tick - cur.t < TPY * 3) continue;
    if (d.branch === 'tributaria' && d.p && d.like && sim.tick - (recent.get(d.id) ?? -9999) > TPY * 1.5) {
      const [, , lo, hi, step] = d.p, more = Math.max(step, cur.p * 0.25), up = Math.min(hi, cur.p + more), down = Math.max(lo, cur.p - more), w = weightOf(cur.p, d.id), snap = (v: number) => Math.round(v / step) * step;
      if (d.id !== 'serv_militar' && !d.id.startsWith('corvea') && !['trab_comun', 'mant_caminos'].includes(d.id)) { if (snap(up) > cur.p + 1e-6) add(d.id, 'reforma', short * 20 + c.deficit * 48 + (c.amb - 55) * 0.2 - c.reserve * 14 - c.hungry * 0.8 - w * 9 - lg.burden * 60 + (pol < 0 ? pol * 0.3 : 0), snap(up)); if (snap(down) < cur.p - 1e-6 && (!broke || c.hungry > 15)) add(d.id, 'reforma', -short * 26 + c.reserve * 13 + c.hungry * 0.5 + (55 - c.stab) * 0.35 - c.deficit * 30 + lg.burden * 50 + w * 3 - (pol > 0 ? pol : -pol * 0.3) * 0.3, snap(down)); }
    }
    // A un bando pesado y enojado se lo calma eximiéndolo; cuando ya no hace falta, la excepción se termina.
    let eased = false;
    if (PERSONAL.includes(d.id) && sim.tick - (recent.get(d.id) ?? -9999) > TPY * 3) for (const f of lg.fac) {
      if (f.k === 'gobernantes' || f.k === 'esclavos' || !f.n) continue; const out = cur.ex.includes(f.k);
      if (!out && cur.ex.length < 2 && f.support < 42 && !broke) { eased = cur.ex.length === 0; add(d.id, 'reforma', f.infl * 90 + (42 - f.support) * 1.1 + ((d.like[f.k] ?? 0) < 0 ? 16 : 0), cur.p, [...cur.ex, f.k]); } else if (out && (f.support > 65 || broke)) add(d.id, 'reforma', 14 + c.deficit * 20, cur.p, cur.ex.filter((q) => q !== f.k));
    }
    if ((d.id === 't_cosechas' || d.id === 't_capita' || d.id === 't_hogar') && c.hungry > 18) add(d.id, 'suspension', c.hungry * 0.9 + (ruler.pers[3] - 50) * 0.3);
    // Nadie sensato deroga el impuesto que paga los sueldos, ni antes de probar con una excepción.
    if (!eased && !fresh(d.id, 5) && !(broke && d.branch === 'tributaria' && d.p && (lg.last.paid[d.id] ?? 0) > income * 0.1)) add(d.id, 'derogacion', (d.branch === 'tributaria' && d.p ? -short * 26 : 0) - good * 0.9 - idea - pol * ear - (codeOf(k, d.branch)?.arts.includes(d.id) ? codeOf(k, d.branch)!.coh * 0.12 : 0) + over * d.cost * 22 - 6 - ((lg.last.paid[d.id] ?? 0) / income) * 55 * Math.max(0.6, 1 - c.reserve * 0.2));
  }
  if (!best) return; const b = best as { law: string; op: BillOp; p?: number; ex?: FactionKind[]; s: number }, d = LAW[b.law], sign = b.op === 'derogacion' || b.op === 'suspension' || (b.op === 'reforma' && b.p! < (lg.laws.find((l) => l.id === b.law)?.p ?? 0)) ? -1 : 1;
  let fac: FactionKind = 'gobernantes', fs = d.need(c) * sign * 0.02 + 0.12; for (const f of lg.fac) { const v = (d.like[f.k] ?? 0) * sign * f.infl; if (f.leader && f.k !== 'esclavos' && v > fs) { fs = v; fac = f.k; } }
  const by = fac === 'gobernantes' ? k.ruler : lg.fac.find((f) => f.k === fac)?.leader || k.ruler, why = sign > 0 && devout.of(d.id) > Math.max(d.need(c), 4) ? devout.why : sign > 0 && d.cult ? (knowsLaw(sim, k, d.id) === 'aprendida' ? `la aprendieron de vecinos de cultura ${COSMO[d.cult].adj}` : 'es la tradición de su pueblo') : sign > 0 && customPull(sim, k, d.id) > Math.max(d.need(c), 5) ? 'así entiende el mundo su cultura' : sign > 0 && leaning(k, d.id) * 1.6 > Math.max(d.need(c), 4) && school(k, d.id) ? school(k, d.id) : sign > 0 ? REASON(d, c, fac, d.need(c)) : c.hungry > 15 ? 'aliviar a un pueblo con hambre' : over > 0.3 ? 'nadie alcanza a hacerla cumplir' : fac === 'gobernantes' ? 'ya no sirve a su propósito' : REASON(d, c, fac, 0);
  propose(sim, k, { law: b.law, op: b.op, p: b.p, ex: b.ex, by, fac, why: b.ex ? 'repartir de otro modo la carga' : why });
}
/** Lo que cada bando pediría y lo que más rechaza, para la negociación y las conjuras. */
export function demands(sim: Sim, k: Kingdom): void {
  for (const f of k.legal.fac) { let b = '', bs = 0; for (const d of CATALOG) { const v = d.like[f.k] ?? 0; if (v <= 1 || v < bs || has(k, d.id) || !allowed(sim, k, d)) continue; if (v > bs || d.id < b) { bs = v; b = d.id; } } f.want = b; }
}
