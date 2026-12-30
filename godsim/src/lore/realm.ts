import { prose } from '../history/prose';
import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import { TECHS, TECH_BY_ID, type TechDef } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { KNOWS, MASTER, jobsOf, nameOf } from './arts';
import { endow, know, lore, reads } from './learn';
import { shelfOf } from './tomes';

/** Meses sin que nadie la ejerza hasta que una técnica se da por olvidada. */
export const FADE = TPY * 2;
export const carriers = (sim: Sim, k: Kingdom, id: string): number => sim.livingSetts(k.id).reduce((n, s) => n + (s.edu.n[id] ?? 0), 0);
export const note = (sim: Sim, k: Kingdom, s: string): void => { k.wis.hist.push({ t: sim.tick, s: prose(s) }); if (k.wis.hist.length > 120) k.wis.hist.splice(0, 20); };

/** Lo que la tierra, el agua o el trato con otros pueblos tienen que dar antes de que alguien pueda descubrir una técnica. */
export function missing(sim: Sim, k: Kingdom, t: TechDef): string {
  const l = sim.livingSetts(k.id), met = () => Object.keys(k.rel).some((o) => k.rel[+o].met && sim.king(+o)?.techs[t.id] !== undefined && !sim.king(+o)!.wis.secret.includes(t.id));
  const sea = () => l.some((s) => s.near.fish.length > 0 || sim.ofType(s, 'puerto').length > 0), ore = () => l.some((s) => s.ores.some((i) => { const o = sim.w.ore[i]; return o > 0; }) || s.stock[R.IRON] + s.stock[R.COPPER] + s.stock[R.INGOTS] > 3);
  switch (t.id) {
    case 'redes': case 'navegacion': return sea() || met() ? '' : 'vivir cerca del agua'; case 'metalurgia': return ore() || met() ? '' : 'conocer una veta de metal o tratar con quien la trabaja';
    case 'irrigacion': return l.some((s) => s.water >= 0) ? '' : 'un río o un lago cerca'; default: return '';
  }
}
/** La última persona que lo sabía y qué le pasó. */
function lastWho(sim: Sim, k: Kingdom, id: string): Person | undefined { const ids = new Set(sim.st.settlements.filter((s) => s.kingdom === k.id).map((s) => s.id)); for (let i = sim.st.graves.length - 1, n = 0; i >= 0 && n < 1500; i--, n++) { const p = sim.st.graves[i]; if (ids.has(p.set) && lore(p, id) >= KNOWS) return p; } return undefined; }

export function forget(sim: Sim, k: Kingdom, id: string): void {
  const p = lastWho(sim, k, id), book = sim.livingSetts(k.id).some((s) => shelfOf(sim, s).has(id)), why = p ? `murió ${fullName(p)}, la última persona que lo sabía (${p.cause || 'vejez'})` : 'nadie lo ejerce y nadie lo aprendió';
  delete k.techs[id]; delete k.wis.keep[id]; k.wis.gone[id] = { t: sim.tick, why, who: p?.id ?? 0, name: p ? fullName(p) : '' }; if (k.research && TECH_BY_ID[k.research]?.req.some((r) => k.techs[r] === undefined)) k.research = '';
  note(sim, k, `Se olvida ${nameOf(id).toLowerCase()}: ${why}.`); sim.log('tecnologia', `${k.name} olvida ${nameOf(id).toLowerCase()}: ${why}.${book ? ' Queda contado en un libro que alguien podría volver a leer.' : ''}`, 3, { k: [k.id], set: k.capital, who: p ? [p.id] : [] });
}
export function gain(sim: Sim, k: Kingdom, id: string, how: string, p?: Person): void {
  const back = k.wis.gone[id], first = !sim.st.kingdoms.some((o) => o !== k && o.techs[id] !== undefined); k.techs[id] = sim.tick; k.wis.keep[id] = sim.tick; k.wis.how[id] = how; if (k.research === id) k.research = ''; delete k.wis.gone[id];
  note(sim, k, `${back ? 'Se recupera' : 'Se aprende'} ${nameOf(id).toLowerCase()}: ${how}.`); sim.log('tecnologia', `${k.name} ${back ? 'recupera' : 'aprende'} ${nameOf(id).toLowerCase()}: ${how}.${first && !back ? ' Es el primer pueblo del mundo en lograrlo.' : ''}`, back || first ? 3 : 2, { k: [k.id], set: k.capital, who: p ? [p.id] : [] });
}
/** Quien juega borra una técnica: nadie del reino la recuerda. */
export function erase(sim: Sim, k: Kingdom, id: string): void { delete k.techs[id]; delete k.wis.keep[id]; for (const s of sim.livingSetts(k.id)) { delete s.edu.n[id]; for (const p of sim.mem(s.id)) if (p.know) delete p.know[id]; } }
/** Cuando una técnica se descubre estudiando: la domina quien la descubrió y la aprenden unas pocas personas de su ciudad. */
export function discover(sim: Sim, k: Kingdom, id: string, sage?: Person): void {
  k.wis.keep[id] = sim.tick; k.wis.how[id] = sage ? `la descubrió ${fullName(sage)}` : 'salió de la práctica de todos los días'; delete k.wis.gone[id]; const s = sim.sett(sage?.set ?? 0) ?? sim.sett(k.capital); if (sage) know(sage, id, 62); if (s) endow(sim, s, id, 0.25, 34, 46, 3);
  note(sim, k, `Se descubre ${nameOf(id).toLowerCase()}${sage ? ` por ${fullName(sage)}` : ''}.`);
}

/** Cada mes el reino hace cuentas: qué técnicas tienen quien las ejerza, cuáles se apagan y cuáles trae alguien de afuera o de un libro. */
export function wisdomMonth(sim: Sim, k: Kingdom): void {
  const w = k.wis, setts = sim.livingSetts(k.id), { rng } = sim; if (!setts.length) return;
  for (const id of Object.keys(k.techs)) {
    if (w.keep[id] === undefined) { w.keep[id] = sim.tick; for (const s of setts) endow(sim, s, id, 0.4, 42, 72); continue; }
    if (carriers(sim, k, id) || sim.st.expeditions.some((e) => e.kingdom === k.id && e.men.some((i) => lore(sim.person(i) ?? ({} as Person), id) >= KNOWS))) w.keep[id] = sim.tick; else if (sim.tick - w.keep[id] >= FADE) forget(sim, k, id);
  }
  // Quien llegó de otro reino, volvió de comerciar o leyó un libro viejo ya sabe algo que acá no se hacía.
  const fresh = new Map<string, number>(); for (const s of setts) for (const id in s.edu.n) if (TECH_BY_ID[id] && k.techs[id] === undefined) fresh.set(id, (fresh.get(id) ?? 0) + s.edu.n[id]);
  for (const [id, n] of fresh) { const t = TECH_BY_ID[id]; if (t.req.some((r) => k.techs[r] === undefined) || missing(sim, k, t) || !rng.chance(Math.min(0.3, 0.05 + n * 0.03))) continue; const s = setts.filter((q) => q.edu.n[id]).sort((a, b) => b.edu.n[id] - a.edu.n[id])[0], p = sim.mem(s.id).filter((q) => !q.dead && lore(q, id) >= KNOWS).sort((a, b) => lore(b, id) - lore(a, id) || a.id - b.id)[0], via = s.edu.via[id]; delete s.edu.via[id]; gain(sim, k, id, via ?? (p ? `lo trae ${fullName(p)} a ${s.name}` : `se practica en ${s.name}`), p); }
}
/** Entre ciudades de un mismo reino viajan maestros: alguien de la que no sabe aprende los rudimentos con quien sí. */
export function itinerant(sim: Sim, s: Settlement, k: Kingdom): void {
  const { rng } = sim, l = sim.livingSetts(k.id).filter((o) => o !== s && Math.hypot(o.x - s.x, o.y - s.y) < 70); if (!l.length) return; const ids = [...new Set(l.flatMap((o) => Object.keys(o.edu.n)))].filter((id) => !s.edu.n[id] && (TECH_BY_ID[id] ? k.techs[id] !== undefined : true) && (id === s.edu.focus || l.some((o) => o.edu.n[id] > 1))); if (!ids.length || !rng.chance(0.14)) return;
  const id = ids.includes(s.edu.focus) ? s.edu.focus : rng.pick(ids), jobs = jobsOf(id), p = sim.mem(s.id).filter((q) => !q.dead && !q.army && sim.adult(q) && jobs.includes(q.job)).sort((a, b) => b.skills[3] - a.skills[3] || a.id - b.id)[0]; if (!p) return;
  let m: Person | undefined; for (const o of l) if (o.edu.n[id]) for (const q of sim.mem(o.id)) if (!q.dead && lore(q, id) > (m ? lore(m, id) : 44)) m = q; if (!m) return; know(p, id, Math.max(lore(p, id), 31)); p.guide = m.id; s.edu.via[id] = `lo enseñó ${fullName(m)}, que vino de ${sim.sett(m.set)!.name}`; if (lore(m, id) >= MASTER) m.fame = Math.min(45, m.fame + 0.5);
}
/** Lo que alguien ve en una ciudad ajena mientras comercia. Hacen falta varios viajes para poder repetirlo en casa. */
export function gossip(sim: Sim, p: Person, s: Settlement, dst: Settlement): void {
  const k = sim.king(s.kingdom), o = sim.king(dst.kingdom); if (!k || !o) return; const shut = o !== k ? o.wis.secret : [], l = Object.keys(dst.edu.n).filter((id) => !s.edu.n[id] && !shut.includes(id) && (TECH_BY_ID[id] ? TECH_BY_ID[id].req.every((r) => k.techs[r] !== undefined) : true)); if (!l.length || !sim.rng.chance(0.3)) return;
  const id = [...l].sort((a, b) => lore(p, b) - lore(p, a) || (a < b ? -1 : 1))[0], v = lore(p, id), pick = v > 0 ? id : sim.rng.pick(l); know(p, pick, v + 5 + p.skills[3] / 14); if (lore(p, pick) >= KNOWS && v < KNOWS) { s.edu.via[pick] = `${fullName(p)} lo vio hacer en ${dst.name}`; sim.bio(p, `Aprendió en ${dst.name} algo que en su ciudad nadie sabía: ${nameOf(pick).toLowerCase()}.`); }
}
/** Quien lee puede recuperar una técnica olvidada si quedó escrita. */
export const recoverable = (sim: Sim, k: Kingdom, id: string): boolean => sim.livingSetts(k.id).some((s) => shelfOf(sim, s).has(id) && sim.mem(s.id).some((p) => !p.dead && reads(p)));
export const lostHere = (k: Kingdom): string[] => TECHS.map((t) => t.id).filter((id) => k.wis.gone[id]);
