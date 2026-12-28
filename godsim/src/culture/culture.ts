import { doctrineYear } from '../siege/fortify';
import { TPY } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import { HERITAGE, heritageOf } from '../economy/heritage';
import { foodYears } from '../economy/labor';
import { A, ARMS, armsOf } from '../entities/arsenal';
import { SPECIES } from '../entities/species';
import { hasTech } from '../politics/tech';
import { LAW } from '../law/catalog';
import { lawSchool } from '../law/tiers';
import type { Sim } from '../sim/sim';
import type { Culture, Kingdom, Person, Settlement } from '../sim/state';
import { B } from '../world/biomes';
import { coastal } from '../world/world';
import { ALL_COSMOS, COSMO, COSMOS, RIPE, type Deed, type Land } from './cosmos';

const cap = (v: number) => Math.max(0, Math.min(1, v));
/** Mide el lugar donde se instala un pueblo. */
export function landAt(sim: Sim, x: number, y: number): Land {
  const w = sim.w, l: Land = { mar: coastal(w, x, y, 7) ? 1 : 0, rio: 0, llano: 0, bosque: 0, monte: 0, seco: 0, frio: 0, calor: 0 }; let n = 0, t = 0;
  for (let dy = -10; dy <= 10; dy += 2) for (let dx = -10; dx <= 10; dx += 2) {
    const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w.w || b >= w.h) continue; const i = sim.idx(a, b), q = w.biome[i]; n++; t += w.temp[i];
    if (q === B.RIVER) l.rio += 6; else if (q === B.PLAINS) l.llano++; else if (q === B.FOREST || q === B.TAIGA || q === B.JUNGLE) l.bosque++; else if (q === B.HILLS || q === B.MOUNTAIN) l.monte += 1.6; else if (q === B.DESERT || q === B.SAVANNA) l.seco++;
  }
  for (const f of ['rio', 'llano', 'bosque', 'monte', 'seco'] as const) l[f] = cap(l[f] / Math.max(1, n)); t /= Math.max(1, n); l.frio = cap((8 - t) / 10); l.calor = cap((t - 17) / 9); return l;
}
/** La cosmovisión nace de la tierra y de la especie, con algo de azar y prefiriendo las que todavía no existen. */
export function pickCosmos(sim: Sim, sp: number, x: number, y: number): string {
  const l = landAt(sim, x, y), used = new Map<string, number>(); for (const c of sim.st.cultures) used.set(c.cosmos, (used.get(c.cosmos) ?? 0) + 1);
  // Quien tiene culturas propias las prefiere. El azar de éstas sale del lugar, así sumar una no cambia la historia de un mundo ya empezado.
  let best = '', bs = -1e9, n = 0; for (const c of ALL_COSMOS) { n++; if (c.sp[sp] === undefined) continue; let v = c.sp[sp] + (n <= COSMOS.length ? sim.rng.next() : (Math.abs(Math.imul(x * 73856093 ^ y * 19349663 ^ n * 83492791, 2654435761)) % 1000) / 1000) * 0.7 - (used.get(c.id) ?? 0) * 0.45; for (const f in c.land) v += c.land[f as keyof Land]! * l[f as keyof Land]; if (v > bs) { bs = v; best = c.id; } } return best || COSMOS[0].id;
}
export const cosmosOf = (sim: Sim, k: { culture: number } | undefined) => { const c = k && sim.culture(k.culture); return c ? COSMO[c.cosmos] : undefined; };
export const ripeOf = (sim: Sim, id: number): number => sim.culture(id)?.ripe ?? 0;

/** Qué hace cada pueblo, medido sobre sus ciudades. */
export function deeds(sim: Sim, c: Culture): Record<Deed, number> | null {
  const o: Record<Deed, number> = { campo: 0, templo: 0, saber: 0, comercio: 0, armas: 0, foro: 0, juicio: 0, ley: 0, obra: 0, orden: 0, igual: 0 }; let W = 0;
  for (const s of sim.livingSetts()) {
    if (s.culture !== c.id) continue; const k = sim.king(s.kingdom); if (!k) continue; const w = Math.max(1, s.pop), m = sim.mem(s.id); W += w; let faith = 0, wise = 0, trade = 0, war = 0; for (const p of m) { if (p.dead) continue; if (p.religion && p.religion === s.religion) faith++; if (p.job === 'investigador' || p.job === 'filósofo' || p.job === 'jurista') wise++; else if (p.job === 'comerciante') trade++; else if (p.job === 'soldado' || p.job === 'guardia' || p.army) war++; }
    const n = Math.max(1, m.length), lg = k.legal, add = (d: Deed, v: number) => { o[d] += cap(v) * w; };
    add('campo', foodYears(s) / 0.9); add('templo', (hasBuilding(sim, s, 'templo') ? 0.45 : 0) + (faith / n) * 0.55); add('saber', (wise / n) * 14 + (hasBuilding(sim, s, 'academia') || hasBuilding(sim, s, 'biblioteca') ? 0.3 : 0) + lawSchool(sim, s) * 0.12); add('comercio', (trade / n) * 14 + (hasBuilding(sim, s, 'mercado') ? 0.25 : 0));
    add('armas', (war / n) * 11 + (hasBuilding(sim, s, 'cuartel') ? 0.2 : 0)); add('foro', (s.city.council.length ? 0.3 : 0) + (s.city.support / 100) * 0.3 + (lg.laws.some((q) => q.id === 'asamblea' && !q.off) ? 0.4 : 0)); add('juicio', lg.impunity ? 1 - lg.impunity : 0.4); add('ley', lg.laws.length / 32); add('obra', s.bld.length / (6 + n * 0.22)); add('orden', lg.stab / 100); add('igual', 1.15 - lg.gini);
  }
  if (!W) return null; for (const d in o) o[d as Deed] /= W; return o;
}
/** Cuánto madura por año: poco por el solo paso del tiempo, mucho si vive según lo que su cosmovisión valora. */
export function pull(c: Culture, d: Record<Deed, number>): number { const g = COSMO[c.cosmos].grows; let v = 0, n = 0; for (const q in g) { v += g[q as Deed]! * d[q as Deed]; n += g[q as Deed]!; } return 0.6 + (v / n) * 4.6; }

/** Lo que una cultura construye la sostiene: cada obra propia en pie ayuda a que madure. */
const legacy = (sim: Sim, c: Culture): number => { let n = 0; for (const s of sim.livingSetts()) if (s.culture === c.id) for (const h of heritageOf(c.cosmos)) if (hasBuilding(sim, s, h)) n += HERITAGE[h].great ? 0.5 : 0.2; return Math.min(1.2, n); };

/** Una vez por año cada cultura madura y, al cruzar una etapa, estrena arma o leyes. */
export function culturesYear(sim: Sim): void {
  for (const c of sim.st.cultures) {
    doctrineYear(sim, c); const d = deeds(sim, c), q = COSMO[c.cosmos]; if (!d || !q) continue; const was = c.ripe; c.ripe = Math.min(100, c.ripe + pull(c, d) + legacy(sim, c)); const s = sim.livingSetts().filter((t) => t.culture === c.id).sort((a, b) => b.pop - a.pop || a.id - b.id)[0], say = (t: string, imp: number) => sim.log('cultura', t, imp, { set: s.id, k: [s.kingdom] });
    if (c.ripe >= RIPE.arma && c.know.length < 3 && sim.rng.chance(0.12)) borrow(sim, c, s, say);
    if (was < RIPE.arma && c.ripe >= RIPE.arma) say(`En ${s.name} se forjan las primeras armas propias del ${c.name}: ${armPlural(q.arm)}.`, 2);
    if (was < RIPE.ley && c.ripe >= RIPE.ley) { if (!c.values.includes(q.value)) c.values = [...c.values, q.value]; say(`El ${c.name} ya tiene derecho propio, de raíz ${q.adj}: empieza a hablarse de «${LAW[q.laws[0]].name}».`, 3); }
    if (was < RIPE.apogeo && c.ripe >= RIPE.apogeo) say(`El ${c.name} vive su apogeo. Sus juristas proponen «${LAW[q.laws[1]].name}».`, 3);
  }
}
/** El trato enseña: con quien se comercia, o con quien se comparte reino, se aprende a hacer un arma ajena. */
function borrow(sim: Sim, c: Culture, s: Settlement, say: (t: string, imp: number) => void): void {
  const k = sim.king(s.kingdom); if (!k) return; const near = new Set<number>(); for (const t of sim.livingSetts()) { const r = k.rel[t.kingdom]; if (t.culture !== c.id && (t.kingdom === k.id || (r?.met && r.trade))) near.add(t.culture); }
  for (const id of near) { const o = sim.culture(id); if (!o || o.cosmos === c.cosmos || o.ripe < RIPE.ley) continue; const l = armsOf(o.cosmos).filter((i) => !c.know.includes(i) && (!ARMS[i].tech || hasTech(k, ARMS[i].tech!))); if (!l.length) continue; const i = sim.rng.pick(l); c.know = [...c.know, i]; say(`En ${s.name} aprenden de la gente ${COSMO[o.cosmos].adj} a hacer y usar ${ARMS[i].fem ? 'la' : 'el'} ${ARMS[i].name.toLowerCase()}.`, 2); return; }
}
export const ARM_PLURAL: Record<string, string> = { hacha_pico: 'hachas de pico', jopesh: 'jopesh', dori: 'doris', xifos: 'xifos', gladio: 'gladios', gada: 'gadas', ge: 'ge', honda: 'hondas', arco_recurvo: 'arcos recurvos', francisca: 'franciscas', macuahuitl: 'macuahuitl', chaska: 'mazas estrelladas', tachi: 'tachis', yatagan: 'yataganes' };

/** Plural de un arma, para las crónicas. */
export const armPlural = (id: string): string => ARM_PLURAL[id] ?? ARMS[A[id]].name.toLowerCase().replace(/^(\S+)/, (w) => (/[aeiou]$/.test(w) ? w + 's' : /z$/.test(w) ? w.slice(0, -1) + 'ces' : w + 'es'));

/** Etapa que pide una ley de cultura. */
export const needRipe = (id: string): number => (COSMO[LAW[id].cult!].laws[0] === id ? RIPE.ley : RIPE.apogeo);
/**
 * ¿Puede este reino legislar algo propio de una cultura? Si alguna de sus ciudades la vive y ya maduró,
 * o si tiene escuela de derecho y lo aprende de un vecino con el que se lleva bien.
 */
export function knowsLaw(sim: Sim, k: Kingdom, id: string): '' | 'propia' | 'aprendida' {
  const cult = LAW[id].cult; if (!cult) return 'propia'; const min = needRipe(id), setts = sim.livingSetts(k.id);
  for (const s of setts) { const c = sim.culture(s.culture); if (c?.cosmos === cult && c.ripe >= min) return 'propia'; }
  if (!setts.some((s) => lawSchool(sim, s) > 1)) return ''; for (const o in k.rel) { const q = k.rel[o]; if (q.met && q.op > 25 && sim.king(+o)?.legal.laws.some((l) => l.id === id && !l.off)) return 'aprendida'; } return '';
}
/** Cuánto empuja la cultura del reino una ley. */
export function customPull(sim: Sim, k: Kingdom, id: string): number {
  const c = sim.culture(k.culture), q = c && COSMO[c.cosmos]; if (!q) return 0; if (LAW[id].cult) return LAW[id].cult === q.id ? 14 : -6; return ((q.lean[id] ?? q.lean[LAW[id].group] ?? 0) * (30 + c.ripe)) / 130;
}
/** Rendimiento extra en los oficios que una cultura honra. */
export function giftOf(sim: Sim, p: Person): number { const c = sim.culture(p.culture), g = c && COSMO[c.cosmos]?.gift[p.job]; return g ? 1 + (g * c.ripe) / 100 : 1; }

export const adjOf = (sim: Sim, id: number): string => { const c = sim.culture(id); return c ? `${c.name}, ${COSMO[c.cosmos].adj}` : '—'; };
export const speciesOf = (c: Culture): string => SPECIES[c.sp].plural;
export const townsOf = (sim: Sim, c: Culture): Settlement[] => sim.livingSetts().filter((s) => s.culture === c.id).sort((a, b) => b.pop - a.pop || a.id - b.id);
export const ageOf = (sim: Sim, c: Culture): number => Math.floor((sim.tick - c.born) / TPY);
