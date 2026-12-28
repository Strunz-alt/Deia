import { TPY } from '../core/calendar';
import { foodYears } from '../economy/labor';
import { houseOf } from '../society/houses';
import { fullName } from '../entities/life';
import { has } from '../law/legal';
import { remember } from '../mind/memory';
import type { Sim } from '../sim/sim';
import { P, R, type Kingdom, type Person, type Settlement } from '../sim/state';

/** Prisioneros de guerra. Comen de quien los tiene, faltan en su casa, y salen por rescate, canje, fuga, paz o cadenas. */
export const holderOf = (sim: Sim, p: Person): Settlement | undefined => { const k = p.pow ? sim.king(p.pow) : undefined; return k && !k.dead ? sim.sett(k.capital) : undefined; };
/** Entregan las armas y los llevan a la capital de quien los tomó. */
export function seize(sim: Sim, l: Person[], by: Kingdom, note = 'Lo tomaron prisionero en batalla.'): number {
  const cap = sim.sett(by.capital); if (!cap) return 0; const jail = sim.ofType(cap, 'carcel').find((b) => b.lvl); let n = 0;
  for (const p of l) { if (p.dead || p.id === (sim.st.player?.id ?? -1)) continue; const gun = Math.min(1, p.weapon); if (gun) cap.stock[R.WEAPONS] += 1; p.weapon = 0; p.arm = 0; p.shield = 0; p.army = 0; p.unit = 0; p.path = null; p.fight = undefined; p.pow = by.id; p.held = sim.tick + TPY * 4; p.task = { k: 'retenido', x: jail?.x ?? cap.x, y: jail?.y ?? cap.y, ph: 0, t: 0, id: 0, a: 0, b: 0 }; for (const h of sim.st.animals) if (h.rider === p.id) h.rider = 0; remember(sim, p, 'cautiverio', { k: by }); sim.bio(p, p.sex ? note : note.replace('Lo tomaron prisionero', 'La tomaron prisionera')); n++; } return n;
}
/** Vuelve a su casa, si todavía la tiene. */
export function release(sim: Sim, p: Person): void { p.pow = undefined; p.held = 0; p.path = null; const s = sim.sett(p.set); p.task = s ? { k: 'migrar', x: s.x, y: s.y, ph: 0, t: 0, id: s.id, a: 0, b: 0 } : null; }
export const captivesOf = (sim: Sim, k: Kingdom): Person[] => sim.st.people.filter((p) => p.pow === k.id && !p.dead);
export const lostBy = (sim: Sim, k: Kingdom): Person[] => sim.st.people.filter((p) => !!p.pow && !p.dead && sim.kingOf(p) === k);
export const ransom = (p: Person): number => Math.round((1.5 + p.rank * 4 + p.fame * 0.12 + (p.civ === 2 ? 4 : 0)) * 10) / 10;
/** Mensual. */
export function captivesMonth(sim: Sim): void {
  const all = sim.st.people.filter((p) => p.pow && !p.dead); if (!all.length) return; const { rng } = sim, free = new Map<string, number>(), chain = new Map<Kingdom, number>(), tally = (a: Kingdom, b: Kingdom | undefined) => { const q = `${a.id}:${b?.id ?? 0}`; free.set(q, (free.get(q) ?? 0) + 1); };
  for (const p of all) {
    if (!p.pow) continue; const by = sim.king(p.pow), own = sim.kingOf(p), cap = holderOf(sim, p); if (!by || !cap || !own || own.dead || own === by || !sim.atWar(own.id, by.id)) { if (by && own && own !== by) tally(by, own); release(sim, p); continue; }
    const days = sim.tick - (p.held - TPY * 4), price = ransom(p), h = houseOf(sim, p.house);
    if (rng.chance(0.03 + (cap.pop < 40 ? 0.02 : 0))) { release(sim, p); sim.bio(p, `Se escapó de ${cap.name}, donde lo tenían prisionero.`.replace('lo tenían prisionero', p.sex ? 'lo tenían prisionero' : 'la tenían prisionera')); continue; }
    if (days > 20 && h && h.gold >= price && rng.chance(0.35)) { h.gold -= price; by.treasury += price; release(sim, p); sim.bio(p, `Su casa pagó ${String(price).replace('.', ',')} de oro por su libertad.`); continue; }
    if (days > 20 && own.treasury >= price * 2 && rng.chance(0.2)) { own.treasury -= price; by.treasury += price; own.legit = Math.min(100, own.legit + 0.2); release(sim, p); sim.bio(p, `${own.name} pagó ${String(price).replace('.', ',')} de oro de rescate y lo devolvieron.`.replace('lo devolvieron', p.sex ? 'lo devolvieron' : 'la devolvieron')); continue; }
    if (days > 15 && rng.chance(0.2)) { const q = all.find((o) => o.pow === own.id && sim.kingOf(o) === by && Math.abs(o.rank - p.rank) < 2); if (q) { release(sim, p); release(sim, q); sim.bio(p, `Lo canjearon por ${fullName(q)}.`.replace(/^Lo/, p.sex ? 'Lo' : 'La')); sim.bio(q, `Lo canjearon por ${fullName(p)}.`.replace(/^Lo/, q.sex ? 'Lo' : 'La')); continue; } }
    if (days > 60 && has(by, 'esclav_hered') && !has(by, 'prisioneros') && rng.chance(0.18)) { p.pow = undefined; p.held = 0; p.master = -1; p.civ = 0; p.office = ''; p.job = 'ninguno'; p.set = cap.id; p.home = 0; p.task = null; p.path = null; const w = p.spouse ? sim.person(p.spouse) : undefined; if (w) w.spouse = 0; p.spouse = 0; sim.bio(p, `Nadie pagó por su libertad: quedó en cautiverio en ${cap.name}.`); own.rel[by.id] && (own.rel[by.id].grudge += 1); chain.set(by, (chain.get(by) ?? 0) + 1); continue; }
    if (days > 40 && p.loyal < 30 && p.pers[P.LOY] < 55 && !p.spouse && rng.chance(0.08)) { p.pow = undefined; p.held = 0; p.set = cap.id; p.home = 0; p.task = null; p.path = null; p.job = 'ninguno'; p.loyal = 45; sim.bio(p, `Prisionero en ${cap.name}, terminó quedándose.`.replace('Prisionero', p.sex ? 'Prisionero' : 'Prisionera')); continue; }
    if (foodYears(cap) < 0.12) { tally(by, own); release(sim, p); }
  }
  for (const [q, n] of free) { const [a, b] = q.split(':').map(Number), x = sim.king(a), y = sim.king(b); if (x && y) sim.log('guerra', `${x.name} suelta a ${n} ${n === 1 ? 'prisionero' : 'prisioneros'} de ${y.name}.`, 1, { k: [a, b] }); } for (const [k, n] of chain) sim.log('ley', `${k.name} encadena a ${n} ${n === 1 ? 'prisionero de guerra' : 'prisioneros de guerra'} por los que nadie pagó.`, 2, { k: [k.id] });
}
