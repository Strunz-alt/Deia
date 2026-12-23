/** Corre la simulación sin interfaz e imprime un resumen. Uso: npm run sim -- [semilla] [años] [ancho] [alto] */
import { Sim } from '../src/sim/sim';
import { scout } from '../src/economy/expansion';
import { SPECIES, ANIMALS } from '../src/entities/species';
import { hashSeed } from '../src/core/rng';
import { TPY, yearOf } from '../src/core/calendar';

const [seed = 'alfa', years = '200', w = '192', h = '144', verbose = '3'] = process.argv.slice(2);
export function seedCivs(sim: Sim, sps = [0, 1, 2, 3]): void {
  for (const sp of sps) { const t = scout(sim, sp, sim.w.w >> 1, sim.w.h >> 1, 0, sim.w.w >> 1, 500); if (t) { sim.send({ k: 'gente', x: t.x, y: t.y, sp, n: 16 }); sim.flush(); for (let i = 0; i < 40; i++) sim.step(); } }
}
const sim = Sim.create({ seed: hashSeed(seed), w: +w, h: +h, shape: 'continentes', land: 0.45, warmth: 0 });
seedCivs(sim);
const t0 = performance.now(); let shown = 0;
for (let y = 0; y < +years; y++) {
  const t1 = performance.now(); for (let d = 0; d < TPY; d++) sim.step(); const ms = performance.now() - t1;
  for (; shown < sim.st.events.length; shown++) { const e = sim.st.events[shown]; if (e.imp >= +verbose) console.log(`  ${yearOf(e.t)}  ${e.s}`); }
  if (y % 20 === 19) {
    const by = SPECIES.map((s, k) => `${s.plural} ${sim.st.people.filter((p) => p.sp === k).length}`).join(' ');
    console.log(`== año ${sim.year} pob ${sim.st.people.length} (${by}) asent ${sim.livingSetts().length} reinos ${sim.livingKings().length} fauna ${sim.st.wildlife.map((n, k) => ANIMALS[k].name.slice(0, 3) + n).join(' ')} | ${ms.toFixed(0)} ms/año`);
  }
}
console.log('muertes', sim.st.counters.byCause, 'nacimientos', sim.st.counters.births);
for (const k of sim.livingKings()) console.log(k.name, 'pob', k.pop, 'legit', k.legit | 0, 'tesoro', k.treasury | 0, 'saber', k.knowTotal | 0, 'tec', Object.keys(k.techs).join(','));
for (const s of sim.livingSetts().slice(0, 8)) console.log(s.name, 'pob', s.pop, 'casas', s.housing, 'leal', s.loyalty | 0, 'hambre', s.hungry | 0, 'stock', s.stock.map((n) => Math.round(n)).join('/'), 'campos', s.fields.length);
console.log(`total ${((performance.now() - t0) / 1000).toFixed(1)} s`);
