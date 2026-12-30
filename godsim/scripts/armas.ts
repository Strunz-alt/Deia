/**
 * Mide qué tropas se forman de verdad y qué frena a las demás. No cambia nada: corre un mundo y mira.
 *   node armas.mjs semilla salida.json [años]      corre y guarda
 *   node armas.mjs --tabla antes=a.json,b.json despues=c.json,d.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { TPY } from '../src/core/calendar';
import { hashSeed } from '../src/core/rng';
import { ARMS } from '../src/entities/gear';
import { SPECIES } from '../src/entities/species';
import { scout } from '../src/economy/expansion';
import { baseRole, ROLE, ROLES } from '../src/military/tables';
import { docOf, mixOf, mounts } from '../src/military/units';
import { hasTech } from '../src/politics/tech';
import { Sim } from '../src/sim/sim';
import type { Kingdom, Person } from '../src/sim/state';
import { B } from '../src/world/biomes';

const OWN = new Set(['milicia', 'mercenarios', 'auxiliares', 'mesnaderos', 'orden', 'real', 'campeones']), RARE = new Set(['paladines', 'alquimistas', 'circulo']);
const FAR = 2; const far = (p: Person) => ARMS[p.arm].reach > FAR;
interface Snap { y: number; men: Record<string, number>; kings: { sp: string; doc: string; n: number; kinds: number; far: boolean; near: boolean; horse: boolean; canHorse: boolean; mix: Record<string, number> }[]; hosts: { n: number; unit: number[]; arm: number; horse: number; rare: number }[] }
interface Out { seed: string; snaps: Snap[]; why: Record<string, Record<string, number>>; ms: number; wars: number; pop: number }

function reason(sim: Sim, k: Kingdom, id: string, have: Set<string>): string {
  const r = ROLE[id], key = SPECIES[sim.person(k.ruler)?.sp ?? k.sp].key; if (have.has(id)) return 'la tiene'; if (r.kin && !r.kin.includes(key) && !k.mil.arts.includes(`r:${id}`)) return 'es de otra gente'; if (r.tech && !hasTech(k, r.tech)) return 'saber'; if (r.unit === 2 && !mounts(sim, k)) return 'caballos'; if (OWN.has(id)) return 'plata o señor que la sostenga';
  const d = docOf(k), base = baseRole(id); if (![...d.mix, ...(mixOf(k)?.mix ?? [])].some(([q]) => q === base)) return 'doctrina'; return 'poca gente';
}
function look(sim: Sim, out: Out): void {
  const men: Record<string, number> = {}, kings: Snap['kings'] = [], hosts: Snap['hosts'] = [];
  for (const k of sim.livingKings()) {
    const mix: Record<string, number> = {}; let far0 = 0, horse = 0; for (const u of sim.st.units) if (u.kingdom === k.id && !u.dead && !u.kind && !(u.levy && !u.army)) for (const id of u.men) { const p = sim.person(id); if (!p || p.dead) continue; const r = (u as { sub?: string; subs?: number[] }).subs?.includes(id) ? (u as { sub?: string }).sub! : u.role; mix[r] = (mix[r] ?? 0) + 1; if (ROLE[r]?.unit === 1) far0++; if (ROLE[r]?.unit === 2) horse++; }
    const n = Object.values(mix).reduce((a, b) => a + b, 0), have = new Set(Object.keys(mix)); for (const [r, v] of Object.entries(mix)) men[r] = (men[r] ?? 0) + v; if (n) for (const r of ROLES) { const w = (out.why[r.id] ??= {}), q = reason(sim, k, r.id, have); w[q] = (w[q] ?? 0) + 1; }
    const wild = sim.livingSetts(k.id).some((s) => { let plain = 0; for (let dy = -10; dy <= 10; dy += 2) for (let dx = -10; dx <= 10; dx += 2) { const x = s.x + dx, y = s.y + dy; if (x >= 0 && y >= 0 && x < sim.w.w && y < sim.w.h && ([B.PLAINS, B.SAVANNA, B.STEPPE] as number[]).includes(sim.w.biome[sim.idx(x, y)])) plain++; } return plain > 30; });
    if (n) kings.push({ sp: SPECIES[k.sp].key, doc: docOf(k).id, n, kinds: have.size, far: far0 > 0, near: false, horse: horse > 0, canHorse: mounts(sim, k) >= 2 && hasTech(k, 'equitacion') && wild, mix });
  }
  for (const a of sim.st.armies) { const l = a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead), h = { n: l.length, unit: [0, 0, 0, 0], arm: 0, horse: 0, rare: 0 }; for (const p of l) { h.unit[p.unit]++; if ((p.unit === 1) === far(p)) h.arm++; if (p.unit !== 2 || sim.st.animals.some((x) => x.rider === p.id)) h.horse++; if (RARE.has(sim.squad.get(p.id)?.role ?? '')) h.rare++; } if (l.length) hosts.push(h); }
  out.snaps.push({ y: Math.floor(sim.tick / TPY), men, kings, hosts });
}
const args = process.argv.slice(2);
if (args[0] === '--tabla') {
  const cols = args.slice(1).map((a) => { const [n, l] = a.split('='); return [n, l.split(',').map((f) => JSON.parse(readFileSync(f, 'utf8')) as Out)] as const; }), pc = (v: number) => (Number.isFinite(v) ? `${(v * 100).toFixed(0)} %` : '—'), sum = (l: number[]) => l.reduce((a, b) => a + b, 0), line = (t: string, f: (o: Out[]) => string) => console.log(`| ${t} | ${cols.map(([, o]) => f(o)).join(' | ')} |`), S = (o: Out[], from = 0) => o.flatMap((q) => q.snaps.filter((s) => s.y >= from)), K = (o: Out[], from = 0) => S(o, from).flatMap((s) => s.kings);
  const tot = (o: Out[], from = 0) => { const m: Record<string, number> = {}; for (const s of S(o, from)) for (const [r, n] of Object.entries(s.men)) m[r] = (m[r] ?? 0) + n; return m; };
  console.log(`| | ${cols.map(([n]) => n).join(' | ')} |\n|---|${cols.map(() => '---').join('|')}|`);
  line('Clases distintas vistas', (o) => String(Object.keys(tot(o)).length)); line('Reinos con 30 o más en armas que tienen 3 clases', (o) => { const l = K(o).filter((k) => k.n >= 30); return `${pc(l.filter((k) => k.kinds >= 3).length / l.length)} de ${l.length}`; });
  line('Clase más común desde el año 80', (o) => { const m = Object.entries(tot(o, 80)).sort((a, b) => b[1] - a[1]), n = sum(m.map((q) => q[1])); return m[0] ? `${ROLE[m[0][0]]?.name}, ${pc(m[0][1] / n)}` : '—'; });
  line('Peor mundo: la más común desde el 80', (o) => pc(Math.max(...o.map((q) => { const m = Object.values(tot([q], 80)); return Math.max(...m) / sum(m); }))));
  line('Reinos con tiradores', (o) => pc(K(o).filter((k) => k.far).length / K(o).length)); line('Reinos con caballos y llanura que tienen jinetes', (o) => { const l = K(o).filter((k) => k.canHorse); return `${pc(l.filter((k) => k.horse).length / l.length)} de ${l.length}`; }); line('Reinos con jinetes', (o) => pc(K(o).filter((k) => k.horse).length / K(o).length));
  const H = (o: Out[]) => S(o).flatMap((s) => s.hosts), tn = (o: Out[]) => sum(H(o).map((h) => h.n)); line('En campaña: a pie, tiradores, jinetes, élite', (o) => [0, 1, 2, 3].map((i) => pc(sum(H(o).map((h) => h.unit[i])) / tn(o))).join(', ')); line('En campaña: puesto y arma coinciden', (o) => pc(sum(H(o).map((h) => h.arm)) / tn(o))); line('En campaña: quien figura a caballo tiene montura', (o) => pc(sum(H(o).map((h) => h.horse)) / tn(o))); line('Paladines, alquimistas y círculos, de la tropa', (o) => { const m = tot(o), n = sum(Object.values(m)); return pc(sum([...RARE].map((r) => m[r] ?? 0)) / n); });
  line('Guerras por mundo', (o) => (sum(o.map((q) => q.wars)) / o.length).toFixed(1)); line('Población final', (o) => (sum(o.map((q) => q.pop)) / o.length).toFixed(0)); line('Milisegundos por año', (o) => (sum(o.map((q) => q.ms)) / o.length).toFixed(0));
  const [name, o] = cols[cols.length - 1], WHY = ['la tiene', 'poca gente', 'saber', 'caballos', 'doctrina', 'plata o señor que la sostenga', 'es de otra gente'], m = tot(o), n = sum(Object.values(m));
  console.log(`\nQué frena a cada clase, en ${name} (de cada cien miradas a un reino):\n\n| Clase | De la tropa | ${WHY.join(' | ')} |\n|---|---|${WHY.map(() => '---').join('|')}|`); for (const r of ROLES) { const w: Record<string, number> = {}; for (const q of o) for (const [a, b] of Object.entries(q.why[r.id] ?? {})) w[a] = (w[a] ?? 0) + b; const all = sum(Object.values(w)); console.log(`| ${r.name}${r.kin ? ' (propia)' : ''} | ${m[r.id] ? ((m[r.id] / n) * 100).toFixed(1) + ' %' : ''} | ${WHY.map((q) => (w[q] ? Math.round((w[q] / all) * 100) : '')).join(' | ')} |`); }
  process.exit(0);
}
const [seed, file, years = '110'] = args, sim = Sim.create({ seed: hashSeed(seed), w: 192, h: 144, shape: 'continentes', land: 0.45, warmth: 0 }), out: Out = { seed, snaps: [], why: {}, ms: 0, wars: 0, pop: 0 }; for (const sp of [0, 1, 2, 3]) { const t = scout(sim, sp, sim.w.w >> 1, sim.w.h >> 1, 0, sim.w.w >> 1, 500); if (t) { sim.send({ k: 'gente', x: t.x, y: t.y, sp, n: 16 }); sim.flush(); for (let i = 0; i < 40; i++) sim.step(); } }
const t0 = performance.now();
for (let y = 1; y <= +years; y++) { for (let i = 0; i < TPY; i++) { sim.step(); if (y >= 40 && y % 2 === 0 && i === 60) look(sim, out); } } out.ms = (performance.now() - t0) / +years; out.wars = sim.st.wars.length; out.pop = sim.st.people.length; writeFileSync(file, JSON.stringify(out));
