import { TPY } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import { atWarAny } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { CRAFT, CRAFTS, KNOWS, jobsOf, type Craft } from './arts';
import { know, lore, usable } from './learn';
import type { Cause, Find } from './types';

/** Innovaciones: salen de una persona que domina su oficio, en una ciudad que tiene con qué probarlas y, casi siempre, un motivo. */
export const findOf = (sim: Sim, id: string): Find | undefined => sim.st.finds.find((f) => f.m === id);
/** El apremio que empuja hoy a la ciudad. */
export function pressed(sim: Sim, s: Settlement, k: Kingdom, d: Craft): boolean {
  switch (d.need) {
    case 'hambre': return s.hungry > 6 || s.stock[0] < s.pop * 0.7; case 'guerra': return atWarAny(sim, k.id) || sim.tick - s.alarm < TPY; case 'peste': return !!s.plague;
    case 'obra': return s.def.st === 'obra' || s.bld.some((id) => { const b = sim.buildings.get(id); return !!b && b.prog < b.need; }); case 'frio': return sim.w.temp[sim.idx(s.x, s.y)] + sim.st.climate < 8; default: return false;
  }
}
/** Quién podría idearla: alguien del oficio, que ya domina la técnica de la que sale. */
export function inventor(sim: Sim, s: Settlement, d: Craft): Person | undefined {
  const jobs = jobsOf(d.id); let b: Person | undefined, v = 0; for (const p of sim.mem(s.id)) { if (p.dead || p.army || !jobs.includes(p.job) || lore(p, d.f) < 50) continue; const q = lore(p, d.f) + p.pers[P.CUR] * 0.5 + p.skills[S.CRAFT] * 0.2; if (q > v) { v = q; b = p; } } return b;
}
/** Qué falta para que a alguien se le ocurra acá; vacío si nada lo impide. */
export function hurdle(sim: Sim, s: Settlement, k: Kingdom, d: Craft): string {
  if (!usable(k, d.id)) return 'faltan técnicas previas'; if (d.after && !s.edu.n[d.after]) return `nadie practica «${CRAFT[d.after].name.toLowerCase()}»`; if (d.mat.some(([r, n]) => s.stock[r] < n)) return 'faltan materiales para probar'; return inventor(sim, s, d) ? '' : 'nadie domina el oficio lo bastante';
}
const WHY: Record<Cause, string> = { necesidad: 'porque hacía falta', guerra: 'por la guerra', accidente: 'por casualidad, trabajando', experimento: 'probando una y otra vez', investigacion: 'después de años de estudio', intercambio: 'mezclando lo suyo con lo aprendido de otros pueblos', divina: 'en un sueño' };
const NEED: Record<string, string> = { hambre: 'para que alcanzara la comida', guerra: 'apurado por la guerra', peste: 'por la peste', obra: 'para terminar las obras', frio: 'por el frío' };

export function invent(sim: Sim, s: Settlement, k: Kingdom, d: Craft, p: Person, cause: Cause): Find {
  for (const [r, n] of d.mat) { const m = Math.min(s.stock[r], n); s.stock[r] -= m; s.cons[r] += m; } know(p, d.id, Math.max(lore(p, d.id), 55 + p.skills[S.LORE] / 5)); s.edu.n[d.id] = Math.max(1, s.edu.n[d.id] ?? 0); p.fame += 12; const name = fullName(p), was = findOf(sim, d.id), why = cause === 'necesidad' || cause === 'guerra' ? NEED[d.need ?? ''] ?? WHY[cause] : WHY[cause];
  if (was) { const lost = was.end > 0; was.at.push({ s: s.id, t: sim.tick, via: lost ? 'se redescubrió' : 'se ideó por su cuenta' }); was.end = 0; was.again++; sim.bio(p, `${lost ? 'Redescubrió' : 'Ideó por su cuenta'}: ${d.name.toLowerCase()}.`); sim.log('tecnologia', `${d.name}: ${lost ? 'la redescubre' : 'llega por su cuenta a lo que otros ya hacían'} ${name}, ${p.job} de ${s.name}.`, 2, { set: s.id, who: [p.id], k: [k.id] }); return was; }
  const f: Find = { m: d.id, by: p.id, name, set: s.id, k: k.id, y: sim.tick, why, cause, at: [{ s: s.id, t: sim.tick, via: 'se ideó acá' }], end: 0, again: 0 }; sim.st.finds.push(f);
  sim.bio(p, `Ideó una mejora: ${d.name.toLowerCase()}.`); sim.log('tecnologia', `${d.name}: la idea ${name}, ${p.job} de ${s.name}, ${why}. ${d.does}`, 3, { set: s.id, who: [p.id], k: [k.id] }); return f;
}
/** Una vuelta por mes: con buenos maestros, estudio, contacto y apuro, las ideas llegan antes. */
export function inventMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const { rng } = sim, l = CRAFTS.filter((d) => !s.edu.n[d.id] && !hurdle(sim, s, k, d)); if (!l.length) return; const d = l[rng.int(l.length)], push = pressed(sim, s, k, d); let sages = 0; for (const p of adults) if (p.job === 'investigador' || p.job === 'filósofo') sages++;
  const met = sim.st.routes.some((r) => (r.a === s.id || r.b === s.id) && sim.tick - r.last < TPY), study = (1 + Math.min(6, sages) * 0.12) * (hasBuilding(sim, s, 'universidad') ? 1.5 : 1) * (hasBuilding(sim, s, 'gremio') ? 1.2 : 1), p = inventor(sim, s, d)!, wit = 0.6 + p.pers[P.CUR] / 120 + lore(p, d.f) / 250;
  if (!rng.chance(Math.min(0.05, 0.0016 * Math.min(8, l.length) * study * wit * (push ? 2.2 : 1) * (met ? 1.2 : 1)))) return;
  const r = rng.next(); invent(sim, s, k, d, p, push && r < 0.75 ? (d.need === 'guerra' ? 'guerra' : 'necesidad') : study > 1.5 && r < 0.6 ? 'investigacion' : met && r < 0.3 ? 'intercambio' : r < 0.6 ? 'experimento' : 'accidente');
}
/** Anota a qué ciudades llega cada mejora, y cuándo muere la última persona que la ejercía. */
export function trackMonth(sim: Sim, s: Settlement, k: Kingdom, was: Record<string, number>): void {
  for (const id in s.edu.n) if (CRAFT[id] && !was[id]) { const f = findOf(sim, id); if (!f || f.at.some((a) => a.s === s.id)) continue; const via = s.edu.via[id] ?? 'la trajo gente que llegó', far = sim.setts.get(f.set)?.kingdom !== k.id && !f.at.some((a) => sim.setts.get(a.s)?.kingdom === k.id); f.at.push({ s: s.id, t: sim.tick, via }); f.end = 0; delete s.edu.via[id]; sim.log('tecnologia', `Llega a ${s.name} una mejora ideada en ${sim.setts.get(f.set)?.name ?? 'una ciudad perdida'}: ${CRAFT[id].name.toLowerCase()} (${via}).`, far ? 2 : 1, { set: s.id, k: [k.id] }); }
}
/** Una vez al año: ¿queda alguien que la ejerza? */
export function findsYear(sim: Sim): void {
  for (const f of sim.st.finds) { if (f.end || sim.livingSetts().some((s) => s.edu.n[f.m])) continue; if (sim.st.people.some((p) => lore(p, f.m) >= KNOWS)) continue; f.end = sim.tick; const book = sim.st.texts.some((w) => w.art === f.m && !w.lost); sim.log('tecnologia', `Ya nadie sabe hacer lo que ideó ${f.name}: ${CRAFT[f.m].name.toLowerCase()}.${book ? ' Queda contado en un libro.' : ''}`, 2, { k: [f.k] }); }
}
