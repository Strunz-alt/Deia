import { TPY } from '../core/calendar';
import { GOLD } from '../law/legal';
import { fullName } from '../entities/life';
import { prose } from '../history/prose';
import type { Sim } from '../sim/sim';
import { P, S, type Army, type Band, type Kingdom, type Person, type Settlement, type Unit } from '../sim/state';
import { disburse, purse } from './chest';
import { talents, temper, TAL } from './leaders';
import { drilled } from './service';
import { clamp, note, present } from './units';

/**
 * Compañías mercenarias. Son gente que ya existe y se juntó a vivir de la guerra: tienen jefe, fama y memoria.
 * Cobran, exigen, se van si no les pagan, se pasan si el otro paga más y no vuelven con quien las estafó.
 */
export const log = (b: Band, t: number, s: string): void => { b.log.push({ t, s: prose(s) }); if (b.log.length > 24) b.log.shift(); };
export const bandOf = (sim: Sim, id: number | undefined): Band | undefined => (id ? sim.st.bands.find((b) => b.id === id) : undefined);
export const alive = (sim: Sim): Band[] => sim.st.bands.filter((b) => !b.dead);
export const crew = (sim: Sim, b: Band): Person[] => b.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead && p.band === b.id);
/** Lo que cobra cada uno al firmar, en oro: algo más de un año de comida. La paga mensual ronda el doble de la de un soldado común. */
export const SIGN = 0.2;
const NAMES = ['los Sin Bandera', 'la Moneda Corta', 'los Lobos de Paga', 'la Hueste Gris', 'los Hijos de la Lanza', 'la Mano Izquierda', 'los Cuervos', 'la Compañía del Puente', 'los Segundones', 'la Hoja Prestada', 'los Caminantes', 'la Tropa del Alba', 'los Perros Viejos', 'la Buena Suerte', 'los de la Última Fila', 'la Compañía Blanca'];

const free = (sim: Sim, p: Person): boolean => !p.dead && !p.army && !p.exp && !p.party && !p.master && !p.preg && !p.sick && !p.band && !p.oath && !p.pow && p.hp >= 70 && sim.adult(p) && p.jail <= sim.tick && p.held <= sim.tick && !p.rank && !p.office && !p.magic && !p.fix && p.id !== (sim.st.player?.id ?? -1) && sim.kingOf(p)?.ruler !== p.id;
const JOBS = ['ninguno', 'aventurero', 'cazador', 'guardia'];
/** Junta una compañía con la gente de armas suelta que haya cerca. */
export function found(sim: Sim, x: number, y: number, r: number, max: number, ok: (p: Person) => boolean = () => true): Band | null {
  const l = sim.st.people.filter((p) => (JOBS.includes(p.job) || (p.job === 'soldado' && p.unpaid > 3)) && (p.skills[S.COMBAT] >= 14 || drilled(p) > 25) && Math.hypot(p.x - x, p.y - y) <= r && free(sim, p) && ok(p)).sort((a, b) => b.skills[S.COMBAT] + drilled(b) - a.skills[S.COMBAT] - drilled(a) || a.id - b.id).slice(0, max); if (l.length < 5) return null;
  const lead = l.reduce((a, b) => (b.skills[S.LEAD] + b.pers[P.AMB] * 0.4 > a.skills[S.LEAD] + a.pers[P.AMB] * 0.4 ? b : a)), used = new Set(alive(sim).map((b) => b.name)), name = NAMES.map((_, i) => NAMES[(i + sim.st.nextId) % NAMES.length]).find((n) => !used.has(n)) ?? `la Compañía de ${lead.name}`, avg = (f: (p: Person) => number) => l.reduce((n, p) => n + f(p), 0) / l.length;
  const b: Band = { id: sim.id(), name, born: sim.tick, dead: 0, lead: lead.id, men: l.map((p) => p.id), seat: lead.set, rep: 25, xp: Math.min(60, avg((p) => p.skills[S.COMBAT] * 0.5 + p.kills * 3)), disc: Math.min(60, 30 + avg(drilled) * 0.4), coh: 30, boss: 0, war: 0, fee: 0.032, from: 0, until: 0, owed: 0, shun: [], fights: 0, wins: 0, idle: 0, log: [] };
  for (const p of l) { p.band = b.id; sim.bio(p, `Se sumó a una compañía de mercenarios: ${name}.`); } sim.st.bands.push(b); log(b, sim.tick, `${fullName(lead)} junta a ${l.length} ${l.length === 1 ? 'persona' : 'personas'} que saben pelear y no tienen a quién servir.`); sim.log('guerra', `Nace una compañía de mercenarios: ${name}, con ${fullName(lead)} al frente.`, 1, { set: b.seat, who: [lead.id] }); return b;
}
export function disband(sim: Sim, b: Band, why: string): void { b.dead = sim.tick; b.boss = b.war = 0; for (const p of crew(sim, b)) p.band = undefined; log(b, sim.tick, why); }

/** Lo que pide una compañía por persona y por mes. Sube con la fama, con quien está en apuros y con lo que ya le deben; baja con un buen negociador del otro lado. */
export function ask(sim: Sim, b: Band, k: Kingdom): { fee: number; parts: [string, number][] } {
  const r = sim.person(k.ruler), wars = sim.st.wars.filter((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))).length, parts: [string, number][] = [['Tarifa de base', 0.024], ['Por su fama', (b.rep / 100) * 0.024], ['Porque hay apuro', wars ? 0.006 * wars : 0], ['Mala relación', Math.max(0, -(k.rel[sim.sett(b.seat)?.kingdom ?? 0]?.op ?? 0)) / 6250], ['Regateo', r ? -Math.max(0, temper(r)[9] - 35) / 6500 : 0]]; return { fee: Math.max(0.016, Math.round(parts.reduce((n, [, v]) => n + v, 0) * 10000) / 10000), parts: parts.filter(([, v]) => Math.abs(v) > 0.0002) };
}
/** Por qué una compañía no firma. '' si acepta. */
export function refuse(sim: Sim, b: Band, k: Kingdom): string {
  const n = crew(sim, b).length, { fee } = ask(sim, b, k); if (b.dead || n < 4) return 'ya no existe'; if (b.boss) return b.boss === k.id ? 'ya pelea para este reino' : 'está bajo contrato con otro'; if (b.shun.includes(k.id)) return 'no vuelve a tratar con quien no le pagó'; if (crew(sim, b).some((p) => p.army)) return 'está en campaña';
  const home = sim.sett(b.seat)?.kingdom ?? 0; if (home && sim.atWar(home, k.id) && b.rep > 40) return 'no pelea contra la tierra donde vive su gente'; if (purse(sim, k) < n * (SIGN + fee * 3)) return `pide ${(n * SIGN).toFixed(1).replace('.', ',')} de oro al firmar, o su valor en grano, y tres meses de paga a la vista`; return '';
}
/** Firma: cobran la entrada, y desde ese día la paga corre. */
export function sign(sim: Sim, b: Band, k: Kingdom): Person[] {
  if (refuse(sim, b, k)) return []; const l = crew(sim, b), { fee } = ask(sim, b, k); if (!disburse(sim, k, l, SIGN, 'mercenarios')) return []; b.boss = k.id; b.fee = fee; b.from = sim.tick; b.until = sim.tick + Math.round(TPY * 1.5); b.owed = 0; b.idle = 0; log(b, sim.tick, `Firma con ${k.name}: ${(fee * GOLD).toFixed(1).replace('.', ',')} de grano por cabeza y por mes, o su valor en oro.`);
  sim.log('guerra', `${k.name} contrata a ${b.name}: ${l.length} mercenarios con ${fullName(sim.person(b.lead) ?? l[0])} al frente.`, 2, { k: [k.id], set: k.capital, who: [b.lead] }); return l;
}
const nearTo = (sim: Sim, b: Band, x: number, y: number): number => { const p = sim.person(b.lead); return p ? Math.hypot(p.x - x, p.y - y) : 1e9; };
/** Quienes ya firmaron salen en la primera campaña, haya o no gente de sobra: para eso cobran. */
export const pledged = (sim: Sim, k: Kingdom, base: Settlement): Person[] => alive(sim).filter((b) => b.boss === k.id && nearTo(sim, b, base.x, base.y) < 70).flatMap((b) => { const l = crew(sim, b); return l.some((p) => p.army) ? [] : l.filter((p) => p.hp > 55 && !p.sick && !p.preg); });
/** Sale a contratar para una campaña. Si no hay compañía a mano, el oro puede juntar una. */
export function hire(sim: Sim, k: Kingdom, base: Settlement, want: number): Person[] {
  if (want < 4 || purse(sim, k) < 2) return []; const out: Person[] = [], near = (b: Band) => nearTo(sim, b, base.x, base.y);
  for (const b of alive(sim).filter((q) => near(q) < 70).sort((x, y) => near(x) - near(y) || x.id - y.id)) { if (out.length >= want) break; out.push(...sign(sim, b, k)); }
  if (!out.length) { const b = found(sim, base.x, base.y, 60, Math.min(want, 16, Math.floor(purse(sim, k) / (SIGN + 0.13))), (p) => { const o = sim.kingOf(p); return !!o && o !== k && !sim.atWar(o.id, k.id); }); if (b) out.push(...sign(sim, b, k)); }
  return out.filter((p) => p.hp > 55 && !p.sick && !p.preg);
}
/** Mensual: en guerra y con menos soldados que el enemigo, un reino con el arca llena sale a contratar. No firma si no puede pagar medio año. */
export function seek(sim: Sim, k: Kingdom): void {
  const w = sim.st.wars.find((q) => !q.end && (q.a.includes(k.id) || q.d.includes(k.id))), cap = sim.sett(k.capital), trade = !!cap && !!sim.culture(cap.culture)?.values.includes('mercantil'); if (!w || !cap || sim.tick - cap.alarm < 20 || !sim.rng.chance(trade ? 0.5 : 0.25)) return; // Un pueblo mercantil tiene menos soldados propios: prefiere pagar.
 
  const count = (ids: number[]) => ids.reduce((n, id) => n + sim.livingSetts(id).reduce((m, s) => m + sim.mem(s.id).filter((p) => !p.dead && p.job === 'soldado').length, 0) + alive(sim).filter((b) => b.boss === id).reduce((m, b) => m + b.men.length, 0), 0), ours = w.a.includes(k.id), gap = count(ours ? w.d : w.a) - count(ours ? w.a : w.d), can = Math.floor(purse(sim, k) / (SIGN + 0.04 * 6)); if (gap > (trade ? -6 : 0) && can >= 5) hire(sim, k, cap, Math.min(16, can, Math.max(5, gap)));
}
/** Se terminó el trato, por las buenas o por las malas. */
export function leave(sim: Sim, b: Band, k: Kingdom | undefined, bad: boolean): void {
  if (bad && k) { if (!b.shun.includes(k.id)) b.shun.push(k.id); b.rep = clamp(b.rep - 4); log(b, sim.tick, `Deja a ${k.name}: no le pagaron.`); } else { b.rep = clamp(b.rep + 5); log(b, sim.tick, k ? `Cumple su contrato con ${k.name}.` : 'Queda libre de contrato.'); } b.boss = b.war = 0; b.owed = 0;
}
const quit = (p: Person): void => { p.army = 0; p.unit = 0; p.path = null; p.task = null; };
/** Cada mes en campaña: la paga, el atraso, el aumento que piden y la oferta del otro lado. `tell` escribe en el parte de la hueste. */
export function payBands(sim: Sim, a: Army, k: Kingdom, gen: Person, units: Unit[], tell: (s: string) => void): void {
  for (const u of units) {
    if (u.corps !== 'banda') continue; const l = present(sim, u), b = bandOf(sim, u.own); if (!l.length || !b) continue; const gone = () => { for (const p of l) quit(p); a.men = a.men.filter((id) => sim.person(id)?.army === a.id); };
    if (disburse(sim, k, l, b.fee, 'mercenarios')) { b.owed = Math.max(0, b.owed - 1); } else { b.owed++; u.mor = clamp(u.mor - 12); u.disc = clamp(u.disc - 4); if (b.owed === 1) { tell(`${u.name} no cobró este mes y lo hace saber.`); } else { tell(`${u.name} no cobró y se va.`); note(sim, u, `Abandona a ${k.name}: no le pagaron.`); leave(sim, b, k, true); gone(); sim.log('guerra', `${u.name} abandona la hueste de ${k.name}: no cobró.`, 2, { k: [k.id], x: gen.x, y: gen.y }); continue; } }
    // Saben cuánto valen: con la guerra larga piden más.
    if (sim.tick - b.from > TPY * 0.6 && b.fee < 0.064 && sim.rng.chance(0.06)) { const more = Math.round(b.fee * 1.25 * 10000) / 10000; if (purse(sim, k) > more * l.length * 5) { b.fee = more; tell(`${u.name} exige más paga y se la dan.`); log(b, sim.tick, `Consigue un aumento de ${k.name}.`); } else { b.owed++; tell(`${u.name} exige más paga. El tesoro no puede.`); } }
    // El oro del enemigo pesa más cuando el propio no llega, y menos en quien cuida su nombre.
    const foe = b.owed > 0 || b.rep < 35 ? sim.st.armies.find((o) => sim.atWar(o.kingdom, a.kingdom) && o.state !== 'retirada' && !!sim.person(o.general) && Math.hypot(sim.person(o.general)!.x - gen.x, sim.person(o.general)!.y - gen.y) < 45) : undefined, ek = foe && sim.king(foe.kingdom);
    if (foe && ek && !b.shun.includes(ek.id) && purse(sim, ek) > l.length * (b.fee * 6 + SIGN * 2) && sim.rng.chance(0.05 + b.owed * 0.12 + (45 - b.rep) / 400 - talents(sim, gen)[TAL.LID] / 900)) { disburse(sim, ek, l, SIGN * 2, 'mercenarios'); b.boss = ek.id; b.fee *= 1.1; b.owed = 0; b.rep = clamp(b.rep - 14); b.from = sim.tick; gone(); for (const p of l) p.army = foe.id; foe.men.push(...l.map((p) => p.id)); foe.size0 += l.length; tell(`${u.name} se pasa al enemigo por una bolsa más gorda.`); log(b, sim.tick, `Se pasa de ${k.name} a ${ek.name} en plena campaña.`); sim.log('guerra', `${u.name} cambia de bando: ${ek.name} le pagó más que ${k.name}.`, 3, { k: [k.id, ek.id], who: [b.lead], x: gen.x, y: gen.y }); }
  }
}
/** Lo que la unidad aprendió en campaña vuelve a la compañía. */
export function debrief(sim: Sim, u: Unit): void { const b = u.corps === 'banda' ? bandOf(sim, u.own) : undefined; if (!b) return; b.xp = u.xp; b.disc = Math.max(b.disc, u.disc); b.coh = Math.max(b.coh, u.coh); b.fights += u.fights; b.wins += u.wins; b.rep = clamp(b.rep + u.wins * 5 + (u.fights - u.wins) * 1 - (u.trad.includes('fuga') ? 10 : 0)); }
/** Mensual: nacen, se renuevan, terminan contratos y se deshacen. */
export function bandsMonth(sim: Sim): void {
  const L = alive(sim), wars = sim.st.wars.filter((w) => !w.end).length; for (const b of L) {
    const l = crew(sim, b); b.men = l.map((p) => p.id); if (l.length < 4) { disband(sim, b, l.length ? 'Quedan muy pocos y cada uno se va por su lado.' : 'No queda nadie.'); continue; } if (!l.some((p) => p.id === b.lead)) { const p = l.reduce((x, y) => (y.skills[S.LEAD] > x.skills[S.LEAD] ? y : x)); b.lead = p.id; log(b, sim.tick, `${fullName(p)} toma el mando de la compañía.`); }
    const k = b.boss ? sim.king(b.boss) : undefined, out = l.some((p) => p.army); if (b.boss && (!k || k.dead)) leave(sim, b, k, false); else if (k && !out && (sim.tick > b.until || !sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))))) leave(sim, b, k, b.owed > 0);
    // Contratada y sin campaña cobra media paga: esperar también se cobra.
    const q = b.boss && !out ? sim.king(b.boss) : undefined; if (q) { if (disburse(sim, q, l, b.fee * 0.5, 'mercenarios')) b.owed = Math.max(0, b.owed - 1); else if (++b.owed > 2) leave(sim, b, q, true); }
    b.idle = b.boss ? 0 : b.idle + 1; if (!b.boss) { b.coh = Math.max(20, b.coh - 0.4); if (b.idle > 24 + b.rep * 0.5 && sim.rng.chance(0.05)) { disband(sim, b, 'Hace años que nadie los contrata: cuelgan las armas.'); continue; } }
    // Recluta donde está parada, si tiene nombre o contrato.
    if (!out && l.length < 20 && (b.boss || b.rep > 40) && sim.rng.chance(0.15)) { const c = sim.person(b.lead)!, p = sim.st.people.find((q) => JOBS.includes(q.job) && q.skills[S.COMBAT] >= 14 && Math.hypot(q.x - c.x, q.y - c.y) < 14 && free(sim, q)); if (p) { p.band = b.id; b.men.push(p.id); b.coh = clamp(b.coh - 2); } }
  }
  const pop = sim.st.people.length; if (sim.tick % 40 < 10 && L.length < Math.floor(pop / 180) && (wars || sim.rng.chance(0.2)) && sim.rng.chance(0.3)) { const s = sim.livingSetts(); if (s.length) { const t = sim.rng.pick(s); found(sim, t.x, t.y, 24, 12); } }
  if (sim.st.bands.length > 60) sim.st.bands = sim.st.bands.filter((b) => !b.dead || sim.tick - b.dead < TPY * 20);
}
