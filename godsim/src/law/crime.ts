import { remember } from '../mind/memory';
import { startFight } from '../combat/duel';
import { injure, psy } from '../entities/body';
import { give } from '../entities/items';
import { manual } from '../player/me';
import { fullName, hurt, relate } from '../entities/life';
import { ANIMALS } from '../entities/species';
import { burnBuilding, buildingsOf } from '../economy/buildings';
import { dropAll, load, take, unload } from '../economy/storage';
import { hasTech } from '../politics/tech';
import { atWarAny } from '../politics/kingdom';
import { wallLevel } from '../politics/defense';
import { gateHp, hitPart, ringNow } from '../siege/walls';
import type { Sim } from '../sim/sim';
import { P, R, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { cash, has, hasIn, isSlave, transfer, type Lawful } from './legal';
import { ruled, type Case } from './types';

export type CrimeCat = 'personas' | 'bienes' | 'estado' | 'sacros' | 'civil';
export interface CrimeDef { name: string; cat: CrimeCat; /** Gravedad, 0-10. */ sev: number }
export const CRIMES: Record<string, CrimeDef> = {
  homicidio: { name: 'Homicidio', cat: 'personas', sev: 9 }, lesiones: { name: 'Lesiones', cat: 'personas', sev: 4 }, secuestro: { name: 'Secuestro', cat: 'personas', sev: 7 }, rapto: { name: 'Rapto', cat: 'personas', sev: 6 }, tortura: { name: 'Tormento', cat: 'personas', sev: 6 }, familiar: { name: 'Violencia intrafamiliar', cat: 'personas', sev: 5 },
  hurto: { name: 'Hurto', cat: 'bienes', sev: 2 }, robo: { name: 'Robo', cat: 'bienes', sev: 5 }, saqueo: { name: 'Saqueo del depósito público', cat: 'bienes', sev: 5 }, incendio: { name: 'Incendio intencional', cat: 'bienes', sev: 7 }, vandalismo: { name: 'Vandalismo', cat: 'bienes', sev: 2 }, abigeato: { name: 'Robo de ganado', cat: 'bienes', sev: 4 }, usurpacion: { name: 'Usurpación de propiedad', cat: 'bienes', sev: 4 }, falsedad: { name: 'Falsificación de títulos', cat: 'bienes', sev: 4 },
  traicion: { name: 'Traición', cat: 'estado', sev: 10 }, rebelion: { name: 'Conspiración', cat: 'estado', sev: 10 }, desercion: { name: 'Deserción militar', cat: 'estado', sev: 6 }, corrupcion: { name: 'Corrupción', cat: 'estado', sev: 5 }, malversacion: { name: 'Malversación de fondos públicos', cat: 'estado', sev: 6 }, espionaje: { name: 'Espionaje', cat: 'estado', sev: 7 }, viajeros: { name: 'Ataque a viajeros', cat: 'estado', sev: 6 }, moneda: { name: 'Falsificación monetaria', cat: 'estado', sev: 6 }, evasion: { name: 'Evasión de impuestos', cat: 'estado', sev: 2 },
  blasfemia: { name: 'Blasfemia', cat: 'sacros', sev: 2 }, sacrilegio: { name: 'Sacrilegio', cat: 'sacros', sev: 5 }, profanacion: { name: 'Profanación funeraria', cat: 'sacros', sev: 4 }, cultos: { name: 'Culto prohibido', cat: 'sacros', sev: 3 }, ritos: { name: 'Falta a los ritos', cat: 'sacros', sev: 1 },
  linderos: { name: 'Pleito de linderos', cat: 'civil', sev: 0 }, deuda: { name: 'Pleito por deuda', cat: 'civil', sev: 0 }, herencia: { name: 'Pleito por una herencia', cat: 'civil', sev: 0 },
};
const LAW_OF: Record<CrimeCat, string> = { personas: 'del_personas', bienes: 'del_bienes', estado: 'del_estado', sacros: 'del_sacros', civil: '' };
/** ¿Lo que hizo es delito acá? La costumbre castiga por sí sola el homicidio, el hurto y la conspiración. */
export const typified = (k: Lawful | undefined, id: string): boolean => { const d = CRIMES[id]; return d.cat === 'civil' || id === 'homicidio' || id === 'hurto' || id === 'rebelion' || has(k, id === 'cultos' ? 'cultos_prohib' : id === 'ritos' ? 'deberes_rel' : LAW_OF[d.cat]); };

type Init = { crime: string; author: number; victim?: number; suspect?: number; accuser?: number; ev?: number; x: number; y: number; ref?: number; loss?: number; note?: string; fact?: number };
export function openCase(sim: Sim, s: Settlement, k: Kingdom, o: Init): Case {
  const au = sim.person(o.author), sly = au?.sk?.sigilo ?? 0, wit: number[] = []; sim.pgrid.near(o.x, o.y, 3, (q) => { if (wit.length < 4 && !q.dead && (!sly || sim.rng.chance(1 - sly / 170)) && q.id !== o.author && q.id !== o.victim && sim.adult(q)) wit.push(q.id); });
  const c: Case = { id: sim.id(), set: s.id, k: k.id, crime: o.crime, t: sim.tick, at: sim.tick, x: o.x, y: o.y, author: o.author, victim: o.victim ?? 0, suspect: o.suspect ?? 0, accuser: o.accuser ?? 0, wit, ev: o.ev ?? 0, tries: 0, stage: o.suspect ? 'juicio' : 'oculto', guard: 0, judge: 0, how: '', yes: 0, no: 0, loss: o.loss ?? 0, pen: [], note: o.note ?? '', fine: 0, ref: o.ref ?? 0, appealed: false, ...(o.fact ? { fact: o.fact } : {}) };
  sim.st.cases.push(c); const v = c.victim && c.victim !== c.author ? sim.person(c.victim) : undefined, d = CRIMES[c.crime]; // Quien lo sufre lo recuerda; si vio la cara, recuerda también quién.
  if (v && !v.dead && (d.cat === 'personas' || d.cat === 'bienes') && (c.crime !== 'lesiones' || !v.fight)) remember(sim, v, 'agravio', { a: c.crime === 'secuestro' || c.crime === 'rapto' || c.crime === 'lesiones' ? au : undefined, s: d.name.toLowerCase(), f: 0.55 + d.sev * 0.07 }); return c;
}

// ------------------------------------------------------------------ tentación
const hold = (sim: Sim, q: Person, by: Person, days: number) => { dropAll(sim, q); q.held = sim.tick + days; q.path = null; const b = by.home ? sim.buildings.get(by.home) : undefined; q.task = { k: 'retenido', x: b?.x ?? by.x, y: b?.y ?? by.y, ph: 0, t: days, id: by.id, a: 0, b: 0 }; };
/** Una caravana cargada cerca del asentamiento. */
const caravan = (sim: Sim, p: Person): Person | undefined => { let v: Person | undefined; sim.pgrid.near(p.x, p.y, 14, (q) => { if (q.task?.k === 'comerciar' && q.carryN > 2 && q !== p && !q.army) { v = q; return true; } }); return v; };
/** Cada delito elige su blanco y tiene efecto real; si no encuentra ocasión, no ocurre. */
const DEEDS: Record<string, (sim: Sim, p: Person, s: Settlement, k: Kingdom, q: Person) => Omit<Init, 'crime' | 'author'> | null> = {
  lesiones: (sim, p, _s, _k, q) => { const f = p.rel.find((r) => r.v < -15), v = (f && sim.person(f.id)) || q; if (v.set !== p.set || v.army) return null; if (!v.exp && sim.adult(v) && Math.max(Math.abs(v.x - p.x), Math.abs(v.y - p.y)) < 10) startFight(sim, p, v, 'sangre', 'una agresión'); else { const n = 14 + sim.rng.int(16); hurt(sim, v, n, 'heridas de una pelea', p.id); injure(sim, v, n, 'golpe', 'una agresión'); } relate(v, p.id, -30); return { victim: v.id, x: v.x, y: v.y }; },
  secuestro: (sim, p, _s, _k, q) => { if (cash(q) < 6) return null; const kin = [q.spouse, q.father, q.mother].map((i) => sim.person(i)).find((o) => o && cash(o) > 3); hold(sim, q, p, 25); const n = kin ? transfer(kin, p, Math.min(8, cash(kin) * 0.4)) : 0; relate(q, p.id, -60); sim.bio(q, 'Sufrió un secuestro.'); return { victim: q.id, x: q.x, y: q.y, loss: n }; },
  rapto: (sim, p, _s, _k, q) => { if (q.spouse || q.sex === p.sex || sim.age(q) > 40) return null; hold(sim, q, p, 15); relate(q, p.id, -70); const f = sim.person(q.father) ?? sim.person(q.mother); if (f) relate(f, p.id, -80); sim.bio(q, 'Se la llevaron de su casa por la fuerza y volvió días después.'.replace('la llevaron', q.sex ? 'lo llevaron' : 'la llevaron')); return { victim: q.id, x: q.x, y: q.y }; },
  familiar: (sim, p) => { const q = sim.person(p.spouse); if (!q || q.set !== p.set) return null; hurt(sim, q, 10, 'violencia en el hogar', p.id); relate(q, p.id, -45); q.happy = Math.max(0, q.happy - 20); return { victim: q.id, x: q.x, y: q.y }; },
  hurto: (sim, p, s, _k, q) => { if (cash(q) > 1.5 && sim.rng.chance(0.6)) { const n = transfer(q, p, Math.min(3, cash(q) * 0.4)); return { victim: q.id, x: q.x, y: q.y, loss: n }; } const n = take(s, R.FOOD, Math.min(2, s.stock[R.FOOD] * 0.2)); if (n < 0.5) return null; p.grain += n; return { x: s.x, y: s.y, loss: n, note: 'de la despensa común' }; },
  robo: (sim, p, _s, _k, q) => { if (q.items?.length && sim.rng.chance(0.5)) { const i = q.items.splice(q.items.reduce((b, x, n) => (x.val > q.items![b].val ? n : b), 0), 1)[0]; give(sim, p, i, 'Lo robó'); relate(q, p.id, -50); return { victim: q.id, x: q.x, y: q.y, loss: i.val }; } if (cash(q) < 2) return null; const n = transfer(q, p, Math.min(8, cash(q) * 0.7)); if (sim.rng.chance(0.5)) hurt(sim, q, 12, 'un asalto', p.id); relate(q, p.id, -40); return { victim: q.id, x: q.x, y: q.y, loss: n }; },
  saqueo: (sim, p, s) => { if (s.fisc[R.FOOD] < 6) return null; let n = 0; const gang = [p, ...sim.mem(s.id).filter((q) => q !== p && !q.dead && q.hunger > 55 && sim.adult(q)).slice(0, 5)]; for (const q of gang) { const m = Math.min(2, s.fisc[R.FOOD]); s.fisc[R.FOOD] -= m; q.grain += m; n += m; } return { x: s.x, y: s.y, loss: n, note: `con ${gang.length - 1} cómplices` }; },
  incendio: (sim, p, s, _k, q) => { const f = p.rel.find((r) => r.v < -30), v = (f && sim.person(f.id)) || q, b = v.home ? sim.buildings.get(v.home) : undefined; if (!b || v.set !== s.id) return null; burnBuilding(sim, b.id, 35, 'un incendio intencional'); relate(v, p.id, -50); return { victim: v.id, x: b.x, y: b.y }; },
  vandalismo: (sim, _p, s) => { const L = buildingsOf(sim, s).filter((b) => b.lvl && b.type !== 'muralla'); if (!L.length) return null; const b = sim.rng.pick(L); burnBuilding(sim, b.id, 8, 'el vandalismo'); return { x: b.x, y: b.y }; },
  abigeato: (sim, p, s) => { const a = sim.herd(s.id).find((q) => q.hp > 0 && !q.rider && ANIMALS[q.sp].tame === 'ganado' && Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) < 25); if (!a) return null; a.hp = 0; p.grain += ANIMALS[a.sp].meat; return { x: a.x, y: a.y, loss: ANIMALS[a.sp].meat }; },
  usurpacion: (sim, p, s) => { const L = s.parcels.filter((q) => q.o > 0 && q.o !== p.id && q.o !== p.spouse); if (!L.length) return null; const q = sim.rng.pick(L), v = sim.person(q.o); if (!v || v.pers[P.COU] > p.pers[P.COU] + 20) return null; q.o = p.id; q.by = 'usurpación'; q.t = sim.tick; relate(v, p.id, -50); return { victim: v.id, x: v.x, y: v.y, ref: q.b, loss: 12 }; },
  falsedad: (sim, p, s, k) => { if (!hasTech(k, 'escritura') || p.skills[S.LORE] < 20) return null; const q = s.parcels.find((o) => o.o === -1 || o.o === 0); if (!q) return null; q.o = p.id; q.by = 'título falso'; q.t = sim.tick; return { x: s.x, y: s.y, ref: q.b, loss: 12 }; },
  traicion: (sim, _p, s, k) => { if (!atWarAny(sim, k.id) || !s.wallsMax) return null; { const g = ringNow(sim, s).g; if (g.length) hitPart(sim, s, g[sim.rng.int(g.length)], gateHp(wallLevel(s)) * 0.6); } return { x: s.x, y: s.y, note: 'abrió un portillo al enemigo' }; },
  desercion: (_sim, p, s) => { if (p.job !== 'soldado') return null; p.job = 'ninguno'; p.task = null; p.path = null; return { x: s.x, y: s.y }; },
  espionaje: (sim, p, s, k) => { const o = sim.st.kingdoms.find((q) => !q.dead && q !== k && q.culture === p.culture && k.rel[q.id]?.met); if (!o) return null; const n = Math.min(12, k.know * 0.15); o.know += n; o.knowTotal += n; return { x: s.x, y: s.y, note: `llevó saberes a ${o.name}` }; },
  viajeros: (sim, p, _s, k) => { if (has(k, 'prot_mercad') && sim.rng.chance(0.6)) return null; const v = caravan(sim, p); if (!v) return null; let n = 0; for (const [r, m] of unload(v)) { n += m; if (r === R.FOOD || r === R.BREAD) p.grain += m; else load(p, r, m); } hurt(sim, v, 10, 'un asalto en el camino', p.id); relate(v, p.id, -50); return { victim: v.id, x: v.x, y: v.y, loss: n }; },
  moneda: (_sim, p, s, k) => { if (!has(k, 'moneda_oficial') || p.skills[S.CRAFT] < 30 || s.stock[R.COPPER] < 1 || s.stock[R.GOLD] < 0.4) return null; take(s, R.COPPER, 1); s.stock[R.GOLD] -= 0.3; p.gold += 0.3; return { x: s.x, y: s.y, loss: 6, note: 'cambió cobre por oro' }; },
  blasfemia: (_sim, p, s) => ({ x: p.x, y: p.y, note: s.religion && p.religion !== s.religion ? 'contra el credo del pueblo' : '' }),
  sacrilegio: (sim, p, s) => { const t = sim.ofType(s, 'templo').find((b) => b.lvl); if (!t) return null; const n = Math.min(3, s.tithe); s.tithe -= n; p.grain += n; burnBuilding(sim, t.id, 5, 'un sacrilegio'); return { x: t.x, y: t.y, loss: n }; },
  profanacion: (sim, p, s) => { const g = sim.st.graves; for (let n = g.length - 1; n >= 0 && n > g.length - 60; n--) if (g[n].set === s.id && g[n].fame > 3) { for (const c of g[n].children) { const q = sim.person(c); if (q) { q.happy = Math.max(0, q.happy - 10); relate(q, p.id, -30); } } return { x: g[n].x, y: g[n].y, note: `la tumba de ${fullName(g[n])}` }; } return null; },
  cultos: (_sim, p, s) => (p.religion && p.religion !== s.religion ? { x: p.x, y: p.y } : null),
  ritos: (_sim, p) => (p.pers[P.PIE] < 35 ? { x: p.x, y: p.y } : null),
};

/** Guardias por cada cien adultos, 0-1: cuatro bastan para disuadir. Suman el alguacil y la ronda de vecinos. */
export const watch = (sim: Sim, s: Settlement): number => { let g = 0; for (const p of sim.mem(s.id)) if (p.job === 'guardia' && !p.dead && !p.army) g++; const c = s.city.chief ? sim.person(s.city.chief) : undefined; return Math.min(1, (g / Math.max(1, s.adults)) * 25 + (c ? c.skills[S.COMBAT] / 1200 : 0) + (ruled(s, 'ronda') ? 0.22 : 0) + (hasIn(sim, s, 'toque_queda') ? 0.12 : 0) + (s.thought === 'legista' ? 0.08 : 0)); };
export const deterrence = (sim: Sim, s: Settlement, k: Kingdom): number => { const v = sim.watched.get(s.id) ?? watch(sim, s); sim.watched.set(s.id, v); return Math.min(0.88, v * 0.45 + (1 - k.legal.impunity) * 0.3 + (has(k, 'publicidad') ? 0.1 : 0)); };

/** Revisión mensual de cada adulto: la necesidad, la ambición y la ira empujan; la vigilancia y el castigo frenan. */
export function temptation(sim: Sim, p: Person, s: Settlement, k: Kingdom): void {
  if (manual(sim, p.id)) return;
  const { rng } = sim, need = Math.max(0, (p.hunger - 60) / 50) + s.hungry / 35 + (p.grain < 0.5 && s.stock[R.FOOD] < s.pop * 0.4 ? 0.4 : 0), sad = Math.max(0, (45 - p.happy) / 45), greed = (p.pers[P.AMB] + 100 - p.pers[P.LOY]) / 200, anger = p.pers[P.AGR] / 100, yoke = isSlave(p) ? 0.4 : 0;
  if (!rng.chance(0.0036 * (1.35 - psy(p, 'honestidad') / 140 + (psy(p, 'codicia') - 50) / 300) * (0.15 + need * 1.3 + sad * 1.1 + greed * 0.6 + anger * 0.5 + yoke) * (1 - deterrence(sim, s, k)))) return;
  const own = s.parcels.length > 0, pious = p.pers[P.PIE] / 100, w: [string, number][] = [
    ['hurto', 3 + need * 9 + greed * 2], ['robo', anger * 2 + need * 2], ['lesiones', anger * 3 + sad * 2], ['vandalismo', sad * 3 + anger], ['familiar', p.spouse ? anger * 1.3 + sad : 0], ['secuestro', greed * anger * 0.7], ['rapto', !p.spouse ? anger * 0.4 : 0], ['incendio', anger * sad * 2 + 0.1],
    ['saqueo', s.hungry > 12 ? need * 4 : 0], ['abigeato', need * 2 + greed * 0.4], ['usurpacion', own ? greed * 1.4 : 0], ['falsedad', own ? greed * 0.5 : 0], ['traicion', p.loyal < 25 ? 0.6 : 0], ['desercion', p.job === 'soldado' ? (60 - p.loyal) / 12 + p.unpaid * 1.5 : 0], ['espionaje', p.civ === 0 ? 0.8 : 0], ['viajeros', anger + need * 1.5], ['moneda', p.job === 'herrero' || p.job === 'artesano' ? greed * 1.5 : 0],
    ['blasfemia', s.religion ? (1 - pious) * (p.religion !== s.religion ? 1.2 : 0.3) : 0], ['sacrilegio', (1 - pious) * 0.3], ['profanacion', (1 - pious) * 0.3], ['cultos', has(k, 'cultos_prohib') && p.religion && p.religion !== s.religion ? 4 : 0], ['ritos', hasIn(sim, s, 'deberes_rel') ? (1 - pious) * 2 : 0],
  ];
  let sum = 0; for (const e of w) if (e[1] > 0) sum += e[1]; let r = rng.next() * sum, id = 'hurto'; for (const e of w) if (e[1] > 0) { r -= e[1]; if (r <= 0) { id = e[0]; break; } }
  const m = sim.mem(s.id); let q = rng.pick(m); for (let t = 0; t < 5; t++) { const o = rng.pick(m); if (o !== p && !o.dead && sim.adult(o) && !o.army && !o.exp && (q === p || q.dead || !sim.adult(q) || cash(o) > cash(q))) q = o; } if (q === p || q.dead || !sim.adult(q) || q.army || q.exp) return;
  const hit = DEEDS[id](sim, p, s, k, q); if (!hit) return; const c = openCase(sim, s, k, { ...hit, crime: id, author: p.id }); if (id === 'desercion' || id === 'cultos' || id === 'ritos') c.ev = 45;
}
