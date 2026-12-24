import { heirloom, remember } from '../mind/memory';
import { TPY } from '../core/calendar';
import { elder } from '../economy/jobs';
import { SPECIES } from '../entities/species';
import { fullName, relate } from '../entities/life';
import { LAW } from '../law/catalog';
import { active, cash, fact, has, transfer } from '../law/legal';
import { landOf, wealth } from '../law/property';
import { propose } from '../law/reform';
import type { FactionKind } from '../law/types';
import type { Sim } from '../sim/sim';
import { P, S, type Job, type Kingdom, type Person } from '../sim/state';
import { chron, houseOf } from './houses';
import { parentsOf } from './kin';

/**
 * Estratos sociales. Nadie los reparte: salen de la condición legal, la tierra, el oficio y los bienes de cada
 * persona. Por eso no hay los mismos en todas partes: sin esclavitud no hay esclavos, sin tierra privada no hay
 * terratenientes, sin leyes de nobleza no hay nobles.
 */
export interface Stratum { id: string; name: string; tier: number; fac: FactionKind; what: string }
export const STRATA: Stratum[] = [
  { id: 'esclavos', name: 'Esclavos', tier: 0, fac: 'esclavos', what: 'Tienen dueño: ni su trabajo ni su cosecha son suyos.' },
  { id: 'marginados', name: 'Marginados', tier: 1, fac: 'comunes', what: 'Sin oficio ni bienes, o con condenas encima.' },
  { id: 'forasteros', name: 'Forasteros', tier: 1, fac: 'comunes', what: 'Viven acá sin ser ciudadanos.' },
  { id: 'dependientes', name: 'Campesinos dependientes', tier: 2, fac: 'campesinos', what: 'Trabajan tierra ajena o deben más de lo que tienen.' },
  { id: 'jornaleros', name: 'Trabajadores', tier: 2, fac: 'comunes', what: 'Viven del jornal.' },
  { id: 'campesinos', name: 'Campesinos libres', tier: 3, fac: 'campesinos', what: 'Siembran tierra propia o de todos.' },
  { id: 'artesanos', name: 'Artesanos', tier: 3, fac: 'artesanos', what: 'Viven de un oficio de taller.' },
  { id: 'soldados', name: 'Militares', tier: 3, fac: 'militares', what: 'Viven de las armas.' },
  { id: 'mercaderes', name: 'Comerciantes', tier: 4, fac: 'comerciantes', what: 'Compran, venden y prestan.' },
  { id: 'clero', name: 'Sacerdotes', tier: 4, fac: 'sacerdotes', what: 'Sirven al culto.' },
  { id: 'funcionarios', name: 'Funcionarios y letrados', tier: 4, fac: 'gobernantes', what: 'Administran, juzgan, enseñan o investigan.' },
  { id: 'terratenientes', name: 'Terratenientes', tier: 5, fac: 'aristocratas', what: 'Tienen mucha más tierra o fortuna que el resto.' },
  { id: 'nobles', name: 'Nobleza', tier: 6, fac: 'aristocratas', what: 'Su rango lo reconoce la ley o el trono, y lo heredan sus hijos.' },
];
export const CLS = Object.fromEntries(STRATA.map((s, i) => [s.id, i])) as Record<string, number>;
export const tierOf = (c: number): number => STRATA[c]?.tier ?? -1;
/** Cómo llama cada cultura a sus estratos. */
const WORDS: Record<string, Record<string, string>> = {
  mesopotamia: { nobles: 'Awilu', dependientes: 'Mushkenu', esclavos: 'Wardu' }, egipto: { funcionarios: 'Escribas', nobles: 'Grandes del Doble País' }, atenas: { nobles: 'Eupátridas', forasteros: 'Metecos', campesinos: 'Zeugitas', jornaleros: 'Tetes' }, esparta: { nobles: 'Casas de los iguales', forasteros: 'Periecos', esclavos: 'Ilotas' },
  roma: { nobles: 'Patricios', mercaderes: 'Caballeros', campesinos: 'Plebe rústica', jornaleros: 'Proletarios' }, india: { clero: 'Brahmanes', soldados: 'Chatrias', mercaderes: 'Vaisias', jornaleros: 'Sudras' }, china: { funcionarios: 'Letrados', nobles: 'Grandes clanes' }, hebrea: { clero: 'Levitas', forasteros: 'Guerim', nobles: 'Ancianos de las tribus' },
  persia: { clero: 'Magos', nobles: 'Azatan' }, germania: { nobles: 'Adalingos', campesinos: 'Frilingos', dependientes: 'Lites' }, mexica: { nobles: 'Pipiltin', campesinos: 'Macehualtin', mercaderes: 'Pochtecas', dependientes: 'Mayeques', esclavos: 'Tlacotin' }, andina: { nobles: 'Panacas', campesinos: 'Hatun runa', dependientes: 'Yanaconas' },
  japon: { soldados: 'Samuráis', nobles: 'Kuge', artesanos: 'Shokunin', mercaderes: 'Shonin' }, otomana: { soldados: 'Askeris', campesinos: 'Reaya', clero: 'Ulemas', funcionarios: 'Kalemiye' },
};
export const called = (sim: Sim, k: Kingdom | undefined, c: number): string => WORDS[(k && sim.culture(k.culture)?.cosmos) || '']?.[STRATA[c].id] ?? STRATA[c].name;

const CRAFT: Job[] = ['artesano', 'herrero', 'carpintero', 'cocinero'], FIELD: Job[] = ['agricultor', 'pastor', 'pescador', 'cazador'], DESK: Job[] = ['funcionario', 'juez', 'jurista', 'investigador', 'hechicero', 'gobernante'];
/** Estrato de un adulto hoy. `land`: ¿hay tierra con dueño en su ciudad? `rich`: fortuna desde la que se lo cuenta entre los grandes. */
export function stratumOf(sim: Sim, k: Kingdom, p: Person, land: boolean, rich: number, debts: Map<number, number>): number {
  if (p.master) return CLS.esclavos; if (p.civ === 2 || (k.house && p.house === k.house && (p.id === k.ruler || sim.person(k.ruler)?.children.includes(p.id)))) return CLS.nobles;
  const plots = landOf(sim, p), v = cash(p) + plots * 12; if (plots > 5 || v > rich) return CLS.terratenientes; const job = p.job === 'ninguno' ? p.past.at(-1)?.j ?? 'ninguno' : p.job;
  if (p.record >= 3 && v < 6) return CLS.marginados; if (job === 'gobernante' || DESK.includes(job) || p.office) return CLS.funcionarios; if (job === 'sacerdote') return CLS.clero; if (job === 'comerciante') return CLS.mercaderes;
  if (p.civ === 0) return CLS.forasteros; if (job === 'soldado' || job === 'guardia' || p.army) return CLS.soldados; if (CRAFT.includes(job)) return CLS.artesanos;
  if (FIELD.includes(job)) return (debts.get(p.id) ?? 0) > Math.max(4, v) ? CLS.dependientes : job === 'agricultor' && land && !plots && !has(k, 'prop_comunal') ? CLS.dependientes : CLS.campesinos;
  return job === 'ninguno' && v < 0.6 && !elder(sim, p) ? CLS.marginados : plots ? CLS.campesinos : CLS.jornaleros;
}
/** Al llegar a la adultez queda registrado de dónde partió y hereda, atenuados, los grandes afectos y rencores de sus padres. */
export function comeOfAge(sim: Sim, p: Person): void {
  const up = parentsOf(sim, p); p.orig = (up.find((q) => q.fam === p.fam && q.cls >= 0) ?? up.find((q) => q.cls >= 0))?.cls ?? -1; let n = 0; heirloom(sim, p);
  // Los afectos de los padres sólo llegan si vivieron lo bastante para mostrarlos.
  for (const q of up) if (!q.dead || q.dead - p.born > 5 * TPY) for (const r of q.rel) { if (Math.abs(r.v) < 45 || n > 4 || r.id === p.id) continue; const o = sim.person(r.id); if (!o || up.includes(o) || o.mother === q.id || o.father === q.id) continue; relate(p, r.id, r.v * 0.45); n++; if (r.v <= -60) sim.bio(p, `Creció oyendo que ${fullName(o)} era enemigo de su familia.`.replace('enemigo', o.sex ? 'enemigo' : 'enemiga')); }
}
const why = (sim: Sim, p: Person, a: number, b: number): string => {
  const A = STRATA[a].id, Z = STRATA[b].id; if (A === 'esclavos') return 'recuperó la libertad'; if (Z === 'esclavos') return 'perdió la libertad'; if (Z === 'nobles') return 'le reconocieron un rango'; if (A === 'nobles') return 'perdió su rango'; if (Z === 'terratenientes') return landOf(sim, p) > 5 ? 'reunió mucha tierra' : 'hizo fortuna'; if (A === 'terratenientes') return 'perdió su fortuna'; if (A === 'forasteros') return 'obtuvo la ciudadanía'; if (Z === 'dependientes') return landOf(sim, p) ? 'se llenó de deudas' : 'quedó sin tierra propia'; if (A === 'dependientes' && Z === 'campesinos') return 'consiguió tierra o saldó sus deudas';
  if (Z === 'mercaderes') return 'se hizo comerciante'; if (Z === 'funcionarios') return 'llegó a un cargo o a las letras'; if (Z === 'clero') return 'entró al servicio del culto'; if (Z === 'marginados') return 'se quedó sin oficio ni bienes'; if (Z === 'soldados') return 'tomó las armas'; if (Z === 'artesanos') return 'aprendió un oficio de taller'; return 'cambió de oficio';
};
/** Censo social del año: quién subió, quién bajó, y cuánto pesa la cuna. */
export function socialYear(sim: Sim, k: Kingdom): void {
  const c = k.soc, debts = new Map<number, number>(); for (const d of sim.st.debts) if (d.sum > 0) debts.set(d.to, (debts.get(d.to) ?? 0) + d.sum); c.cls = STRATA.map(() => 0); c.rose = c.fell = 0; const all: Person[] = [], setts = sim.livingSetts(k.id);
  for (const s of setts) for (const p of sim.mem(s.id)) if (!p.dead && sim.adult(p)) all.push(p); if (!all.length) return;
  const money = all.map((p) => wealth(sim, p)).sort((a, b) => a - b), rich = Math.max(45, money[Math.floor(money.length * 0.5)] * 6, money[Math.floor(money.length * 0.97)] ?? 0), owned = new Set(setts.filter((s) => s.parcels.some((q) => q.o > 0)).map((s) => s.id)); let up = 0, same = 0, down = 0;
  for (const p of all) {
    const b = stratumOf(sim, k, p, owned.has(p.set), rich, debts), a = p.cls; c.cls[b]++; p.cls = b;
    if (a >= 0 && a !== b) { const d = tierOf(b) - tierOf(a); if (d) { if (d > 0) c.rose++; else c.fell++; p.happy = clamp(p.happy + (d > 0 ? 5 : -7)); p.loyal = clamp(p.loyal + (d > 0 ? 3 : -5)); if (Math.abs(d) >= 2 || b === CLS.nobles || a === CLS.nobles || p.house) { const w = why(sim, p, a, b); if (Math.abs(d) >= 2) remember(sim, p, d > 0 ? 'ascenso' : 'humillacion', { s: `${d > 0 ? 'subió' : 'cayó'} de ${STRATA[a].name.toLowerCase()} a ${STRATA[b].name.toLowerCase()} porque ${w}` }); c.moves.push({ t: sim.tick, p: p.id, a, b, why: w }); if (c.moves.length > 40) c.moves.shift(); if (Math.abs(d) >= 2 && p.bio.length < 50) sim.bio(p, `${d > 0 ? 'Subió' : 'Cayó'} de estrato: de ${called(sim, k, a).toLowerCase()} a ${called(sim, k, b).toLowerCase()}; ${w}.`); } } }
    if (p.orig >= 0 && sim.age(p) > SPECIES[p.sp].adult + 5 && sim.age(p) < SPECIES[p.sp].life * 0.65) { const d = tierOf(b) - tierOf(p.orig); if (d > 0) up++; else if (d < 0) down++; else same++; }
  }
  const n = up + same + down; c.up = n ? up / n : 0; c.down = n ? down / n : 0; c.n = n; c.hist.push([Math.floor(sim.tick / TPY), Math.round(c.up * 1000) / 10, Math.round(c.down * 1000) / 10, Math.round(k.legal.gini * 1000) / 10]); if (c.hist.length > 300) c.hist.shift();
  // Tensión: la desigualdad duele más cuando la cuna decide todo y cuando muchos vienen cayendo.
  const goal = clamp(Math.max(0, k.legal.gini - 0.38) * 90 * (n > 12 ? 1.35 - Math.min(0.7, c.up * 1.6) : 1) + (n > 12 ? Math.max(0, c.down - c.up) * 45 : 0) + (has(k, 'privilegios') ? 5 : 0) + (has(k, 'estamental') ? 4 : 0) - (has(k, 'igualdad') ? 6 : 0)); c.heat += (goal - c.heat) * 0.3;
  climb(sim, k, all); press(sim, k);
}
const clamp = (v: number) => Math.max(0, Math.min(100, v));
/** Caminos a la nobleza y de vuelta: las armas, el oro que salva al fisco, y la ruina. Sólo donde la ley reconoce nobles. */
function climb(sim: Sim, k: Kingdom, all: Person[]): void {
  const { rng } = sim; if (!has(k, 'estamental')) return; const cap = sim.sett(k.capital); if (!cap) return;
  const raise = (p: Person, how: string) => { p.civ = 2; for (const c of [sim.person(p.spouse), ...p.children.map((i) => sim.person(i))]) if (c && !c.dead && !c.master && sim.kingOf(c) === k) c.civ = 2; p.fame += 8; sim.bio(p, `Entró en la nobleza de ${k.name}: ${how}.`); const h = houseOf(sim, p.house); if (h) chron(sim, h, `${fullName(p)} entra en la nobleza: ${how}.`); sim.log('linaje', `${fullName(p)} entra en la nobleza de ${k.name}: ${how}.`, 1, { k: [k.id], set: p.set, who: [p.id] }); };
  const hero = all.filter((p) => p.civ !== 2 && !p.master && p.id !== k.ruler && (p.rank >= 2 || p.kills >= 5) && p.fame > 28).sort((a, b) => b.fame + b.rank * 10 - a.fame - a.rank * 10 || a.id - b.id)[0];
  if (hero && rng.chance(0.35)) { const s = sim.sett(hero.set), q = s?.parcels.filter((o) => o.o === -1).slice(0, 2) ?? []; for (const o of q) { o.o = hero.id; o.by = `premio de ${k.name} por sus armas`; o.t = sim.tick; } raise(hero, q.length ? 'recibió tierras por sus hechos de armas' : 'por sus hechos de armas'); }
  const patron = k.treasury < 25 ? all.filter((p) => p.civ !== 2 && !p.master && p.gold > 1.2 && (p.job === 'comerciante' || p.cls === CLS.terratenientes)).sort((a, b) => b.gold - a.gold || a.id - b.id)[0] : undefined;
  if (patron && rng.chance(0.3)) { const n = patron.gold * 0.4; patron.gold -= n; k.treasury += n; k.legal.corr = clamp(k.legal.corr + 1.5); raise(patron, 'pagó de su bolsa las deudas del reino'); }
  for (const p of all) if (p.civ === 2 && p.id !== k.ruler && p.house !== k.house && wealth(sim, p) < 2 && p.fame < 18 && !p.office && (houseOf(sim, p.house)?.prest ?? 0) < 18 && rng.chance(0.2)) { p.civ = 1; sim.bio(p, `Perdió su rango en ${k.name}: ya no podía sostenerlo.`); const h = houseOf(sim, p.house); if (h) chron(sim, h, `${fullName(p)} pierde el rango: ya no podía sostenerlo.`); }
}
/** Trato entre dos bandos: les gustan o les disgustan las mismas leyes. De -100 a 100. */
export function classTie(k: Kingdom, a: FactionKind, b: FactionKind): number { let v = 0, n = 0; for (const l of active(k)) { const x = LAW[l.id].like[a] ?? 0, y = LAW[l.id].like[b] ?? 0; if (x && y) { v += x * y; n += Math.abs(x * y); } } return n ? Math.round((v / Math.max(6, n)) * 100) : 0; }
/** Lo que hacen los grupos poderosos cuando están descontentos: cerrar el comercio o pagarle a quien quiera derribar al gobierno. */
function press(sim: Sim, k: Kingdom): void {
  const { rng } = sim, fac = k.legal.fac, ruler = sim.person(k.ruler); if (!ruler || sim.st.off.includes('rebeliones')) return;
  const co = fac.find((f) => f.k === 'comerciantes'), L = co && sim.person(co.leader); if (co && L && L !== ruler && co.n >= 3 && co.support < 34 && k.soc.shut < sim.tick && rng.chance(0.5)) {
    k.soc.shut = sim.tick + 40; const bad = co.hate && has(k, co.hate) ? co.hate : ''; const e = sim.log('economia', `El comercio de ${k.name} cierra sus puertas: ${fullName(L)} llama a no mover una sola caravana${bad ? ` hasta que caiga «${LAW[bad].name}»` : ''}.`, 2, { k: [k.id], who: [L.id], set: k.capital }); fact(sim, k, 'revuelta', e.s); k.legal.stab = clamp(k.legal.stab - 4);
    if (bad && rng.chance(0.3 + (60 - ruler.pers[P.AGR]) / 120)) { propose(sim, k, { law: bad, op: 'derogacion', by: L.id, fac: co.k, why: 'el cierre del comercio' }); co.support = clamp(co.support + 6); }
  }
  for (const f of fac) { if (f.k !== 'aristocratas' && f.k !== 'comerciantes') continue; const p = sim.person(f.leader); if (!p || p === ruler || f.support > 36 || cash(p) < 12 || !rng.chance(0.4)) continue;
    const o = fac.filter((q) => q !== f && q.k !== 'gobernantes' && q.k !== 'esclavos' && q.n >= 3 && q.support < 42 && q.leader && q.leader !== p.id && q.leader !== ruler.id && classTie(k, f.k, q.k) > -30).sort((a, b) => a.support - b.support)[0], m = o && sim.person(o.leader); if (!o || !m) continue;
    const n = transfer(p, m, cash(p) * 0.2); if (n < 1) continue; o.plot = clamp(o.plot + 10 + n * 0.4); relate(m, p.id, 15); sim.bio(p, `Pagó en secreto a ${fullName(m)} contra el gobierno de ${k.name}.`); sim.log('linaje', `${fullName(p)} financia en secreto a ${fullName(m)} contra ${ruler.title || 'el gobierno'} de ${k.name}.`, 2, { k: [k.id], who: [p.id, m.id], set: p.set, hid: true }); }
}
/** Retrato de un estrato: todo se mide en el momento. */
export interface Portrait { c: number; n: number; share: number; wealth: number; land: number; pay: number; lore: number; hungry: number; homes: number; loyal: number; happy: number; fame: number; jobs: [Job, number][]; top: number }
export function portraits(sim: Sim, k: Kingdom): Portrait[] {
  const g = STRATA.map(() => [] as Person[]), all: Person[] = []; for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead && sim.adult(p) && p.cls >= 0) { g[p.cls].push(p); all.push(p); }
  const avg = (l: Person[], f: (p: Person) => number) => l.reduce((a, p) => a + f(p), 0) / Math.max(1, l.length), lands = Math.max(1, all.reduce((a, p) => a + landOf(sim, p), 0));
  return g.map((l, c) => { const j = new Map<Job, number>(); for (const p of l) j.set(p.job, (j.get(p.job) ?? 0) + 1); return { c, n: l.length, share: l.length / Math.max(1, all.length), wealth: avg(l, (p) => wealth(sim, p)), land: l.reduce((a, p) => a + landOf(sim, p), 0) / lands, pay: avg(l, (p) => p.pay), lore: avg(l, (p) => p.skills[S.LORE]), hungry: avg(l, (p) => (p.hunger > 60 ? 1 : 0)), homes: avg(l, (p) => (p.home ? 1 : 0)), loyal: avg(l, (p) => p.loyal), happy: avg(l, (p) => p.happy), fame: avg(l, (p) => p.fame), jobs: [...j].filter(([q]) => q !== 'ninguno').sort((a, b) => b[1] - a[1]).slice(0, 3), top: l.reduce<Person | undefined>((b, p) => (!b || p.fame > b.fame ? p : b), undefined)?.id ?? 0 }; }).filter((q) => q.n);
}
/** De dónde vino cada quien: filas, estrato de los padres; columnas, estrato propio. Agrupado en cuatro alturas. */
export const BANDS: [string, number, number][] = [['Abajo', 0, 1], ['Medio bajo', 2, 2], ['Medio', 3, 4], ['Arriba', 5, 6]];
export function flows(sim: Sim, k: Kingdom): number[][] { const m = BANDS.map(() => BANDS.map(() => 0)), at = (c: number) => BANDS.findIndex(([, a, b]) => tierOf(c) >= a && tierOf(c) <= b); for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead && p.cls >= 0 && p.orig >= 0) m[at(p.orig)][at(p.cls)]++; return m; }
/** Derechos, privilegios y obligaciones de un estrato, tal como los dictan las leyes vigentes. */
export function rightsOf(k: Kingdom, c: number): { can: string[]; must: string[] } {
  const id = STRATA[c].id, on = (l: string) => has(k, l), can: string[] = [], must: string[] = [], slave = id === 'esclavos', out = id === 'forasteros';
  if (!slave && (!out || on('ciud_universal')) && (on('asamblea') || on('suc_elect'))) can.push('vota'); if (on('senado') && (id === 'nobles' || id === 'terratenientes')) can.push('puede llegar al Senado'); if (id === 'nobles') { can.push('transmite su rango'); if (on('privilegios')) can.push('la ley lo trata mejor'); if (on('ex_noble')) can.push('no paga impuestos'); if (on('prop_noble')) can.push('es el único que puede tener tierra'); }
  if (on('prop_privada') && !slave && !(out && on('extranjeria'))) can.push('puede tener tierra'); if (on('ex_relig') && id === 'clero') can.push('no paga impuestos'); if (slave && on('manumision')) can.push('puede comprar su libertad');
  if (slave) must.push('trabaja para su dueño'); if (on('t_cosechas') && (id === 'campesinos' || id === 'dependientes')) must.push('entrega parte de la cosecha'); if (on('t_capita') && !slave) must.push('paga por cabeza'); if ((on('t_mercado') || on('t_transac')) && id === 'mercaderes') must.push('paga por comerciar'); if (on('t_tierras') && ['terratenientes', 'campesinos', 'nobles'].includes(id)) must.push('paga por su tierra'); if (on('serv_militar') && !slave && !out) must.push('sirve en el ejército'); if ((on('corvea') || on('mita')) && ['campesinos', 'dependientes', 'jornaleros'].includes(id)) must.push('debe jornadas al Estado');
  return { can: [...new Set(can)], must };
}
