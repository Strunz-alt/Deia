import { erase } from '../lore/realm';
import { WAYS, type Way } from '../culture/defense';
import { FLAG_MAX, flagOf } from '../politics/flag';
import { ATTRS, PSY, PSY_BASE, TRAITS, autoGenes, psy } from '../entities/body';
import { SKS } from '../entities/practice';
import { join } from '../orgs/guilds';
import { living, orgById } from '../orgs/orgs';
import { maxLife } from '../entities/body';
import { CURRENT } from '../law/thought';
import { lawSchool } from '../law/tiers';
import { SCHOOL, awaken } from '../magic/spells';
import { THOUGHT } from '../law/schools';
import { COSMO } from '../culture/cosmos';
import { ARMORS, ARMS, SUITS } from '../entities/gear';
import { TPY } from '../core/calendar';
import { setJob } from '../economy/labor';
import { fullName } from '../entities/life';
import { SPECIES } from '../entities/species';
import { hasCourts } from '../law/justice';
import { inst, refreshInstitutions } from '../law/institutions';
import { local } from '../law/seats';
import { cityFunds, dropOrdinance, mayServe, note, setFuero, setOrdinance, CITY_LAW } from '../law/city';
import { LAW } from '../law/catalog';
import { GOLD, eligible, fact } from '../law/legal';
import { GOVS, charisma, crown, succession } from '../politics/kingdom';
import { discharge, enlist, general, military, type MilOp } from '../politics/command';
import { TECH_BY_ID } from '../politics/tech';
import { isWater, walkable } from '../world/biomes';
import { bushCap, fishCap } from '../world/deposits';
import { ORE, ORE_NAMES } from '../world/world';
import type { Sim } from './sim';
import { JOBS, NRES, PERS, SKILLS, type Job, type Culture, type Kingdom, type Person, type Settlement } from './state';

/**
 * Edición directa del jugador. Cada cambio es una orden chica y serializable: qué cosa, qué campo y qué valor.
 * Los límites viven acá y la interfaz los lee, así un control nunca ofrece algo que la orden después rechaza.
 */
export type EditTarget = 'persona' | 'pueblo' | 'reino' | 'tierra' | 'cultura';
export type Post = 'general' | 'plaza' | 'gobernante' | 'heredero' | 'senador' | 'magistrado' | 'tribuno' | 'anciano' | 'alcalde' | 'concejal' | 'tesorero' | 'alguacil' | 'juez';
export type EditCommand =
  /** Cambia un campo. `i`: índice o clave dentro del campo (recurso, aptitud, rasgo, saber). */
  | { k: 'editar'; what: EditTarget; id: number; f: string; i?: number | string; v: number | string }
  /** Nombra o destituye. `at`: reino para los cargos del reino, pueblo para los de la ciudad. */
  | { k: 'cargo'; post: Post; at: number; id: number; on: boolean }
  /** Mando de las armas: provocar o desbaratar un golpe, pagar a la tropa, mover a alguien en el escalafón. */
  | { k: 'mando'; r: number; op: MilOp; id?: number }
  | { k: 'ordenanza'; s: number; id: string; on: boolean; p?: number }
  /** `on` null: la ciudad vuelve a la ley del reino. */
  | { k: 'fuero'; s: number; id: string; on: boolean | null; p?: number };

export interface Field { name: string; min: number; max: number; step?: number; get: (sim: Sim, o: never) => number }
const F = <T,>(name: string, min: number, max: number, get: (o: T) => number, step = 1): Field => ({ name, min, max, step, get: ((_: Sim, o: T) => get(o)) as Field['get'] });
const hpMax = (p: Person) => maxLife(p);
/** Barras de 0 a 100 de una persona. La salud va en porcentaje de lo que soporta su especie. */
export const PERSON_BARS: Record<string, Field> = { hp: F<Person>('Salud', 1, 100, (p) => (p.hp / hpMax(p)) * 100), hunger: F<Person>('Hambre', 0, 100, (p) => p.hunger), thirst: F<Person>('Sed', 0, 100, (p) => p.thirst), energy: F<Person>('Energía', 0, 100, (p) => p.energy), happy: F<Person>('Ánimo', 0, 100, (p) => p.happy), loyal: F<Person>('Lealtad al reino', 0, 100, (p) => p.loyal), fame: F<Person>('Fama', 0, 200, (p) => p.fame) };
export const PERSON_GOODS: Record<string, Field> = { grain: F<Person>('Grano en casa', 0, 9999, (p) => p.grain, 0.1), gold: F<Person>('Oro', 0, 9999, (p) => p.gold, 0.1), due: F<Person>('Impuestos que debe', 0, 9999, (p) => p.due, 0.1), weapon: F<Person>('Arma (0 no, 1 común, 2 acero)', 0, 2, (p) => p.weapon), armor: F<Person>('Clase de armadura (0 no, 1 ligera, 2 media, 3 pesada)', 0, 3, (p) => p.armor), gift: F<Person>('Don arcano', 0, 100, (p) => p.gift), mana: F<Person>('Maná', 0, 100, (p) => p.mana), helm: F<Person>('Casco (0 no, 1 sí)', 0, 1, (p) => p.helm ?? 0), limb: F<Person>('Brazales y grebas (0 no, 1 sí)', 0, 1, (p) => p.limb ?? 0), wear: F<Person>('Desgaste del arma', 0, 100, (p) => p.wear ?? 0), shield: F<Person>('Escudo (0 no, 1 sí)', 0, 1, (p) => p.shield), tool: F<Person>('Herramienta: usos', 0, 500, (p) => p.tool), cloth: F<Person>('Abrigo: meses', 0, 60, (p) => p.cloth) };
export const TOWN_FIELDS: Record<string, Field> = { loyalty: F<Settlement>('Lealtad al reino', 0, 100, (s) => s.loyalty), support: F<Settlement>('Apoyo al concejo', 0, 100, (s) => s.city.support), auto: F<Settlement>('Autonomía', 0, 100, (s) => (s.city.charter >= 0 ? s.city.charter : s.city.auto)) };
export const TOWN_FUNDS: Record<string, Field> = { chest: F<Settlement>('Arcas: grano', 0, 99999, (s) => s.city.chest), coin: F<Settlement>('Arcas: oro', 0, 99999, (s) => s.city.coin), tithe: F<Settlement>('Grano del templo', 0, 99999, (s) => s.tithe) };
export const KING_BARS: Record<string, Field> = { legit: F<Kingdom>('Legitimidad', 0, 100, (k) => k.legit), stab: F<Kingdom>('Estabilidad', 0, 100, (k) => k.legal.stab), trust: F<Kingdom>('Confianza judicial', 0, 100, (k) => k.legal.trust), corr: F<Kingdom>('Corrupción', 0, 100, (k) => k.legal.corr), exhaustion: F<Kingdom>('Hartazgo bélico', 0, 100, (k) => k.exhaustion) };
export const LAND_FIELDS: Record<string, Field> = { fert: { name: 'Fertilidad', min: 0, max: 100, get: ((sim: Sim, i: number) => sim.w.fert[i]) as Field['get'] }, trees: { name: 'Arbolado', min: 0, max: 100, get: ((sim: Sim, i: number) => sim.w.trees[i] / 2.55) as Field['get'] }, grass: { name: 'Pasto', min: 0, max: 100, get: ((sim: Sim, i: number) => sim.w.grass[i] / 2.55) as Field['get'] }, oreN: { name: 'Cantidad del yacimiento', min: 0, max: 255, get: ((sim: Sim, i: number) => sim.w.oreN[i]) as Field['get'] }, fish: { name: 'Peces', min: 0, max: 100, get: ((sim: Sim, i: number) => (sim.w.fish[i] / Math.max(1, fishCap(sim.w.biome[i]))) * 100) as Field['get'] }, berry: { name: 'Frutos', min: 0, max: 100, get: ((sim: Sim, i: number) => (sim.w.berry[i] / Math.max(1, bushCap(sim.w, i))) * 100) as Field['get'] } };
export { TRAITS };
const BONUS: Record<string, [number, number]> = { genio: [3, 35], 'fortachón': [2, 15], 'carismático': [5, 25] };
export const FIXABLE: Job[] = JOBS.filter((j) => j !== 'gobernante' && j !== 'juez' && j !== 'ninguno');
export const ORES = [ORE.NONE, ORE.STONE, ORE.IRON, ORE.COAL, ORE.GOLD, ORE.COPPER, ORE.TIN, ORE.CLAY].map((o) => [o, ORE_NAMES[o]] as [number, string]);
/** Suma de bienes públicos de un reino, por recurso. */
export const publicStock = (sim: Sim, k: Kingdom, r: number): number => sim.livingSetts(k.id).reduce((a, s) => a + s.fisc[r], 0);
/** Edades posibles sin romper su familia: mayor que sus hijos y menor que sus padres. */
export function ageRange(sim: Sim, p: Person): [number, number] {
  const d = SPECIES[p.sp]; let lo = 0, hi = Math.round(d.life * 1.3); for (const id of p.children) { const q = sim.anyone(id); if (q) lo = Math.max(lo, Math.ceil((sim.tick - q.born) / TPY + 14)); } for (const id of [p.mother, p.father]) { const q = sim.anyone(id); if (q) hi = Math.min(hi, Math.floor((sim.tick - q.born) / TPY - 14)); } if (p.spouse || p.office || p.job !== 'ninguno') lo = Math.max(lo, Math.ceil(d.adult)); if (hi < lo) { const now = Math.floor(sim.age(p)); return [now, now]; } return [lo, hi];
}
const num = (v: number | string, f: { min: number; max: number }): number | null => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? Math.max(f.min, Math.min(f.max, n)) : null; };
const pct = { min: 0, max: 100 }, qty = { min: 0, max: 99999 };
const clean = (v: number | string): string => String(v).replace(/[<>&"']/g, '').replace(/\s+/g, ' ').trim().slice(0, 28);

export function edit(sim: Sim, c: Extract<EditCommand, { k: 'editar' }>): void {
  if (c.what === 'persona') { const p = sim.person(c.id); if (p && !p.dead) editPerson(sim, p, c.f, c.i, c.v); }
  else if (c.what === 'pueblo') { const s = sim.sett(c.id); if (s) editTown(sim, s, c.f, c.i, c.v); }
  else if (c.what === 'reino') { const k = sim.king(c.id); if (k && !k.dead) editKing(sim, k, c.f, c.i, c.v); }
  else if (c.what === 'cultura') { const q = sim.culture(c.id); if (q) editCulture(sim, q, c.f, c.v); }
  else if (Number.isInteger(c.id) && c.id >= 0 && c.id < sim.w.w * sim.w.h) editLand(sim, c.id, c.f, c.v);
}
/** La cosmovisión cambia todo lo propio: arma, leyes que puede dictar y oficios que honra. */
function editCulture(sim: Sim, c: Culture, f: string, v: number | string): void {
  if (f === 'name') { const t = clean(v); if (t) c.name = t; } else if (f === 'ripe') { const n = num(v, pct); if (n !== null) c.ripe = n; }
  else if (f === 'fort') { const n = num(v, pct); if (n !== null) c.fort.v = n; } else if (f === 'way') { if (WAYS[v as Way]) c.fort.way = v as Way; }
  else if (f === 'cosmos' && COSMO[String(v)] && c.cosmos !== v) { c.cosmos = String(v); const s = sim.livingSetts().find((q) => q.culture === c.id); sim.log('cultura', `Una revelación cambia la mirada del ${c.name}, que ahora entiende el mundo a la manera ${COSMO[c.cosmos].adj}.`, 3, s ? { set: s.id } : {}); }
}
function changed(sim: Sim, p: Person): void { const t = 'Una voluntad superior cambió su forma de ser.'; if (!p.bio.slice(-3).some((b) => b.s === t)) sim.bio(p, t); }
/** Por qué no se le puede cambiar la especie, o vacío. La sangre de una familia no se reescribe. */
export function speciesLock(sim: Sim, p: Person): string { if (!sim.adult(p)) return 'es menor'; if (p.children.length) return 'tiene hijos de su sangre'; if ([p.mother, p.father].some((id) => sim.anyone(id))) return 'se conocen sus padres'; if (p.spouse) return 'está en pareja'; return ''; }
export const orgLock = (sim: Sim, p: Person): string => (!sim.adult(p) ? 'es menor' : p.army ? 'está en campaña' : p.master ? 'no es libre' : p.party > 0 ? 'está de viaje con su partida' : '');
function editPerson(sim: Sim, p: Person, f: string, i: number | string | undefined, v: number | string): void {
  const n = num(v, pct);
  if (f === 'pers' || f === 'skills') { const j = Number(i); if (n === null || !Number.isInteger(j) || j < 0 || j >= (f === 'pers' ? PERS : SKILLS).length) return; p[f][j] = n; changed(sim, p); return; }
  if (f === 'trait') { const t = String(i), d = TRAITS[t]; if (!d) return; const had = p.traits.includes(t); if (t === 'don arcano') { p.gift = Number(v) ? Math.max(p.gift, 60) : 0; if (!Number(v)) p.magic = ''; } if (Number(v) && !had) { p.traits = [...p.traits.filter((q) => !d.no?.includes(q) && !TRAITS[q]?.no?.includes(t)), t]; const b = BONUS[t]; if (b) p.skills[b[0]] = Math.min(100, p.skills[b[0]] + b[1]); } else if (!Number(v) && had) p.traits = p.traits.filter((q) => q !== t); else return; changed(sim, p); return; }
  if (f in PERSON_BARS) { const q = num(v, PERSON_BARS[f]); if (q === null) return; if (f === 'hp') p.hp = Math.max(1, (q / 100) * hpMax(p)); else (p as unknown as Record<string, number>)[f] = q; return; }
  if (f in PERSON_GOODS) { const q = num(v, PERSON_GOODS[f]); if (q !== null) (p as unknown as Record<string, number>)[f] = ['weapon', 'armor', 'shield', 'helm', 'limb'].includes(f) ? Math.round(q) : q; return; }
  switch (f) {
    case 'gen': { const j = Number(i); if (n === null || !ATTRS[j]) break; p.gen = autoGenes(p); p.gen[j] = Math.max(5, Math.min(95, Math.round(n))); p.hp = Math.min(p.hp, hpMax(p)); changed(sim, p); break; }
    case 'sk': { const j = String(i); if (n === null || !SKS.some((d) => d.id === j)) break; (p.sk ??= {})[j] = Math.round(n); changed(sim, p); break; }
    case 'bent': { const j = String(i); if (n === null || PSY_BASE.has(j) || !PSY.some((d) => d.id === j)) break; p.bent = { ...p.bent, [j]: 0 }; p.bent[j] = Math.round(n - psy(p, j)); changed(sim, p); break; }
    case 'nick': { const t = clean(v); if (t) p.nick = t; else p.nick = undefined; break; }
    case 'look': { const q = Math.round(Number(v)); if (q >= 0 && q <= 3) p.look = ((p.look ?? p.id >> 2) & ~3) | q; break; }
    case 'ink': { if (i !== undefined && i !== '') p.ink = p.ink?.filter((_, j) => j !== Number(i)); else { const t = clean(v); if (t && (p.ink?.length ?? 0) < 6) p.ink = [...(p.ink ?? []), t]; } if (!p.ink?.length) p.ink = undefined; break; }
    case 'bond': { const q = sim.person(Number(i ?? v)); if (!q || q.dead || q.id === p.id) break; const val = i === undefined ? 30 : num(v, { min: -100, max: 100 }); if (val === null) break; for (const [x, y] of [[p, q], [q, p]]) { const r = x.rel.find((z) => z.id === y.id); if (r) r.v = Math.round(val); else x.rel.push({ id: y.id, v: Math.round(val) }); } break; }
    case 'org': { const id = Math.round(Number(v)), old = orgById(sim, p.adv?.org), to = id ? living(sim, 'aventureros').find((o) => o.id === id) : undefined; if (id && (!to || orgLock(sim, p))) break; if (p.party > 0) break; if (old) { old.men = old.men.filter((q) => q !== p.id); if (old.head === p.id) old.head = 0; } if (p.adv) p.adv.org = 0; if (to) join(sim, to, p); break; }
    case 'sp': { const q = Math.round(Number(v)); if (!SPECIES[q] || q === p.sp || speciesLock(sim, p)) break; const part = sim.age(p) / SPECIES[p.sp].life; p.sp = q; p.born = sim.tick - Math.round(Math.max(SPECIES[q].adult, part * SPECIES[q].life) * TPY); p.hp = hpMax(p); sim.bio(p, `Una voluntad superior cambió su sangre: ahora es ${SPECIES[q].name}.`); break; }
    case 'heal': if (p.body) { p.body.w = []; p.body.ko = p.body.down = 0; } p.bleed = 0; p.hp = hpMax(p); break;
    case 'name': case 'fam': { const t = clean(v); if (t) p[f] = t; break; }
    case 'age': { const [lo, hi] = ageRange(sim, p), q = num(v, { min: lo, max: hi }); if (q !== null) p.born = sim.tick - Math.round(q * TPY); break; }
    case 'civ': { const q = Math.round(Number(v)); if (!(q >= 0 && q <= 3)) break; p.master = 0; p.civ = q; break; }
    case 'religion': { const r = Number(v); if (!r) p.religion = 0; else if (sim.religion(r) && !sim.religion(r)!.dead) p.religion = r; break; }
    case 'sick': if (!Number(v)) { p.sick = 0; p.sickT = 0; } break;
    case 'magic': { const t = String(v); if (!t) { p.magic = ''; if (p.arm === 11) p.arm = 0; if (p.job === 'hechicero') { p.fix = ''; setJob(sim, p, 'ninguno'); } } else if (SCHOOL[t] && sim.adult(p)) awaken(sim, p, t); break; }
    case 'suit': { const q = Math.round(Number(v)); if (q < 0 && ARMORS[-q]) { p.armor = -q; p.suit = 0; } else if (q > 0 && SUITS[q]) { p.armor = SUITS[q].cls; p.suit = q; } else if (!q) p.armor = p.suit = 0; break; }
    case 'alt': { const q = Math.round(Number(v)); if (!q) p.alt = undefined; else if (ARMS[q]) p.alt = { arm: q, weapon: Math.max(1, p.weapon) }; break; }
    case 'arm': { const q = Math.round(Number(v)); if (q === -1) { p.weapon = 0; if (ARMS[p.arm].id === 'baston') p.arm = 0; } else if (ARMS[q]) { p.arm = q; if (!p.weapon && ARMS[q].id !== 'baston') p.weapon = 1; if (ARMS[q].two) p.shield = 0; } break; }
    case 'job': {
      if (v === '') { p.fix = ''; break; } const j = v as Job; if (!FIXABLE.includes(j) || !sim.adult(p) || p.army || p.exp) break;
      const s = sim.sett(p.set); if (!s || sim.king(s.kingdom)?.ruler === p.id) break; if (p.office === 'juez') unseat(sim, p); if (s.mayor === p.id) s.mayor = 0; p.fix = j; if (j === 'hechicero' && !p.magic) awaken(sim, p); setJob(sim, p, j); break;
    }
  }
}
function editTown(sim: Sim, s: Settlement, f: string, i: number | string | undefined, v: number | string): void {
  const r = Number(i), q = num(v, qty);
  if (f === 'stock' || f === 'fisc') { if (q === null || !Number.isInteger(r) || r < 0 || r >= NRES) return; s[f][r] = q; return; }
  if (f in TOWN_FUNDS) { if (q === null) return; if (f === 'tithe') s.tithe = q; else s.city[f as 'chest' | 'coin'] = q; return; }
  if (f === 'name') { const t = clean(v); if (!t || t === s.name) return; const old = s.name; s.name = t; const k = sim.king(s.kingdom); if (k && k.base === old) rename(k, t); note(sim, s, `${old} pasa a llamarse ${t}.`); sim.log('cultura', `${old} pasa a llamarse ${t}.`, 2, { set: s.id }); return; }
  if (f === 'auto') { if (v === '' || Number(v) < 0) { if (s.city.charter >= 0) note(sim, s, 'La autonomía vuelve a depender del reino.'); s.city.charter = -1; return; } const n = num(v, pct); if (n === null) return; s.city.charter = s.city.auto = Math.round(n); return; }
  if (f === 'juris') { const t = String(v); if (t && (!CURRENT[t] || !lawSchool(sim, s))) return; s.juris = t; note(sim, s, t ? `La escuela de derecho enseña desde hoy: ${CURRENT[t].name.toLowerCase()}.` : 'La escuela de derecho se queda sin corriente.'); return; }
  if (f === 'thought') { const t = String(v); if (t && !THOUGHT[t]) return; s.thought = t; note(sim, s, t ? `La academia abraza la escuela ${THOUGHT[t].name.toLowerCase()}.` : 'La academia se queda sin corriente.'); return; }
  const n = num(v, pct); if (n === null) return; if (f === 'loyalty') s.loyalty = n; else if (f === 'support') s.city.support = n;
}
const rename = (k: Kingdom, base: string) => { k.base = base; k.name = GOVS[k.gov].name(base); };
/** Un saber se puede quitar sólo si ningún otro ya aprendido se apoya en él. */
export const techLock = (k: Kingdom, id: string): string => { const d = TECH_BY_ID[id]; if (!d) return 'no existe'; const names = (l: string[]) => l.map((t) => TECH_BY_ID[t].name.toLowerCase()).join(' y '); if (k.techs[id] === undefined) { const miss = d.req.filter((t) => k.techs[t] === undefined); return miss.length ? `falta ${names(miss)}` : ''; } const up = Object.keys(k.techs).filter((t) => TECH_BY_ID[t]?.req.includes(id)); return up.length ? `lo necesita ${names(up)}` : ''; };
function editKing(sim: Sim, k: Kingdom, f: string, i: number | string | undefined, v: number | string): void {
  if (f in KING_BARS) { const n = num(v, pct); if (n === null) return; if (f === 'legit' || f === 'exhaustion') k[f] = n; else k.legal[f as 'stab' | 'trust' | 'corr'] = n; return; }
  switch (f) {
    case 'name': { const t = clean(v); if (!t || t === k.base) break; const old = k.name; rename(k, t); fact(sim, k, 'gobierno', `${old} pasa a llamarse ${k.name}.`); sim.log('reino', `${old} pasa a llamarse ${k.name}.`, 2, { k: [k.id], set: k.capital }); break; }
    case 'color': { // Un número elige de la paleta; un #rrggbb, un color propio.
      const n = typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? 0x1000000 + parseInt(v.slice(1), 16) : Math.floor(Number(v)); if (Number.isInteger(n) && n >= 0 && n < 0x2000000 && (n < 16 || n >= 0x1000000)) k.color = n; break;
    }
    case 'flag': { const n = Math.floor(Number(v)), at = String(i) as 'p' | 'c' | 'e', max = FLAG_MAX[at]; if (max === undefined || !(n >= 0 && n < max)) break; k.flag = { ...flagOf(k), [at]: n }; break; }
    case 'treasury': { const q = num(v, qty); if (q !== null) k.treasury = q; break; }
    case 'fisc': {
      // Lo que falta aparece en la capital; lo que sobra se quita de todos los depósitos en proporción.
      const r = Number(i), q = num(v, qty), cap = sim.sett(k.capital) ?? sim.livingSetts(k.id)[0]; if (q === null || !cap || !Number.isInteger(r) || r < 0 || r >= NRES) break; const have = publicStock(sim, k, r); if (q >= have) cap.fisc[r] += q - have; else for (const s of sim.livingSetts(k.id)) s.fisc[r] *= q / have; break;
    }
    case 'tech': { const id = String(i); if (!TECH_BY_ID[id] || techLock(k, id)) break; if (Number(v)) { if (k.techs[id] === undefined) { k.techs[id] = sim.tick; if (k.research === id) k.research = ''; sim.log('tecnologia', `${k.name} despierta sabiendo ${TECH_BY_ID[id].name}.`, 2, { k: [k.id], set: k.capital }); } } else erase(sim, k, id); break; }
    case 'religion': { const r = sim.religion(Number(v)); if (r && !r.dead) k.religion = r.id; break; }
    case 'capital': { const s = sim.sett(Number(v)); if (!s || s.kingdom !== k.id || s.id === k.capital) break; k.capital = s.id; s.status = 'propia'; s.statute = null; const e = sim.log('reino', `${s.name} pasa a ser la capital de ${k.name}.`, 3, { k: [k.id], set: s.id }); fact(sim, k, 'gobierno', e.s); refreshInstitutions(sim, k); break; }
  }
}
function editLand(sim: Sim, i: number, f: string, v: number | string): void {
  const w = sim.w, d = LAND_FIELDS[f]; if (f === 'ore') { const o = Number(v); if (!ORES.some((q) => q[0] === o) || landLock(sim, i, 'oreN')) return; w.ore[i] = o; w.oreN[i] = o ? Math.max(120, w.oreN[i]) : 0; reveal(sim, i); sim.touch(i); return; }
  if (!d || landLock(sim, i, f)) return; const n = num(v, d); if (n === null) return;
  if (f === 'fert') w.fert[i] = n; else if (f === 'trees') w.trees[i] = Math.round(n * 2.55); else if (f === 'grass') w.grass[i] = Math.round(n * 2.55); else if (f === 'fish') w.fish[i] = Math.round((n / 100) * fishCap(w.biome[i])); else if (f === 'berry') w.berry[i] = Math.round((n / 100) * bushCap(w, i)); else if (f === 'oreN') { w.oreN[i] = Math.round(n); if (!n) w.ore[i] = ORE.NONE; reveal(sim, i); } sim.touch(i);
}
/** El pueblo dueño de la tierra se entera de la veta nueva sin tener que explorarla. */
function reveal(sim: Sim, i: number): void { const s = sim.sett(sim.w.owner[i]); if (s && sim.w.oreN[i] && !s.ores.includes(i)) s.ores.push(i); }
export function landLock(sim: Sim, i: number, f: string): string {
  const w = sim.w, b = w.biome[i]; if (f === 'fish') return fishCap(b) ? '' : 'acá no hay agua con peces'; if (isWater(b)) return 'es agua'; if (f === 'berry') return bushCap(w, i) ? '' : 'acá no crece ningún arbusto';
  if (w.bld[i]) return 'hay un edificio'; if ((f === 'oreN' || f === 'trees') && (w.crop[i] || w.road[i])) return 'hay un campo o un camino'; return f === 'trees' && !walkable(b) ? 'acá no crece nada' : '';
}

// ------------------------------------------------------------------ cargos
export const REALM_POSTS: Post[] = ['gobernante', 'heredero', 'general', 'senador', 'magistrado', 'tribuno', 'anciano'], CITY_POSTS: Post[] = ['alcalde', 'concejal', 'tesorero', 'alguacil', 'juez', 'plaza'];
export const POST_NAMES: Record<Post, string> = { general: 'Mando del ejército', plaza: 'Comandancia de la plaza', gobernante: 'Gobernante', heredero: 'Sucesión', senador: 'Senado', magistrado: 'Magistraturas', tribuno: 'Tribunado', anciano: 'Consejo de ancianos', alcalde: 'Alcaldía', concejal: 'Concejo', tesorero: 'Tesorería municipal', alguacil: 'Alguacilazgo', juez: 'Judicatura' };
const BODY = { senador: 'senado', magistrado: 'magistrados', tribuno: 'tribunado', anciano: 'ancianos' } as const;
/** Quiénes ocupan hoy un cargo. */
export function holders(sim: Sim, post: Post, at: number): number[] {
  const s = sim.sett(at), k = sim.king(at); if (CITY_POSTS.includes(post)) { if (!s) return []; const c = s.city; return (post === 'alcalde' ? [s.mayor] : post === 'concejal' ? c.council : post === 'tesorero' ? [c.clerk] : post === 'alguacil' ? [c.chief] : post === 'plaza' ? sim.mem(s.id).filter((p) => !p.dead && p.rank === 3).map((p) => p.id) : s.judges).filter(Boolean); }
  if (!k) return []; if (post === 'general') { const p = general(sim, k); return p ? [p.id] : []; } if (post === 'gobernante') return k.ruler ? [k.ruler] : []; if (post === 'heredero') return k.legal.heir ? [k.legal.heir] : []; return inst(k, BODY[post as keyof typeof BODY])?.members ?? [];
}
/** Por qué alguien no puede ocupar un cargo; '' si puede. */
export function postLock(sim: Sim, post: Post, at: number, p: Person): string {
  if (p.dead) return 'murió'; if (post === 'general' || post === 'plaza') { const k = sim.kingOf(p); if (post === 'plaza' ? p.set !== at : k?.id !== at) return post === 'plaza' ? 'no vive en la ciudad' : 'no es del reino'; if (holders(sim, post, at).includes(p.id)) return 'ya lo ocupa'; if (!sim.adult(p)) return 'es menor de edad'; if (k!.ruler === p.id) return 'gobierna el reino'; if (p.master) return 'no es una persona libre'; if (p.exp) return 'está en una expedición'; if (p.jail > sim.tick) return 'está en la cárcel'; return p.office ? `ya es ${p.office}` : p.job === 'gobernante' ? 'gobierna la ciudad' : ''; } if (holders(sim, post, at).includes(p.id)) return 'ya lo ocupa'; if (p.exp) return 'está en una expedición'; if (p.jail > sim.tick) return 'está en la cárcel';
  if (CITY_POSTS.includes(post)) {
    const s = sim.sett(at); if (!s || p.set !== at) return 'no vive en la ciudad'; const k = sim.king(s.kingdom); const free: boolean = mayServe(sim, s, p); if (!free) return k?.ruler === p.id ? 'gobierna el reino' : !sim.adult(p) ? 'es menor de edad' : p.army ? 'está en campaña' : 'no es una persona libre';
    if (post === 'juez') { if (!k || !(hasCourts(k) || s.city.ord.some((o) => o.id === 'juez_paz'))) return 'ni el reino ni la ciudad tienen jueces propios'; if (s.city.council.includes(p.id) || s.mayor === p.id) return 'ya tiene un cargo en el concejo'; } return p.office ? `ya es ${p.office}` : '';
  }
  const k = sim.king(at); if (!k || sim.kingOf(p) !== k) return 'no es del reino'; if (!sim.adult(p)) return 'es menor de edad'; if (post === 'gobernante') return ''; if (p.id === k.ruler) return 'ya gobierna'; if (p.master) return 'no es una persona libre'; if (post === 'heredero') return '';
  if (!inst(k, BODY[post as keyof typeof BODY])) return 'el reino no tiene esa institución'; if (!eligible(sim, p)) return 'no tiene la ciudadanía'; if (p.army) return 'está en campaña'; return p.office && post !== 'anciano' ? `ya es ${p.office}` : '';
}
/** Deja todos los cargos que impiden asumir otro. */
function unseat(sim: Sim, p: Person): void { const s = sim.sett(p.set), k = sim.kingOf(p); if (s) { s.judges = s.judges.filter((q) => q !== p.id); if (p.job === 'juez') setJob(sim, p, 'ninguno'); } if (k) for (const q of k.legal.inst) if (q.k === 'senado' || q.k === 'magistrados' || q.k === 'tribunado') q.members = q.members.filter((x) => x !== p.id); p.office = ''; }
export function appoint(sim: Sim, c: Extract<EditCommand, { k: 'cargo' }>): void {
  const p = sim.person(c.id); if (!p) return;
  if (!c.on) { if (holders(sim, c.post, c.at).includes(p.id)) dismiss(sim, c.post, c.at, p); return; } if (postLock(sim, c.post, c.at, p)) return; if (c.post === 'general' || c.post === 'plaza') { enlist(sim, sim.kingOf(p)!, p, c.post === 'general' ? 4 : 3); return; }
  if (CITY_POSTS.includes(c.post)) {
    const s = sim.sett(c.at)!, y = s.city; if (c.post === 'alcalde') { s.mayor = p.id; p.fame += 5; } else if (c.post === 'concejal') { y.council.push(p.id); if (!y.term) { y.term = sim.tick + TPY * 3; y.voted = sim.tick; } y.held = 0; } else if (c.post === 'tesorero') { y.clerk = p.id; if (y.chief === p.id) y.chief = 0; } else if (c.post === 'alguacil') { y.chief = p.id; if (y.clerk === p.id) y.clerk = 0; } else { p.fix = ''; s.judges.push(p.id); p.office = 'juez'; setJob(sim, p, 'juez'); }
    if (c.post === 'alcalde') p.fix = ''; note(sim, s, `${POST_NAMES[c.post]}: una voluntad que nadie discute nombra a ${fullName(p)}.`); sim.bio(p, `Una voluntad superior le dio un cargo en ${s.name}: ${POST_NAMES[c.post].toLowerCase()}.`); return;
  }
  const k = sim.king(c.at)!;
  if (c.post === 'gobernante') { const s = sim.sett(p.set), old = sim.person(k.ruler); unseat(sim, p); if (s) { if (s.mayor === p.id) s.mayor = 0; const y = s.city; y.council = y.council.filter((q) => q !== p.id); if (y.clerk === p.id) y.clerk = 0; if (y.chief === p.id) y.chief = 0; } p.fix = ''; if (k.legal.heir === p.id) k.legal.heir = k.legal.heirFix = 0; crown(sim, k, p, 'es impuesto por una voluntad superior'); if (old && old !== p && old.job === 'gobernante') setJob(sim, old, 'ninguno'); }
  else if (c.post === 'heredero') { k.legal.heir = p.id; k.legal.heirFix = 1; fact(sim, k, 'gobierno', `${fullName(p)} queda como sucesión del mando de ${k.name}.`); sim.bio(p, `Quedó como sucesión del mando de ${k.name}.`); }
  else { inst(k, BODY[c.post as keyof typeof BODY])!.members.push(p.id); if (c.post !== 'anciano') p.office = c.post; p.fame += 3; sim.bio(p, `Una voluntad superior le dio una banca: ${POST_NAMES[c.post].toLowerCase()} de ${k.name}.`); }
  refreshInstitutions(sim, k);
}
function dismiss(sim: Sim, post: Post, at: number, p: Person): void {
  if (post === 'general' || post === 'plaza') { discharge(sim, sim.kingOf(p)!, p); return; }
  if (CITY_POSTS.includes(post)) {
    const s = sim.sett(at)!, y = s.city; if (post === 'alcalde') s.mayor = 0; else if (post === 'concejal') y.council = y.council.filter((q) => q !== p.id); else if (post === 'tesorero') y.clerk = 0; else if (post === 'alguacil') y.chief = 0; else unseat(sim, p);
    note(sim, s, `${POST_NAMES[post]}: una voluntad que nadie discute aparta a ${fullName(p)}.`); sim.bio(p, `Perdió su cargo en ${s.name} sin que nadie supiera explicar por qué.`); return;
  }
  const k = sim.king(at)!; if (post === 'heredero') { k.legal.heir = k.legal.heirFix = 0; return; }
  if (post === 'gobernante') { p.title = ''; setJob(sim, p, 'ninguno'); sim.bio(p, `Perdió el gobierno de ${k.name} por una voluntad superior.`); fact(sim, k, 'gobierno', `${fullName(p)} deja el mando de ${k.name} por una voluntad superior.`); k.ruler = 0; succession(sim, k, p); if (!k.ruler || k.ruler === p.id) { const o = sim.livingSetts(k.id).flatMap((s) => sim.mem(s.id)).filter((q) => q !== p && !q.dead && !q.exp && !q.master && sim.adult(q)).sort((a, b) => charisma(b) - charisma(a) || a.id - b.id)[0]; crown(sim, k, o ?? p, 'es reconocido a falta de otra persona'); } }
  else { const q = inst(k, BODY[post as keyof typeof BODY])!; q.members = q.members.filter((x) => x !== p.id); if (post !== 'anciano') p.office = ''; sim.bio(p, `Perdió su banca en ${k.name}.`); }
}

export function ordinance(sim: Sim, c: Extract<EditCommand, { k: 'ordenanza' }>): void { const s = sim.sett(c.s); if (!s || !CITY_LAW[c.id]) return; if (c.on) setOrdinance(sim, s, c.id, { p: c.p, how: 'divina' }); else dropOrdinance(sim, s, c.id, 'Por una voluntad que nadie discute, cae'); }
export function fuero(sim: Sim, c: Extract<EditCommand, { k: 'fuero' }>): void { const s = sim.sett(c.s); if (s && LAW[c.id] && local(c.id)) setFuero(sim, s, c.id, c.on, 'divina', 0, 0, c.p); }
export function command(sim: Sim, c: Extract<EditCommand, { k: 'mando' }>): void { const k = sim.king(c.r); if (k && !k.dead) military(sim, k, c.op, c.id); }
export { GOLD, cityFunds };
