import { roman } from '../core/calendar';
import { RIPE } from '../culture/cosmos';
import { fullName } from '../entities/life';
import { A, ARMS, arsenalOf, ranged } from '../entities/gear';
import type { Fam } from '../entities/arsenal';
import { ANIMALS, SPECIES } from '../entities/species';
import { prose } from '../history/prose';
import { has } from '../law/legal';
import { garrison } from '../politics/command';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, S, type Army, type Kingdom, type Person, type Settlement, type Unit } from '../sim/state';
import { armed, blend, canRide, canShoot, classIn, headcount, kinRole, lacking, spareMounts, stable, wants } from './classes';
import { disburse, purse } from './chest';
import { talents, TAL } from './leaders';
import { bandOf, debrief } from './bands';
import { corpsUnits } from './corps';
import { drilled } from './service';
import { DOC, ROLE, ROLES, SIZE, baseRole, ladder, type Doctrine, type Kind, type Ladder, type Role } from './tables';

/**
 * Unidades permanentes. La centuria tiene gente; la cohorte junta centurias y la legión, cohortes.
 * Existen también en tiempo de paz: guardan nombre, jefes, experiencia, tradiciones e historia, y reciben reclutas.
 */
export const clamp = (v: number) => Math.max(0, Math.min(100, v));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const docOf = (k: Kingdom): Doctrine => DOC[k.mil.doc] ?? DOC.tribal;
export const mixOf = (k: Kingdom): Doctrine | undefined => DOC[k.mil.mix];
export function cosmosOf(sim: Sim, k: Kingdom): string { const s = sim.sett(k.capital), c = s && sim.culture(s.culture); return c && c.ripe >= RIPE.arma ? c.cosmos : ''; }
export const ladderOf = (sim: Sim, k: Kingdom | undefined): Ladder => ladder(k ? cosmosOf(sim, k) : '');
export const kindName = (sim: Sim, u: Unit): string => ladderOf(sim, sim.king(u.kingdom)).units[u.kind + 1];
export const headName = (sim: Sim, u: Unit): string => ladderOf(sim, sim.king(u.kingdom)).heads[u.kind + 1];
export const kids = (sim: Sim, u: Unit): Unit[] => sim.st.units.filter((c) => c.up === u.id && !c.dead);
/** Centurias que cuelgan de una unidad, ella incluida. */
export const cents = (sim: Sim, u: Unit): Unit[] => (u.kind ? kids(sim, u).flatMap((c) => cents(sim, c)) : [u]);
export const soldiersOf = (sim: Sim, u: Unit): Person[] => cents(sim, u).flatMap((c) => c.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead));
export const present = (sim: Sim, u: Unit): Person[] => u.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead && p.army === u.army && u.army > 0);
export const living = (sim: Sim, k: number): Unit[] => sim.st.units.filter((u) => u.kingdom === k && !u.dead);
export function note(sim: Sim, u: Unit, s: string): void { u.log.push({ t: sim.tick, s: prose(s) }); if (u.log.length > 40) u.log.splice(1, 1); }

/** Tradiciones que una unidad gana peleando. Cada una cambia algo en la batalla. */
export const TRADITIONS: Record<string, [string, string]> = {
  ferrea: ['la Férrea', 'Aguantó hasta el final con un tercio de los suyos en el suelo: tarda mucho más en quebrarse.'], invicta: ['la Invicta', 'Cuatro victorias sin una derrota: entra al combate con más ánimo.'],
  jinetes: ['la Rompejinetes', 'Paró a la caballería: no se desordena ante una carga.'], muralla: ['la de la Muralla', 'Tomó una ciudad fortificada: pega más fuerte en los asedios.'],
  veterana: ['la Vieja', 'Seis batallas a cuestas: conserva la formación donde otras la pierden.'], fuga: ['la Fugada', 'Huyó dos veces. Le pesa: se quiebra antes, hasta que gane dos batallas.'],
};
export function honour(sim: Sim, u: Unit, id: string, why: string): void { if (u.trad.includes(id)) return; u.trad.push(id); const t = TRADITIONS[id][0]; note(sim, u, id === 'fuga' ? `Queda marcada por la huida: ${why}.` : `Se gana el nombre de ${t}: ${why}.`); if (id !== 'fuga') { u.rep = clamp(u.rep + 10); if (!/, la /.test(u.name)) u.name += `, ${t}`; } }

export function raise(sim: Sim, k: Kingdom, kind: Kind, s: Settlement, role: string, levy = false): Unit {
  const L = ladderOf(sim, k), same = sim.st.units.filter((u) => u.kingdom === k.id && u.kind === kind && u.levy === levy), num = same.reduce((m, u) => Math.max(m, u.num), 0) + 1, town = sim.st.units.filter((u) => u.levy && u.set === s.id).length;
  const name = levy ? `Milicia de ${s.name}${town ? ` ${roman(town + 1)}` : ''}` : kind === 2 ? `${cap(L.units[3])} ${roman(num)} de ${s.name}` : kind ? `${cap(L.units[2])} ${roman(num)}` : `${cap(L.units[1])} ${roman(num)} de ${s.name}`;
  const u: Unit = { id: sim.id(), kingdom: k.id, kind, up: 0, num, name, role, set: s.id, born: sim.tick, dead: 0, corps: '', own: 0, lead: 0, aide: 0, sign: 0, leadFix: false, formFix: -1, staff: [], men: [], levy, xp: 5, disc: 25, coh: 20, mor: 60, fat: 0, ord: 60, rep: 30, trad: [], log: [], fights: 0, wins: 0, lost: 0, fresh: 0, army: 0, form: 0, x: 0, y: 0, fx: 0, fy: 1, cmd: null, next: null, n0: 0, hold: 0, sub: '', subs: [], shift: null };
  sim.st.units.push(u); sim.units.set(u.id, u); note(sim, u, levy ? `Los vecinos de ${s.name} se juntan en armas.` : `Se forma en ${s.name}.`); return u;
}
export function dissolve(sim: Sim, u: Unit, why: string): void { note(sim, u, why); u.dead = sim.tick; for (const id of u.men) if (sim.squad.get(id) === u) sim.squad.delete(id); u.men = []; u.subs = []; u.shift = null; u.army = 0; u.up = 0; u.cmd = u.next = null; }
/** Suma gente nueva. Los reclutas rebajan lo que la unidad sabía. */
export function enrol(sim: Sim, u: Unit, p: Person): void {
  const old = sim.squad.get(p.id); if (old === u) return; if (old) old.men = old.men.filter((id) => id !== p.id); const n = u.men.length, mine = Math.min(100, (p.xp.soldado ?? 0) / 12 + p.kills * 4), art = drilled(p);
  if (n) { u.xp = (u.xp * n + mine) / (n + 1); u.coh = (u.coh * n + (old ? 35 : 15)) / (n + 1); u.disc = (u.disc * n + 18 + mine * 0.3 + art * 0.35) / (n + 1); } else { u.xp = Math.max(u.xp, mine); u.disc = Math.max(u.disc, 18 + mine * 0.3 + art * 0.35); }
  u.men.push(p.id); u.fresh++; sim.squad.set(p.id, u);
}

/** Qué clase de tropa le falta al reino, contando gente y no unidades (military/classes.ts). La primera unidad es siempre de línea: alguien tiene que sostener el frente. */
export function roleFor(sim: Sim, k: Kingdom, skip?: Unit, s?: Settlement): string {
  const have = living(sim, k.id).filter((u) => !u.kind && !u.levy && !u.corps && u !== skip), want = wants(sim, k, s ?? sim.sett(k.capital), cosmosOf(sim, k)), best = lacking(want, headcount(have), (r) => have.length > 0 || (r.post === 'linea' && r.unit === 0), 6).id || 'lanceros'; return kinRole(sim, k, best, have);
}
/** La segunda clase de una compañía: tiradores para la infantería, y para los tiradores alguien que los cubra. */
function mateFor(sim: Sim, k: Kingdom, u: Unit, s: Settlement, want: Map<string, number>, have: Map<string, number>): string { const far = ROLE[u.role]?.unit === 1, q = lacking(want, have, (r) => (far ? r.unit === 0 && r.post === 'linea' : r.unit === 1), 0); return q.id && q.gap > -0.12 ? kinRole(sim, k, q.id, living(sim, k.id).filter((o) => !o.kind && !o.levy && !o.corps && o.set !== s.id)) : ''; }
/** Con qué se presenta un vecino cuando lo llaman: a la manera de su gente, si la tiene, o como milicia. */
function folkRole(sim: Sim, k: Kingdom, p: Person): string {
  if (docOf(k).drill > 78 || p.sk === undefined && !SPECIES[p.sp]) return 'milicia'; const key = SPECIES[p.sp].key, l = ROLES.filter((r) => r.folk && r.kin!.includes(key)); if (!l.length) return 'milicia'; const far = canShoot(p) && p.job === 'cazador' || (p.sk?.arcos ?? 0) > 20 || p.id % 4 === 0; return (l.find((r) => (r.unit === 1) === far) ?? l[0]).id;
}
export const mounts = (sim: Sim, k: Kingdom): number => { let n = 0; for (const x of sim.st.animals) if (x.owner && x.hp > 0 && ANIMALS[x.sp].tame === 'montura' && sim.setts.get(x.owner)?.kingdom === k.id) n++; return n; };

/** Mérito, linaje, favor y riqueza: con qué se gana un mando, y cuál pesó más. */
export function claimTo(sim: Sim, k: Kingdom, p: Person): { v: number; why: string } {
  const r = sim.person(k.ruler), lord = docOf(k).id === 'feudal' || has(k, 'privilegios'), l: [number, string][] = [[p.skills[S.LEAD] + p.skills[S.COMBAT] * 0.5 + Math.min(25, (p.xp.soldado ?? 0) / 60) + p.kills, 'por mérito'], [(lord && p.civ === 2 ? 45 : 0) + (r && r.fam === p.fam ? 30 : 0), 'por linaje'], [r ? Math.max(0, r.rel.find((q) => q.id === p.id)?.v ?? 0) * 0.35 : 0, 'por favor de quien gobierna'], [Math.min(30, p.gold * 0.5) * (k.legal.corr / 100), 'por su fortuna']];
  return { v: p.rank * 60 + l.reduce((a, [n]) => a + n, 0), why: [...l].sort((a, b) => b[0] - a[0])[0][1] };
}
/** Llena los mandos vacíos de una unidad con la gente que tiene. `taken` evita que alguien mande dos cosas. */
export function command(sim: Sim, k: Kingdom, u: Unit, taken: Set<number>, pool = soldiersOf(sim, u)): void {
  const ok = (id: number) => pool.some((p) => p.id === id); if (!pool.length) { if (!u.levy && u.lead && !sim.person(u.lead)) u.lead = 0; return; }
  const gen = k.mil.gen;
  if (!ok(u.lead) || (taken.has(u.lead) && !u.leadFix)) {
    const old = sim.anyone(u.lead); u.leadFix = false; let best: Person | undefined, bv = -1e9, why = '';
    const top = u.kind === 2 && !taken.has(gen) ? pool.find((p) => p.id === gen) : undefined;
    for (const p of pool) { if (taken.has(p.id) || (p.id === gen && pool.length > 3)) continue; const c = claimTo(sim, k, p); if (c.v > bv || (c.v === bv && p.id < best!.id)) { best = p; bv = c.v; why = c.why; } } if (top) { best = top; why = 'porque manda todas las armas'; } best ??= u.kind ? undefined : pool[0];
    if (best) { const same = best.id === u.lead; u.lead = best.id; if (!same && (old || u.fights || u.kind)) note(sim, u, `${fullName(best)} toma el mando${why && ' ' + why}${old?.dead ? `, tras la muerte de ${fullName(old)}` : ''}.`); } else u.lead = 0;
  }
  if (u.lead) taken.add(u.lead); if (u.kind) { staff(sim, u, pool); return; }
  const rest = pool.filter((p) => p.id !== u.lead && !taken.has(p.id)); if (!rest.some((p) => p.id === u.aide)) u.aide = rest.reduce<Person | undefined>((a, b) => (!a || b.rank * 60 + b.skills[S.LEAD] > a.rank * 60 + a.skills[S.LEAD] ? b : a), undefined)?.id ?? 0;
  const r2 = rest.filter((p) => p.id !== u.aide); if (!r2.some((p) => p.id === u.sign)) u.sign = r2.reduce<Person | undefined>((a, b) => (!a || b.pers[P.COU] + b.loyal * 0.5 > a.pers[P.COU] + a.loyal * 0.5 ? b : a), undefined)?.id ?? 0;
}
export const STAFF = ['Explorador mayor', 'Intendente', 'Ingeniero', 'Médico'] as const;
function staff(sim: Sim, u: Unit, pool: Person[]): void {
  if (u.staff.length && u.staff.every((id) => !id || pool.some((p) => p.id === id))) return; const used = new Set<number>([u.lead]), by = (f: (p: Person) => number) => { let b: Person | undefined, bv = -1e9; for (const p of pool) if (!used.has(p.id)) { const v = f(p); if (v > bv) { bv = v; b = p; } } if (b) used.add(b.id); return b?.id ?? 0; };
  const T = new Map(pool.map((p) => [p, talents(sim, p)])); u.staff = [by((p) => T.get(p)![TAL.REC]), by((p) => T.get(p)![TAL.LOG]), by((p) => p.skills[S.CRAFT] + p.skills[S.LORE] * 0.5), by((p) => (p.xp['médico'] ?? 0) + (p.sk?.medicina ?? 0) * 3 + p.skills[S.LORE])];
}

/** Mensual: altas, bajas, mandos, escalones y entrenamiento de las unidades del reino. */
export function unitsMonth(sim: Sim, k: Kingdom): void {
  const setts = sim.livingSetts(k.id), U = living(sim, k.id), d = docOf(k);
  for (const u of U) {
    const s = sim.sett(u.set); if (s && !s.dead && s.kingdom !== k.id && s.kingdom && !u.army && !u.kind && !(s.conquered && sim.tick - s.conquered < 30)) { const o = sim.king(s.kingdom); if (o && !o.dead) { u.kingdom = o.id; u.up = 0; note(sim, u, `Cambia de bandera junto con ${s.name}: ahora sirve a ${o.name}.`); continue; } }
    if (!s || s.kingdom !== k.id) { const to = sim.sett(k.capital); if (!to) { dissolve(sim, u, 'Se dispersa: ya no hay reino que la sostenga.'); continue; } if (u.army || u.kind || u.men.some((id) => sim.person(id))) { u.set = to.id; if (!u.kind) note(sim, u, `Pierde su plaza y pasa a ${to.name}.`); } else dissolve(sim, u, 'Se disuelve al caer su plaza.'); }
    if (!u.kind && !u.levy) u.men = u.men.filter((id) => { const p = sim.person(id), ok = p && !p.dead && (p.army ? p.army === u.army : p.job === 'soldado') && sim.kingOf(p) === k; if (!ok) sim.squad.delete(id); return ok; });
    else if (u.corps === 'reserva' && !u.army) u.men = u.men.filter((id) => { const p = sim.person(id), ok = !!p && !p.dead && !!p.res && p.set === u.set; if (!ok) sim.squad.delete(id); return ok; });
    else if (u.levy && !u.army && u.men.length) { for (const id of u.men) sim.squad.delete(id); u.men = []; }
    if (u.subs.length) { u.subs = u.subs.filter((id) => u.men.includes(id)); if (!u.subs.length) u.sub = ''; }
  }
  for (const s of setts) {
    corpsUnits(sim, k, s, U); const pros = garrison(sim, k, s), L = U.filter((u) => !u.dead && !u.kind && !u.levy && !u.corps && u.set === s.id), loose = pros.filter((p) => !sim.squad.get(p.id) && !p.army && !p.oath).sort((a, b) => b.rank - a.rank || a.id - b.id);
    let horses = spareMounts(sim, k); const takes = (q: Unit, p: Person): boolean => { const r = ROLE[q.role]; return r?.unit === 2 ? canRide(p) && horses > 0 : r?.unit !== 1 || canShoot(p); };
    for (const p of loose) {
      let u: Unit | undefined = L.filter((q) => q.men.length < SIZE.cent && !q.army && takes(q, p)).sort((a, b) => a.men.length - b.men.length || a.id - b.id)[0];
      if (!u) { if (L.length && loose.length - loose.indexOf(p) < 4) break; if (!L.length && pros.length < 3) break; u = raise(sim, k, 0, s, roleFor(sim, k, undefined, s)); L.push(u); U.push(u); } enrol(sim, u, p); if (ROLE[u.role]?.unit === 2) horses--;
    }
    parts(sim, k, s, L, U);
    // Lo que queda de una centuria deshecha completa a otra de la misma plaza.
    const small = L.filter((u) => !u.army && u.men.length < 4); for (const u of small) { const to = L.find((q) => q !== u && !q.dead && !q.army && q.men.length >= 4 && q.men.length + u.men.length <= SIZE.cent); if (to) { for (const id of [...u.men]) enrol(sim, to, sim.person(id)!); dissolve(sim, u, `Se disuelve: los que quedaban pasan a ${to.name}.`); } else if (!u.men.length) dissolve(sim, u, 'Se disuelve: no le queda nadie.'); }
  }
  shifts(sim, k); tiers(sim, k); const taken = new Set<number>(), all = living(sim, k.id); for (const u of [...all].sort((a, b) => b.kind - a.kind || a.id - b.id)) if (!u.army || u.kind) { command(sim, k, u, taken, u.kind ? soldiersOf(sim, u) : undefined); if (u.subs.includes(u.lead)) u.subs = u.subs.filter((id) => id !== u.lead); } /* Quien manda va adelante, con el cuerpo principal. */
  // Ascenso: la unidad de infantería que más ganó pasa a ser la de los campeones. Una sola, y sólo donde hay con quién compararla.
  { const l = all.filter((u) => !u.kind && !u.levy && !u.army && !u.corps); if (l.length >= 3 && !l.some((u) => u.role === 'campeones')) { const u = l.filter((q) => q.wins >= 3 && q.xp >= 60 && ROLE[q.role]?.unit === 0).sort((a, b) => b.wins - a.wins || b.xp - a.xp || a.id - b.id)[0]; if (u) { note(sim, u, `Ganó ${u.wins} batallas: desde hoy va adelante de todos, con paga de campeones.`); u.role = 'campeones'; u.rep = clamp(u.rep + 10); } } }
  const paid = purse(sim, k) > 0 ? 1 : 0.7, law = has(k, 'instruccion') ? 10 : 0; for (const u of all) if (!u.kind && !u.army) drill(sim, k, u, d, paid, law);
  for (const u of all) if (u.kind) { const l = cents(sim, u), n = l.length || 1; u.xp = l.reduce((a, c) => a + c.xp, 0) / n; u.disc = l.reduce((a, c) => a + c.disc, 0) / n; u.coh = l.reduce((a, c) => a + c.coh, 0) / n; u.mor = l.reduce((a, c) => a + c.mor, 0) / n; u.rep = Math.max(u.rep, l.reduce((a, c) => a + c.rep, 0) / n); }
  prune(sim);
}
/** Compañías mixtas: suman tiradores mientras son chicas y se separan en dos cuando cada mitad se sostiene sola. */
function parts(sim: Sim, k: Kingdom, s: Settlement, L: Unit[], U: Unit[]): void {
  const pros = living(sim, k.id).filter((u) => !u.kind && !u.levy && !u.corps), want = wants(sim, k, s, cosmosOf(sim, k));
  for (const u of [...L]) {
    if (u.dead || u.army || u.shift) continue; const l = u.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead);
    if (u.sub && u.subs.length >= 5 && l.length - u.subs.length >= 7) { const v = raise(sim, k, 0, s, u.sub), go = [...u.subs]; note(sim, u, `Creció tanto que se parte en dos: ${go.length} ${ROLE[u.sub].name.toLowerCase()} forman aparte.`); for (const id of go) { const p = sim.person(id); if (p) enrol(sim, v, p); } v.xp = u.xp; v.disc = u.disc; v.coh = u.coh * 0.8; v.fresh = 0; v.trad = u.trad.filter((q) => q === 'veterana'); note(sim, v, `Se separa de ${u.name}, con la que peleó codo a codo.`); u.sub = ''; u.subs = []; L.push(v); U.push(v); pros.push(v); continue; }
    if (l.length < 5) continue; const id = u.sub && u.subs.length ? u.sub : mateFor(sim, k, u, s, want, headcount(pros)); if (id && blend(u, l, id)) note(sim, u, `Suma ${ROLE[id].name.toLowerCase()}: desde ahora es una compañía mixta.`);
  }
  for (const u of U) if (!u.dead && !u.army && (u.corps === 'mesnada' || u.corps === 'reserva') && u.set === s.id && u.men.length >= 5) { const l = u.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead); blend(u, l, u.sub || (want.has('arqueros') ? 'arqueros' : 'cazadores')); }
  // El arma del puesto también en el cuartel: quien tira practica con el arco.
  for (const u of L) if (!u.dead && !u.army) for (const id of u.men) { const p = sim.person(id); if (p && !p.army) p.unit = ROLE[classIn(u, id)]?.unit === 1 ? 1 : 0; }
}
/** Por qué una unidad no puede reconvertirse; '' si puede. Cuesta oro, y a una con historia le lleva más. */
export const shiftCost = (u: Unit): { gold: number; days: number } => ({ gold: Math.round(u.men.length * 0.12 * 10) / 10, days: Math.round(60 + u.xp * 0.9) });
export function startShift(sim: Sim, k: Kingdom, u: Unit, to: string, why: string): boolean {
  const c = shiftCost(u), l = soldiersOf(sim, u); if (u.shift || u.army || u.dead || !l.length || u.role === to || purse(sim, k) < c.gold || !disburse(sim, k, l, c.gold / l.length, 'reconversión de tropa')) return false;
  u.shift = { to, until: sim.tick + c.days }; u.disc = clamp(u.disc - 6); note(sim, u, `Empieza a aprender otro oficio de armas, ${ROLE[to].name.toLowerCase()}: ${why}.`); return true;
}
function shifts(sim: Sim, k: Kingdom): void {
  const l = living(sim, k.id).filter((u) => !u.kind && !u.levy && !u.corps); let busy = false;
  for (const u of l) if (u.shift) { if (sim.tick < u.shift.until || u.army) { busy = true; continue; } const was = ROLE[u.role].name.toLowerCase(); u.role = u.shift.to; u.shift = null; u.disc = clamp(u.disc - 6); u.coh = clamp(u.coh - 6); if (u.sub === u.role) { u.sub = ''; u.subs = []; } note(sim, u, `Cambia de armas: eran ${was} y ahora son ${ROLE[u.role].name.toLowerCase()}.`); }
  // Si sobra mucho de una clase y falta otra, una unidad se reconvierte.
  if (busy || l.length < 2 || !sim.rng.chance(0.2)) return; const h = headcount(l), all = [...h.values()].reduce((a, b) => a + b, 0), s = sim.sett(k.capital), want = wants(sim, k, s, cosmosOf(sim, k), stable(sim, k)); if (all < 10) return;
  const over = l.filter((u) => !u.army).map((u) => [u, (h.get(baseRole(u.role)) ?? 0) / all - (want.get(baseRole(u.role)) ?? 0)] as const).filter(([, v]) => v > 0.2).sort((a, b) => b[1] - a[1] || a[0].fights - b[0].fights || a[0].id - b[0].id)[0]; if (!over) return;
  const u = over[0], men = soldiersOf(sim, u), need = lacking(want, h, (r) => (r.unit === 2 ? men.filter(canRide).length >= men.length * 0.8 && spareMounts(sim, k) >= men.length : r.unit !== 1 || men.filter(canShoot).length >= men.length * 0.8), 0); if (need.id && need.gap > 0.1) startShift(sim, k, u, kinRole(sim, k, need.id, l), 'sobraba gente de su clase y faltaba de la otra');
}
function drill(sim: Sim, k: Kingdom, u: Unit, d: Doctrine, paid: number, law: number): void {
  const p = sim.person(u.lead), t = p ? talents(sim, p) : null; if (u.levy) { u.disc += ((u.corps === 'reserva' ? 34 : 22) + law - u.disc) * 0.05; u.coh = Math.max(20, u.coh - 0.4); u.xp = Math.max(4, u.xp - 0.25); u.mor += (58 - u.mor) * 0.2; u.fat = 0; return; }
  const goal = Math.min(d.drill + law * 0.5, 30 + (t ? t[TAL.DIS] * 0.5 : 0) + d.drill * 0.35 + u.xp * 0.15 + law) * paid; u.disc = clamp(u.disc + (goal - u.disc) * 0.06); u.coh = clamp(u.coh + (Math.min(92, 45 + u.xp * 0.5) - u.coh) * 0.05); if (u.xp < 26 + law) u.xp += 0.5; u.mor += (60 + (k.legit - 50) * 0.15 - u.mor) * 0.2; u.fat = 0;
}
/** Arma cohortes con las centurias y legiones con las cohortes, sin deshacer lo que ya existe. */
function tiers(sim: Sim, k: Kingdom): void {
  const seat = sim.sett(k.capital); if (!seat) return;
  for (const kind of [1, 2] as const) {
    const sub = living(sim, k.id).filter((u) => u.kind === kind - 1), size = kind === 1 ? SIZE.coh : SIZE.leg, ups = living(sim, k.id).filter((u) => u.kind === kind), room = new Map(ups.map((u) => [u.id, 0]));
    for (const u of sub) { if (u.up && room.has(u.up)) room.set(u.up, room.get(u.up)! + 1); else u.up = 0; }
    const want = sub.length >= 2 ? Math.ceil(sub.length / size) : 0; let full = ups.filter((u) => room.get(u.id)).length; const orphans = sub.filter((u) => !u.up).sort((a, b) => a.set - b.set || a.id - b.id);
    for (const u of orphans) { let q: Unit | undefined = ups.filter((c) => !c.dead && (room.get(c.id) ?? 0) < size).sort((a, b) => +(b.set === u.set) - +(a.set === u.set) || a.id - b.id)[0]; if (!q && full < want) { q = raise(sim, k, kind, sim.sett(u.set) ?? seat, ''); ups.push(q); room.set(q.id, 0); full++; } if (q) { u.up = q.id; room.set(q.id, room.get(q.id)! + 1); } }
    for (const q of ups) if (!room.get(q.id) || !want) { for (const u of sub) if (u.up === q.id) u.up = 0; dissolve(sim, q, 'Se disuelve: no le quedan tropas a las que mandar.'); }
  }
}
/** Las unidades desaparecidas que hicieron historia quedan; las demás se olvidan. */
function prune(sim: Sim): void { const l = sim.st.units; if (l.length < 400) return; const old = l.filter((u) => u.dead).sort((a, b) => a.fights + a.trad.length * 3 - b.fights - b.trad.length * 3 || a.id - b.id).slice(0, l.length - 320), cut = new Set(old.map((u) => u.id)); sim.st.units = l.filter((u) => !cut.has(u.id)); for (const id of cut) sim.units.delete(id); }

// ------------------------------------------------------------------ en campaña
/** Reparte a quienes marchan en sus unidades: la tropa de carrera va con la suya y los vecinos, con la milicia de su pueblo. */
export function deploy(sim: Sim, a: Army, k: Kingdom, men: Person[], riders?: Set<Person>): void {
  const mine: Unit[] = [], odd: Person[] = [], join = new Set<Unit>(); for (const u of living(sim, k.id)) if (u.army === a.id && !u.kind) mine.push(u);
  for (const p of men) {
    let u = sim.squad.get(p.id); if (u && (u.dead || u.kingdom !== k.id)) { u.men = u.men.filter((id) => id !== p.id); sim.squad.delete(p.id); u = undefined; } if (u && u.army === a.id) continue; if (u && !u.levy && !u.army) { u.army = a.id; mine.push(u); join.add(u); continue; }
    if (u?.corps === 'reserva' && !u.army && p.res && u.set === p.set) { u.army = a.id; mine.push(u); join.add(u); continue; }
    if (p.job === 'soldado' && sim.kingOf(p) === k && !u) { odd.push(p); continue; } if (p.id === a.general && p.job !== 'soldado') continue; odd.push(p);
  }
  const crowd = new Map<string, number>(), folk = new Map<number, string>(); for (const p of odd) if (p.job !== 'soldado' && !p.band && sim.kingOf(p) === k) { const r = riders?.has(p) ? 'cab_ligera' : folkRole(sim, k, p); folk.set(p.id, r); crowd.set(`${p.set}${r}`, (crowd.get(`${p.set}${r}`) ?? 0) + 1); }
  for (const p of odd) {
    const band = bandOf(sim, p.band); if (band && band.boss === k.id) { let u = mine.find((q) => q.corps === 'banda' && q.own === band.id); const s = sim.sett(a.from) ?? sim.sett(k.capital); if (!s) continue; if (!u) { u = raise(sim, k, 0, s, 'mercenarios', true); u.corps = 'banda'; u.own = band.id; u.name = band.name[0].toUpperCase() + band.name.slice(1); u.army = a.id; mine.push(u); join.add(u); } enrol(sim, u, p); u.xp = band.xp; u.disc = band.disc; u.coh = band.coh; u.lead ||= band.lead; continue; }
    const own = sim.kingOf(p) === k, s = sim.sett(own ? p.set : a.from) ?? sim.sett(k.capital); if (!s) continue; const role = !own ? 'mercenarios' : p.job !== 'soldado' && p.civ === 0 && p.set && mine.some((u) => u.role === 'auxiliares') ? 'auxiliares' : (crowd.get(`${p.set}${folk.get(p.id)}`) ?? 0) >= 4 ? folk.get(p.id)! : 'milicia', levy = p.job !== 'soldado' || !own;
    let u = mine.find((q) => q.levy === levy && (levy ? q.role === role : true) && !q.corps && q.set === s.id && q.men.length < SIZE.cent) ?? (levy ? living(sim, k.id).find((q) => q.levy && !q.kind && q.role === role && !q.army && q.set === s.id) : undefined) ?? (men.length < 16 ? mine[0] : undefined);
    if (!u) { u = raise(sim, k, 0, s, levy ? role : roleFor(sim, k), levy); if (role === 'mercenarios') { u.name = `Compañía franca de ${s.name}`; u.disc = 45; u.coh = 40; } } if (u.army !== a.id) { u.army = a.id; mine.push(u); join.add(u); } enrol(sim, u, p);
  }
  // Los vecinos también vienen mezclados: quien caza trae su arco y va detrás de las lanzas.
  for (const u of mine) if (u.levy && u.corps !== 'banda' && ROLE[u.role]?.unit === 0) { const l = present(sim, u), n = l.filter((p) => p.job === 'cazador' || (p.sk?.arcos ?? 0) > 12 || ranged(p)).length; if (n >= 2 || l.length >= 8) blend(u, l, u.sub || 'cazadores'); }
  const taken = new Set<number>([a.general]); tiers(sim, k); for (const u of join) { u.n0 = present(sim, u).length; u.mor = clamp(u.mor * 0.4 + a.morale * 0.6); u.ord = clamp(40 + u.disc * 0.5); u.form = 5; u.cmd = u.next = null; } for (const u of mine) command(sim, k, u, taken, present(sim, u));
}
/** En campaña: quien falta deja su lugar, quien se suma encuentra uno, y si cae un jefe lo reemplaza el siguiente. */
export function keepUnits(sim: Sim, a: Army, k: Kingdom): Unit[] {
  const mine: Unit[] = []; for (const u of sim.st.units) if (u.army === a.id && !u.kind && !u.dead) {
    if (u.men.some((id) => { const p = sim.person(id); return !p || p.dead || (u.levy && p.army !== a.id); })) u.men = u.men.filter((id) => { const p = sim.person(id), ok = !!p && !p.dead && (!u.levy || p.army === a.id); if (!ok) sim.squad.delete(id); return ok; }); if (u.subs.length) u.subs = u.subs.filter((id) => u.men.includes(id));
    const l = present(sim, u); if (!l.length) { fallen(sim, u); continue; } mine.push(u);
    if (!l.some((p) => p.id === u.lead)) { const old = sim.anyone(u.lead); u.leadFix = false; const next = l.find((p) => p.id === u.aide) ?? l.reduce((x, y) => (y.rank * 60 + y.skills[S.LEAD] > x.rank * 60 + x.skills[S.LEAD] ? y : x)); u.lead = next.id; if (u.aide === next.id) u.aide = 0; if (old?.dead && old.dead >= sim.tick - 2) { u.mor = clamp(u.mor - 8 + u.disc * 0.05); u.ord = clamp(u.ord - 18 + u.disc * 0.1); note(sim, u, `Cae ${fullName(old)} al frente de los suyos; ${old.sex ? 'lo' : 'la'} reemplaza ${fullName(next)}.`); } }
    if (!l.some((p) => p.id === u.aide) || !l.some((p) => p.id === u.sign)) command(sim, k, u, new Set([a.general]), l);
  }
  return mine;
}
function fallen(sim: Sim, u: Unit): void { const n = u.men.length; u.army = 0; u.cmd = u.next = null; if (u.levy) { u.men = []; u.subs = []; u.sub = ''; return; } if (!n) { sim.log('batalla', `${u.name} deja de existir: cayó hasta el último.`, 2, { k: [u.kingdom], set: u.set }); dissolve(sim, u, 'Aniquilada: no volvió nadie.'); } }
export function stand(sim: Sim, a: Army): void { for (const u of sim.st.units) if (u.army === a.id) { const l = present(sim, u).length; u.army = 0; u.cmd = u.next = null; u.fat = 0; if (l && u.n0 && u.fights) { const gone = u.n0 - l; if (gone > 0) note(sim, u, `Vuelve a casa con ${gone} ${gone === 1 ? 'baja' : 'bajas'} en la campaña.`); } if (u.levy && u.corps !== 'reserva') { for (const id of u.men) if (sim.squad.get(id) === u) sim.squad.delete(id); u.men = []; u.subs = []; u.sub = ''; if (u.corps === 'banda') { debrief(sim, u); dissolve(sim, u, 'Vuelve a ser su propia compañía.'); } } u.n0 = 0; } }

/** Escalones por encima de una centuria: cohorte y legión. */
export const chainOf = (sim: Sim, u: Unit): Unit[] => { const c = sim.units.get(u.up), l = c && sim.units.get(c.up); return [c, l].filter((q): q is Unit => !!q && !q.dead); };
/** A quién responde alguien en campaña: jefe de escuadra, centurión, prefecto, legado y general. Siempre sube de escalón, así nadie queda en un círculo. */
export function above(sim: Sim, a: Army, id: number): number {
  const u = sim.squad.get(id); if (!u || u.army !== a.id || id === a.general) return a.general; const here = (q: number) => { const p = sim.person(q); return !!p && p.army === a.id; }, ups = chainOf(sim, u); let lvl = u.lead === id ? 0 : -1; for (const q of ups) if (q.lead === id) lvl = q.kind;
  if (lvl < 0 && here(u.lead)) { const l = u.men, i = l.indexOf(id), from = i - (i % SIZE.squad); let b = 0, bv = -1; for (let n = from; n < Math.min(l.length, from + SIZE.squad); n++) { const p = sim.person(l[n]); if (!p || p.army !== a.id || p.id === u.lead || p.id === a.general) continue; const v = (p.id === u.aide ? 5000 : 0) + p.rank * 1000 + p.skills[S.LEAD]; if (v > bv) { bv = v; b = p.id; } } return b && b !== id ? b : u.lead; }
  for (const q of ups) if (q.kind > lvl && q.lead && q.lead !== id && here(q.lead)) return q.lead; return a.general;
}
/** Qué manda alguien, con el nombre que le da su cultura. */
export function postOf(sim: Sim, p: Person): { unit: Unit; title: string } | undefined {
  const u = sim.squad.get(p.id); if (!u) return; const L = ladderOf(sim, sim.king(u.kingdom)); for (const q of chainOf(sim, u).reverse()) { if (q.lead === p.id) return { unit: q, title: L.heads[q.kind + 1] }; const i = q.staff.indexOf(p.id); if (i >= 0) return { unit: q, title: STAFF[i].toLowerCase() }; }
  if (u.lead === p.id) return { unit: u, title: L.heads[1] }; if (u.aide === p.id) return { unit: u, title: L.aide }; if (u.sign === p.id) return { unit: u, title: L.sign }; const i = u.men.indexOf(p.id); return { unit: u, title: i % SIZE.squad === 0 && i ? L.heads[0] : 'soldado' };
}

/** Le da a cada uno el arma que pide su clase de tropa, si el reino la sabe hacer. */
export function outfit(sim: Sim, k: Kingdom, p: Person, u: Unit | undefined): void {
  const cls = u && ROLE[classIn(u, p.id)], fam = cls && (FIXED[cls.id] ?? FIXED[baseRole(cls.id)]); if (!u || !cls) return; if (!p.weapon || !fam) return match(p, cls); const c = cosmosOf(sim, k), right = (i: number) => fam.includes(ARMS[i].fam) && (p.unit !== 2 || ARMS[i].reach < 2 || ARMS[i].reach > 2);
  // Quien ya trae de su pueblo algo que sirve para el puesto lo conserva; si no, se busca en el arsenal de su cultura y recién después en lo común.
  if (right(p.arm) && ARMS[p.arm].id !== 'garrote') { if (ARMS[p.arm].two) p.shield = 0; return; } const mine = arsenalOf(sim, p, k).filter(right); if (mine.length) { p.arm = mine[p.id % mine.length]; if (ARMS[p.arm].two) p.shield = 0; return; }
  for (const id of cls.arms) { const w = ARMS[A[id]]; if ((w.tech && !hasTech(k, w.tech)) || (w.cult && w.cult !== c)) continue; if ((p.unit === 1) !== (w.reach > 2) && p.unit !== 2) continue; p.arm = A[id]; if (w.two) p.shield = 0; return; }
  match(p, cls);
}
/** Última palabra: nadie forma entre los tiradores con una lanza ni en la fila con un arco. Es la misma arma del depósito, cambiada por la del puesto. */
function match(p: Person, r: Role): void { if (armed(r, p)) return; p.arm = r.unit === 1 ? A.arco : p.weapon ? A.lanza : A.garrote; if (ARMS[p.arm].two) p.shield = 0; }
/** Clases de tropa que piden una familia de armas. */
const FIXED: Record<string, Fam[]> = { lanceros: ['lanza', 'asta'], piqueros: ['asta'], hostigadores: ['honda', 'jabalina', 'arco'], cazadores: ['arco', 'honda'], arqueros: ['arco', 'honda'], ballesteros: ['ballesta'], cab_ligera: ['lanza', 'espada', 'hacha'], cab_arquera: ['arco'], carros: ['lanza', 'arco', 'jabalina'], hacheros: ['hacha'], honderos: ['honda'], mazos: ['maza', 'martillo', 'hacha'], embestidores: ['hacha', 'maza', 'martillo'], galope: ['lanza', 'arco'], alados: ['jabalina', 'arco', 'honda'], cienagueros: ['jabalina', 'honda', 'arco', 'lanza'], tramperos: ['honda', 'arco'], ojeadores: ['honda', 'arco'], bloques: ['maza', 'martillo'], rompelineas: ['hacha', 'espada'] };
