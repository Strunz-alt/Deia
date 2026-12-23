import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import { P, R, S, type Army, type Kingdom, type Person, type Settlement } from '../sim/state';
import { LAW } from './catalog';
import { active, eligible, fact, has } from './legal';
import { ballot } from './institutions';

/** Condición de un pueblo recién tomado: su derecho, su gente y su tierra. */
export function onConquest(sim: Sim, win: Kingdom, old: Kingdom, s: Settlement, a: Army, cruel: boolean): void {
  const { rng } = sim; s.judges = []; for (const p of sim.mem(s.id)) if (p.office && p.set === s.id) { p.office = ''; if (p.job === 'juez') p.job = 'ninguno'; } s.mayor = 0;
  s.statute = has(win, 'provincia') ? s.statute ?? active(old).filter((l) => LAW[l.id].branch === 'civil').map((l) => l.id) : null; s.status = has(win, 'provincia') ? 'provincia' : 'propia';
  const civ = has(win, 'ciud_conq') || has(win, 'ciud_universal') ? 1 : 0; for (const p of sim.mem(s.id)) if (!p.dead && p.set === s.id && !p.army) { if (!p.master) p.civ = civ; p.due = 0; p.owe = []; p.jail = p.forced = 0; if (p.task?.k === 'preso') p.task = null; }
  const men = a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead);
  const grain = s.fisc[R.FOOD]; a.food += grain * 0.5; s.fisc[R.FOOD] -= grain * 0.5; const gold = s.fisc[R.GOLD]; s.fisc[R.GOLD] = 0; spoils(win, men, gold);
  if (has(win, 'tierras_conq')) { let n = 0; for (const q of s.parcels) { q.o = n % 3 === 0 && men.length ? men[n % men.length].id : -1; q.by = `conquista de ${win.name}`; q.t = sim.tick; n++; } }
  if (has(win, 'esclav_hered') && men.length) { let n = 0; const home = sim.sett(a.from); for (const p of sim.mem(s.id)) if (!p.dead && p.set === s.id && !p.army && !p.master && sim.adult(p) && rng.chance(cruel ? 0.25 : 0.1)) { const m = rng.chance(0.4) ? undefined : rng.pick(men); p.master = m ? m.id : -1; p.civ = 0; p.office = ''; p.job = 'ninguno'; p.loyal = Math.max(0, p.loyal - 30); n++; if (home) { p.set = home.id; p.home = 0; p.path = null; p.task = { k: 'migrar', x: home.x, y: home.y, ph: 0, t: 0, id: home.id, a: 0, b: 0 }; if (p.spouse) { const q = sim.person(p.spouse); if (q) q.spouse = 0; p.spouse = 0; } } sim.bio(p, `Fue ${p.sex ? 'llevado' : 'llevada'} en cautiverio cuando cayó ${s.name}.`); } if (n) { const e = sim.log('ley', `${win.name} esclaviza a ${n} habitantes de ${s.name}.`, 3, { set: s.id, k: [win.id] }); fact(sim, win, 'gobierno', e.s); } }
}
/** El oro tomado: la mitad a la tropa si hay ley de reparto. */
export function spoils(k: Kingdom, men: Person[], gold: number): void { if (gold <= 0) return; if (has(k, 'botin') && men.length) { for (const p of men) { p.gold += gold * 0.5 / men.length; p.loyal = Math.min(100, p.loyal + 4); } gold *= 0.5; } k.treasury += gold; }

/** Lo que las leyes de territorio aportan a la lealtad de un pueblo. */
export function provincialLoyalty(sim: Sim, k: Kingdom, s: Settlement): number {
  if (s.id === k.capital) return 0; const g = sim.person(s.mayor); return (s.status === 'municipio' ? 12 : 0) + (s.statute && s.status === 'provincia' ? 6 : 0) + (has(k, 'gob_prov') && g ? (g.skills[S.LEAD] - 30) / 5 - (g.loot > 8 ? 8 : 0) : 0) + (has(k, 'integracion') && s.conquered && sim.tick - s.conquered < TPY * 5 ? -5 : 0) + (s.conquered && has(k, 'tributo_somet') ? -6 : 0) + (s.conquered && has(k, 'ciud_conq') ? 5 : 0) + (has(k, 'caminos_mil') ? 2 : 0) + (has(k, 'prohib_secesion') ? -2 : 0);
}
export function provincesYear(sim: Sim, k: Kingdom): void {
  const ruler = sim.person(k.ruler);
  for (const s of sim.livingSetts(k.id)) {
    if (s.id === k.capital) { s.status = 'propia'; s.statute = null; continue; }
    // Integración gradual: cada pocos años una ley local cede ante la del reino.
    if (s.status === 'provincia' && s.statute && sim.rng.chance(has(k, 'integracion') ? 0.6 : 0.25)) { const own = s.statute, mine = active(k).filter((l) => LAW[l.id].branch === 'civil').map((l) => l.id), extra = own.find((id) => !mine.includes(id)), miss = mine.find((id) => !own.includes(id)); if (extra) s.statute = own.filter((id) => id !== extra); else if (miss) s.statute = [...own, miss]; else { s.statute = null; s.status = 'propia'; const e = sim.log('ley', `${s.name} deja de ser provincia: ya se rige por las mismas leyes que el resto de ${k.name}.`, 2, { set: s.id, k: [k.id] }); fact(sim, k, 'gobierno', e.s); } }
    if (has(k, 'autonomia') && s.status !== 'municipio' && s.loyalty > 58 && s.pop > 50) { s.status = 'municipio'; s.statute = null; const e = sim.log('ley', `${s.name} obtiene autonomía municipal dentro de ${k.name}.`, 2, { set: s.id, k: [k.id] }); fact(sim, k, 'gobierno', e.s); }
    const adults = sim.mem(s.id).filter((p) => eligible(sim, p) && !p.army && p.id !== k.ruler && (!p.office || p.id === s.mayor)); if (!adults.length || s.pop < 40) continue; const cur = sim.person(s.mayor), lead = (p: Person) => p.skills[S.LEAD] * 1.4 + p.fame * 0.4 + p.pers[P.AMB] * 0.3; let next: Person | undefined, how = '';
    if (s.status === 'municipio' && (sim.tick / TPY | 0) % 3 === s.id % 3) { const c = [...adults].sort((a, b) => lead(b) - lead(a) || a.id - b.id).slice(0, 3), v = ballot(sim, k, c, adults); next = c[v.indexOf(Math.max(...v))]; how = `Fue ${next.sex ? 'elegido alcalde' : 'elegida alcaldesa'} de ${s.name} con ${Math.max(...v)} votos.`; }
    else if (s.status !== 'municipio' && has(k, 'gob_prov') && ruler && (!cur || cur.loot > 10 || s.loyalty < 30)) { next = [...adults].filter((p) => p !== cur).sort((a, b) => lead(b) + b.loyal * 0.8 + (b.rel.find((r) => r.id === ruler.id)?.v ?? 0) * 0.4 - lead(a) - a.loyal * 0.8 - (a.rel.find((r) => r.id === ruler.id)?.v ?? 0) * 0.4 || a.id - b.id)[0]; if (next) how = `${fullName(ruler)} le confió el gobierno de ${s.name}.`; }
    if (next && next !== cur) { s.mayor = next.id; next.fame += 5; sim.bio(next, how); }
  }
}
/** ¿El pueblo linda con otro reino? */
export const onBorder = (sim: Sim, s: Settlement): boolean => sim.st.settlements.some((o) => !o.dead && o.kingdom !== s.kingdom && Math.hypot(o.x - s.x, o.y - s.y) < 34);
