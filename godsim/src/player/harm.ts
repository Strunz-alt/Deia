import { fullName, hurt, relate } from '../entities/life';
import { openCase, typified } from '../law/crime';
import { under } from '../law/legal';
import { wound } from '../myth/creatures';
import { M } from '../myth/bestiary';
import { toll } from '../politics/war';
import type { Sim } from '../sim/sim';
import type { Creature, Person } from '../sim/state';
import { say } from './me';

/** ¿Es alguien a quien el personaje puede atacar sin cometer un delito? */
export const isFoe = (sim: Sim, p: Person, q: Person): boolean => { const a = sim.kingOf(p), b = sim.kingOf(q); return q.party < 0 || (!!a && !!b && sim.atWar(a.id, b.id)); };
export const folk = (sim: Sim, x: number, y: number, r: number): Person[] => { const l: Person[] = []; sim.pgrid.near(x, y, r, (q) => { if (!q.dead) l.push(q); }); return l; };
export const beastsAt = (sim: Sim, x: number, y: number, r: number): Creature[] => sim.st.creatures.filter((c) => c.hp > 0 && Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) <= r);
/** Daño directo del personaje, con todas sus consecuencias: bajas de guerra o causa penal. */
export function harm(sim: Sim, p: Person, q: Person, n: number, why: string): void { hurt(sim, q, n, why, p.id); after(sim, p, q); }
/** Consecuencias de un golpe ya dado. `counted`: el golpe ya anotó la baja (war.ts, strike). */
export function after(sim: Sim, p: Person, q: Person, counted = false): void { if (!isFoe(sim, p, q)) outrage(sim, p, q); else if (q.dead && q.party >= 0 && !counted) toll(sim, p, q); }
export function harmBeast(sim: Sim, p: Person, c: Creature, n: number): void { wound(sim, c, n * (c.sp === M.espectro ? 2 : 1), p); }

/** Herir a quien no es enemigo es delito: si alguien lo vio, hay causa con nombre y apellido. */
export function outrage(sim: Sim, p: Person, q: Person): void {
  const s = sim.sett(q.set), k = s && sim.king(s.kingdom); if (!s || !k || q === p) return; const id = q.dead ? 'homicidio' : 'lesiones', open = sim.st.cases.find((c) => c.author === p.id && c.victim === q.id && sim.tick - c.t < 90 && (c.crime === 'lesiones' || c.crime === 'homicidio'));
  if (!q.dead) relate(q, p.id, -25); if (open) { if (q.dead && open.crime !== id) { open.crime = id; say(sim, `Mataste a ${fullName(q)}.`, false); } return; }
  if (!typified(under(sim, s), id)) { say(sim, `${q.dead ? 'Mataste' : 'Heriste'} a ${fullName(q)}. En ${k.name} ninguna ley lo castiga, pero nadie lo olvida.`, false); p.fame = Math.max(0, p.fame - 4); return; }
  const c = openCase(sim, s, k, { crime: id, author: p.id, victim: q.id, x: q.x, y: q.y }), n = c.wit.length + (q.dead ? 0 : 1); p.fame = Math.max(0, p.fame - 4);
  for (const w of c.wit) { const o = sim.person(w); if (o) relate(o, p.id, -18); }
  if (n) { c.ev = Math.min(92, 34 + n * 14); c.suspect = p.id; c.accuser = q.dead ? c.wit[0] : q.id; c.stage = 'juicio'; }
  say(sim, `${q.dead ? 'Mataste' : 'Heriste'} a ${fullName(q)}, que no es enemigo. ${n ? 'Te denunciaron: vas a tener que responder ante la justicia.' : 'Nadie te vio, por ahora.'}`, false);
}
