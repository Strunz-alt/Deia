/** Corre el valle de prueba y resume su economía. Uso: npm run valle -- [habitantes] [años] [cada] */
import { valley } from '../src/sim/scenario';
import { RES } from '../src/sim/state';
import { TPY } from '../src/core/calendar';
import { STAGES, stateOf } from '../src/economy/status';
import { census } from '../src/economy/labor';

const [n = '100', years = '40', every = '5'] = process.argv.slice(2), sim = valley(+n); let shown = 0;
const flat = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
const report = (ms: number) => {
  for (; shown < sim.st.events.length; shown++) { const e = sim.st.events[shown]; if (e.imp >= 2 || e.type === 'economia') console.log(`   ${Math.floor(e.t / TPY)}  ${e.s}`); }
  for (const s of sim.livingSetts().slice(0, 3)) {
    const c = census(sim, s), jobs: Record<string, number> = {}, st: Record<string, number> = {}, b: Record<string, number> = {}; for (const p of sim.mem(s.id)) { if (p.job !== 'ninguno') jobs[p.job] = (jobs[p.job] ?? 0) + 1; if (sim.adult(p) && !p.army) { const k = stateOf(sim, p); st[k] = (st[k] ?? 0) + 1; } } for (const id of s.bld) { const q = sim.buildings.get(id)!; const k = q.type + (q.lvl ? '' : '*'); b[k] = (b[k] ?? 0) + 1; }
    console.log(`== año ${Math.floor(sim.tick / TPY)} ${s.name} [${STAGES[s.stage]}] pob ${s.pop} (activos ${c.active}, libres ${c.idle}, mayores ${c.elders}) viv ${s.housing} hambre ${s.hungry | 0} | ${ms.toFixed(0)} ms/año\n  stock ${s.stock.map((v, r) => `${RES[r]} ${Math.round(v)}/${Math.round(s.goal[r])}`).join(', ')}\n  prod ${s.prod.map((v, r) => (v > 0.5 ? `${RES[r]} ${Math.round(v)}` : '')).filter(Boolean).join(', ')}\n  oficios ${flat(jobs)}\n  estados ${flat(st)}\n  edificios ${flat(b)}\n  cap madera ${s.cap[1] | 0}, comida ${s.cap[0] | 0}; suelo ${sim.st.drops.length}; próximos ${s.next.map((q) => q.t + ' falta ' + q.lack.map(([r, v]) => RES[r] + ' ' + Math.round(v)).join('+')).join(' | ')}; crisis ${s.crises.map((q) => q.k)}; ganado ${sim.herd(s.id).length}; campos ${s.fields.length}; vetas ${s.ores.length} árboles ${s.near.trees.length}`);
  }
};
report(0); for (let y = 1; y <= +years; y++) { const t = performance.now(); for (let d = 0; d < TPY; d++) sim.step(); if (y % +every === 0 || y === 1) report(performance.now() - t); if (!sim.st.people.length) break; }
console.log('muertes', sim.st.counters.byCause, 'nacimientos', sim.st.counters.births);
