import { setJob, foodYears } from '../economy/labor';
import { has } from '../law/legal';
import { garrison } from '../politics/command';
import { threat } from '../politics/defense';
import { onBorder } from '../law/empire';
import { canHost, relief, trouble } from '../politics/order';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Oath, type Person, type Settlement, type Unit } from '../sim/state';
import { PEOPLE } from '../culture/peoples';
import { disburse, purse } from './chest';
import { drilled, fit, society } from './service';
import { clamp, cosmosOf, dissolve, enrol, note, raise } from './units';

/**
 * Tropas que no son del montón: la mesnada que come de una casa, la orden que vive del diezmo, la guardia que se debe a quien gobierna
 * y la guarnición destacada en una plaza de frontera. Cada una existe mientras alguien la pague, y es de quien la paga.
 */
export const CORPS: Record<Oath['k'], { role: string; name: (sim: Sim, k: Kingdom, s: Settlement, to: number) => string; pay: string }> = {
  mesnada: { role: 'mesnaderos', name: (sim, _k, s, to) => `Mesnada de ${houseName(sim, to) || s.name}`, pay: 'las arcas de su casa' }, orden: { role: 'orden', name: (_s, _k, s) => `Orden de ${s.name}`, pay: 'el diezmo del templo' },
  real: { role: 'real', name: (_s, k) => `Guardia de ${k.gov === 'republica' || k.gov === 'democracia' || k.gov === 'ciudad-estado' ? 'la magistratura' : 'palacio'}`, pay: 'el tesoro del reino' }, plaza: { role: '', name: (_s, _k, s) => `Guarnición destacada en ${s.name}`, pay: 'el fisco' },
};
const houseName = (sim: Sim, id: number): string => { const h = sim.st.houses.find((q) => q.id === id); return h ? `la casa ${h.name}` : ''; };
/** Monedas por mes y por persona. */
export const KEEP_PAY = 0.02;
export const swear = (sim: Sim, p: Person, k: Oath['k'], to: number, from?: number): void => { p.oath = from ? { k, to, from } : { k, to }; if (p.job !== 'soldado') setJob(sim, p, 'soldado'); const u = sim.squad.get(p.id); if (u && !u.army) { u.men = u.men.filter((id) => id !== p.id); sim.squad.delete(p.id); } };
export const unswear = (p: Person): void => { p.oath = undefined; };
const sworn = (sim: Sim, s: Settlement, k: Oath['k'], to: number): Person[] => sim.mem(s.id).filter((p) => !p.dead && p.oath?.k === k && p.oath.to === to);
/** Vecinos sin oficio fijo que aceptarían vivir de las armas. */
const takers = (sim: Sim, s: Settlement, n: number): Person[] => sim.mem(s.id).filter((p) => fit(sim, p) && !p.army && !p.oath && !p.band && !p.fix && !p.party && !p.office && !p.magic && p.pers[P.COU] > 42 && (p.job === 'ninguno' || p.job === 'cazador' || p.job === 'leñador' || p.job === 'agricultor') && p.id !== (sim.st.player?.id ?? -1)).sort((a, b) => drilled(b) + b.pers[P.COU] + b.skills[S.COMBAT] - (b.job === 'agricultor' ? 25 : 0) - drilled(a) - a.pers[P.COU] - a.skills[S.COMBAT] + (a.job === 'agricultor' ? 25 : 0) || a.id - b.id).slice(0, n);

/** Mensual: quién sostiene gente propia, a cuánta y si le alcanza para seguir. */
export function corpsMonth(sim: Sim, k: Kingdom): void {
  const setts = sim.livingSetts(k.id), soc = society(sim, k), way = PEOPLE[cosmosOf(sim, k)]?.way, cap = sim.sett(k.capital);
  for (const s of setts) {
    const calm = foodYears(s) > 0.6 && s.hungry < 5;
    // Casas con hombres de armas. Más allá de lo que pueden pagar tres meses, no toman a nadie.
    for (const h of sim.st.houses) if (h.seat === s.id && !h.dead) {
      const l = sworn(sim, s, 'mesnada', h.id), head = sim.person(h.head), ok = soc === 'senorial' && !!head && !head.dead && sim.kingOf(head) === k, can = ok ? Math.min(10, Math.ceil(s.adults * 0.12), Math.floor(h.gold / (KEEP_PAY * 6))) : 0; let paid = 0;
      for (const p of l) { if (ok && h.gold >= KEEP_PAY && paid < Math.max(can, 3)) { h.gold -= KEEP_PAY; p.gold += KEEP_PAY; p.unpaid = 0; paid++; if (head) p.boss = head.id; p.loyal = clamp(p.loyal + (k.ruler && head && sim.person(k.ruler)?.house === h.id ? 0.3 : 0)); } else if (!p.army) { unswear(p); setJob(sim, p, 'ninguno'); } }
      if (ok && calm && l.length < can && (l.length || can >= 3)) { const add = takers(sim, s, Math.min(can - l.length, l.length ? 1 : 3)); if (l.length + add.length >= 3) { for (const p of add) { swear(sim, p, 'mesnada', h.id); sim.bio(p, `Entró al servicio de armas de la casa ${h.name}.`); } if (!l.length) sim.log('guerra', `La casa ${h.name} sostiene desde ahora su propia gente de armas en ${s.name}: ${add.length} por el momento.`, 1, { set: s.id, k: [k.id], who: head ? [head.id] : [] }); } }
    }
    // Una orden de armas: hace falta un templo rico y una fe o una costumbre que la bendiga.
    const holy = k.gov === 'teocracia' || way === 'orden' || sim.religion(s.religion)?.virtue === 'guerra', ol = sworn(sim, s, 'orden', s.religion), oc = holy ? Math.min(12, Math.floor(s.adults * 0.12), Math.floor(s.tithe / 1.2)) : 0; let fed = 0;
    for (const p of sim.mem(s.id)) if (p.oath?.k === 'orden' && !p.dead) { if (holy && p.oath.to === s.religion && s.tithe >= 0.17) { s.tithe -= 0.17; p.grain += 0.17; p.unpaid = 0; fed++; } else if (!p.army) { unswear(p); setJob(sim, p, 'ninguno'); } }
    if (calm && fed < oc && (fed || oc >= 3)) { const add = takers(sim, s, fed ? 1 : 3).filter((p) => p.religion === s.religion && p.pers[P.PIE] > 45); if (ol.length + add.length >= 3) { for (const p of add) { swear(sim, p, 'orden', s.religion); sim.bio(p, 'Hizo votos en una orden de armas.'); } if (!ol.length) sim.log('guerra', `Nace una orden de armas en ${s.name}: ${add.length} hacen votos y viven del diezmo.`, 2, { set: s.id, k: [k.id] }); } }
  }
  if (cap) palace(sim, k, cap); posting(sim, k, setts, cap); relief(sim, k, setts);
}
/** La guardia de quien gobierna: los mejores y más leales de la capital, con paga aparte. */
function palace(sim: Sim, k: Kingdom, cap: Settlement): void {
  const pros = garrison(sim, k, cap).filter((p) => p.oath?.k !== 'mesnada' && p.oath?.k !== 'orden'), l = pros.filter((p) => p.oath?.k === 'real'), fund = purse(sim, k), max = fund > 1.5 && pros.length >= 4 ? Math.min(12, Math.max(3, Math.round(pros.length * 0.25)), Math.floor(fund / (KEEP_PAY * 12))) : 0; let n = 0;
  for (const p of l) if (n < max || p.army) { const c = disburse(sim, k, [p], KEEP_PAY, 'guardia propia'); p.loyal = clamp(p.loyal + (c ? 0.4 : -1)); n++; } else unswear(p);
  for (const p of sim.mem(cap.id)) if (p.oath?.k === 'real' && !l.includes(p)) unswear(p); if (n < max) for (const p of pros.filter((q) => !q.oath && !q.army && q.loyal > 45 && !q.rank).sort((a, b) => b.loyal + b.skills[S.COMBAT] - a.loyal - a.skills[S.COMBAT] || a.id - b.id).slice(0, max - n)) if (max >= 3) { swear(sim, p, 'real', k.id); sim.bio(p, `Entró en la guardia de ${k.name}.`); }
}
/** Refuerza la frontera con gente de la capital, y la trae de vuelta cuando el peligro pasa o no hay con qué mantenerla. */
export function posting(sim: Sim, k: Kingdom, setts: Settlement[], cap: Settlement | undefined): void {
  if (!cap || setts.length < 2) return; const need = new Map(setts.map((s) => [s, s === cap ? 0 : threat(sim, s, k) * (onBorder(sim, s) ? 1 : 0.6) * (s.walls > 0 ? 1.1 : 1) * Math.min(1.3, 0.5 + s.pop / 60)]));
  for (const s of setts) { const l = sim.mem(s.id).filter((p) => p.oath?.k === 'plaza' && !p.dead && !p.army); if (l.length && ((need.get(s)! < 0.18 && trouble(sim, s) < 0.1) || (s === cap && trouble(sim, s) < 0.1) || !canHost(s))) { const back = new Map<Settlement, number>(); for (const p of l) { const o = sim.sett(p.oath!.from ?? 0), t = o && o.kingdom === k.id ? o : cap; unswear(p); if (t !== s) { move(p, t); back.set(t, (back.get(t) ?? 0) + 1); } } for (const [t, n] of back) sim.log('guerra', `${n === 1 ? 'Un soldado destacado' : `${n} soldados destacados`} en ${s.name} ${n === 1 ? 'vuelve' : 'vuelven'} a ${t.name}.`, 1, { set: s.id, k: [k.id] }); } }
  if (sim.tick - cap.alarm < 40 || !sim.rng.chance(0.3)) return; const free = garrison(sim, k, cap).filter((p) => !p.army && !p.oath && !p.rank && !p.spouse); if (garrison(sim, k, cap).length < 7 || free.length < 3) return;
  const t = [...need].filter(([s, v]) => v > 0.34 && foodYears(s) > 0.5 && garrison(sim, k, s).length < Math.max(3, s.adults * 0.12)).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)[0]; if (!t) return; const go = free.slice(0, Math.min(4, Math.floor(free.length * 0.5) + 1)); for (const p of go) { swear(sim, p, 'plaza', t[0].id); move(p, t[0]); } sim.log('guerra', `${k.name} manda ${go.length} soldados de ${cap.name} a reforzar ${t[0].name}.`, 2, { set: t[0].id, k: [k.id] });
}
export function move(p: Person, s: Settlement): void { p.set = s.id; p.home = 0; p.path = null; p.task = { k: 'migrar', x: s.x, y: s.y, ph: 0, t: 0, id: s.id, a: 0, b: 0 }; }

/** Mensual, antes de encuadrar al resto: cada cuerpo tiene su propia unidad. */
export function corpsUnits(sim: Sim, k: Kingdom, s: Settlement, U: Unit[]): void {
  const groups = new Map<string, Person[]>(); for (const p of garrison(sim, k, s)) if (p.oath && !p.army) { const key = `${p.oath.k}:${p.oath.to}`; let l = groups.get(key); if (!l) groups.set(key, (l = [])); l.push(p); }
  for (const u of U) if (!u.dead && !u.kind && u.corps && u.corps !== 'reserva' && u.set === s.id && !u.army) { const l = groups.get(`${u.corps}:${u.own}`); if (l) u.men = u.men.filter((id) => { const ok = l.some((p) => p.id === id); if (!ok) sim.squad.delete(id); return ok; }); else dissolve(sim, u, 'Se deshace: nadie la sostiene.'); }
  for (const [key, l] of groups) { const [c, to] = key.split(':') as [Oath['k'], string]; let u = U.find((q) => !q.dead && !q.kind && q.corps === c && q.own === +to && q.set === s.id); if (!u) { if (l.length < 3 || U.some((q) => !q.dead && q.corps === c && q.own === +to && q.army)) continue; u = raise(sim, k, 0, s, CORPS[c].role || 'lanceros'); u.corps = c; u.own = +to; u.name = CORPS[c].name(sim, k, s, +to); u.log.length = 0; note(sim, u, `Se forma en ${s.name}: la sostiene ${CORPS[c].pay}.`); U.push(u); } if (!u.army) for (const p of l) enrol(sim, u, p); }
}
/** De qué lado cae alguien juramentado cuando otro se alza: la mesnada sigue a su casa y la guardia, a quien gobierna. 0 si no pesa. */
export function oathSide(sim: Sim, k: Kingdom, p: Person, head: Person): 1 | 0 | -1 { const o = p.oath; if (!o) return 0; if (o.k === 'mesnada') { const h = sim.st.houses.find((q) => q.id === o.to), r = sim.person(k.ruler); return h && (h.head === head.id || head.house === h.id) ? 1 : r && r.house === o.to ? -1 : 0; } return o.k === 'real' && p.id !== head.id && p.loyal > 30 ? -1 : 0; }
/** Resumen de quién sostiene tropa propia en el reino. */
export function corpsOf(sim: Sim, k: Kingdom): { k: Oath['k']; n: number }[] { const n = { mesnada: 0, orden: 0, real: 0, plaza: 0 }; for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead && p.oath) n[p.oath.k]++; return (Object.keys(n) as Oath['k'][]).map((q) => ({ k: q, n: n[q] })).filter((q) => q.n); }
/** Por qué hoy no tiene tropa de un tipo. '' si la tiene o la puede tener. */
export function corpsWhy(sim: Sim, k: Kingdom, c: Oath['k']): string {
  if (c === 'mesnada') return society(sim, k) !== 'senorial' ? 'no hay señores con derecho a tener gente de armas' : sim.st.houses.some((h) => !h.dead && h.gold >= KEEP_PAY * 18 && sim.sett(h.seat)?.kingdom === k.id) ? '' : 'ninguna casa junta oro para pagarla'; if (c === 'orden') return sim.livingSetts(k.id).some((s) => k.gov === 'teocracia' || sim.religion(s.religion)?.virtue === 'guerra' || PEOPLE[cosmosOf(sim, k)]?.way === 'orden') ? 'ningún templo tiene diezmo de sobra' : 'su fe no bendice las armas';
  if (c === 'real') return purse(sim, k) <= 1.5 ? 'el tesoro no alcanza para una paga aparte' : 'hay menos de cuatro soldados en la capital'; return has(k, 'autonomia') ? 'cada ciudad se cuida sola' : 'no hay frontera en peligro o faltan soldados en la capital';
}
