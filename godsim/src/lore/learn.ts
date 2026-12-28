import { hasBuilding } from '../economy/buildings';
import { AT } from '../entities/attrs';
import { edge } from '../entities/body';
import { fullName } from '../entities/life';
import { SPECIES } from '../entities/species';
import type { Sim } from '../sim/sim';
import { P, type Job, type Kingdom, type Person, type Settlement } from '../sim/state';
import { CRAFT, CRAFTS, KNOWS, MASTER, artsOf, isTech, jobsOf, nameOf } from './arts';
import { shelfOf } from './tomes';

export const lore = (p: Person, id: string): number => p.know?.[id] ?? 0;
export function know(p: Person, id: string, v: number): void { (p.know ??= {})[id] = Math.round(Math.max(0, Math.min(100, v)) * 100) / 100; }
/** Lo que le cuesta a cada cabeza: inteligencia y curiosidad. */
const wit = (p: Person): number => Math.max(0.3, 1 + edge(p, AT.INT) + (p.pers[P.CUR] - 50) / 220);
/** Quien lee aprende también de los libros. */
export const reads = (p: Person): boolean => lore(p, 'escritura') >= KNOWS;

/** Cuenta quién ejerce qué en la ciudad y quién lo hace mejor. */
export function census(m: Person[]): { n: Record<string, number>; top: Map<string, Person>; able: Map<string, number> } {
  const n: Record<string, number> = {}, top = new Map<string, Person>(), able = new Map<string, number>();
  for (const p of m) { if (p.dead || !p.know) continue; for (const id in p.know) { const v = p.know[id]; if (v < KNOWS) continue; n[id] = (n[id] ?? 0) + 1; if (v >= 45) able.set(id, (able.get(id) ?? 0) + 1); const b = top.get(id); if (!b || v > lore(b, id)) top.set(id, p); } }
  return { n, top, able };
}
/** ¿Se usa acá este saber? Una técnica, si la tiene el reino; una mejora, si alguien la practica o está escrita en la ciudad. */
const alive = (k: Kingdom, n: Record<string, number>, books: Set<string>, id: string): boolean => (isTech(id) ? k.techs[id] !== undefined : (n[id] ?? 0) > 0 || (books.has(id) && k.techs[CRAFT[id].f] !== undefined));

/**
 * Un mes de aprendizaje. Se aprende de quien sabe más, que atiende bien a cinco personas; de los libros, quien lee; de los padres, antes de tener oficio;
 * y, desde cierto punto, trabajando. Lo que no se practica se va borrando.
 */
export function learnMonth(sim: Sim, s: Settlement, k: Kingdom, m: Person[], adults: Person[]): void {
  const { top, able, n } = census(m), books = shelfOf(sim, s), uni = !!hasBuilding(sim, s, 'universidad') && adults.some((p) => p.job === 'maestro'), guild = !!hasBuilding(sim, s, 'gremio'), pupils = new Map<string, number>(), per = new Map<Job, string[]>(), focus = s.edu.focus;
  const list = (j: Job): string[] => { let l = per.get(j); if (!l) per.set(j, (l = artsOf(j).filter((id) => alive(k, n, books, id)))); return l; };
  for (const p of adults) for (const id of list(p.job)) { const b = top.get(id); if (b && b !== p && lore(p, id) < lore(b, id) - 4) pupils.set(id, (pupils.get(id) ?? 0) + 1); }
  const study = (p: Person, id: string, rate: number) => {
    const v = lore(p, id), b = top.get(id), top_ = b && b !== p ? lore(b, id) : 0; let g = 0;
    if (top_ > v + 4) { g = 2.4 * Math.min(1, ((able.get(id) ?? 1) * 5) / Math.max(1, pupils.get(id) ?? 1)) * (1 - v / (top_ + 6)); if (p.guide !== b!.id && (jobsOf(id)[0] === p.job || !p.guide || !sim.person(p.guide))) p.guide = b!.id; }
    if (v >= 25) g = Math.max(g, 0.32 * (1 - v / 100)); if (books.has(id) && reads(p) && v < 60) g += 0.9 * (1 - v / 62); if (g <= 0) return;
    if (uni && reads(p)) g *= 1.3; if (guild && (p.job === 'herrero' || p.job === 'carpintero' || p.job === 'artesano')) g *= 1.25; if (focus) g *= focus === id ? 1.6 : 0.85;
    know(p, id, v + g * rate * wit(p)); if (v < MASTER && lore(p, id) >= MASTER && isTech(id) && p.bio.length < 40) sim.bio(p, `Llegó a dominar ${nameOf(id).toLowerCase()}${p.guide && sim.anyone(p.guide) ? `; le enseñó ${fullName(sim.anyone(p.guide)!)}` : ''}.`);
  };
  // Quien investiga cuida lo que está por perderse: aprende primero lo que menos gente ejerce, y lo que sólo queda en los libros.
  const rare = [...new Set([...Object.keys(k.techs), ...Object.keys(n), ...books])].filter((id) => (top.has(id) || books.has(id)) && (k.techs[isTech(id) ? id : CRAFT[id].f] !== undefined || (isTech(id) && books.has(id)))).sort((a, b) => (n[a] ?? 0) - (n[b] ?? 0) || (a < b ? -1 : 1)).slice(0, 6); let turn = 0;
  for (const p of adults) {
    const l = list(p.job); let at = ''; for (const id of l) study(p, id, 1);
    if ((p.job === 'investigador' || p.job === 'maestro') && rare.length && reads(p)) { const id = rare.filter((q) => lore(p, q) < 60)[0] ?? rare[turn++ % rare.length]; if (!l.includes(id)) study(p, (at = id), 0.9); }
    if (p.know) for (const id in p.know) { if (id === at || l.includes(id)) continue; const v = p.know[id]; if (id === 'escritura' && v >= KNOWS) continue; if (v > 45) p.know[id] = Math.round((v - 0.08) * 100) / 100; else if (v < KNOWS) { if (v < 3) delete p.know[id]; else p.know[id] = Math.round((v - 0.15) * 100) / 100; } }
  }
  // En casa: a los chicos grandes les enseñan el oficio los padres.
  for (const p of m) {
    if (p.dead) continue; const age = sim.age(p), d = SPECIES[p.sp]; if (age >= d.adult || age < d.adult * 0.5) continue;
    for (const q of [sim.person(p.mother), sim.person(p.father)]) if (q?.know && q.set === p.set) for (const id of artsOf(q.job)) { const v = lore(q, id), w = lore(p, id); if (v >= KNOWS && w < v * 0.65) know(p, id, w + 0.75 * wit(p) * (1 - w / (v * 0.7))); }
  }
}

/** Reparte un saber recién nacido o que el reino ya tenía sin que constara en nadie: lo ejerce quien trabaja en eso. */
export function endow(sim: Sim, s: Settlement, id: string, share: number, lo: number, hi: number, least = 2): Person[] {
  const m = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)), jobs = jobsOf(id), fit = m.filter((p) => jobs.includes(p.job)).sort((a, b) => jobs.indexOf(a.job) - jobs.indexOf(b.job) || a.id - b.id), out = fit.slice(0, Math.max(least, Math.ceil(fit.length * share)));
  if (out.length < least) for (const p of m.filter((q) => !out.includes(q)).sort((a, b) => b.skills[3] - a.skills[3] || a.id - b.id)) { if (out.length >= least) break; out.push(p); }
  for (const p of out) know(p, id, Math.max(lore(p, id), sim.rng.range(lo, hi))); return out;
}
/** La mejora que una ciudad todavía no tiene y podría usar. */
export const usable = (k: Kingdom, id: string): boolean => { const d = CRAFT[id]; return !!d && k.techs[d.f] !== undefined && d.req.every((r) => k.techs[r] !== undefined); };
export const lacking = (s: Settlement, k: Kingdom): string[] => CRAFTS.filter((d) => !s.edu.n[d.id] && usable(k, d.id)).map((d) => d.id);
