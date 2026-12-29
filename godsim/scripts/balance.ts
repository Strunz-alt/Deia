/**
 * Mide el equilibrio de revueltas, guerras y cuentas del Estado sin interfaz.
 * Uso: npm run balance -- [--anios 130] [--salida docs/equilibrio/base] [semillas…]
 * Cada semilla corre en su propio proceso, de a tres. No cambia la simulación: sólo la mira.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { TPY } from '../src/core/calendar';
import { hashSeed } from '../src/core/rng';
import { scout } from '../src/economy/expansion';
import { GOLD } from '../src/law/legal';
import { hasTaxes, payrollOf, total } from '../src/law/taxes';
import { under } from '../src/law/legal';
import { Sim } from '../src/sim/sim';
import { R, type Kingdom } from '../src/sim/state';

interface Assault { y: number; city: string; rebels: number; guards: number; dead: number; hurt: number; win: boolean }
interface Realm { y: number; k: string; pop: number; gold: number; grain: number; tithe: number; income: number; spent: number; unpaid: number; stolen: number; pay: number; months: number; taxed: boolean; war: boolean; hungry: number; corr: number }
interface War { name: string; cause: string; y: number; years: number; troops: number; dead: number; battles: number; open: boolean }
interface Out { seed: string; years: number; ms: number; pop: number[]; cities: number; kingdoms: number; assaults: Assault[]; riots: { city: string; y: number; end: number; cause: string; dead: number; res: string; win: boolean }[]; splits: { city: string; y: number }[]; wars: War[]; realms: Realm[]; flow: { paid: Record<string, number>; spent: Record<string, number>; unpaid: number; stolen: number; evaded: number; due: number }; crises: number; ends?: Record<string, number>; end: { k: string; gov: string; pop: number; gold: number; grain: number; months: number; taxed: boolean; war: boolean }[]; hash: number }

const add = (o: Record<string, number>, q: Record<string, number>) => { for (const i in q) o[i] = (o[i] ?? 0) + q[i]; };
/** Reserva total en meses de sueldos: el oro y el grano público de todas las ciudades. */
function books(sim: Sim, k: Kingdom): { gold: number; grain: number; tithe: number; pay: number; months: number; taxed: boolean; hungry: number } {
  let grain = 0, gold = k.treasury, tithe = 0, pay = 0, taxed = false, h = 0; for (const s of sim.livingSetts(k.id)) { grain += s.fisc[R.FOOD]; gold += s.fisc[R.GOLD]; tithe += s.tithe; h += s.hungry * s.pop; if (hasTaxes(under(sim, s))) taxed = true; pay += payrollOf(sim, s); }
  return { gold, grain, tithe, pay, months: pay > 0.05 ? (grain + gold * GOLD) / pay : 0, taxed, hungry: h / Math.max(1, k.pop) };
}
function measure(seed: string, years: number): Out {
  const sim = Sim.create({ seed: hashSeed(seed), w: 192, h: 144, shape: 'continentes', land: 0.45, warmth: 0 });
  for (const sp of [0, 1, 2, 3]) { const t = scout(sim, sp, sim.w.w >> 1, sim.w.h >> 1, 0, sim.w.w >> 1, 500); if (t) { sim.send({ k: 'gente', x: t.x, y: t.y, sp, n: 16 }); sim.flush(); for (let i = 0; i < 40; i++) sim.step(); } }
  const o: Out = { seed, years, ms: 0, pop: [], cities: 0, kingdoms: 0, assaults: [], riots: [], splits: [], wars: [], realms: [], flow: { paid: {}, spent: {}, unpaid: 0, stolen: 0, evaded: 0, due: 0 }, crises: 0, ends: {}, end: [], hash: 0 };
  const troops = new Map<number, Set<number>>(), last = new Map<number, unknown>(), atWar = (id: number) => sim.st.wars.some((w) => !w.end && (w.a.includes(id) || w.d.includes(id))), seen = new Set<string>(); let ev = 0, ms = 0;
  sim.watch = (a) => { o.assaults.push({ y: sim.year, ...a }); };
  for (let y = 0; y < years; y++) {
    for (let d = 0; d < TPY; d++) {
      const t0 = performance.now(); sim.step(); ms += performance.now() - t0;
      if (d % 5 === 0) for (const a of sim.st.armies) if (a.war) { let q = troops.get(a.war); if (!q) troops.set(a.war, (q = new Set())); for (const id of a.men) q.add(id); }
      for (const k of sim.livingKings()) if (last.get(k.id) !== k.legal.last) { if (last.has(k.id)) { const f = k.legal.last; add(o.flow.paid, f.paid); add(o.flow.spent, f.spent); o.flow.unpaid += f.unpaid; o.flow.stolen += f.stolen; o.flow.evaded += f.evaded; o.flow.due += f.due; } last.set(k.id, k.legal.last); }
      for (let i = sim.st.events.length - 1; i >= 0 && sim.st.events[i].id > ev; i--) { const e = sim.st.events[i]; if (e.type === 'rebelion' && / se alza contra /.test(e.s)) o.splits.push({ city: e.s.split(' se alza contra ')[0], y: sim.year }); if (/^Crisis fiscal/.test(e.s)) o.crises++; const c = / llegan a un acuerdo: la ciudad sigue/.test(e.s) ? 'fuero' : / reconoce la independencia de /.test(e.s) ? 'reconocida' : / pero tampoco manda tropa/.test(e.s) ? 'negada' : / por haberse alzado: /.test(e.s) ? 'castigo' : ''; if (c) o.ends![c] = (o.ends![c] ?? 0) + 1; }
      ev = sim.st.events.at(-1)?.id ?? ev;
    }
    for (const s of sim.st.settlements) for (const r of s.riots) { const id = `${s.id}-${r.t}`; if (seen.has(id)) continue; seen.add(id); o.riots.push({ city: s.name, y: Math.floor(r.t / TPY), end: Math.floor(r.end / TPY), cause: r.cause, dead: r.dead, res: r.res.slice(0, 90), win: r.res.startsWith('Ganó') }); }
    if (y % 2 === 1) for (const k of sim.livingKings()) { const b = books(sim, k), f = k.legal.last; o.realms.push({ y: sim.year, k: k.base, pop: k.pop, gold: b.gold, grain: b.grain, tithe: b.tithe, income: total(f.paid), spent: total(f.spent), unpaid: f.unpaid, stolen: f.stolen, pay: b.pay, months: b.months, taxed: b.taxed, war: atWar(k.id), hungry: b.hungry, corr: k.legal.corr }); }
    if (y % 10 === 9) o.pop.push(sim.st.people.length);
  }
  o.pop.push(sim.st.people.length); o.ms = ms / years; o.cities = sim.livingSetts().length; o.kingdoms = sim.livingKings().length;
  o.wars = sim.st.wars.map((w) => ({ name: w.name, cause: w.causeKey, y: Math.floor(w.start / TPY), years: ((w.end || sim.tick) - w.start) / TPY, troops: troops.get(w.id)?.size ?? 0, dead: w.lossA + w.lossD, battles: w.battles.length, open: !w.end }));
  o.end = sim.livingKings().map((k) => { const b = books(sim, k); return { k: k.name, gov: k.gov, pop: k.pop, gold: b.gold, grain: b.grain, months: b.months, taxed: b.taxed, war: atWar(k.id) }; });
  let h = 0; for (const p of sim.st.people) h = (Math.imul(h, 31) + p.id * 7 + p.x + p.y * 193) | 0; o.hash = h; return o;
}

// ------------------------------------------------------------------ informe
const n1 = (v: number) => v.toFixed(1).replace('.', ','), pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '—'), med = (l: number[]) => { const q = [...l].sort((a, b) => a - b); return q.length ? q[q.length >> 1] : 0; }, avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
/** Cuántas veces, como máximo, triunfó una misma ciudad dentro de 50 años. */
const streak = (o: Out): [string, number] => { let b: [string, number] = ['—', 0]; const by = new Map<string, number[]>(); for (const r of o.riots) if (r.win) by.set(r.city, [...(by.get(r.city) ?? []), r.y]); for (const [c, l] of by) for (const y of l) { const n = l.filter((q) => q >= y && q < y + 50).length; if (n > b[1]) b = [c, n]; } return b; };
function report(L: Out[]): string {
  const rows: [string, (o: Out[]) => string][] = [
    ['ms por año', (l) => n1(avg(l.map((o) => o.ms)))], ['Población final', (l) => String(l.reduce((a, o) => a + (o.pop.at(-1) ?? 0), 0))], ['Ciudades / reinos', (l) => `${l.reduce((a, o) => a + o.cities, 0)} / ${l.reduce((a, o) => a + o.kingdoms, 0)}`],
    ['Asaltos', (l) => String(l.flatMap((o) => o.assaults).length)], ['Rebeldes y defensores por asalto', (l) => { const q = l.flatMap((o) => o.assaults); return `${n1(avg(q.map((a) => a.rebels)))} y ${n1(avg(q.map((a) => a.guards)))}`; }],
    ['Asaltos sin defensores', (l) => { const q = l.flatMap((o) => o.assaults); return `${q.filter((a) => !a.guards).length} (${pct(q.filter((a) => !a.guards).length, q.length)})`; }], ['Con defensores y sin choque', (l) => String(l.flatMap((o) => o.assaults).filter((a) => a.guards && !a.dead && !a.hurt).length)], ['Muertos en asaltos', (l) => String(l.flatMap((o) => o.assaults).reduce((a, q) => a + q.dead, 0))],
    ['Revueltas', (l) => String(l.flatMap((o) => o.riots).length)], ['Triunfantes', (l) => { const q = l.flatMap((o) => o.riots); return `${q.filter((r) => r.win).length} (${pct(q.filter((r) => r.win).length, q.length)})`; }], ['Triunfantes sin muertes', (l) => String(l.flatMap((o) => o.riots).filter((r) => r.win && !r.dead).length)], ['Más triunfos de una ciudad en 50 años', (l) => l.map((o) => streak(o).join(' ')).join('; ')],
    ['Alzamientos por separarse', (l) => String(l.flatMap((o) => o.splits).length)], ['Guerras', (l) => String(l.flatMap((o) => o.wars).length)], ['De independencia', (l) => { const q = l.flatMap((o) => o.wars), i = q.filter((w) => w.cause === 'independencia').length; return `${i} (${pct(i, q.length)})`; }],
    ['Con nombre de guerra (el resto, contiendas)', (l) => { const q = l.flatMap((o) => o.wars), i = q.filter((w) => w.name.startsWith('Guerra')).length; return `${i} (${pct(i, q.length)})`; }], ['Guerras con ese nombre, terminadas, con más de 5 caídos', (l) => { const q = l.flatMap((o) => o.wars).filter((w) => !w.open && w.name.startsWith('Guerra')), i = q.filter((w) => w.dead > 5).length; return `${i} de ${q.length} (${pct(i, q.length)})`; }], ['Desenlaces: fuero, reconocida, sin reconocer, castigo', (l) => ['fuero', 'reconocida', 'negada', 'castigo'].map((c) => l.reduce((a, o) => a + (o.ends?.[c] ?? 0), 0)).join(', ')],
    ['Terminadas con más de 5 caídos', (l) => { const q = l.flatMap((o) => o.wars).filter((w) => !w.open), i = q.filter((w) => w.dead > 5).length; return `${i} de ${q.length} (${pct(i, q.length)})`; }], ['Terminadas sin caídos', (l) => String(l.flatMap((o) => o.wars).filter((w) => !w.open && !w.dead).length)], ['Duración y tropa (medianas)', (l) => { const q = l.flatMap((o) => o.wars); return `${n1(med(q.map((w) => w.years)))} años, ${med(q.map((w) => w.troops))} personas`; }], ['Caídos en guerras', (l) => String(l.flatMap((o) => o.wars).reduce((a, w) => a + w.dead, 0))],
    ['Reinos en paz y sin hambre con 2 meses o más', (l) => { const q = l.flatMap((o) => o.realms).filter((r) => r.taxed && !r.war && r.hungry < 8), i = q.filter((r) => r.months >= 2).length; return `${i} de ${q.length} (${pct(i, q.length)})`; }], ['Meses de reserva en paz (mediana)', (l) => n1(med(l.flatMap((o) => o.realms).filter((r) => r.taxed && !r.war && r.hungry < 8).map((r) => r.months)))], ['Meses de reserva en guerra (mediana)', (l) => n1(med(l.flatMap((o) => o.realms).filter((r) => r.taxed && r.war).map((r) => r.months)))],
    ['Muestras de reinos sin impuestos', (l) => { const q = l.flatMap((o) => o.realms); return pct(q.filter((r) => !r.taxed).length, q.length); }], ['Sueldos impagos', (l) => { const u = l.reduce((a, o) => a + o.flow.unpaid, 0), wage = l.reduce((a, o) => a + ['guardia', 'justicia', 'ejército', 'administración', 'corte'].reduce((x, i) => x + (o.flow.spent[i] ?? 0), 0), 0); return pct(u, u + wage); }], ['Crisis fiscales', (l) => String(l.reduce((a, o) => a + o.crises, 0))],
  ];
  const list = (o: Record<string, number>) => { const t = total(o) || 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([i, v]) => `${i} ${Math.round((v / t) * 100)} %`).join(', '); }, head = `| | ${L.map((o) => o.seed).join(' | ')} | Total |\n|---|${L.map(() => '---').join('|')}|---|\n`;
  const causes: Record<string, number> = {}; for (const w of L.flatMap((o) => o.wars)) causes[w.cause] = (causes[w.cause] ?? 0) + 1; const paid: Record<string, number> = {}, spent: Record<string, number> = {}; for (const o of L) { add(paid, o.flow.paid); add(spent, o.flow.spent); } const city = new Map<string, [number, number, number]>(); for (const o of L) { for (const r of o.riots) { const q = city.get(`${r.city} (${o.seed})`) ?? [0, 0, 0]; q[0]++; if (r.win) q[1]++; city.set(`${r.city} (${o.seed})`, q); } for (const r of o.splits) { const q = city.get(`${r.city} (${o.seed})`) ?? [0, 0, 0]; q[2]++; city.set(`${r.city} (${o.seed})`, q); } }
  return `${head}${rows.map(([n, f]) => `| ${n} | ${L.map((o) => f([o])).join(' | ')} | ${f(L)} |`).join('\n')}\n\n**Guerras por causa:** ${Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(', ')}.\n\n**Ingresos del Estado:** ${list(paid)}.\n\n**Gastos:** ${list(spent)}. Robado ${Math.round(L.reduce((a, o) => a + o.flow.stolen, 0))}, exigido ${Math.round(L.reduce((a, o) => a + o.flow.due, 0))}, evadido ${Math.round(L.reduce((a, o) => a + o.flow.evaded, 0))}, impago ${Math.round(L.reduce((a, o) => a + o.flow.unpaid, 0))}, cobrado ${Math.round(total(paid))}, gastado ${Math.round(total(spent))}.\n\n**Ciudades con más alzamientos** (revueltas, triunfos, secesiones): ${[...city].sort((a, b) => b[1][0] + b[1][2] - a[1][0] - a[1][2]).slice(0, 10).map(([c, q]) => `${c} ${q.join('/')}`).join('; ')}.\n\n**Reinos al final** (población, oro, grano público, meses): ${L.flatMap((o) => o.end.map((k) => `${k.k} ${k.pop}, ${Math.round(k.gold)}, ${Math.round(k.grain)}, ${k.taxed ? n1(k.months) : 'sin impuestos'}${k.war ? ', en guerra' : ''}`)).join('; ')}.\n`;
}

const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf(`--${n}`); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const years = +opt('anios', '130'), out = opt('salida', ''), one = opt('uno', ''), join = opt('juntar', '');
if (one) { writeFileSync(out, JSON.stringify(measure(one, years))); }
else {
  const seeds = args.length ? args : ['alfa', 'beta', 'gamma'], dir = resolve(out || 'docs/equilibrio/ultima'); mkdirSync(dirname(dir), { recursive: true }); const self = resolve(process.argv[1].endsWith('.ts') ? process.argv[1] : 'scripts/balance.ts'), queue = [...seeds];
  const work = async (): Promise<void> => { for (let s = queue.shift(); s; s = queue.shift()) { const f = `${dir}.${s}.json`; if (join) continue; await new Promise<void>((ok, no) => execFile('npx', ['vite-node', self, '--', '--uno', s!, '--anios', String(years), '--salida', f], { maxBuffer: 1e8 }, (e, _o, err) => (e ? no(new Error(err)) : ok()))); console.log(`${s}: listo`); } };
  void Promise.all([work(), work(), work()]).then(() => { const L = seeds.map((s) => JSON.parse(readFileSync(`${dir}.${s}.json`, 'utf8')) as Out), t = report(L); writeFileSync(`${dir}.md`, `# Equilibrio: ${seeds.join(', ')}, ${years} años\n\n${t}`); console.log(t); });
}
