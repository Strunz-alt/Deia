import { remember } from '../mind/memory';
import { campaign } from '../mind/goals';
import { boon } from '../culture/works';
import { clash, ordinancesMonth } from './ranks';
import { councilVotes, holdMotion, swayOf } from '../player/ballots';
import { manual } from '../player/me';
import type { Ballot, Motion } from '../player/types';
import { cityFits, lawSchool } from './tiers';
import { TPY, monthOf } from '../core/calendar';
import { buildingsOf, hasBuilding, maxHp } from '../economy/buildings';
import { foodYears } from '../economy/labor';
import { fullName, relate } from '../entities/life';
import { prose } from '../history/prose';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, R, S, type Government, type Kingdom, type Person, type Settlement } from '../sim/state';
import { LAW } from './catalog';
import { openCase } from './crime';
import { factionOf, localCtx } from './factions';
import { ballot } from './institutions';
import { GOLD, charge, eligible, has, hasIn, rateIn, shown, under } from './legal';
import { DELEGABLE, local, localLaws, mayRule, seatOf } from './seats';
import { leans } from './thought';
import { PUBLIC, hasTaxes, payrollOf, wageOf, worth } from './taxes';
import type { City, FactionKind, Fuero, Ordinance } from './types';

/**
 * Gobierno propio de cada ciudad. Todas eligen un concejo, tienen alcalde, tesorero, alguacil y arcas,
 * y dictan ordenanzas. Cuánto pueden decidir por su cuenta depende de su autonomía frente al reino.
 */
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
/** Desde acá la ciudad puede apartarse del reino en las ramas compartidas. */ export const SELF_LAW = 45;
/** Desde acá los vecinos votan al alcalde; por debajo lo elige el concejo. */ export const SELF_RULE = 55;
/** Por debajo de esto al alcalde lo nombra la corona. */ export const TUTELAGE = 30;
/** Con este tamaño gobernar ya es un oficio y no una tarea de vecino. */
export const fullTime = (sim: Sim, s: Settlement): boolean => { if (s.pop < 60) return false; const r = sim.person(sim.king(s.kingdom)?.ruler ?? 0); return !(r && r.set === s.id && s.pop < 250); };

// ------------------------------------------------------------------ autonomía
const BASE: Record<Government, number> = { confederacion: 80, 'ciudad-estado': 75, democracia: 68, tribu: 60, republica: 60, oligarquia: 50, monarquia: 42, teocracia: 40, imperio: 35, dictadura: 18 };
/** De dónde sale la autonomía de una ciudad: cada motivo con lo que suma o resta. */
export function autonomyParts(sim: Sim, s: Settlement): [string, number][] {
  const k = sim.king(s.kingdom); if (!k) return []; const cap = sim.sett(k.capital), on = (id: string, t: string, n: number): [string, number][] => (has(k, id) ? [[t, n]] : []);
  const far = cap && cap !== s ? Math.min(10, Math.round(Math.hypot(cap.x - s.x, cap.y - s.y) * 0.15)) : 0;
  return [['Régimen del reino', BASE[k.gov]] as [string, number], ...on('autonomia', 'Ley de autonomía municipal', 25), ...on('tes_local', 'Tesorerías locales', 8), ...on('tes_central', 'Tesoro centralizado', -8), ...on('gob_prov', 'Gobierno provincial', -12),
    ...(s.status === 'municipio' ? [['Condición de municipio', 10] as [string, number]] : s.status === 'provincia' ? [['Condición de provincia', -8] as [string, number]] : []), ...(s.quit?.how === 'autonomia' && s.quit.foe === k.id ? [['Fuero pactado con la corona', 20] as [string, number]] : []), ...(far ? [['Distancia a la capital', far] as [string, number]] : []), ...(s.id === k.capital ? [['Sede del gobierno del reino', -4] as [string, number]] : []), ...(s.conquered && sim.tick - s.conquered < TPY * 5 ? [['Conquista reciente', -15] as [string, number]] : [])];
}
export const autonomyOf = (sim: Sim, s: Settlement): number => (s.city.charter >= 0 ? s.city.charter : clamp(autonomyParts(sim, s).reduce((a, q) => a + q[1], 0), 10));
export const gradeOf = (n: number): string => (n < TUTELAGE ? 'tutelada' : n < SELF_LAW ? 'limitada' : n < SELF_RULE ? 'amplia' : 'plena');
/** Quién pone al alcalde. */
export const mayorBy = (sim: Sim, s: Settlement): 'vecinos' | 'concejo' | 'corona' => { const a = s.city.auto; return a >= SELF_RULE ? 'vecinos' : a < TUTELAGE || (a < SELF_LAW && has(sim.king(s.kingdom), 'gob_prov')) ? 'corona' : 'concejo'; };

// ------------------------------------------------------------------ ordenanzas
interface Need { pop: number; food: number; hungry: number; crime: number; crowd: number; wear: number; funds: number; happy: number; trade: number; lore: number; plague: boolean; courts: boolean }
export interface CityLaw { id: string; name: string; desc: string; slot?: string; /** Tasa: nombre, inicial, mínimo, máximo, paso, unidad. */ p?: [string, number, number, number, number, string]; /** Grano por vecino y por mes. */ cost: number; like: Partial<Record<FactionKind, number>>; need: (n: Need) => number }
export const CITY_LAWS: CityLaw[] = [
  { id: 'tasa_vecinal', name: 'Tasa vecinal', desc: 'Cada adulto libre paga una cuota anual a las arcas de la ciudad, en doce partes. Pesa sobre el apoyo al concejo.', p: ['Cuota anual', 0.3, 0.1, 2, 0.1, 'de grano'], cost: 0, like: { campesinos: -1, comunes: -1, comerciantes: 1, gobernantes: 1 }, need: (n) => (n.funds < 2 ? 26 : n.funds > 8 ? -40 : -4) },
  { id: 'tasa_mercado', name: 'Tasa de puestos', desc: 'La ciudad se queda con una parte de lo que las caravanas traen a vender, además de lo que cobre el reino.', p: ['Parte', 0.04, 0.01, 0.2, 0.01, '%'], cost: 0, like: { comerciantes: -3, campesinos: 1, artesanos: 1 }, need: (n) => (n.trade > 5 && n.funds < 4 ? 20 : n.funds > 8 ? -25 : -8) },
  { id: 'ronda', name: 'Ronda de vecinos', desc: 'Vecinos pagados patrullan de noche a las órdenes del alguacil: disuaden el delito aunque falten guardias.', cost: 0.004, like: { comerciantes: 2, aristocratas: 1, comunes: 1 }, need: (n) => n.crime * 7 - 6 },
  { id: 'juez_paz', name: 'Juzgado de paz', desc: 'La ciudad nombra y paga un juez propio aunque el reino no tenga justicia organizada.', cost: 0.003, like: { comunes: 1, comerciantes: 1, campesinos: 1 }, need: (n) => (n.courts ? -30 : n.crime * 5 + (n.pop > 90 ? 12 : -4)) },
  { id: 'socorro', name: 'Socorro a los pobres', desc: 'Cuando hay hambre, las arcas pasan grano a la despensa y a las casas vacías.', cost: 0.001, like: { comunes: 2, campesinos: 1, sacerdotes: 1, aristocratas: -1 }, need: (n) => n.hungry * 1.6 + (n.food < 0.25 ? 14 : -4) },
  { id: 'obras', name: 'Obras municipales', desc: 'La ciudad repara cada mes los edificios más gastados y paga un jornal a sus albañiles.', cost: 0.005, like: { artesanos: 2, comunes: 1 }, need: (n) => (0.85 - n.wear) * 90 + (n.funds > 4 ? 10 : -4) },
  { id: 'limpieza', name: 'Limpieza y desagües', desc: 'Calles y pozos limpios: baja el riesgo de epidemia y la ciudad aloja un 15 % más de gente sin hacinarse.', cost: 0.004, like: { comunes: 1, artesanos: 1 }, need: (n) => (n.crowd - 0.9) * 26 + (n.plague ? 26 : 0) - 3 },
  { id: 'escuela', name: 'Escuela municipal', desc: 'Cada mes un grupo de jóvenes gana Erudición y la ciudad aporta conocimiento al reino.', cost: 0.005, like: { sacerdotes: 1, comerciantes: 1, aristocratas: 1 }, need: (n) => (n.lore - 12) * 0.8 + (n.funds > 5 ? 9 : -8) + (n.pop > 100 ? 3 : -10) },
  { id: 'fiesta', name: 'Fiesta patronal', desc: 'Una vez al año la ciudad paga comida y música: sube el ánimo y la lealtad de todos.', cost: 0.003, like: { comunes: 1, sacerdotes: 1, campesinos: 1 }, need: (n) => (50 - n.happy) * 0.5 + (n.funds > 3 ? 8 : -10) },
  { id: 'pregonero', name: 'Pregonero', desc: 'Una voz en la plaza cuenta lo que decide el concejo: suben el apoyo y la lealtad.', cost: 0.001, like: { comunes: 1, campesinos: 1 }, need: (n) => (n.funds > 1 ? 7 : -8) },
  { id: 'huertos', name: 'Huertos comunales', desc: 'La ciudad cultiva sus baldíos: entra algo de alimento a la despensa todos los meses, salvo en invierno.', cost: 0.002, like: { campesinos: 2, comunes: 1 }, need: (n) => (0.6 - n.food) * 30 },
  { id: 'bomberos', name: 'Cuadrilla contra el fuego', desc: 'Baldes y guardias nocturnas: el fuego daña la mitad los edificios.', cost: 0.002, like: { artesanos: 2, aristocratas: 1 }, need: (n) => (n.pop > 90 ? 8 : -6) + (n.crowd - 0.9) * 10 },
  { id: 'hospicio', name: 'Hospicio', desc: 'Enfermos y heridos reciben cuidado todos los meses y se curan antes.', cost: 0.005, like: { sacerdotes: 2, comunes: 1 }, need: (n) => (n.plague ? 34 : 0) + (n.funds > 4 ? 7 : -6) },
  { id: 'milicia', name: 'Milicia vecinal', desc: 'Los vecinos practican con armas: cuando ataca una criatura salen con algo de oficio, y a quien lo llaman a la hueste no va a ciegas.', cost: 0.003, like: { militares: 1, comunes: 1, aristocratas: -1 }, need: (n) => n.crime * 2 + (n.funds > 3 ? 7 : -5) },
  { id: 'carta', name: 'Carta de derechos', desc: 'La ciudad fija por escrito qué no puede hacerle el reino: su autonomía y el apoyo al concejo crecen mes a mes.', cost: 0, like: { comunes: 2, comerciantes: 2, gobernantes: -2 }, need: (n) => (n.pop > 80 ? 12 : -4) },
  { id: 'arbitraje', name: 'Arbitraje mercantil', desc: 'Juristas resuelven en el día las disputas entre mercaderes: las caravanas que salen cargan un 20 % más.', cost: 0.002, like: { comerciantes: 3, artesanos: 1 }, need: (n) => (n.trade > 3 ? 15 : 0) },
  { id: 'edificacion', name: 'Código de edificación', desc: 'Las obras siguen reglas: el fuego y los golpes dañan un 25 % menos y entra un 10 % más de gente sin hacinarse.', cost: 0.002, like: { artesanos: 2, aristocratas: 1 }, need: (n) => (n.crowd - 0.8) * 24 + (0.8 - n.wear) * 30 },
  { id: 'puertas_ab', name: 'Puertas abiertas', desc: 'La ciudad recibe bien a quien llega: atrae más familias de otros pueblos.', slot: 'puertas', cost: 0.001, like: { comerciantes: 2, artesanos: 1, campesinos: -1 }, need: (n) => (n.food > 0.8 && n.crowd < 0.9 ? 12 : -16) },
  { id: 'puertas_cer', name: 'Puertas cerradas', desc: 'La ciudad rechaza a casi todos los recién llegados de otros pueblos.', slot: 'puertas', cost: 0.001, like: { campesinos: 1, comunes: 1, comerciantes: -2 }, need: (n) => (n.crowd - 1.25) * 26 + (n.food < 0.2 ? 14 : 0) - 8 },
];
export const CITY_LAW: Record<string, CityLaw> = Object.fromEntries(CITY_LAWS.map((l) => [l.id, l]));

export const note = (sim: Sim, s: Settlement, text: string): void => { const h = s.city.hist; h.push({ t: sim.tick, s: prose(text) }); if (h.length > 80) h.shift(); };
const count = (yes: number, no: number) => (yes || no ? `, ${yes} a ${no}` : '');
export function setOrdinance(sim: Sim, s: Settlement, id: string, o: { p?: number; by?: number; how?: Ordinance['how']; yes?: number; no?: number } = {}): void {
  const d = CITY_LAW[id], c = s.city, old = c.ord.find((q) => q.id === id), p = d.p ? clamp(o.p ?? old?.p ?? d.p[1], d.p[2], d.p[3]) : 0;
  if (d.slot) c.ord = c.ord.filter((q) => q.id === id || CITY_LAW[q.id].slot !== d.slot);
  if (old) { if (old.p === p) return; const up = p > old.p; old.p = p; old.how = o.how ?? old.how; note(sim, s, `${up ? 'Sube' : 'Baja'} «${d.name}»${count(o.yes ?? 0, o.no ?? 0)}.`); return; }
  c.ord.push({ id, t: sim.tick, by: o.by ?? 0, yes: o.yes ?? 0, no: o.no ?? 0, p, how: o.how ?? 'concejo', ok: true }); note(sim, s, `${o.how === 'divina' ? 'Por una voluntad que nadie discute, rige' : 'El concejo aprueba'} «${d.name}»${count(o.yes ?? 0, o.no ?? 0)}.`);
}
export function dropOrdinance(sim: Sim, s: Settlement, id: string, how = 'El concejo deroga', yes = 0, no = 0): void { const c = s.city; if (!c.ord.some((q) => q.id === id)) return; c.ord = c.ord.filter((q) => q.id !== id); note(sim, s, `${how} «${CITY_LAW[id].name}»${count(yes, no)}.`); }

/** Adopta (`true`), excluye (`false`) o deja de apartarse (`null`) de una norma que la ciudad puede dictar. */
export function setFuero(sim: Sim, s: Settlement, id: string, on: boolean | null, how: 'concejo' | 'divina', yes = 0, no = 0, p?: number): void {
  const f: Record<string, Fuero> = { ...s.city.fuero }, d = LAW[id], old = s.city.fuero[id], rivals = (q: string) => q !== id && local(q) && ((!!d.slot && LAW[q].slot === d.slot) || !!d.vs?.includes(q) || !!LAW[q].vs?.includes(id));
  if (on === null) { delete f[id]; for (const q of Object.keys(f)) if (rivals(q) && !f[q].on) delete f[q]; s.city.fuero = f; note(sim, s, `Vuelve a regir la ley del reino sobre «${d.name}».`); return; }
  if (on) for (const q of Object.keys(LAW)) if (rivals(q)) { if (hasIn(sim, s, q)) f[q] = { on: false, t: sim.tick, how, yes, no }; else delete f[q]; }
  f[id] = { on, t: sim.tick, how, yes, no }; if (d.p) f[id].p = clamp(p ?? (rateIn(sim, s, id) || d.p[1]), d.p[2], d.p[3]); s.city.fuero = f;
  note(sim, s, old?.on && on ? `${how === 'divina' ? 'Por una voluntad que nadie discute cambia' : 'El concejo cambia'} «${d.name}»: ${shown(d, f[id].p ?? 0)}${count(yes, no)}.` : `${how === 'divina' ? 'Por una voluntad que nadie discute, la ciudad' : 'El concejo'} ${on ? 'adopta como fuero' : 'excluye de su fuero'} «${d.name}»${count(yes, no)}.`);
}
/** ¿Puede la ciudad sumar hoy esta norma? Falta saber, le choca algo que sólo decide el reino, o no tiene juristas. */
export function mayAdopt(sim: Sim, s: Settlement, k: Kingdom, id: string): boolean {
  const d = LAW[id]; return mayRule(k, id, s.city.auto) && (!d.tech || hasTech(k, d.tech)) && (d.with ?? []).every((q) => hasIn(sim, s, q)) && !k.legal.laws.some((l) => !l.off && (!local(l.id) || k.legal.consti.includes(l.id)) && ((d.slot && LAW[l.id].slot === d.slot) || d.vs?.includes(l.id) || LAW[l.id].vs?.includes(id)));
}
/** Quita del fuero lo que ya coincide con el reino y lo que quedó fuera de su competencia. */
function tidy(sim: Sim, s: Settlement, k: Kingdom): void {
  const f = s.city.fuero, out = Object.keys(f).filter((id) => { const l = k.legal.laws.find((q) => q.id === id && !q.off), st = s.statute && LAW[id].branch === 'civil' ? s.statute.includes(id) : !!l; return st === f[id].on && (!f[id].on || f[id].p === undefined || f[id].p === (l?.p ?? f[id].p)); });
  if (out.length) s.city.fuero = Object.fromEntries(Object.entries(f).filter(([id]) => !out.includes(id)));
}

// ------------------------------------------------------------------ cargos
export const seats = (pop: number): number => (pop < 40 ? 3 : pop < 120 ? 5 : pop < 400 ? 7 : pop < 1200 ? 9 : 13);
/** Quién puede ocupar un cargo municipal hoy. */
export const mayServe = (sim: Sim, s: Settlement, p: Person | undefined): p is Person => !!p && !p.dead && p.set === s.id && !p.master && !p.army && !p.exp && p.jail <= sim.tick && p.forced <= sim.tick && sim.adult(p) && p.id !== sim.king(s.kingdom)?.ruler;
const lead = (p: Person) => p.skills[S.LEAD] * 1.4 + p.fame * 0.4 + p.pers[P.AMB] * 0.3 + p.pers[P.SOC] * 0.2 - p.record * 12 + campaign(p);
export const clerkFit = (p: Person) => p.skills[S.TRADE] + p.skills[S.LORE] * 0.7 + p.pers[P.LOY] * 0.6 - p.record * 25 - p.loot * 3;
export const chiefFit = (p: Person) => p.skills[S.COMBAT] + p.skills[S.LEAD] * 0.5 + p.pers[P.COU] * 0.5 - p.record * 25 + (p.job === 'guardia' ? 20 : 0);
const top = (l: Person[], f: (p: Person) => number, n: number): Person[] => l.map((p) => [f(p), p] as [number, Person]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).slice(0, n).map((e) => e[1]);
/** Cargos municipales de una persona, para mostrarlos. */
export const cityPosts = (sim: Sim, p: Person): string[] => { const s = sim.sett(p.set); if (!s || p.dead) return []; const c = s.city; return [s.mayor === p.id ? `${p.sex ? 'alcalde' : 'alcaldesa'} de ${s.name}` : '', c.council.includes(p.id) ? `${p.sex ? 'concejal' : 'concejala'} de ${s.name}` : '', c.clerk === p.id ? `${p.sex ? 'tesorero' : 'tesorera'} de ${s.name}` : '', c.chief === p.id ? `alguacil de ${s.name}` : ''].filter(Boolean); };

/** Los vecinos con derecho a votar; si casi nadie es ciudadano, todas las personas libres. */
const voters = (sim: Sim, s: Settlement, adults: Person[]): Person[] => { const v = adults.filter((p) => eligible(sim, p)); return v.length >= 5 ? v : adults.filter((p) => mayServe(sim, s, p)); };
function election(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const c = s.city, n = seats(s.pop), v = voters(sim, s, adults), can = v.filter((p) => mayServe(sim, s, p) && p.office !== 'juez'); if (can.length < 3) return;
  const list = top(can, (p) => lead(p) + (c.council.includes(p.id) ? (c.support - 45) * 0.8 : 0), n + 3), votes = ballot(sim, k, list, v), order = list.map((p, i) => [votes[i], p] as [number, Person]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id), was = c.council;
  c.council = order.slice(0, Math.min(n, can.length)).map((e) => e[1].id); c.voted = sim.tick; c.term = sim.tick + TPY * 3; c.support = clamp(c.support * 0.5 + 30); c.clerk = c.chief = 0;
  const first = order[0]; note(sim, s, `Votan ${v.length} vecinos y eligen un concejo de ${c.council.length}. La lista más votada es la de ${fullName(first[1])}, con ${first[0]}.`);
  for (const id of c.council) if (!was.includes(id)) { const p = sim.person(id)!; p.fame += 2; remember(sim, p, 'ascenso', { s: `entró en el concejo de ${s.name}` }); if (p.bio.length < 45) sim.bio(p, `Ingresó en el concejo de ${s.name}.`); }
  if (mayorBy(sim, s) !== 'corona') s.mayor = 0;
}
function chooseMayor(sim: Sim, s: Settlement, k: Kingdom, adults: Person[], out = 0): void {
  const c = s.city, by = mayorBy(sim, s), ruler = sim.person(k.ruler); let next: Person | undefined, how = '';
  if (by === 'corona' && ruler) {
    next = top(adults.filter((p) => mayServe(sim, s, p) && !p.office && p.id !== out), (p) => lead(p) + p.loyal * 0.8 + (ruler.rel.find((r) => r.id === p.id)?.v ?? 0) * 0.5, 1)[0]; if (next) how = `${fullName(ruler)} le confió el gobierno de ${s.name}`;
  } else {
    const inn = c.council.map((id) => sim.person(id)).filter((p): p is Person => mayServe(sim, s, p) && !p.office), v = by === 'vecinos' ? voters(sim, s, adults) : inn, free = top(inn, lead, 3), l = free.length ? free : top(adults.filter((p) => mayServe(sim, s, p) && !p.office && (p.civ === 1 || p.civ === 2)), lead, 3); if (!l.length) return; // con todo el concejo ocupado en cargos del reino, se busca entre los vecinos
   
    const n = ballot(sim, k, l, v), m = Math.max(...n); next = l[n.indexOf(m)]; how = `${by === 'vecinos' ? 'La ciudad' : 'El concejo'} ${next.sex ? 'lo eligió alcalde' : 'la eligió alcaldesa'} de ${s.name} con ${m} ${m === 1 ? 'voto' : 'votos'}`;
  }
  if (!next) return; s.mayor = next.id; next.fame += 5; sim.bio(next, how + '.'); note(sim, s, `${fullName(next)} asume la alcaldía. ${how.replace('le confió', 'le confía').replace('lo eligió alcalde', 'lo elige').replace('la eligió alcaldesa', 'la elige').replace(` de ${s.name} con`, ' con')}.`);
}

// ------------------------------------------------------------------ arcas
const add = (o: Record<string, number>, id: string, n: number) => { o[id] = (o[id] ?? 0) + n; };
export const cityFunds = (c: City): number => c.chest + c.coin * GOLD;
/** Saca de las arcas hasta `n` medidas, primero en grano. */
function pay(c: City, n: number, what: string): { grain: number; gold: number; sum: number } { const g = Math.min(n, c.chest), o = Math.min((n - g) / GOLD, c.coin); c.chest -= g; c.coin -= o; const sum = g + o * GOLD; if (sum > 0) add(c.out, what, sum); return { grain: g, gold: o, sum }; }
const give = (c: City, p: Person, n: number, what: string): number => { const q = pay(c, n, what); p.grain += q.grain; p.gold += q.gold; p.inc += q.sum; return q.sum; };
/** Tasa municipal sobre lo que llega al mercado. La mercancía queda en la despensa, que la paga en grano si puede. */
export function marketFee(sim: Sim, s: Settlement, r: number, n: number): number {
  const fee = s.city.ord.find((q) => q.id === 'tasa_mercado')?.p ?? 0, duty = (hasBuilding(sim, s, 'aduana') ? 0.05 : 0) + boon(sim, s, 'arcas') / 100; if (!(fee + duty) || n <= 0) return n; const t = n * (fee + duty), c = s.city; let v = 0;
  if (r === R.FOOD) { c.chest += t; v = t; } else if (r === R.GOLD) { c.coin += t; v = t * GOLD; } else { s.stock[r] += t; v = Math.min(worth(s, r, t), Math.max(0, s.stock[R.FOOD] - s.pop * 0.3) * 0.3); s.stock[R.FOOD] -= v; c.chest += v; } if (v > 0) { if (fee) add(c.inc, 'tasa_mercado', v * fee / (fee + duty)); if (duty) add(c.inc, 'aduana', v * duty / (fee + duty)); } return n - t;
}
function treasury(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const c = s.city, a = c.auto / 100, clerk = sim.person(c.clerk), skill = clerk ? 0.85 + Math.min(0.3, clerkFit(clerk) / 500) : 0.8; c.chest *= 0.992;
  // Coparticipación: parte de lo que el reino juntó acá y no necesita para sus sueldos.
  const free = s.fisc[R.FOOD] - payrollOf(sim, s) * 3; if (hasTaxes(under(sim, s)) && free > 0) { const n = free * (seatOf(k, 'tributaria') === 'ciudad' ? 0.18 : a * 0.07); s.fisc[R.FOOD] -= n; c.chest += n; add(c.inc, 'coparticipacion', n); }
  // En años buenos la despensa común aporta a las arcas.
  if (foodYears(s) > 0.6 && cityFunds(c) < s.pop * 0.5) { const n = Math.min(s.stock[R.FOOD] * 0.01, s.pop * 0.012); s.stock[R.FOOD] -= n; s.cons[R.FOOD] += n; c.chest += n; add(c.inc, 'despensa', n); }
  const fee = c.ord.find((o) => o.id === 'tasa_vecinal'); if (fee) { let g = 0, o = 0; for (const p of adults) { if (p.master || p.exp || p.army || p.jail > sim.tick) continue; const q = charge(p, (fee.p / 12) * skill, 0.4); g += q.grain; o += q.gold; } c.chest += g; c.coin += o; if (g + o > 0) add(c.inc, 'tasa_vecinal', g + o * GOLD); }
  // El tesorero sin escrúpulos mete la mano; el alguacil puede descubrirlo.
  if (clerk && clerk.pers[P.LOY] < 40 && c.chest > 6 && sim.rng.chance(0.07)) { const n = Math.min(5, c.chest * 0.08); c.chest -= n; clerk.grain += n; clerk.loot += n; add(c.out, 'robado', n); openCase(sim, s, k, { crime: 'malversacion', author: clerk.id, x: s.x, y: s.y, loss: n, ev: c.chief && c.chief !== clerk.id ? 24 : 6, note: 'de las arcas municipales' }); }
  const m = sim.person(s.mayor); if (m && fullTime(sim, s) && hasTaxes(under(sim, s)) && PUBLIC[m.job]) { const w = wageOf(m); if (cityFunds(c) >= w) { give(c, m, w, 'alcaldia'); m.pay = (w * 12) / GOLD; m.unpaid = Math.max(0, m.unpaid - 1); c.paid = sim.tick; } }
  for (const id of new Set([c.clerk, c.chief])) { const p = sim.person(id); if (p) give(c, p, 0.05, 'oficiales'); }
  for (const o of c.ord) o.ok = run(sim, s, k, o, adults);
  // Lo que sobra de verdad vuelve a la despensa de todos.
  const over = c.chest - s.pop * 0.8; if (over > 0) { const n = over * 0.2; c.chest -= n; s.stock[R.FOOD] += n; s.prod[R.FOOD] += n; add(c.out, 'despensa', n); }
}
/** Cumple una ordenanza este mes. Devuelve si hubo con qué. */
const l0 = (l: Person[]) => { const j = l.filter((p) => p.job === 'jurista'); return j.length ? j : l; };
function run(sim: Sim, s: Settlement, k: Kingdom, o: Ordinance, adults: Person[]): boolean {
  const c = s.city, d = CITY_LAW[o.id], bill = d.cost * s.pop; if (cityFunds(c) < bill) return d.cost === 0; const { rng } = sim, some = (n: number, l: Person[]) => (l.length ? Array.from({ length: Math.min(n, l.length) }, () => rng.pick(l)) : []);
  /** Reparte el costo como jornal entre quienes hacen la tarea. */
  const wages = (l: Person[]) => { for (const p of l) give(c, p, bill / l.length, o.id); return l.length > 0; };
  switch (o.id) {
    case 'ronda': return wages(some(Math.max(1, Math.round(s.pop / 60)), adults.filter((p) => !p.master && !p.army && p.hp > 50)));
    case 'juez_paz': { const l = s.judges.map((id) => sim.person(id)).filter((p): p is Person => !!p); return l.length ? wages(l) : true; }
    case 'socorro': { if (s.hungry < 6 && foodYears(s) > 0.12) return true; const n = Math.min(c.chest, s.pop * 0.25); if (n < 0.2) return false; pay(c, n, o.id); let left = n * 0.5; for (const p of adults) if (left > 0 && p.hunger > 60 && p.grain < 0.3) { const q = Math.min(left, 0.3); p.grain += q; left -= q; } s.stock[R.FOOD] += n * 0.5 + left; c.support = clamp(c.support + 0.8); return true; }
    case 'obras': { const worn = buildingsOf(sim, s).filter((b) => b.lvl && b.hp < maxHp(b) * 0.92).sort((a, b) => a.hp / maxHp(a) - b.hp / maxHp(b) || a.id - b.id).slice(0, 2 + Math.floor(s.pop / 80)); if (!worn.length) return true; const l = adults.filter((p) => p.job === 'albañil' && !p.master); wages(l.length ? l : some(2, adults)); for (const b of worn) b.hp = Math.min(maxHp(b), b.hp + maxHp(b) * 0.05); return true; }
    case 'limpieza': return wages(some(Math.max(1, Math.round(s.pop / 100)), adults.filter((p) => !p.army)));
    case 'escuela': { const kids = sim.mem(s.id).filter((p) => !p.dead && sim.age(p) > 6 && sim.age(p) < 24), t = top(adults.filter((p) => !p.army), (p) => p.skills[S.LORE], 1); if (!kids.length || !t.length) return true; wages(t); const n = 2 + Math.floor(s.pop / 40); for (const p of some(n, kids)) p.skills[S.LORE] = Math.min(100, p.skills[S.LORE] + 0.8 + t[0].skills[S.LORE] / 100); k.know += n * 0.08; k.knowTotal += n * 0.08; return true; }
    case 'fiesta': { if (monthOf(sim.tick) !== s.id % 12) return true; const cost = s.pop * 0.03; if (cityFunds(c) < cost) return false; const q = pay(c, cost, o.id); s.stock[R.FOOD] += q.grain; s.stock[R.GOLD] += q.gold; for (const p of sim.mem(s.id)) if (!p.dead) { p.happy = Math.min(100, p.happy + 7); p.loyal = Math.min(100, p.loyal + 1.5); } c.support = clamp(c.support + 4); return true; }
    case 'puertas_ab': case 'puertas_cer': return wages(some(1, adults));
    case 'pregonero': for (const p of adults) p.loyal = Math.min(100, p.loyal + 0.25); c.support = clamp(c.support + 0.5); return wages(some(1, adults));
    case 'huertos': if (monthOf(sim.tick) < 9) s.stock[R.FOOD] += s.pop * 0.03; return wages(some(1 + Math.floor(s.pop / 120), adults.filter((p) => !p.army)));
    case 'hospicio': { for (const p of sim.mem(s.id)) if (!p.dead && (p.sick || p.hp < 60)) { p.hp = Math.min(100, p.hp + 7); if (p.sick && rng.chance(0.18)) { p.immune.push(p.sick); p.sick = 0; p.sickT = 0; } } const l = adults.filter((p) => p.job === 'médico' || p.job === 'sacerdote'); return wages(some(1 + Math.floor(s.pop / 150), l.length ? l : adults)); }
    case 'milicia': for (const p of some(3 + Math.floor(s.pop / 25), adults.filter((q) => !q.master && !q.army))) if (p.skills[S.COMBAT] < 38) p.skills[S.COMBAT]++; return wages(some(1, adults.filter((p) => p.job === 'soldado' || p.job === 'guardia')));
    case 'carta': c.auto = clamp(c.auto + 0.25); c.support = clamp(c.support + 0.6); return true;
    case 'arbitraje': case 'edificacion': return wages(some(1 + Math.floor(s.pop / 200), l0(adults)));
    default: return true;
  }
}

// ------------------------------------------------------------------ sesiones
function needs(sim: Sim, s: Settlement, adults: Person[], comfort: number): Need {
  const b = buildingsOf(sim, s).filter((q) => q.lvl); return { pop: s.pop, food: foodYears(s), hungry: s.hungry, crime: (sim.docket(s.id).length / Math.max(20, s.pop)) * 100, crowd: s.pop / Math.max(1, comfort), wear: b.reduce((a, q) => a + q.hp / maxHp(q), 0) / Math.max(1, b.length), funds: cityFunds(s.city) / Math.max(1, s.pop * 0.02), happy: adults.reduce((a, p) => a + p.happy, 0) / Math.max(1, adults.length), trade: s.bought + s.sold, lore: 30 - adults.reduce((a, p) => a + p.skills[S.LORE], 0) / Math.max(1, adults.length), plague: s.plague > 0, courts: ['jueces_elect', 'jueces_desig', 'jueces_sacer'].some((id) => has(sim.king(s.kingdom), id)) };
}
/** Cada concejal vota según su bando, lo que hace falta y su trato con quien propone. */
function vote(sim: Sim, _s: Settlement, _k: Kingdom, by: Person, f: (p: Person) => number, mine: Ballot | null = null): [number, number] {
  const sway = swayOf(sim, mine); let yes = 0, no = 0; for (const id of _s.city.council) { const p = sim.person(id); if (!p) continue; if (mine && manual(sim, id)) { if (mine.vote === 1) yes++; else if (mine.vote) no++; continue; } const v = f(p) + sway + (p === by ? 40 : (p.rel.find((r) => r.id === by.id)?.v ?? 0) * 0.2) + sim.rng.bell() * 24 - 4; if (v > 0) yes++; else { no++; if (p !== by) relate(by, p.id, -1); } } return [yes, no];
}
function session(sim: Sim, s: Settlement, k: Kingdom, adults: Person[], comfort: number): void {
  const c = s.city, inn = c.council.map((id) => sim.person(id)).filter((p): p is Person => !!p); if (inn.length < 2) return; const { rng } = sim, by = rng.pick(sim.st.player ? inn.filter((p) => !manual(sim, p.id)) : inn), n = needs(sim, s, adults, comfort), taste = (d: CityLaw, p: Person) => (d.like[factionOf(sim, k, p)] ?? 0) * 7;
  let b: CityLaw | undefined, bs = 12, op: 'alta' | 'baja' | 'tasa' = 'alta', np = 0;
  for (const d of CITY_LAWS) {
    const o = c.ord.find((q) => q.id === d.id), v = d.need(n) + taste(d, by); if (o?.how === 'divina') continue;
    if (!o) { if (v > bs && cityFits(sim, s, d.id) && !clash(sim, s, d.id) && (!d.cost || cityFunds(c) > d.cost * s.pop * 4) && !(d.slot && c.ord.some((q) => CITY_LAW[q.id].slot === d.slot))) { bs = v; b = d; op = 'alta'; } }
    else if (sim.tick - o.t > TPY) { if (-v - 6 > bs) { bs = -v - 6; b = d; op = 'baja'; } if (d.p && v > 14 && v > bs && o.p < d.p[3] * 0.6) { bs = v; b = d; op = 'tasa'; np = o.p + d.p[4]; } else if (d.p && c.support < 35 && o.p > d.p[2] && 22 > bs) { bs = 22; b = d; op = 'tasa'; np = o.p - d.p[4]; } }
  }
  // Con autonomía, o si el reino delegó la rama, también se discute el derecho propio: penal, tributario, laboral...
  const open = DELEGABLE.filter((q) => { const t = seatOf(k, q); return t === 'ciudad' || (t === 'compartida' && c.auto >= SELF_LAW); }), city = open.some((q) => seatOf(k, q) === 'ciudad');
  if (b && !(city && rng.chance(0.5))) { debate(sim, s, k, adults, comfort, { set: s.id, by: by.id, id: b.id, op, np }); return; }
  if (!open.length || s.pop < 40 || (!b && !rng.chance(city ? 0.6 : 0.35))) return;
  const own = Object.values(c.fuero).filter((f) => f.on).length, all = localLaws().filter((q) => open.includes(LAW[q].branch)), ctx = localCtx(sim, s, k, adults), room = own < 6 + open.length * 2 + lawSchool(sim, s) * 4, fac = factionOf(sim, k, by);
  let id = '', on = true, best = 24, rate: number | null = null; const see = (q: string, v: number, o: boolean, p: number | null = null) => { if (v > best) { best = v; id = q; on = o; rate = p; } };
  for (let t = 0; t < 14; t++) {
    const q = rng.pick(all), d = LAW[q], f = c.fuero[q], now = hasIn(sim, s, q); if (q === 'prop_estatal' || f?.how === 'divina' || (f && sim.tick - f.t < TPY * 2)) continue;
    const v = Math.max(-30, Math.min(34, d.need(ctx))) + (d.like[fac] ?? 0) * 9 + leans(s.juris, q) * 1.3; let swap = 0; if (d.slot) for (const x of all) if (x !== q && LAW[x].slot === d.slot && hasIn(sim, s, x)) swap += 14 + Math.max(0, LAW[x].need(ctx));
    if (!now) { if (room && mayAdopt(sim, s, k, q) && cityFits(sim, s, q)) see(q, v - swap - d.cost * 3 - (d.slot === 'prop' ? 16 : 0) - (d.branch === 'tributaria' ? 9 * all.filter((x) => LAW[x].branch === 'tributaria' && hasIn(sim, s, x)).length : 0), true); }
    else { if (!d.slot) see(q, -v, false); if (d.p && (f || (room && cityFits(sim, s, q)))) { const cur = rateIn(sim, s, q), tax = d.branch === 'tributaria', want = tax ? (ctx.deficit > 0.3 ? 1 : ctx.reserve > 0.8 || ctx.hungry > 15 ? -1 : 0) : q === 'jornada' ? (ctx.tired > 42 ? -1 : ctx.hungry > 15 ? 1 : 0) : 0, n = Math.round(clamp(cur + want * Math.max(d.p[4], cur * 0.25), d.p[2], d.p[3]) / d.p[4]) * d.p[4]; if (want && Math.abs(n - cur) > 1e-6) see(q, 25 + rng.next() * 8, true, n); } }
  }
  if (id) debate(sim, s, k, adults, comfort, { set: s.id, by: by.id, id, op: on ? 'adoptar' : 'excluir', np: rate ?? (on ? LAW[id].p?.[1] ?? 0 : 0) });
}
/** Presenta una moción: si quien juega tiene banca, espera su voto; si no, se vota en el acto. */
function debate(sim: Sim, s: Settlement, k: Kingdom, adults: Person[], comfort: number, m: Motion): void { if (!holdMotion(sim, s, m)) resolveMotion(sim, s, k, adults, comfort, m, null); }
/** Vota el concejo y se cumple lo que decida. Devuelve los votos a favor y en contra. */
export function resolveMotion(sim: Sim, s: Settlement, k: Kingdom, adults: Person[], comfort: number, m: Motion, mine: Ballot | null): [number, number] {
  const c = s.city, by = sim.person(m.by) ?? sim.person(c.council[0]); if (!by) return [0, 0]; const { id, op, np } = m;
  if (op === 'alta' || op === 'baja' || op === 'tasa') {
    const d = CITY_LAW[id], n = needs(sim, s, adults, comfort), cur = c.ord.find((q) => q.id === id); if (op === 'alta' ? cur : !cur) return [0, 0];
    const up = op === 'baja' || (op === 'tasa' && np < cur!.p) ? -1 : 1, [yes, no] = vote(sim, s, k, by, (p) => (d.need(n) + (d.like[factionOf(sim, k, p)] ?? 0) * 7) * up, mine);
    if (yes <= no) { note(sim, s, `El concejo rechaza ${op === 'baja' ? 'derogar' : op === 'tasa' ? 'cambiar' : 'aprobar'} «${d.name}», ${no} a ${yes}. Lo propuso ${fullName(by)}.`); return [yes, no]; }
    if (op === 'baja') dropOrdinance(sim, s, id, 'El concejo deroga', yes, no); else setOrdinance(sim, s, id, { by: by.id, yes, no, p: op === 'tasa' ? np : undefined }); return [yes, no];
  }
  if (!mayRule(k, id, c.auto)) return [0, 0]; const on = op === 'adoptar', ctx = localCtx(sim, s, k, adults), good = Math.max(-20, Math.min(25, LAW[id].need(ctx))) * 0.5 + leans(s.juris, id) * 0.8, [yes, no] = vote(sim, s, k, by, (p) => ((LAW[id].like[factionOf(sim, k, p)] ?? 0) * 13 + good) * (on ? 1 : -1) - 4, mine);
  if (yes > no) { const known = hasIn(sim, s, id); setFuero(sim, s, id, on, 'concejo', yes, no, on && LAW[id].p ? np || undefined : undefined); if (s.pop > 80 && known !== on) sim.log('ley', seatOf(k, LAW[id].branch) === 'ciudad' ? `${s.name} ${on ? 'dicta' : 'deja sin efecto'} «${LAW[id].name}».` : `${s.name} se aparta de la ley del reino y ${on ? 'adopta' : 'excluye'} «${LAW[id].name}».`, 1, { set: s.id, k: [k.id] }); }
  return [yes, no];
}

/** Vida municipal de un mes: cargos, cuentas, ordenanzas y humor de los vecinos. */
export function cityMonth(sim: Sim, s: Settlement, adults: Person[], comfort: number): void {
  const k = sim.king(s.kingdom), c = s.city; if (!k || k.dead) return; const month = monthOf(sim.tick), { rng } = sim; c.auto = autonomyOf(sim, s);
  if (month === 0) { c.inc0 = c.inc; c.out0 = c.out; c.inc = {}; c.out = {}; tidy(sim, s, k); }
  if (s.mayor && !mayServe(sim, s, sim.person(s.mayor))) s.mayor = 0; c.council = c.council.filter((id) => mayServe(sim, s, sim.person(id))); if (!mayServe(sim, s, sim.person(c.clerk))) c.clerk = 0; if (!mayServe(sim, s, sim.person(c.chief))) c.chief = 0;
  // Sin autonomía bastante, la corona borra los fueros que votó la ciudad; una corona dura también los ataca aunque la tenga.
  const mine = Object.keys(c.fuero).filter((id) => c.fuero[id].how === 'concejo' && c.fuero[id].on && seatOf(k, LAW[id].branch) !== 'ciudad'), r = sim.person(k.ruler);
  if (mine.length && c.auto < SELF_LAW) { c.fuero = Object.fromEntries(Object.entries(c.fuero).filter(([id, f]) => f.how !== 'concejo' || mayRule(k, id, c.auto))); s.loyalty = clamp(s.loyalty - 5); note(sim, s, `${k.name} anula los fueros de la ciudad.`); sim.log('ley', `${k.name} anula los fueros de ${s.name}.`, 2, { set: s.id, k: [k.id] }); }
  else if (mine.length && month === 3 && s.id !== k.capital && r && r.pers[P.AGR] + r.pers[P.AMB] > 130 && rng.chance(0.15)) { const id = rng.pick(mine); setFuero(sim, s, id, null, 'concejo'); s.loyalty = clamp(s.loyalty - 8); sim.log('ley', `${fullName(r)} obliga a ${s.name} a renunciar a su fuero sobre «${LAW[id].name}».`, 2, { set: s.id, k: [k.id], who: [r.id] }); }
  if (c.held > sim.tick) { if (!s.mayor) chooseMayor(sim, s, k, adults); treasury(sim, s, k, adults); return; }
  if (!c.council.length || sim.tick >= c.term) election(sim, s, k, adults);
  else if (month % 3 === 0 && c.council.length < Math.min(seats(s.pop), adults.length / 3)) { const p = top(adults.filter((q) => mayServe(sim, s, q) && !c.council.includes(q.id) && (q.civ === 1 || q.civ === 2) && q.office !== 'juez'), lead, 1)[0]; if (p) { c.council.push(p.id); note(sim, s, `${fullName(p)} ocupa una banca vacante del concejo.`); } }
  if (c.council.length) {
    const cur = sim.person(s.mayor); if (cur && mayorBy(sim, s) === 'corona' && month === 6 && (cur.loot > 10 || (s.loyalty < 28 && rng.chance(0.4))) && r) { s.mayor = 0; note(sim, s, `${fullName(r)} destituye a ${fullName(cur)} de la alcaldía.`); chooseMayor(sim, s, k, adults, cur.id); }
    if (!s.mayor) chooseMayor(sim, s, k, adults); const rest = adults.filter((p) => mayServe(sim, s, p) && p.id !== s.mayor && !p.office);
    if (!c.clerk) { const p = top(rest, clerkFit, 1)[0]; if (p) { c.clerk = p.id; if (p.bio.length < 45) sim.bio(p, `El concejo de ${s.name} le confió las arcas de la ciudad.`); } } if (!c.chief) { const p = top(rest.filter((q) => q.id !== c.clerk), chiefFit, 1)[0]; if (p) { c.chief = p.id; if (p.bio.length < 45) sim.bio(p, `Quedó al mando de la ronda de ${s.name} como alguacil.`); } }
  }
  treasury(sim, s, k, adults); ordinancesMonth(sim, s, k); councilVotes(sim, s, k, adults, comfort); if (month % 3 === s.id % 3) session(sim, s, k, adults, comfort);
  const m = sim.person(s.mayor), fee = c.ord.find((o) => o.id === 'tasa_vecinal')?.p ?? 0, happy = adults.reduce((a, p) => a + p.happy, 0) / Math.max(1, adults.length), run2 = c.ord.filter((o) => CITY_LAW[o.id].cost).reduce((a, o) => a + (o.ok ? 2 : -3), 0);
  c.support = clamp(c.support + (52 + (hasBuilding(sim, s, 'concejo') ? 8 : 0) + (happy - 50) * 0.5 - s.hungry * 0.6 - fee * 16 + (m ? (m.skills[S.LEAD] - 25) / 5 - Math.min(12, m.loot) : -6) + run2 - c.support) * 0.12);
  if (c.support < 18 && sim.tick - c.voted > TPY && c.term - sim.tick > TPY / 4) { c.term = sim.tick + 10; note(sim, s, 'Los vecinos se juntan en la plaza y exigen elecciones.'); sim.log('ley', `Los vecinos de ${s.name} echan a su concejo y llaman a elecciones.`, 2, { set: s.id, k: [k.id] }); }
}
/** La ciudad cae en manos de otro reino: se disuelve su concejo y pierde parte de sus arcas. Devuelve el botín. */
export function fallCity(sim: Sim, s: Settlement, win: Kingdom): { grain: number; gold: number } {
  const c = s.city, grain = c.chest * 0.5, gold = c.coin; c.chest -= grain; c.coin = 0; c.council = []; c.clerk = c.chief = 0; c.held = sim.tick + TPY; c.term = 0; c.support = 35;
  if (!has(win, 'provincia')) { c.fuero = {}; c.ord = []; } note(sim, s, `${win.name} toma la ciudad, disuelve el concejo y la interviene por un año.`); return { grain, gold };
}
/** Lo que el autogobierno aporta a la lealtad hacia el reino. */
export const cityLoyalty = (s: Settlement): number => (s.city.auto - 45) * 0.1 + (s.city.support - 50) * 0.06;
