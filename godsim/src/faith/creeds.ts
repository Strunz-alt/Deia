import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { foundReligion } from '../politics/beliefs';
import type { Sim } from '../sim/sim';
import type { Person, Religion, Settlement } from '../sim/state';
import { VIEWS, believes, hasMe, moodOf, viewOf, type Mood } from './awe';
import { actById } from './deeds';
import type { Act, View } from './types';

/** Los credos que tienen a quien juega entre sus dioses: cómo nacen, cómo lo entienden y cómo se parten. */
const OF: [RegExp, string][] = [[/lluvia|sequia|fertil|inundacion/, 'la lluvia'], [/rayo|tornado/, 'la tormenta'], [/fuego|lava|volcan|acido/, 'el fuego'], [/curacion|bendicion|cordura|purificar|joven/, 'la salud'], [/resurreccion|inmortalidad|vacio|maldicion|plaga|viejo/, 'la vida y la muerte'], [/terremoto|subir|bajar|bioma|mena/, 'la tierra'], [/meteorito|bomba|atomica/, 'el cielo'], [/bosque|talar/, 'el bosque'], [/llenar|vaciar|alzar/, 'el sustento'], [/tsunami/, 'el mar']];
const domainOf = (a: Act | undefined): string => (a && OF.find(([re]) => re.test(a.k))?.[1]) ?? 'lo que no se explica';

/** ¿Quien funda un credo habla en nombre de quien juega? Entonces el mito cuenta el acto que lo convenció. */
export function calling(sim: Sim, p: Person, s: Settlement): { domain: string; myth: string } | null {
  const mood = moodOf(sim.mem(s.id)); if (!believes(p) && mood.n < mood.all * 0.25) return null;
  const count = new Map<number, number>(); for (const q of sim.mem(s.id)) if (!q.dead && believes(q) && q.awe!.a) count.set(q.awe!.a, (count.get(q.awe!.a) ?? 0) + 1); const top = p.awe?.a || [...count].sort((u, v) => v[1] - u[1] || u[0] - v[0])[0]?.[0] || 0, a = actById(sim, top), e = a?.ev ? sim.st.events.find((q) => q.id === a.ev) : undefined, g = sim.st.god.name;
  return { domain: domainOf(a), myth: a ? `En el año ${yearOf(a.t)} ${lower(e?.s ?? `${a.name}.`)} ${fullName(p)} dijo que fue ${g}, y que ${VIEWS[understand(sim, p, s)].myth}.` : `${fullName(p)} contó lo que otros le habían contado de ${g}, que ${VIEWS[understand(sim, p, s)].myth}.` };
}
const lower = (t: string) => t[0].toLowerCase() + t.slice(1);
/** Cómo entiende a quien juega un credo que nace acá. Un cisma nunca repite lo que ya decía el credo del que sale. */
export function understand(sim: Sim, p: Person, s: Settlement, parent?: Religion): View {
  const m = moodOf(sim.mem(s.id)), v = viewOf(p.awe && believes(p) ? { l: (p.awe.l + m.l) / 2, m: (p.awe.m + m.m) / 2 } : m); if (!parent?.view || v !== parent.view) return v;
  return parent.view === 'protector' ? 'juez' : parent.view === 'azote' ? 'protector' : parent.view === 'juez' ? 'oculto' : 'juez';
}
/** Un año en una ciudad con credo y mucha gente que cree en quien juega. Devuelve si nació otro credo. */
export function creedYear(sim: Sim, s: Settlement, r: Religion, mood: Mood, p: Person | undefined): boolean {
  const { rng } = sim, share = mood.n / Math.max(1, mood.all), g = sim.st.god;
  if (!hasMe(r)) {
    if (share < 0.4) return false; if (r.taboo !== 'sincretismo') { if (r.gods.length < 5 && rng.chance(0.14)) { r.gods.push({ name: g.name, domain: domainOf(undefined), me: true }); r.view = viewOf(mood); sim.log('religion', `${r.name} suma a ${g.name} entre sus dioses, después de lo que vio la gente de ${s.name}.`, 3, { set: s.id, th: `f${r.id}` }); } return false; }
    if (!p || !believes(p) || !rng.chance(0.08)) return false; foundReligion(sim, p, s); return true;
  }
  // La misma fe vivida de otro modo: de ahí salen los que dicen haber entendido mejor.
  if (!p || r.followers < 60 || mood.all < 22 || viewOf(mood) === r.view || !rng.chance(0.035)) return false; foundReligion(sim, p, s, r); return true;
}
const RITE = { amor: ['cantan al amanecer y comparten lo que hay', 'dejan pan en los umbrales', 'cuentan sus favores en voz alta', 'plantan un árbol por cada niño sano'], temor: ['ayunan tres días y apagan los fuegos', 'se tapan la cara al oír su nombre', 'queman lo primero de cada cosecha', 'confiesan sus faltas delante de todos'] };
/** El amor y el temor de los fieles cambian los ritos. */
export function ritesYear(sim: Sim): void {
  const mine = sim.st.religions.filter((r) => !r.dead && hasMe(r)); if (!mine.length) return; const by = new Map<number, Person[]>(mine.map((r) => [r.id, []])); for (const p of sim.st.people) by.get(p.religion)?.push(p);
  for (const r of mine) {
    const m = moodOf(by.get(r.id)!), gap = m.l - m.m; if (m.n < 8 || Math.abs(gap) < 12) continue; const t = gap > 0 ? 'amor' : 'temor'; if (r.tone === t) continue; r.tone = t; const rite = sim.rng.pick(RITE[t]); if (rite === r.rite) continue; r.rite = rite;
    sim.log('religion', `Cambian los ritos de ${r.name}: ${t === 'temor' ? 'por miedo a' : 'por amor a'} ${sim.st.god.name}, ahora ${r.rite}.`, 2, { th: `f${r.id}` });
  }
}
/** Quien juega cambia de nombre: sus credos lo siguen, y lo ya escrito queda como estaba. */
export function rename(sim: Sim, v: string): void { const n = v.replace(/\s+/g, ' ').trim().slice(0, 24); if (!n) return; sim.st.god.name = n; for (const r of sim.st.religions) for (const g of r.gods) if (g.me) g.name = n; }
